# Limits and fees

| Item | Limit |
|---|---|
| Program code | 512 KiB |
| Account data | 64 KiB |
| Accounts per call | 31 |
| Instruction data | 16 KiB |
| PDA seeds | 16, up to 32 bytes each |
| Cross-program call depth | 4 |
| PDA signers per cross-program call | 8 |
| Logs per call | 256, 16 KiB in total |
| Event data | 1,024 bytes |
| Return data | 1 KiB |
| Withdrawals per call | 64 |
| Linear memory per call | 4 MiB |
| Gas per block | 1,000,000,000 |
| Minimum gas price | 1 atom per gas |

## Fees

A call pays its whole fee up front, as described in [Fees](../concepts/keys-and-transactions.md#fees), and gets the unused gas back when it ends, even if it failed. `reel call` and the SDKs simulate first and set the gas limit for you. See [Fees and gas](fees.md) for what uses gas and measured costs.

## Storage deposit

```text
(400 + data bytes) × 1,000 atoms
```

| Account | Deposit |
|---|---|
| Empty | 0.004 BOMX |
| 40-byte counter | 0.0044 BOMX |
| 64 KiB | about 0.66 BOMX |
| 512 KiB program | about 5.25 BOMX |

One BOMX is 100,000,000 atoms. The deposit returns when the account is closed.
