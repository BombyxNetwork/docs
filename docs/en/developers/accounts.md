# Accounts and state

Give each user a counter with a predictable address. The program owns the account, and the user ID stored inside determines who can increment it.

## Derive the address

In the [counter project](../guides/contract-quickstart.md), `reel.toml` defines an alias for a program-derived address (PDA). The program ID and the ordered seed bytes determine the address.

```toml
[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

`text:counter` supplies the literal bytes of `counter`. `id:$signer` supplies the payer’s 32-byte ID. In the default deployment the payer is also the counter owner. Selecting another payer changes the derived address.

## Allocate storage

The `init` handler uses the same seeds with the supplied owner ID. It reserves bytes 0–31 for this ID and 32–39 for the unsigned counter. The caller supplies the storage deposit.

```rust
pub const COUNTER_LEN: usize = 32 + 8;
const OWNER: usize = 0;
const VALUE: usize = 32;

fn init(_ctx: &Ctx, counter: Acc, owner: Id) -> Result {
    counter.create_pda(&[b"counter", &owner], COUNTER_LEN)?;
    counter.write(OWNER, &owner);
    Ok(())
}
```

## Authorize a write

`bump` receives a writable account under the [instruction declaration](syntax.md). It checks the owning program and data length before reading the stored owner. The owner must have signed the call.

```rust
fn bump(ctx: &Ctx, counter: Acc, by: u64) -> Result {
    counter.expect_owned(ctx)?;
    require!(counter.len() == COUNTER_LEN, Error::WRONG_ACCOUNT);
    require!(ctx.is_signer(&counter.read_id(OWNER)), NOT_OWNER);
    let value = counter.read_u64(VALUE).checked_add(by).ok_or(Error::OVERFLOW)?;
    counter.write_u64(VALUE, value);
    events::bumped(ctx, &counter.id(), value)
}
```

An overflow returns `Error::OVERFLOW` before the write. A successful call emits the updated value. Run `reel show '$counter'` in the project after [deployment](deployment.md) to inspect the account. Use [sandbox tests](testing.md) to check that a rejected call leaves the value unchanged.
