# Cross-program calls

A program calls another program with `ctx.invoke`. This is how the standard escrow moves BRC-1 tokens:

```rust
#[derive(Accounts)]
pub struct Take {
    #[account(mut)]
    pub offer: Account<Offer>,
    #[account(address = offer.program)]
    pub token_program: Acc,
    #[account(mut)]
    pub holder: Acc,
    #[account(mut)]
    pub taker_dst: Acc,
}

fn brc1_transfer(ctx: &Ctx, token: Acc, from: Acc, to: Acc, amount: u64, signer: &[&[u8]]) -> Result {
    let mut buf = [0u8; 9];
    let mut w = Writer::new(&mut buf);
    w.u8(3)?.u64(amount)?;
    ctx.invoke(token, &[(from, true), (to, true)], w.finish(), &[signer])
}
```

```rust
ctx.invoke(program, accounts, data, pda_signers)
```

| Argument | Meaning |
|---|---|
| `program` | The callee. It must be one of the call's accounts |
| `accounts` | Accounts passed on, each with `true` for writable |
| `data` | Instruction data for the callee |
| `pda_signers` | Seed groups. Each makes one of the caller's PDAs a signer |

## Signing as a PDA

The escrow's token holder is owned by an offer PDA. To move tokens out, the escrow signs for the offer with its seeds:

```rust
let seeds: &[&[u8]] = &[b"offer", &offer.maker, &offer.tag];
brc1_transfer(ctx, token_program, holder, dst, amount, seeds)?;
```

## Rules

- The callee sees only the accounts you pass. It cannot get write access the caller did not have.
- Calls nest up to four levels. A program cannot appear twice in the stack, so reentrancy is impossible.
- If the callee fails, the whole transaction fails. There is no catch.
- Read the callee's return data with `ctx.return_data(&mut buf)`.
- Check the callee's program ID before calling it, as `address = offer.program` does. A caller can pass any program.
- Call `account.save()` before the callee reads an `Account<T>` you changed. Changes are otherwise saved when your handler returns.

See the [escrow source](https://github.com/BombyxNetwork/bombyx/blob/v0.5.0/chain/contracts/standards/escrow/src/lib.rs) and the [cross-program call tutorial](../tutorials/04-cross-program-calls.md).
