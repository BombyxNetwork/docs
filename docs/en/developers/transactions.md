# Transaction lifecycle

```text
build → sign → simulate → submit → mempool → confirmed → final
```

| Stage | RPC | Result |
|---|---|---|
| Fee rate | `estimatefee` | `atoms_per_byte` |
| Simulate a call | `simulatecall` | `ok`, `gas_used`, `exit_code`, logs, changed accounts |
| Check a signed transaction | `testtx` | `ok`, `fee`, `size` or `error` |
| Submit | `sendrawtx` | txid, or error `-32001` with the reason in `data` |
| Status | `txstatus` | `mempool`, `confirmed`, `unknown` |
| Inclusion | `gettx` | `height`, `block`, `index`, `final` |
| Contract result | `getreceipts` | One receipt per call or deploy in the block |

`reel` and the SDK wallet run these steps for you. Method details are in [Node RPC](../reference/node-rpc.md).

## Signing

The txid is the hash of the transaction without signatures. Each signature commits to the `chain_id`, the whole transaction, every spent output and its own input position, so it cannot be replayed on another network or attached to a changed transaction.

## Confirmed and final

A ledger block arrives every 2 seconds. A transaction is `confirmed` once a block includes it and `final` once that block can no longer be reorganized: by committee vote, or at the latest 720 mining blocks later. Wait for `final` before acting on large amounts. `reel --final` does this.

If a block is reorganized away, its transactions return to the mempool and are checked again.

## A failed call is still confirmed

A call whose contract returns an error is included and pays its fee. `txstatus` reports `confirmed`; check the receipt:

```json
{ "tx": 1, "ok": false, "gas_used": 18211, "exit_code": 3, "error": "exit" }
```

| On failure | |
|---|---|
| State changes | Discarded |
| Fee | Gas used and the byte fee go to the miner; unused gas is refunded |
| `--deposit` | Refunded to the signer of the first funding input, in the same output as the gas refund |

`receipt.tx` equals `gettx.index`. Reel prints the error name from the IDL. See [Troubleshooting](troubleshooting.md#contract-errors) for codes.

## Mempool

| Rule | |
|---|---|
| Minimum fee | 1 atom per byte, plus `gas_limit × gas_price` for calls |
| Spending an output already spent in the mempool | Rejected; there is no fee replacement |
| Spending an unconfirmed output | Rejected; wait for confirmation |
| Expiry | None |
| Full mempool | Lowest fee rate is evicted first |

## After a timeout

Keep the signed hex and ask the node with both txid and hex:

```bash
curl -s https://rpc.devnet.bombyx.network -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"txstatus","params":["<txid>","<hex>"]}'
```

| Status | Action |
|---|---|
| `mempool`, `confirmed` | Wait |
| `missing` | Submit the same hex again; the txid does not change |
| `conflicted` | An input was spent elsewhere. Build a new transaction |

Do not sign a new transaction from the same inputs while the old one is in the mempool.

Reel records each transaction in `.reel/<network>/state.json` before submitting it. Rerunning the same command resumes it instead of paying twice; `reel send` and `reel call` start a new transaction only after the previous one is confirmed. See [Retry after an interruption](deployment.md#retry-after-an-interruption).
