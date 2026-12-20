# Macros and types

```rust
use bombyx_contract::prelude::*;
```

## `#[program]`

```rust
#[program]
pub mod token {
    use super::*;

    pub fn transfer(ctx: &Ctx, accounts: &mut Transfer, amount: u64) -> Result { … }

    #[ix(9)]
    pub fn approve(ctx: &Ctx, accounts: &mut Approve, spender: Id, amount: u64) -> Result { … }

    fn helper() { … }
}
```

| Part | Rule |
|---|---|
| Instruction | Each `pub fn`. Other functions are private |
| Tag | Position among the `pub fn`s, from 0. `#[ix(n)]` sets it |
| Handler | `ctx: &Ctx`, then `accounts: &mut T` if it has accounts, then the arguments |
| Decoding | Arguments in declaration order. Trailing bytes are rejected |
| Builders | Outside Wasm, `ix::transfer(from, to, amount)` builds the instruction for [tests](testing.md): accounts in order, then arguments |

## `#[derive(Accounts)]`

```rust
#[derive(Accounts)]
pub struct Transfer {
    #[account(mut, signed_by = owner)]
    pub from: Account<TokenAccount>,
    #[account(mut, constraint = to.mint == from.mint)]
    pub to: Account<TokenAccount>,
}
```

Callers pass accounts in field order. Checks run in field order, before the handler.

| Field type | Checks |
|---|---|
| `Account<T>` | `WRONG_ACCOUNT` unless owned by this program with the length and type byte of `T` |
| `Uninit<T>` | None. Writable. Create it with `.init(seeds, value)` |
| `Acc` | None |

| Constraint | Fails with |
|---|---|
| `mut` | `NOT_WRITABLE` unless the account is writable |
| `signer` | `MISSING_SIGNER` unless the account itself signed |
| `signed_by = field` | `MISSING_SIGNER` unless the ID in `field` signed |
| `has_one = other` | `WRONG_ACCOUNT` unless this account's `other` field is the ID of account `other` |
| `address = expr` | `WRONG_ACCOUNT` unless the account ID equals `expr` |
| `constraint = expr` | `WRONG_ACCOUNT` unless `expr` is true |

Append `@ Error` to `address` or `constraint` to return a different error. Expressions can use `ctx` and any field.

## `#[state]`

```rust
#[state(tag = b'A')]
pub struct TokenAccount {
    pub mint: Id,
    pub owner: Id,
    pub amount: u64,
}
```

Data is the type byte, if `tag` is set, then each field in order, little-endian, with no padding. `TokenAccount::LEN` is 73. `#[state(trailing)]` allows extra bytes after the fields.

## `#[event]` and `emit!`

```rust
#[event]
pub struct TransferEvent {
    pub from: Id,
    pub to: Id,
    pub amount: u64,
}

emit!(ctx, TransferEvent { from, to, amount })
```

The name is the struct name in snake_case without `Event`, at most 8 bytes. `#[event(name = "xfer")]` sets it. Event data is at most 1,024 bytes.

## `#[error_code]`

```rust
#[error_code]
pub enum TokenError {
    Renounced,
    NotEmpty,
}

require!(account.amount == 0, TokenError::NotEmpty);
```

Variant `n` returns exit code `100 + n`. Declare events and errors inside the `#[program]` module so they are in the IDL.

Built-in errors:

| Code | Constant |
|---|---|
| 1 | `BAD_INSTRUCTION` |
| 2 | `MISSING_SIGNER` |
| 3 | `WRONG_ACCOUNT` |
| 4 | `ALREADY_INITIALIZED` |
| 5 | `INSUFFICIENT` |
| 6 | `OVERFLOW` |
| 7 | `NOT_WRITABLE` |
| 8 | `BAD_TIMING` |
| 9 | `BAD_ARGUMENT` |
| 10 | `BUFFER_FULL` |

## Types

| Rust type | IDL | Encoding |
|---|---|---|
| `u8`, `u16`, `u32`, `u64` | same | Little-endian |
| `bool` | `bool` | One byte, `0` or `1` |
| `Id` | `id` | 32 bytes |
| `[u8; N]` | `array(N)` | Exactly `N` bytes (`N` ≤ 1,024) |
| `Bytes<N>` | `bytes(N)` | Length byte, then up to `N` bytes (`N` ≤ 255). In state, always `1 + N` bytes |

## `instructions!`

The lower-level macro. It produces the same encoding and IDL, with raw `Acc` handles and byte offsets:

```rust
instructions! {
    instructions {
        0 => init(counter: mut; owner: id);
        1 => bump(counter: mut; by: u64);
    }
    events {
        bumped(counter: id, value: u64);
    }
    errors {
        NOT_OWNER = 0;
    }
}

fn bump(ctx: &Ctx, counter: Acc, by: u64) -> Result { … }
```

See the [IDL specification](../specs/contract-idl.md) for the full format.
