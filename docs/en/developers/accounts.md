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

## Program-derived accounts

A PDA's ID is derived from a program ID and up to 16 seeds of up to 32 bytes. It has no private key. Only its program can create it or sign for it.

The counter derives one account per owner:

```rust
accounts.counter.init(&[b"counter", &owner], Counter { owner, value: 0 })?;
```

Clients derive the same ID. In `reel.toml`:

```toml
[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

In the SDKs, use `pda(program, seeds)`.

## Storage deposit

An account must hold a minimum balance for its size; see [Storage deposit](limits.md#storage-deposit) for the formula. The 40-byte counter needs 0.0044 BOMX. The caller pays it in the same call that creates the account:

```bash
reel call counter init owner='$signer' --deposit counter:min:40
```

The deposit returns when the account is closed. There is no rent.

## Move BOMX in and out

A call deposits BOMX into one writable account, paid from the signer's outputs:

```bash
reel call vault deposit --deposit vault:1.5bomx
```

A program pays BOMX out to an address with `withdraw`. The address receives a new output it can spend right away:

```rust
vault.withdraw(&owner, amount)?;
```

`transfer` moves BOMX between accounts. Never send a wallet transfer to an account ID: no key can spend it, and the account's balance does not change.

## Read untrusted accounts safely

Clients choose which accounts to pass. `Account<T>` fails with `WRONG_ACCOUNT` unless this program owns the account and its data is a `T`. Add constraints for the rest:

```rust
#[derive(Accounts)]
pub struct Bump {
    #[account(mut, address = ctx.pda(ctx.program_id(), &[b"counter", &owner.id()])?)]
    pub counter: Account<Counter>,
    pub owner: Acc,
}
```

With a raw `Acc`, check it yourself:

```rust
acc.expect_owned(ctx)?;
acc.expect_id(&ctx.pda(ctx.program_id(), &[b"counter", &owner])?)?;
```

## Close an account

```rust
counter.close(destination)?;
counter.close_withdraw(&owner)?;
```

`close` moves the balance to another account; `close_withdraw` pays it to an address.

A closed ID can be created again. Record a "closed" state elsewhere if your logic depends on it.
