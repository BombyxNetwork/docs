# Troubleshooting

## Reel messages

| Message | Fix |
|---|---|
| `cargo build failed (target installed? …)` | `rustup target add wasm32v1-none` |
| `rpc request: … Connection refused` | Start `reel node`, or check `--rpc` |
| `rpc HTTP 401` | No `reel node` cookie for that port. Start the node with `reel node` |
| `RPC chain_id does not match …` | `chain` in `reel.toml` does not match the node: `devnet` locally, `devnet-pouw` on the public devnet |
| `Network identity changed …` | See [below](#network-identity-changed) |
| `Simulation failed with NAME (exit code n)` | The contract rejected the call; see [contract errors](#contract-errors). Nothing was sent |
| `On-chain execution failed: …` | The call was included and failed. Its fee is spent; see [failed calls](transactions.md#a-failed-call-is-still-confirmed) |
| `insufficient spendable funds: have …, need …` | Fund the payer. New coins can be spent once confirmed |
| `Account … not found. Check the ID and network.` | Wrong ID, or the account was created on another network |
| `Unknown program "name"` | Deploy it, or add it to [`[programs]`](../guides/reel.md) |
| `this ID belongs to a program …` | Program and account IDs cannot receive BOMX. Use `--deposit` on a call |
| `Confirmation timeout. Rerun the same command to continue.` | Rerun it. Reel resumes the recorded transaction |
| `Step … input changed` | The arguments differ from the recorded step. Check its txid, then use `--restart <step>` |

With `--json`, errors are printed as `{"error": "…"}` on stdout.

## Network identity changed

`reel node` without `--data` starts a new chain each time, so records in `.reel/local/` point to transactions that no longer exist. Forget them:

```bash
reel --network local --reset
```

Use `reel node --data .chain` to keep the chain between runs.

## Contract errors

| Code | Name | Usual cause |
|---|---|---|
| 1 | `BAD_INSTRUCTION` | Unknown instruction, bad data or too few accounts |
| 2 | `MISSING_SIGNER` | A required signer did not sign |
| 3 | `WRONG_ACCOUNT` | Account not owned by the program, wrong ID or wrong type |
| 4 | `ALREADY_INITIALIZED` | The account already exists |
| 5 | `INSUFFICIENT` | Not enough balance or tokens |
| 6 | `OVERFLOW` | Arithmetic overflow |
| 7 | `NOT_WRITABLE` | Account not passed as writable |
| 8 | `BAD_TIMING` | Too early or too late |
| 9 | `BAD_ARGUMENT` | Invalid argument |
| 10 | `BUFFER_FULL` | Output or event data too large |
| 100+ | Your [`#[error_code]`](syntax.md#error_code) | Named in the IDL |
| −1 | | The contract panicked |

The receipt's `error` field names the failure:

| `error` | Meaning |
|---|---|
| `exit` | The contract returned an error code |
| `abort` | The contract panicked |
| `out_of_fuel` | Raise the fuel limit |
| `below_min_balance: i` | Account `i` holds less than its [storage deposit](limits.md#storage-deposit) |
| `access: …` | Wrote an account it does not own or that is not writable |
| `limit: …` | Exceeded a [limit](limits.md) |
| `reentrancy` | A cross-program call re-entered a program already on the stack |
| `trap: …`, `bad_module: …`, `bad_call: …` | The module or call is invalid |

## Node and gateway errors

| Error | Meaning |
|---|---|
| RPC `-32001 transaction rejected` | `data` gives the reason, e.g. a spent input or a low fee |
| RPC `-32602` | Invalid parameters |
| RPC `-32004` | Subscriptions need WebSocket; the public RPC has none |
| HTTP 429 `Request limit reached` | Public RPC limit; see [rate limits](../guides/public-devnet.md) |
| HTTP 413 `Request too large` | Body over the public limit |

All codes are in [Node RPC](../reference/node-rpc.md).

## SDK errors

| TypeScript | Python | Raised for |
|---|---|---|
| `RpcError` | `RpcError` | JSON-RPC error; `code` and `data` as above |
| `HttpError` | `ApiError` | HTTP status from a node, gateway or explorer |
| `BombyxError` | `BombyxError` | Invalid address, amount or argument, or a wallet response that differs from the request |
