# Program structure

A Bombyx program is a Rust crate compiled to WebAssembly. Programs hold no state: they read and write [accounts](../developers/accounts.md). This is the complete `src/lib.rs` from `reel init`:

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

    pub fn bump(ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
        let counter = &mut accounts.counter;
        counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
        emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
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

    #[derive(Accounts)]
    pub struct Bump {
        #[account(mut, constraint = ctx.is_signer(&counter.owner) @ CounterError::NotOwner)]
        pub counter: Account<Counter>,
    }

    #[event]
    pub struct BumpedEvent {
        pub counter: Id,
        pub value: u64,
    }

    #[error_code]
    pub enum CounterError {
        NotOwner,
    }
}
```

## Instructions

Every `pub fn` in the `#[program]` module is an instruction, numbered from 0 in order. Other functions are private helpers.

A handler takes `ctx: &Ctx`, then the instruction's accounts, then its arguments. Return `Err` to fail. A failed call changes nothing.

## Accounts

`#[derive(Accounts)]` lists the accounts an instruction expects, in order. They are checked before the handler runs. `Account<T>` is an account this program owns, holding a `T`; changes to it are saved when the handler returns. Field types and `#[account(...)]` constraints are listed in [Macros and types](../developers/syntax.md#deriveaccounts).

## State, events and errors

- `#[state]` makes a struct account data. Its fields are stored in order, with no padding.
- `#[event]` structs are emitted with `emit!`. See [event names and size](../developers/syntax.md#event-and-emit).
- `#[error_code]` variants become exit codes. See [error codes](../developers/syntax.md#error_code).

## Rules

- Programs cannot be upgraded. Build a way out, such as an instruction that moves funds to a new program.
- No floating point, threads or randomness. Use checked integer arithmetic.
- Every call is all or nothing, including [calls into other programs](../developers/cross-program-calls.md).

## Next steps

- [Types](../developers/types.md)
- [`Ctx`](../developers/ctx.md)
- [Accounts and PDAs](../developers/accounts.md)
- [Testing](../developers/testing.md)
- [Security checklist](../developers/security.md)
