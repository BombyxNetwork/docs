# 调用其他程序

构建一个用代币换 BOMX 的托管合约。Alice 把代币锁进一个由报价 PDA 持有的持有账户；Bob 支付价格后，托管合约以该 PDA 的身份签名，把代币从持有账户转给他。代币通过跨程序调用[编写代币合约](01-token.md)中的代币程序来转移。

## 准备工作

[编写代币合约](01-token.md)中的 `token` 项目（位于同一父目录），以及正在运行的 `reel node`。

## 1. 创建项目

```bash
reel init escrow
cd escrow
mkdir -p token/src
cp ../token/src/lib.rs token/src/
```

托管项目会构建并部署自己的一份代币程序，这样 Reel 能按名称识别两个程序。添加 `token/Cargo.toml`：

```toml
[package]
name = "token"
version = "0.1.0"
edition = "2024"
publish = false

[lib]
crate-type = ["cdylib", "rlib"]

[dependencies]
bombyx-contract = { version = "0.4.2" }
```

在 `Cargo.toml` 中，把空的 `[workspace]` 一节换成：

```toml
[workspace]
members = ["token"]
default-members = [".", "token"]
```

再把代币加到 `[dev-dependencies]`，测试就能构造它的指令：

```toml
[dev-dependencies]
bombyx-contract-test = { version = "0.4.2" }
token = { path = "token" }
```

## 2. 编写托管合约

替换 `src/lib.rs`：

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod escrow {
    use super::*;

    const TRANSFER: u8 = 3;
    const DEPOSIT: u64 = (400 + Offer::LEN as u64) * 1000;

    pub fn make(ctx: &Ctx, accounts: &mut Make, maker: Id, amount: u64, price: u64) -> Result {
        ctx.require_signer(&maker)?;
        let Make { offer, token, from, vault } = accounts;
        let data = Offer { maker, token: token.id(), vault: vault.id(), amount, price };
        let offer = offer.init(&[b"offer", &maker], data)?;
        require!(offer.balance() == DEPOSIT, Error::BAD_ARGUMENT);
        transfer(ctx, *token, *from, *vault, amount, &[])
    }

    pub fn take(ctx: &Ctx, accounts: &mut Take) -> Result {
        let Take { offer, token, vault, to } = accounts;
        let paid = offer.balance().checked_sub(DEPOSIT).ok_or(Error::OVERFLOW)?;
        require!(paid >= offer.price, EscrowError::Underpaid);
        transfer(ctx, *token, *vault, *to, offer.amount, &[&[b"offer", &offer.maker]])?;
        let maker = offer.maker;
        offer.close_withdraw(&maker)
    }

    pub fn cancel(ctx: &Ctx, accounts: &mut Cancel) -> Result {
        let Cancel { offer, token, vault, to } = accounts;
        transfer(ctx, *token, *vault, *to, offer.amount, &[&[b"offer", &offer.maker]])?;
        let maker = offer.maker;
        offer.close_withdraw(&maker)
    }

    fn transfer(ctx: &Ctx, token: Acc, from: Acc, to: Acc, amount: u64, signer: &[&[&[u8]]]) -> Result {
        let mut buf = [0u8; 9];
        let mut w = Writer::new(&mut buf);
        w.u8(TRANSFER)?.u64(amount)?;
        ctx.invoke(token, &[(from, true), (to, true)], w.finish(), signer)
    }

    #[state(tag = b'O')]
    pub struct Offer {
        pub maker: Id,
        pub token: Id,
        pub vault: Id,
        pub amount: u64,
        pub price: u64,
    }

    #[derive(Accounts)]
    pub struct Make {
        pub offer: Uninit<Offer>,
        #[account(constraint = token.is_program())]
        pub token: Acc,
        #[account(mut)]
        pub from: Acc,
        #[account(mut)]
        pub vault: Acc,
    }

    #[derive(Accounts)]
    pub struct Take {
        #[account(mut)]
        pub offer: Account<Offer>,
        #[account(address = offer.token)]
        pub token: Acc,
        #[account(mut, address = offer.vault)]
        pub vault: Acc,
        #[account(mut)]
        pub to: Acc,
    }

    #[derive(Accounts)]
    pub struct Cancel {
        #[account(mut, signed_by = maker)]
        pub offer: Account<Offer>,
        #[account(address = offer.token)]
        pub token: Acc,
        #[account(mut, address = offer.vault)]
        pub vault: Acc,
        #[account(mut)]
        pub to: Acc,
    }

    #[error_code]
    pub enum EscrowError {
        Underpaid,
    }
}
```

- `ctx.invoke` 调用代币的 `transfer` 指令：标记 `3`，后接数量。代币程序会执行自己的规则，包括检查持有账户的所有者已签名。
- 在 `make` 中，Alice 签署了交易，她的签名会带入这次调用。
- 在 `take` 和 `cancel` 中，金库属于报价 PDA。传入种子 `["offer", maker]` 后，托管合约即为它签名。只有托管合约能产生这个签名。
- `address = offer.token` 锁定 `make` 时记录的程序，调用方无法换成别的程序。
- 买方把 BOMX 存入报价账户来付款。`close_withdraw` 把货款和报价账户的押金一起付给 Alice。

构建两个程序：

```bash
reel build
```

```text
      "path": "…/escrow.wasm"
      "path": "…/token.wasm"
```

## 3. 一起测试两个程序

替换 `tests/sandbox.rs`。沙盒部署代币和托管合约，创建持有账户并完成交易：

```rust
use bombyx_contract_test::*;
use escrow::{EscrowError, Offer};
use token::{Holder, Mint};

const PRICE: u64 = 200_000_000;

struct Market {
    sb: Sandbox,
    escrow_id: Hash32,
    token_id: Hash32,
    alice: Address,
    bob: Address,
    from: Hash32,
    to: Hash32,
    offer: Hash32,
    vault: Hash32,
}

fn amount(sb: &Sandbox, holder: Hash32) -> u64 {
    sb.state::<Holder>(holder).unwrap().amount
}

fn ok(rep: Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
}

fn setup() -> Market {
    let mut sb = Sandbox::new();
    let token_id = sb.deploy(&build_wasm(env!("CARGO_MANIFEST_DIR"), "token")).unwrap();
    let escrow_id = sb.deploy(&wasm!()).unwrap();
    let (authority, alice, bob) = (user(0), user(1), user(2));
    let mint = pda_of(&token_id, &[b"mint", authority.0.as_bytes()]);
    let holder = |owner: &Hash32| pda_of(&token_id, &[b"holder", mint.as_bytes(), owner.as_bytes()]);
    let offer = pda_of(&escrow_id, &[b"offer", alice.0.as_bytes()]);
    let (from, to, vault) = (holder(&alice.0), holder(&bob.0), holder(&offer));

    ok(sb.send(token_id, token::ix::create_mint(mint, authority).deposit(mint, min_balance(Mint::LEN)), &[authority]));
    for (owner, h) in [(alice.0, from), (bob.0, to), (offer, vault)] {
        ok(sb.send(token_id, token::ix::open(mint, h, owner).deposit(h, min_balance(Holder::LEN)), &[authority]));
    }
    ok(sb.send(token_id, token::ix::mint_to(mint, from, 1000), &[authority]));

    let make = escrow::ix::make(offer, token_id, from, vault, alice, 300, PRICE).deposit(offer, min_balance(Offer::LEN));
    ok(sb.send(escrow_id, make, &[alice]));
    assert_eq!((amount(&sb, from), amount(&sb, vault)), (700, 300));
    Market { sb, escrow_id, token_id, alice, bob, from, to, offer, vault }
}

fn take(m: &mut Market, paid: u64) -> Report {
    let take = escrow::ix::take(m.offer, m.token_id, m.vault, m.to).deposit(m.offer, paid);
    m.sb.send(m.escrow_id, take, &[m.bob])
}

#[test]
fn take_pays_the_maker() {
    let mut m = setup();
    let rep = take(&mut m, PRICE);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!((amount(&m.sb, m.vault), amount(&m.sb, m.to)), (0, 300));
    assert_eq!(rep.appended, vec![(m.alice, min_balance(Offer::LEN) + PRICE)]);
    assert_eq!(m.sb.state::<Offer>(m.offer), None);
}

#[test]
fn underpaid_take_changes_nothing() {
    let mut m = setup();
    let rep = take(&mut m, PRICE - 1);
    assert_eq!(rep.failure, fail(EscrowError::Underpaid));
    assert_eq!((amount(&m.sb, m.vault), amount(&m.sb, m.to)), (300, 0));
    assert!(m.sb.state::<Offer>(m.offer).is_some());
}

#[test]
fn only_the_maker_cancels() {
    let mut m = setup();
    let cancel = escrow::ix::cancel(m.offer, m.token_id, m.vault, m.from);
    assert_eq!(m.sb.send(m.escrow_id, cancel.clone(), &[m.bob]).failure, fail(Error::MISSING_SIGNER));
    ok(m.sb.send(m.escrow_id, cancel, &[m.alice]));
    assert_eq!(amount(&m.sb, m.from), 1000);
}
```

`build_wasm` 构建工作区中的代币成员；`wasm!()` 构建托管合约。`token::ix` 和 `escrow::ix` 分别构造两个程序的指令。

```bash
reel test
```

```text
test take_pays_the_maker ... ok
test underpaid_take_changes_nothing ... ok
test only_the_maker_cancels ... ok
```

## 4. 为账户命名

把 `reel.toml` 中的 `[accounts.counter]` 一节换成：

```toml
[accounts.mint]
program = "token"
seeds = ["text:mint", "id:dev:0"]

[accounts.alice]
program = "token"
seeds = ["text:holder", "id:$mint", "id:dev:1"]

[accounts.bob]
program = "token"
seeds = ["text:holder", "id:$mint", "id:dev:2"]

[accounts.offer]
program = "escrow"
seeds = ["text:offer", "id:dev:1"]

[accounts.vault]
program = "token"
seeds = ["text:holder", "id:$mint", "id:$offer"]
```

`vault` 是一个代币持有账户，其所有者是 Alice 的报价。

## 5. 部署并准备代币

```bash
reel deploy token
reel deploy
reel call token create_mint authority=dev:0 --deposit mint:min:41
reel call token open owner=dev:1 --account holder=alice --deposit holder:min:73
reel call token open owner=dev:2 --account holder=bob --deposit holder:min:73
reel call token open owner=offer --account holder=vault --deposit holder:min:73
reel call token mint_to amount=1000 --account to=alice
```

`owner=offer` 把别名解析为报价的 ID，因此金库可以在报价创建之前开立。

## 6. 发布报价

Alice 以 2 BOMX（200,000,000 原子单位）出售 300 个代币：

```bash
reel --key dev:1 call escrow make maker=dev:1 amount=300 price=200000000 --account token=token --account from=alice --deposit offer:min:113
reel show vault
```

```text
        "event": "transfer",
      "amount": "300",
…
    "type": "Holder"
```

虽然 Alice 调用的是 escrow，回执仍用代币的 IDL 解码出代币的 `transfer` 事件。

## 7. 成交

Bob 试图只付一半：

```bash
reel --key dev:2 simulate escrow take --account token=token --account to=bob --deposit offer:100000000
```

```text
reel: Simulation failed with UNDERPAID (exit code 100). Check arguments, accounts and signers.
```

再付全价：

```bash
reel --key dev:2 call escrow take --account token=token --account to=bob --deposit offer:200000000
```

```text
        "amount_atoms": "200513000",
```

Alice 收到货款和报价账户的押金。Bob 拿到代币，报价已关闭：

```bash
reel show bob
reel show offer
```

```text
      "amount": "300",
reel: Account … not found. Check the ID and network.
```

## 下一步

- [多签金库](05-multisig-vault.md)
- [跨程序调用](../developers/cross-program-calls.md)
- [账户与约束](../developers/accounts.md)
