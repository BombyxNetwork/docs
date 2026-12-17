# Contract syntax

Use `instructions!` to declare a Rust contract’s instructions, arguments, events and custom errors. The macro generates a dispatcher and an interface definition (IDL) from the same declarations.

## Declare instructions

Open `src/lib.rs` in a [Reel counter project](../guides/contract-quickstart.md). The template uses `no_std` on WebAssembly and the standard library for host tests. The macro supplies the WebAssembly entry point.

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::{Acc, Ctx, Error, Id, Result, instructions, require};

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
```

Each instruction has a unique one-byte tag from 0 to 255. The account list comes before the semicolon and the encoded arguments follow it. `mut` requires a writable account. `signer` checks whether the account ID is among the signers. Use `mut signer` to require both.

## Match argument types

The dispatcher reads the tag and decodes arguments in declaration order. It rejects trailing bytes. Each handler takes `&Ctx` first, followed by one `Acc` per declared account and then the decoded arguments.

| Declaration | Wire encoding | Rust type |
|---|---|---|
| `u8`, `u16`, `u32`, `u64` | Unsigned little-endian integer | Corresponding unsigned integer |
| `bool` | One byte, 0 or 1 | `bool` |
| `id` | 32 bytes | `Id` |
| `bytes(N)` | One length byte and up to `N` bytes, `N` from 1 to 255 | `&[u8]` |
| `array(N)` | Exactly `N` bytes, `N` from 1 to 1,024 | `[u8; N]` |

## Map events and errors

An event name can occupy at most eight bytes. Its fields have fixed widths. Here `bumped` records the counter ID and new value. A custom error returns 100 plus its assigned number, so `NOT_OWNER = 0` yields exit code `100`.

See [Accounts and state](accounts.md) for the matching `init` and `bump` handlers and [Events and IDL](idl.md) to decode a receipt.
