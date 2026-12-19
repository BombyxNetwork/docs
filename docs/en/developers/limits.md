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
| Fuel per block | 1,000,000,000 |
| Minimum fuel price | 1 atom per fuel |

## Fees

A call pays fuel limit × fuel price up front. Unused fuel is not refunded. `reel call` and the SDKs simulate first and set the limit for you. A failed call still pays its fee.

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
