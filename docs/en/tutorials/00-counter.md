# Your first contract

Build a counter one piece at a time: store a number, change it, let only its owner change it, and tell clients when it changes. Each step runs on a local chain.

## 1. Create the project

After [installing Reel](../developers/installation.md):

```bash
reel init counter
cd counter
```

In a second terminal, start a local chain and leave it running:

```bash
reel node
```

It is ready when it prints ten funded test accounts, `dev:0` to `dev:9`. Reel signs with `dev:0` unless you pass `--key`.

`reel init` already wrote the finished counter to `src/lib.rs`. You will replace it and build it back up; by step 5 the file is the same again.

## 2. Store a number

Replace `src/lib.rs`:

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod counter {
    use super::*;

    pub fn init(_ctx: &Ctx, accounts: &mut Init, owner: Id) -> Result {
        accounts.counter.init(&[b"counter", &owner], Counter { owner, value: 0 })?;
        Ok(())
    }

    #[state]
    pub struct Counter {
        pub owner: Id,
        pub value: u64,
    }

    #[derive(Accounts)]
    pub struct Init {
        pub counter: Uninit<Counter>,
    }
}
```

| Line | Meaning |
|---|---|
| `no_std` | Contracts run as WebAssembly without the Rust standard library |
| `#[program]` | Each `pub fn` in the module is an instruction clients can call |
| `owner: Id` | An argument: a 32-byte address. See [Types](../developers/types.md) |
| `#[state]` | `Counter` is account data: 32 + 8 = 40 bytes |
| `Uninit<Counter>` | The instruction creates this account |
| `init(&[b"counter", &owner], …)` | Creates it at the address derived from these seeds, so each owner has one counter |

Build, deploy and call it:

```bash
reel build
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
```

`$signer` is the signing key, `dev:0`. A new account must hold a storage deposit; `counter:min:40` pays the minimum for 40 bytes, 0.0044 BOMX, and you get it back when the account is closed.

Read the account:

```bash
reel show '$counter'
```

```text
  "state": {
    "fields": {
      "owner": "d10a8708358b9d23b6b29c6274fc6f0b7e9b02bde5a5b58cea7ebc4a54c9b56f",
      "value": "0"
    },
    "type": "Counter"
  }
```

`$counter` is an alias in `reel.toml`. It computes the same address as the contract, with the signer as the owner:

```toml
[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

## 3. Change it

Add a `bump` instruction below `init`:

```rust
pub fn bump(_ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
    let counter = &mut accounts.counter;
    counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
    Ok(())
}
```

And its accounts, below `Init`:

```rust
#[derive(Accounts)]
pub struct Bump {
    #[account(mut)]
    pub counter: Account<Counter>,
}
```

- `Account<Counter>` loads an existing counter. It fails unless this program owns the account and it holds a `Counter`.
- `mut` lets the handler change it. The new value is saved when the handler returns `Ok`.
- `checked_add` returns `None` on overflow, so the call fails with `OVERFLOW` instead of wrapping around.

A deployed program cannot be changed. Deploy a new one, and create a counter in it:

```bash
reel --reset
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel call counter bump by=5
reel show '$counter'
```

`reel --reset` forgets the old deployment, so `reel deploy` sends the new code to a new address. `value` is now `5`.

There is a hole. Add an alias for `dev:0`'s counter to `reel.toml`:

```toml
[accounts.first]
program = "counter"
seeds = ["text:counter", "id:dev:0"]
```

Bump it as `dev:1`:

```bash
reel --key dev:1 call counter bump by=100 --account counter=first
reel show first
```

The call succeeds and `value` is `105`. Nothing checks who signed.

## 4. Only the owner

Replace `Bump` and add an error type below it:

```rust
#[derive(Accounts)]
pub struct Bump {
    #[account(mut, constraint = ctx.is_signer(&counter.owner) @ CounterError::NotOwner)]
    pub counter: Account<Counter>,
}

#[error_code]
pub enum CounterError {
    NotOwner,
}
```

- `constraint = …` runs before the handler. Here it requires the owner stored in the counter to have signed.
- `@ CounterError::NotOwner` is the error when it is false.
- `#[error_code]` variants become exit codes from 100. `NotOwner` is 100.

Deploy it and try again:

```bash
reel --reset
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel --key dev:1 simulate counter bump by=100 --account counter=first
```

```text
reel: Simulation failed with NOT_OWNER (exit code 100). Check arguments, accounts and signers.
```

`reel simulate` runs a call without sending it. `reel call` simulates first too, so a failing call is never sent and costs nothing. `dev:0` can still bump its own counter.

## 5. Tell clients

Clients learn about changes from events. Add one below `CounterError`:

```rust
#[event]
pub struct BumpedEvent {
    pub counter: Id,
    pub value: u64,
}
```

Emit it at the end of `bump`, which now uses `ctx`:

```rust
pub fn bump(ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
    let counter = &mut accounts.counter;
    counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
    emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
}
```

`src/lib.rs` is now the file `reel init` wrote. Deploy and bump:

```bash
reel --reset
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel call counter bump by=5
```

The receipt decodes the event by name:

```text
        "event": "bumped",
        "fields": {
          "counter": "d2d380e02a90b3f7a53a6b9e6ba40c1b28a7bf825f67380c017249a02a2feca5",
          "value": "5"
        },
```

## 6. Test without a chain

`tests/sandbox.rs` runs the contract in memory. This test is the hole from step 3, now closed:

```rust
#[test]
fn only_owner_can_bump() {
    let (mut sb, program, _, counter) = setup();
    let before = sb.state::<Counter>(counter);

    let rep = sb.send(program, ix::bump(counter, 1), &[user(2)]);

    assert_eq!(rep.failure, fail(CounterError::NotOwner));
    assert_eq!(sb.state::<Counter>(counter), before);
}
```

```bash
reel test
```

```text
test result: ok. 2 passed; 0 failed
```

## Next steps

- [Write a token contract](01-token.md): several account types and transfers between them
- [Types](../developers/types.md), [`Ctx`](../developers/ctx.md) and [Accounts](../developers/accounts.md): the reference behind each line above
- [Testing](../developers/testing.md)
