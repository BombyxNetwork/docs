# 编写代币合约

写一个小型代币：一个铸币账户、每个持有人一个持有账户，以及 `mint_to` 和 `transfer` 两条指令。部署到本地链，用 Reel 调用，并读取解码后的账户。

## 准备工作

[安装](../developers/installation.md)：Reel v0.3.2、Rust 和 `wasm32v1-none` 目标。

## 1. 创建项目

```bash
reel init token
cd token
```

在另一个终端启动本地链：

```sh
reel node
```

本地链有十个已注资的测试账户 `dev:0` 到 `dev:9`。不加 `--key` 时，Reel 用 `dev:0` 签名。

## 2. 编写合约

替换 `src/lib.rs`：

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod token {
    use super::*;

    pub fn create_mint(ctx: &Ctx, accounts: &mut CreateMint, authority: Id) -> Result {
        ctx.require_signer(&authority)?;
        accounts.mint.init(&[b"mint", &authority], Mint { authority, supply: 0 })?;
        Ok(())
    }

    pub fn open(_ctx: &Ctx, accounts: &mut Open, owner: Id) -> Result {
        let mint = accounts.mint.id();
        accounts.holder.init(&[b"holder", &mint, &owner], Holder { mint, owner, amount: 0 })?;
        Ok(())
    }

    pub fn mint_to(_ctx: &Ctx, accounts: &mut MintTo, amount: u64) -> Result {
        let mint = &mut accounts.mint;
        mint.supply = mint.supply.checked_add(amount).ok_or(Error::OVERFLOW)?;
        accounts.to.amount = accounts.to.amount.checked_add(amount).ok_or(Error::OVERFLOW)?;
        Ok(())
    }

    pub fn transfer(ctx: &Ctx, accounts: &mut Transfer, amount: u64) -> Result {
        let (from, to) = (&mut accounts.from, &mut accounts.to);
        from.amount = from.amount.checked_sub(amount).ok_or(TokenError::InsufficientFunds)?;
        to.amount = to.amount.checked_add(amount).ok_or(Error::OVERFLOW)?;
        emit!(ctx, TransferEvent { from: from.owner, to: to.owner, amount })
    }

    #[state(tag = b'M')]
    pub struct Mint {
        pub authority: Id,
        pub supply: u64,
    }

    #[state(tag = b'H')]
    pub struct Holder {
        pub mint: Id,
        pub owner: Id,
        pub amount: u64,
    }

    #[derive(Accounts)]
    pub struct CreateMint {
        pub mint: Uninit<Mint>,
    }

    #[derive(Accounts)]
    pub struct Open {
        pub mint: Account<Mint>,
        pub holder: Uninit<Holder>,
    }

    #[derive(Accounts)]
    pub struct MintTo {
        #[account(mut, signed_by = authority)]
        pub mint: Account<Mint>,
        #[account(mut, constraint = to.mint == mint.id())]
        pub to: Account<Holder>,
    }

    #[derive(Accounts)]
    pub struct Transfer {
        #[account(mut, signed_by = owner)]
        pub from: Account<Holder>,
        #[account(mut, constraint = to.mint == from.mint)]
        pub to: Account<Holder>,
    }

    #[event]
    pub struct TransferEvent {
        pub from: Id,
        pub to: Id,
        pub amount: u64,
    }

    #[error_code]
    pub enum TokenError {
        InsufficientFunds,
    }
}
```

- `#[program]` 模块里的每个 `pub fn` 是一条指令。
- `#[state]` 结构体是账户数据。类型标记字节区分类型，`Holder` 不会被当作 `Mint` 读入。
- `Uninit<T>` 在给定种子处创建程序派生账户（PDA）。铸币账户位于 `["mint", authority]`，持有账户位于 `["holder", mint, owner]`。
- `#[derive(Accounts)]` 结构体列出每条指令的账户。`signed_by = owner` 要求账户的 `owner` 字段已签名；`constraint` 拒绝其他铸币的持有账户。两者都在处理函数之前执行。
- 处理函数返回 `Ok` 时，`mut` 账户的改动会被保存；出错则不做任何改动。

构建：

```bash
reel build
```

```text
      "bytes": 6868,
      "deposit_atoms": "7701000",
```

## 3. 为账户命名

Reel 从 `reel.toml` 解析账户名。把 `[accounts.counter]` 一节换成：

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
```

`dev:0` 是铸币权限方，`dev:1` 是 Alice，`dev:2` 是 Bob。`$mint` 引用上面的别名。与别名同名的指令账户（如 `mint`）会自动填入。

## 4. 部署并创建账户

```bash
reel deploy
reel call token create_mint authority=dev:0 --deposit mint:min:41
reel call token open owner=dev:1 --account holder=alice --deposit holder:min:73
reel call token open owner=dev:2 --account holder=bob --deposit holder:min:73
```

每个账户都存有存储押金。`--deposit mint:min:41` 按 41 字节的铸币账户支付最低押金：1 个类型标记字节、32 字节 ID 和一个 `u64`。

## 5. 铸币与转账

```bash
reel call token mint_to amount=1000 --account to=alice
reel --key dev:1 call token transfer amount=400 --account from=alice --account to=bob
```

Reel 先模拟调用，再发送、等待出块并解码回执：

```text
        "event": "transfer",
        "fields": {
          "amount": "400",
```

读取 Bob 的持有账户：

```bash
reel show bob
```

```text
  "state": {
    "fields": {
      "amount": "400",
…
    "type": "Holder"
```

## 6. 尝试一笔失败的转账

Bob 签名，从 Alice 的账户转出：

```bash
reel --key dev:2 simulate token transfer amount=1 --account from=alice --account to=bob
```

```text
reel: Simulation failed with MISSING_SIGNER (exit code 2). Check arguments, accounts and signers.
```

Alice 转出超过余额的数量：

```bash
reel --key dev:1 simulate token transfer amount=5000 --account from=alice --account to=bob
```

```text
reel: Simulation failed with INSUFFICIENT_FUNDS (exit code 100). Check arguments, accounts and signers.
```

`reel simulate` 按当前链上状态执行调用，但不发送。`reel call` 也会先模拟，失败的调用不会扣手续费。自定义错误码从 100 开始。

## 后续步骤

- [在沙箱中测试代币](02-testing.md)
- [账户与约束](../developers/accounts.md)
- [Reel 命令行](../guides/reel.md)
