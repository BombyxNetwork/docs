# Call another program

Build an escrow that trades tokens for BOMX. Alice locks tokens in a holder owned by an offer PDA. Bob pays the price and the escrow signs, as the PDA, a transfer from that holder to him. The tokens move through cross-program calls to the token program from [Write a token contract](01-token.md).

## Prerequisites

The `token` project from [Write a token contract](01-token.md), in the same parent directory, and a running `reel node`.

## 1. Create the project

```bash
reel init escrow
cd escrow
mkdir -p token/src
cp ../token/src/lib.rs token/src/
```

The escrow project builds and deploys its own copy of the token program, so Reel knows both programs by name. Add `token/Cargo.toml`:

```toml
[package]
name = "token"
version = "0.1.0"
edition = "2024"
publish = false

[lib]
crate-type = ["cdylib"]

[dependencies]
bombyx-contract = { version = "0.3.1" }
```

In `Cargo.toml`, replace the empty `[workspace]` section with:

```toml
[workspace]
members = ["token"]
default-members = [".", "token"]
```

## 2. Write the escrow

Replace `src/lib.rs`:

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::{Writer, prelude::*};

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

- `ctx.invoke` calls the token's `transfer` instruction: tag `3`, then the amount. The token program checks its own rules, including that the holder's owner signed.
- In `make`, Alice signed the transaction, so her signature carries into the call.
- In `take` and `cancel`, the vault belongs to the offer PDA. Passing the seeds `["offer", maker]` makes the escrow sign for it. Only the escrow can produce that signature.
- `address = offer.token` pins the program recorded at `make`, so a caller cannot swap in another one.
- The buyer pays by depositing BOMX into the offer. `close_withdraw` sends the payment and the offer's deposit to Alice.

Build both programs:

```bash
reel build
```

```text
      "path": "…/escrow.wasm"
      "path": "…/token.wasm"
```

## 3. Test both programs together

Replace `tests/sandbox.rs`. The sandbox deploys the token and the escrow, sets up holders, and trades:

```rust
use bombyx_contract_test::*;

const OFFER_LEN: usize = 1 + 32 * 3 + 8 * 2;
const HOLDER_LEN: usize = 1 + 32 * 2 + 8;
const PRICE: u64 = 200_000_000;
const UNDERPAID: i32 = 100;

struct Market {
    sb: Sandbox,
    escrow: Hash32,
    token: Hash32,
    alice: Address,
    bob: Address,
    from: Hash32,
    to: Hash32,
    offer: Hash32,
    vault: Hash32,
}

fn amount(sb: &Sandbox, holder: &Hash32) -> u64 {
    u64::from_le_bytes(sb.account(holder).unwrap().data[65..73].try_into().unwrap())
}

fn ok(rep: Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
}

fn setup() -> Market {
    let mut sb = Sandbox::new();
    let token = sb.deploy(&build_wasm(env!("CARGO_MANIFEST_DIR"), "token")).unwrap();
    let escrow = sb.deploy(&wasm!()).unwrap();
    let (authority, alice, bob) = (user(0), user(1), user(2));
    let mint = pda_of(&token, &[b"mint", authority.0.as_bytes()]);
    let holder = |owner: &Hash32| pda_of(&token, &[b"holder", mint.as_bytes(), owner.as_bytes()]);
    let offer = pda_of(&escrow, &[b"offer", alice.0.as_bytes()]);
    let (from, to, vault) = (holder(&alice.0), holder(&bob.0), holder(&offer));

    ok(sb.call(&call(token, vec![w(mint)], Ix::op(0).id(&authority.0).0, Some((0, min_balance(41)))), &[authority]));
    for (owner, h) in [(alice.0, from), (bob.0, to), (offer, vault)] {
        let body = call(token, vec![r(mint), w(h)], Ix::op(1).id(&owner).0, Some((1, min_balance(HOLDER_LEN))));
        ok(sb.call(&body, &[authority]));
    }
    ok(sb.call(&call(token, vec![w(mint), w(from)], Ix::op(2).u64(1000).0, None), &[authority]));

    let accounts = vec![w(offer), r(token), w(from), w(vault)];
    let ix = Ix::op(0).id(&alice.0).u64(300).u64(PRICE).0;
    ok(sb.call(&call(escrow, accounts, ix, Some((0, min_balance(OFFER_LEN)))), &[alice]));
    assert_eq!((amount(&sb, &from), amount(&sb, &vault)), (700, 300));
    Market { sb, escrow, token, alice, bob, from, to, offer, vault }
}

fn take(m: &mut Market, paid: u64) -> Report {
    let accounts = vec![w(m.offer), r(m.token), w(m.vault), w(m.to)];
    m.sb.call(&call(m.escrow, accounts, Ix::op(1).0, Some((0, paid))), &[m.bob])
}

#[test]
fn take_pays_the_maker() {
    let mut m = setup();
    let rep = take(&mut m, PRICE);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!((amount(&m.sb, &m.vault), amount(&m.sb, &m.to)), (0, 300));
    assert_eq!(rep.appended, vec![(m.alice, min_balance(OFFER_LEN) + PRICE)]);
    assert!(m.sb.account(&m.offer).is_none());
}

#[test]
fn underpaid_take_changes_nothing() {
    let mut m = setup();
    let rep = take(&mut m, PRICE - 1);
    assert_eq!(rep.failure, Some(Failure::Exit(UNDERPAID)));
    assert_eq!((amount(&m.sb, &m.vault), amount(&m.sb, &m.to)), (300, 0));
    assert!(m.sb.account(&m.offer).is_some());
}

#[test]
fn only_the_maker_cancels() {
    let mut m = setup();
    let accounts = vec![w(m.offer), r(m.token), w(m.vault), w(m.from)];
    let body = call(m.escrow, accounts, Ix::op(2).0, None);
    assert_eq!(m.sb.call(&body, &[m.bob]).failure, Some(Failure::Exit(2)));
    ok(m.sb.call(&body, &[m.alice]));
    assert_eq!(amount(&m.sb, &m.from), 1000);
}
```

`build_wasm` builds the token member of the workspace; `wasm!()` builds the escrow.

```bash
reel test
```

```text
test take_pays_the_maker ... ok
test underpaid_take_changes_nothing ... ok
test only_the_maker_cancels ... ok
```

## 4. Name the accounts

Replace the `[accounts.counter]` section of `reel.toml`:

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

`vault` is a token holder whose owner is Alice's offer.

## 5. Deploy and set up the token

```bash
reel deploy token
reel deploy
reel call token create_mint authority=dev:0 --deposit mint:min:41
reel call token open owner=dev:1 --account holder=alice --deposit holder:min:73
reel call token open owner=dev:2 --account holder=bob --deposit holder:min:73
reel call token open owner=offer --account holder=vault --deposit holder:min:73
reel call token mint_to amount=1000 --account to=alice
```

`owner=offer` resolves the alias to the offer's ID, so the vault is opened before the offer exists.

## 6. Make an offer

Alice offers 300 tokens for 2 BOMX (200,000,000 atoms):

```bash
reel --key dev:1 call escrow make maker=dev:1 amount=300 price=200000000 --account token=token --account from=alice --deposit offer:min:113
reel show vault
```

```text
      "amount": "300",
…
    "type": "Holder"
```

## 7. Take it

Bob tries to pay half:

```bash
reel --key dev:2 simulate escrow take --account token=token --account to=bob --deposit offer:100000000
```

```text
reel: Simulation failed with UNDERPAID (exit code 100). Check arguments, accounts and signers.
```

Then the full price:

```bash
reel --key dev:2 call escrow take --account token=token --account to=bob --deposit offer:200000000
```

```text
        "amount_atoms": "200513000",
```

Alice receives the price plus the offer's deposit. Bob holds the tokens and the offer is closed:

```bash
reel show bob
reel show offer
```

```text
      "amount": "300",
reel: Account … not found. Check the ID and network.
```

## Next steps

- [A multisig vault](05-multisig-vault.md)
- [Cross-program calls](../developers/cross-program-calls.md)
- [Accounts and constraints](../developers/accounts.md)
