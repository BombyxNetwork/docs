# Types

Every instruction argument, account field and event field has one of these types. They are encoded little-endian with no padding, so a client can build and read the bytes without the contract's code.

| Type | IDL | Size | Use it for | In `reel call` |
|---|---|---|---|---|
| `u8`, `u16`, `u32`, `u64` | same | 1, 2, 4, 8 | Amounts, counts, heights | `amount=1000` |
| `bool` | `bool` | 1 | Flags | `public=true` |
| `Id` | `id` | 32 | Addresses, accounts, programs | `owner=dev:1` |
| `Hash` | `array(48)` | 48 | SHA-384 digests | `digest=hex:…` |
| `[u8; N]` | `array(N)` | `N` | Fixed-size data, `N` ≤ 8,192 | `tag=text:todo` |
| `Bytes<N>` | `bytes(N)` | `1 + N` | Short text or data up to `N` bytes, `N` ≤ 255 | `title=text:Buy milk` |

There are no signed integers, floats or strings. Amounts are `u64` atoms: 1 BOMX = 100,000,000 atoms.

The examples on this page come from one contract, `notes`. Each note stores one field of every type:

```rust
#[state(tag = b'N')]
pub struct Note {
    pub owner: Id,
    pub tag: [u8; 4],
    pub title: Bytes<32>,
    pub digest: Hash,
    pub public: bool,
    pub created: u64,
}
```

`Note::LEN` is 127: the type byte `N`, then 32 + 4 + 33 + 48 + 1 + 8 bytes in field order.

## Integers

```rust
pub created: u64,
```

```rust
created: ctx.mining_height(),
```

- Arithmetic on values from callers must use `checked_add`, `checked_sub` and `checked_mul`. Plain `+` wraps in a release build.
- Return `Error::OVERFLOW` when a checked operation fails:

```rust
let sum = a.checked_add(b).ok_or(Error::OVERFLOW)?;
```

## `bool`

```rust
pub public: bool,
```

One byte, `0` or `1`. An account whose byte is anything else fails to load with `WRONG_ACCOUNT`.

## `Id`

```rust
pub fn create(ctx: &Ctx, accounts: &mut Create, owner: Id, tag: [u8; 4], title: Bytes<32>, public: bool) -> Result {
    ctx.require_signer(&owner)?;
```

32 bytes. One type covers every identity on the chain:

| An `Id` can be | Where it comes from |
|---|---|
| A wallet address | `ctx.signer(k)`, or an argument checked with `ctx.require_signer` |
| An account | `accounts.note.id()` |
| A program | `ctx.program_id()` |
| A PDA | `ctx.pda(program, seeds)` |

Clients show an address as text starting with `dbx1`. Inside a contract it is the raw 32 bytes. In `reel call`, an `id` argument takes an address, `dev:0` to `dev:9`, `$signer` (the payer), or an account alias or program name from `reel.toml`.

An `Id` argument proves nothing by itself: anyone can pass any 32 bytes. Check it with `ctx.require_signer(&owner)` or compare it with a stored field.

## `Hash`

```rust
digest: ctx.sha384(b"note", &title),
```

48 bytes: the output of `ctx.sha384` and the message type of `ctx.verify_mldsa`. Import it with `use bombyx_contract::Hash;`; it is not in the prelude. In the IDL it is `array(48)`.

## `[u8; N]`

```rust
accounts.note.init(&[b"note", &owner, &tag], note)?;
```

Exactly `N` bytes, `N` ≤ 8,192. Use it when the length never changes, such as the 4-byte `tag` above that becomes part of a PDA seed. A caller must send exactly `N` bytes; `reel call` rejects any other length before sending.

## `Bytes<N>`

```rust
pub fn rename(ctx: &Ctx, accounts: &mut Rename, title: Bytes<32>) -> Result {
    let note = &mut accounts.note;
    require!(!title.is_empty(), NoteError::EmptyTitle);
    note.title = title;
```

Up to `N` bytes, `N` ≤ 255.

| Where | Encoding |
|---|---|
| Argument or event | Length byte, then the bytes |
| Account field | Always `1 + N` bytes: length byte, bytes, then zeros |

`Bytes<N>` dereferences to `&[u8]`, so `title.len()`, `title.is_empty()` and `&title` work like a slice. `Bytes::new(b)` builds one and fails with `BAD_ARGUMENT` if `b` is longer than `N`. It holds bytes, not checked text: a caller can send any bytes, including invalid UTF-8.

## `Error` and `Result`

```rust
#[error_code]
pub enum NoteError {
    EmptyTitle,
    BadSignature,
}
```

```rust
require!(!title.is_empty(), NoteError::EmptyTitle);
```

`Result` is `Result<(), Error>`. A handler that returns `Err` fails the whole call: every change it made is undone. The exit code tells the caller why.

| Code | Meaning |
|---|---|
| 1–10 | Built-in errors such as `Error::MISSING_SIGNER` (2). See [Macros and types](syntax.md#error_code) |
| 100 + `n` | Variant `n` of your `#[error_code]` enum. `EmptyTitle` is 100 |

`require!(cond, err)` returns `err` when `cond` is false. Use `?` to pass an error up from a call such as `ctx.require_signer(&owner)?`.

## Next

- [`Ctx`](ctx.md): signers, heights, PDAs, hashes and return data.
- [Macros and types](syntax.md): `#[program]`, `#[derive(Accounts)]`, `#[state]`, `#[event]`.
