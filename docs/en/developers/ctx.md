# `Ctx`

Every handler receives `ctx: &Ctx`. It is the contract's view of the call: who signed, which block it is in, and the chain's built-in functions.

```rust
pub fn whoami(ctx: &Ctx) -> Result {
    require!(ctx.signer_count() > 0, Error::MISSING_SIGNER);
    ctx.set_return(&ctx.signer(0));
    Ok(())
}
```

| Method | Returns |
|---|---|
| [`program_id()`](#program_id) | This program's `Id` |
| [`is_signer(&id)`, `require_signer(&id)`](#signers) | Whether `id` signed |
| [`signer_count()`, `signer(k)`](#signers) | The signers, sorted |
| [`height()`, `mining_height()`, `time()`](#block) | The current block |
| [`pda(&program, seeds)`](#pda) | A program-derived address |
| [`sha384(domain, data)`](#sha384) | A 48-byte `Hash` |
| [`verify_mldsa(&pk, &msg, &sig)`](#verify_mldsa) | Whether an ML-DSA-87 signature is valid |
| [`set_return(data)`, `return_data(&mut buf)`](#return-data) | Data passed back to the caller |
| [`emit(topic, parts)`, `log(msg)`](#events-and-logs) | Events and logs |
| [`invoke(...)`](cross-program-calls.md) | A call into another program |
| [`account_count()`, `account(i)`](#raw-accounts) | Accounts by position, without `#[derive(Accounts)]` |

## `program_id`

```rust
let id = ctx.pda(ctx.program_id(), &[b"note", &owner, &tag])?;
```

The ID this program was deployed at. Use it to derive the program's own PDAs.

## Signers

```rust
ctx.require_signer(&owner)?;
```

A signer is a wallet address that funded the transaction, or a PDA that a calling program proved with `invoke`. `require_signer` returns `MISSING_SIGNER` if `id` did not sign; `is_signer` returns a `bool`.

Check the owner stored in an account, not one taken from an argument. With `#[derive(Accounts)]` the check is one attribute:

```rust
#[derive(Accounts)]
pub struct Rename {
    #[account(mut, signed_by = owner)]
    pub note: Account<Note>,
}
```

`signer_count()` and `signer(k)` list every signer, sorted by bytes with duplicates removed. `signer(k)` aborts the call if `k` is out of range, so check `signer_count()` first.

## Block

```rust
pub fn clock(ctx: &Ctx) -> Result {
    let mut buf = [0u8; 24];
    let mut w = Writer::new(&mut buf);
    w.u64(ctx.height())?.u64(ctx.mining_height())?.u64(ctx.time())?;
    ctx.set_return(w.finish());
    Ok(())
}
```

| Method | Value | Changes |
|---|---|---|
| `height()` | Ledger height | Every ledger block, about every 2 seconds |
| `mining_height()` | Height of the last mined block in the ledger | About every 120 seconds |
| `time()` | Block timestamp, in seconds | Every ledger block |

Use `mining_height()` for deadlines and lockups. It is the clock the chain itself uses for issuance, reward maturity and AI order deadlines. `time()` is set by the block producer and only loosely checked; do not use it where minutes matter. See [Blocks and finality](../concepts/finality.md).

## `pda`

```rust
pub fn find(ctx: &Ctx, owner: Id, tag: [u8; 4]) -> Result {
    let id = ctx.pda(ctx.program_id(), &[b"note", &owner, &tag])?;
    ctx.set_return(&id);
    Ok(())
}
```

A PDA (program-derived address) is an account ID computed from a program ID and a list of seeds. Only that program can create it or sign for it, and anyone can compute it again from the same seeds.

- At most 16 seeds of at most 32 bytes each. More returns `BAD_ARGUMENT`.
- `Uninit::init(seeds, value)` creates the account at the PDA of these seeds, so the seeds also decide which ID the caller must pass:

```rust
accounts.note.init(&[b"note", &owner, &tag], note)?;
```

Clients compute the same ID: `reel.toml` aliases with `seeds = ["text:note", "id:$signer", "text:todo"]`, or `pda_of` in [tests](testing.md).

## `sha384`

```rust
digest: ctx.sha384(b"note", &title),
```

SHA-384 with a domain: `H(CONTRACT_HASH, len(domain) ‖ domain ‖ data)`. The domain, at most 64 bytes, keeps hashes made for different purposes from colliding. It is not plain SHA-384 of `data`, so compute the same construction off-chain to compare.

## `verify_mldsa`

```text
verify_mldsa(&self, pk: &[u8; 2592], msg: &Hash, sig: &[u8; 4627]) -> bool
```

Checks an ML-DSA-87 signature over `H(CONTRACT_SIG, program ID ‖ msg)`. The program ID is part of the signed message, so a signature made for one program, or for a transaction, is never accepted by another. Store the public key in an account. The signature is larger than any `#[program]` argument (1,024 bytes), so verify it in a program written with [`entrypoint!`](encoding.md#without-program), which reads it with `Reader::array::<4627>()`.

## Return data

```rust
pub fn digest(ctx: &Ctx, accounts: &mut Read) -> Result {
    ctx.set_return(&accounts.note.digest);
    Ok(())
}
```

`set_return` passes up to 1,024 bytes back to the caller. A client reads it from the call result; a calling program reads it with `return_data` right after `invoke`. A read-only query is often an instruction that only sets return data, previewed with `reel simulate`.

## Events and logs

```rust
emit!(ctx, CreatedEvent { note: accounts.note.id(), owner })
```

Use the `emit!` macro with an `#[event]` struct rather than calling `ctx.emit` directly: the macro encodes the fields and puts the event in the IDL, so clients decode it by name. `ctx.log(msg)` writes free-form bytes for debugging. Logs are in the receipt but are not part of consensus; clients must not rely on their format.

## Raw accounts

`ctx.account(i)` returns the `i`-th account as an `Acc`, or `BAD_INSTRUCTION` if the caller passed fewer. `#[derive(Accounts)]` does this for you and runs the checks; use the raw form only with the lower-level `instructions!` macro. See [Accounts](accounts.md).
