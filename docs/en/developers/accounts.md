# Accounts and PDAs

All state lives in accounts. Only the account's owner program can change its data or take its BOMX. Any program can add BOMX to it.

Wallet balances are not accounts: BOMX in a wallet sits in unspent outputs (UTXOs). See [Outputs and accounts](../concepts/ledger.md).

| Field | Meaning |
|---|---|
| ID | 32 bytes |
| Owner | Program allowed to change it |
| Balance | BOMX, in atoms |
| Data | Up to 64 KiB |
| Executable | Whether it is a program |

A handler sees each account through one of three types:

| Type | Use for | Checked before the handler |
|---|---|---|
| [`Account<T>`](#accountt) | An account this program owns, holding a `#[state]` type `T` | Owner, length and type byte |
| [`Uninit<T>`](#uninitt) | An account this instruction creates | Nothing |
| [`Acc`](#acc) | Any other account, read as raw bytes | Nothing |

## `Account<T>`

```rust
#[derive(Accounts)]
pub struct Rename {
    #[account(mut, signed_by = owner)]
    pub note: Account<Note>,
}
```

Read and assign `T`'s fields directly. Changes are written back when the handler returns; mark the field `mut`, or the write fails the call.

```rust
let note = &mut accounts.note;
require!(!title.is_empty(), NoteError::EmptyTitle);
note.title = title;
```

| Method | Does |
|---|---|
| `id()` | The account ID |
| `balance()` | Balance in atoms |
| `save()` | Writes the data now. Call it before an [`invoke`](cross-program-calls.md) that reads this account |
| `close(to)` | Moves the whole balance to account `to` and deletes this one |
| `close_withdraw(&address)` | Pays the whole balance to a wallet address and deletes this one |
| `acc()` | The underlying [`Acc`](#acc) |

```rust
pub fn delete(_ctx: &Ctx, accounts: &mut Delete) -> Result {
    let owner = accounts.note.owner;
    accounts.note.close_withdraw(&owner)
}
```

A closed ID can be created again. Record a "closed" state elsewhere if your logic depends on it.

## `Uninit<T>`

```rust
#[derive(Accounts)]
pub struct Create {
    pub note: Uninit<Note>,
}
```

```rust
accounts.note.init(&[b"note", &owner, &tag], note)?;
```

`init(seeds, value)` creates the account at the [PDA](#program-derived-accounts) of `seeds`, sized `T::LEN`, and returns an `Account<T>`. The call fails if the caller passed a different ID or the account already exists. `init_sized(seeds, value, len)` reserves `len` ≥ `T::LEN` bytes for a `#[state(trailing)]` type.

## `Acc`

A handle to the account at a position. It checks nothing, so check before you read:

```rust
let tally = ctx.account(0)?.expect_owned(ctx)?.expect_writable()?;
tally.expect_id(&ctx.pda(ctx.program_id(), &[b"tally", &owner])?)?;
let value = tally.read_u64(0).checked_add(by).ok_or(Error::OVERFLOW)?;
tally.write_u64(0, value);
```

| Method | Does |
|---|---|
| `expect_owned(ctx)` | `WRONG_ACCOUNT` unless this program owns it |
| `expect_writable()` | `NOT_WRITABLE` unless the caller marked it writable |
| `expect_id(&id)` | `WRONG_ACCOUNT` unless its ID is `id` |
| `id()`, `owner()`, `balance()`, `len()` | ID, owner program, atoms, data length |
| `exists()`, `is_writable()`, `is_signer()`, `is_program()` | Flags |
| `read(off, &mut buf)`, `read_u8`, `read_u64`, `read_id` | Read data at a byte offset |
| `write(off, data)`, `write_u8`, `write_u64` | Write data at a byte offset |
| `resize(len)` | Change the data length. New bytes are zero |
| `create_pda(seeds, space)` | Create this program's PDA with `space` zero bytes |
| `transfer(to, atoms)` | Move BOMX to another account |
| `withdraw(&address, atoms)` | Pay BOMX to a wallet address |
| `close(to)`, `close_withdraw(&address)` | As on `Account<T>` |

Reading or writing out of range fails the call. Writing needs the account to be writable and owned by this program. With `#[derive(Accounts)]`, prefer [constraints](syntax.md#deriveaccounts) such as `address = …` to these manual checks.

## Program-derived accounts

A PDA's ID is derived from a program ID and up to 16 seeds of up to 32 bytes. It has no private key. Only its program can create it or sign for it. Clients derive the same ID. In `reel.toml`:

```toml
[accounts.note]
program = "reference"
seeds = ["text:note", "id:$signer", "text:todo"]
```

In the SDKs, use `pda(program, seeds)`. See [`ctx.pda`](ctx.md#pda).

## Storage deposit

An account must hold a minimum balance for its size: `(400 + data bytes) × 1,000` atoms. A 127-byte `Note` needs 0.00527 BOMX. The caller pays it in the call that creates the account:

```bash
reel call reference create owner='$signer' tag=text:todo title='text:Buy milk' public=true --deposit note:min:127
```

The deposit returns when the account is closed. There is no rent. See [Limits](limits.md#storage-deposit).

## Move BOMX in and out

A call deposits BOMX into one writable account, paid from the signer's outputs:

```bash
reel call vault deposit --deposit vault:1.5bomx
```

A program pays out with `withdraw` or `close_withdraw`: the address receives a new output it can spend right away. `transfer` moves BOMX between accounts. Never send a wallet transfer to an account ID: no key can spend it, and the account's balance does not change.
