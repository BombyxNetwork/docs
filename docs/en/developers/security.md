# Security checklist

Callers choose every account and argument. Check each item before deploying, since programs cannot be upgraded.

| Check | How |
|---|---|
| The program owns each account it reads | Use `Account<T>`. With a raw `Acc`, call `acc.expect_owned(ctx)?` |
| A PDA is the one you expect | `#[account(address = ctx.pda(ctx.program_id(), seeds)?)]` |
| Related accounts match | `has_one = mint`, or `constraint = to.mint == from.mint` |
| The right key signed | `signed_by = owner`, against the owner stored in the account, not one passed as an argument |
| A program account is the program you expect | `#[account(address = KNOWN_ID)]` before `ctx.invoke` |
| Arithmetic cannot overflow | `checked_add`, `checked_sub`, `checked_mul` |
| Events come from your program | Clients check the event's `program` |
| Funds have a way out | An instruction that lets owners withdraw if the program must be replaced |
| A closed account cannot be replayed | Record closed state if the same ID can be created again |

Test each rejection in the [sandbox](testing.md): assert the exact error and that state did not change.
