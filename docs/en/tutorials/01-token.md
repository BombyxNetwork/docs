# Write a token contract

Build a small token: one mint, a holder account per owner, `mint_to` and `transfer`. Deploy it to a local chain, call it with Reel and read the decoded accounts.

## Prerequisites

[Installation](../developers/installation.md): Reel v0.3.1, Rust and the `wasm32v1-none` target.

## 1. Create the project

```bash
reel init token
cd token
```

In a second terminal, start a local chain:

```sh
reel node
```

The chain has ten funded test accounts, `dev:0` to `dev:9`. Reel signs with `dev:0` unless you pass `--key`.

## 2. Write the contract

Replace `src/lib.rs`:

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

- Each `pub fn` in the `#[program]` module is an instruction.
- `#[state]` structs are account data. The tag byte marks the type, so a `Holder` can never be loaded as a `Mint`.
- `Uninit<T>` creates a program-derived account (PDA) at the given seeds. A mint lives at `["mint", authority]`, a holder at `["holder", mint, owner]`.
- The `#[derive(Accounts)]` structs list each instruction's accounts. `signed_by = owner` requires the account's `owner` field to have signed; `constraint` rejects holders of another mint. Both run before the handler.
- Changes to `mut` accounts are saved when the handler returns `Ok`. On an error, nothing changes.

Build it:

```bash
reel build
```

```text
      "bytes": 6868,
      "deposit_atoms": "7701000",
```

## 3. Name the accounts

Reel resolves account names from `reel.toml`. Replace the `[accounts.counter]` section with:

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

`dev:0` is the mint authority, `dev:1` is Alice and `dev:2` is Bob. `$mint` refers to the alias above. An instruction account with the same name as an alias, like `mint`, is filled in automatically.

## 4. Deploy and create accounts

```bash
reel deploy
reel call token create_mint authority=dev:0 --deposit mint:min:41
reel call token open owner=dev:1 --account holder=alice --deposit holder:min:73
reel call token open owner=dev:2 --account holder=bob --deposit holder:min:73
```

Every account holds a storage deposit. `--deposit mint:min:41` pays the minimum for the 41-byte mint: one tag byte, a 32-byte ID and a `u64`.

## 5. Mint and transfer

```bash
reel call token mint_to amount=1000 --account to=alice
reel --key dev:1 call token transfer amount=400 --account from=alice --account to=bob
```

Reel simulates the call, sends it, waits for the block and decodes the receipt:

```text
        "event": "transfer",
        "fields": {
          "amount": "400",
```

Read Bob's holder account:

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

## 6. Try a transfer that fails

Bob signs a transfer out of Alice's account:

```bash
reel --key dev:2 simulate token transfer amount=1 --account from=alice --account to=bob
```

```text
reel: Simulation failed with MISSING_SIGNER (exit code 2). Check arguments, accounts and signers.
```

Alice sends more than she holds:

```bash
reel --key dev:1 simulate token transfer amount=5000 --account from=alice --account to=bob
```

```text
reel: Simulation failed with INSUFFICIENT_FUNDS (exit code 100). Check arguments, accounts and signers.
```

`reel simulate` runs the call against the current chain state without sending it. `reel call` simulates first too, so a failing call never costs a fee. Custom errors start at 100.

## Next steps

- [Test the token in the sandbox](02-testing.md)
- [Accounts and constraints](../developers/accounts.md)
- [Reel CLI](../guides/reel.md)
