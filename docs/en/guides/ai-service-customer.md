# AI service customers

Pay for batch AI inference with BOMX through an OpenAI-compatible API on your own computer.

## How it works

You run `bombyx-client`, a local bridge. Your code talks to it exactly as it would talk to the OpenAI Batch API: upload a JSONL file, create a batch, and download the results. Behind the scenes the bridge:

1. Opens an order with a provider. Your budget is locked on-chain in escrow, and the provider locks a bond.
2. Splits your batch into micro-batches and sends them through the provider's gateway.
3. Checks every result: it must be signed by the gateway named in the order, and the bridge recalculates the cost from the input and output it received.
4. Pays only the measured cost of each accepted micro-batch. Unused budget comes back to you when the order closes.

The bridge never relies on prices or token counts reported by the gateway. If a provider delivers something you did not accept, you can dispute it, and the arbitrator named in the order decides.

## What you need

- A [PoUW node synced with the public devnet](node-operations.md#connect-to-the-public-devnet). Use its host port `--rpc 127.0.0.1:18911` and mounted cookie `--rpc-cookie "$HOME/.bombyx/devnet-pouw/node.cookie"`.
- The [public gateway](public-devnet.md) at `gateway.devnet.bombyx.network:18470`.
- One address with enough BOMX to cover the order budget. The bridge spends only from the address selected by `--key wallet.json:<index>`. A previous `wallet send` may have emptied address 0 because it sends change to a new address.

Before starting the bridge, run `wallet balance` in the directory containing `wallet.json`. Use an [installed](install.md) `bombyxd` to check each address. Replace `0` in `wallet.json:0` below with a funded index, or transfer enough BOMX to the selected address first.

```bash
bombyxd wallet balance --file wallet.json --rpc 127.0.0.1:18911 \
  --rpc-cookie "$HOME/.bombyx/devnet-pouw/node.cookie"
```

Build `bombyx-client` natively with Cargo from the [bombyx repository](https://github.com/BombyxNetwork/bombyx). This client connects directly to the Docker node with `--network bombyx-devnet-pouw`. If you already cloned bombyx, start in its `chain/` directory and skip the first two commands.

```bash
git clone https://github.com/BombyxNetwork/bombyx.git
cd bombyx/chain
cargo build --release -p bombyx-client
export PATH="$PWD/target/release:$PATH"
```

## Create an API key

Your code authenticates to the bridge with a local API key:

```bash
bombyx-client keys create --data client.d --label console
```

```
bx-…
```

The key is shown only once; the bridge stores only its hash. List or revoke keys with `keys list` and `keys revoke --label <label>`. Changes take effect while the bridge is running.

## Start the bridge

Run this command in the directory containing `wallet.json`. Use the same path for `client.d` as when you created the API key. Check the wallet file, provider, arbitrator and spending limits before starting.

```bash
bombyx-client serve --network bombyx-devnet-pouw --data client.d --key wallet.json:0 \
  --rpc 127.0.0.1:18911 --rpc-cookie "$HOME/.bombyx/devnet-pouw/node.cookie" \
  --gateway gateway.devnet.bombyx.network:18470 \
  --provider dbx1qun6sft3npfpl4gd0zxdslm7qd53y4k7dc0dvwq2nlv6vng039wvs9pv7j4 \
  --arbitrator dbx1qmnpdw9cn945a20uwx02jaard73kqx3t8auyg4wxtmxshxd3szaysqjqm9d \
  --bond 2 --deposit 1 --max-penalty 1 --min-budget 8 --max-batch-price 6
```

```
[client] gateway a65f7bb4fc299ae76f8d4c492b1f4d49b6d9bd019958f1f1345b1076afac134d models ["qwen3-1.7b"]
[client] listening on http://127.0.0.1:8090/v1
```

The amounts are in BOMX and become the terms of every new order:

| Option | Meaning |
|---|---|
| `--bond` | Bond the provider must lock. It can be paid to you if the arbitrator rules against the provider |
| `--max-penalty` | The most the arbitrator can award you from the bond. At most `--bond` |
| `--deposit` | Your deposit when you open a dispute. You lose it if the arbitrator rules for the provider |
| `--min-budget` | Smallest budget for a new order. Unspent budget carries over to later batches on the same order |
| `--max-batch-price` | The most a single batch may cost. A batch quoted above this is refused before anything is signed |

Other options:

| Option | Default | Meaning |
|---|---|---|
| `--key wallet.json:<index>` | — | The bridge spends only from this address. `wallet send` sends change to a new address and can empty address 0. Use `wallet balance` to pick a funded index or fund the selected address first |
| `--listen <address>` | `127.0.0.1:8090` | Where the bridge listens. Loopback only |
| `--wallet <ip:port>` and `--wallet-token-file <file>` | — | Sign with the [local web wallet](cli-wallet.md#local-web-wallet) instead of `--key`. Your key never enters the bridge, and signatures above the limit you set wait for your approval in the wallet |
| `--manual-accept` | Off | Review each result before paying. See [Review results before paying](#review-results-before-paying) |
| `--deliver-in <blocks>` | `120` | Deadline for each micro-batch, in blocks from now. Keep it above 90 |
| `--challenge-blocks`, `--review-blocks`, `--arb-blocks` | `720`, `360`, `720` | Time windows for closing, reviewing, and arbitration |
| `--explorer <ip:port>` | — | Block explorer index, used to show final amounts of closed orders |

Keep the `client.d/evidence/` directory. It holds the signed records you need if you ever dispute a result.

## Connect the console

Open the [AI console](https://console.devnet.bombyx.network), set the bridge URL to `http://127.0.0.1:8090` and enter the local `bx-` API key. Allow local network access if prompted. Upload the JSONL file below, check the quote, then create the batch. The console keeps the settings in the current tab’s session. The bridge accepts browser requests from the public console by default; to use another console, start it with `--allow-origin <origin>`.

### Self-hosted gateway

Replace the gateway address, provider and arbitrator with those for your gateway. Match `--network` to your node and use a model listed by that gateway.

## Run a batch

Each line of the input file is one request:

```json
{"custom_id":"q1","method":"POST","url":"/v1/chat/completions","body":{"model":"qwen3-1.7b","messages":[{"role":"user","content":"hello"}],"max_tokens":4}}
```

`custom_id` must be unique, and all lines must use the same model. The [pricing reference](../specs/service-pricing.md) lists the accepted fields.

### With the OpenAI Python package

```python
import time
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:8090/v1", api_key="bx-…")

with open("in.jsonl", "rb") as f:
    upload = client.files.create(file=f, purpose="batch")
batch = client.batches.create(input_file_id=upload.id, endpoint="/v1/chat/completions", completion_window="24h")
while batch.status not in ("completed", "failed", "cancelled", "expired"):
    time.sleep(1)
    batch = client.batches.retrieve(batch.id)
print(client.files.content(batch.output_file_id).text if batch.status == "completed" else batch.errors)
```

### With curl

```bash
BR=http://127.0.0.1:8090; AUTH="Authorization: Bearer bx-…"
FID=$(curl -sf -H "$AUTH" -F purpose=batch -F "file=@in.jsonl" $BR/v1/files | jq -r .id)
curl -sf -H "$AUTH" -H 'content-type: application/json' -d "{\"input_file_id\":\"$FID\"}" $BR/v1/quotes
BID=$(curl -sf -H "$AUTH" -H 'content-type: application/json' \
  -d "{\"input_file_id\":\"$FID\",\"endpoint\":\"/v1/chat/completions\",\"completion_window\":\"24h\"}" \
  $BR/v1/batches | jq -r .id)
curl -sf -H "$AUTH" $BR/v1/batches/$BID | jq '{status, request_counts, last_error: .bombyx.last_error}'
```

`/v1/quotes` shows the maximum price before you commit. When the batch is `completed`, download `output_file_id` from `/v1/files/<id>/content`.

A batch moves through the usual OpenAI states: `validating` while the order opens, then `in_progress`, then `completed` or `failed`. While the bridge retries, `bombyx.last_error` in `GET /v1/batches/{id}` shows the most recent error. If a batch fails, `errors.data[0].code` says why, for example `provider_timeout` or `disputed`. Results that were completed before a failure are still returned.

The [TypeScript](../developers/typescript.md) and [Python](../developers/python.md) SDKs offer the same workflow in TypeScript and Python.

### Retry safely

To retry a batch request without creating a duplicate, send the same `Idempotency-Key` header with the same body. The bridge returns the original batch.

### Per-batch options

Add a `metadata` object when creating a batch:

- `max_price`: a lower spending limit for this batch, in BOMX
- `plain_shares`: `"forbid"` asks the provider not to send plain shares from your batch to its mining pool, so the pool never sees any part of your request data. The default is `"allow"`.

### Attach on-chain data or source code

A request can ask the bridge to fetch chain data or files from a Git repository and append them to the prompt, with `bombyx_tools` in its `body`. The data is fetched once at upload, so the provider sees exactly what you were quoted for. See the [client API reference](../specs/client-api.md).

### Get structured answers

Set `response_format` to `{"type":"json_object"}`, or to `{"type":"json_schema","json_schema":{"name":…,"schema":{…}}}`, and the provider constrains decoding so the answer always parses.

To count or sum fetched rows, add `bombyx_select` next to `bombyx_tools`. The model only picks the matching rows; the bridge adds the count, totals and picked fields to each output line:

```json
"bombyx_select": {"tool": 0, "call": 0, "path": ["txs"], "sum": ["index"], "pick": ["height"]}
```

## Check costs

```bash
curl -sf -H "$AUTH" $BR/v1/billing
```

For each order you see:

| Field | Meaning |
|---|---|
| `budget` | Amount locked in escrow |
| `settled` | Amount already paid to the provider on-chain |
| `authorized_unsettled` | Amount you have approved but that has not been settled yet |
| `refundable` | Amount that comes back to you when the order closes |

All amounts are in atoms; 1 BOMX = 100,000,000 atoms. Each payment to a provider is split: 2% to miners, 1% to the development fund, and the rest to the provider.

## Review results before paying

Start the bridge with `--manual-accept` to approve each micro-batch yourself. When a result is ready, the batch waits for you:

```bash
curl -sf -H "$AUTH" $BR/v1/batches/$BID/review > review.json
curl -sf -H "$AUTH" $BR/v1/batches/$BID/review/content
```

The first call shows the cost and token counts; the second shows the result. To accept, send the review back:

```bash
curl -sf -H "$AUTH" -H 'content-type: application/json' -d @review.json $BR/v1/batches/$BID/accept
```

To reject, send it to `/dispute` instead. Sending back what you saw makes sure you pay exactly that amount: if anything changed in the meantime, the bridge answers 409 and you review again.

After a rejection, the bridge stops using the order. If the provider then delivers the rejected result on-chain, the bridge opens a dispute and pays your deposit. The arbitrator rules; see [Arbitrators](arbitrator.md).

## Close an order after success or failure

After a successful batch, the order stays open. The bridge reuses its remaining budget for later batches. If the provider misses a deadline or you dispute a result, the bridge stops using the order but leaves it open.

When you are done with the order, the same two steps apply in either case. Run `start-close`, then `finalize` after the challenge period. Find the `order` ID in `/v1/billing` and sign with the address that opened the order. Replace `0` in `/wallet.json:0` below with that address index.

```bash
read -r -p "Order ID: " ORDER
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie /data/node.cookie)
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
IMAGE=$(docker inspect --format '{{.Config.Image}}' bombyx-devnet)
docker run --rm -it --network none --user "$(id -u):$(id -g)" \
  -v "$PWD/wallet.json:/wallet.json:ro" -v "$HOME/.bombyx/devnet-pouw:/data" \
  --entrypoint "$NODE" "$IMAGE" order sign --key /wallet.json:0 \
  --order "$ORDER" --out /data/start.auth start --party customer &&
  docker exec bombyx-devnet "$NODE" order act "${RPC[@]}" --order "$ORDER" --wait start-close --auth /data/start.auth
```

Once `start-close` is confirmed, check the `deadline` on the `closing` line.

```bash
docker exec bombyx-devnet "$NODE" order show "${RPC[@]}" --order "$ORDER"
```

Run `order show` again. When `mining height` exceeds that deadline, the challenge period (`--challenge-blocks`) is over and you can run `finalize`. With the default 720 blocks, this takes about 4 hours on the public devnet.

```bash
docker exec bombyx-devnet "$NODE" order act "${RPC[@]}" --order "$ORDER" --wait finalize
```

Once `finalize` is confirmed, the unused budget returns to the address that opened the order. Run `wallet balance` again to verify the refund.

## Troubleshooting

| Problem | Fix |
|---|---|
| 401 | Missing or revoked API key |
| Creating a batch returns 400 about the price | The quote is above `--max-batch-price` or `metadata.max_price` |
| The batch stays in `validating` | First check `bombyx.last_error` in `GET /v1/batches/{id}`. If you see `insufficient spendable funds`, the `--key` address cannot cover the budget. Fund that address, then check that the provider is online and accepts your terms |
| `accept` returns 409 `review changed` | Fetch the review again and resend it |
| The batch fails with `provider_timeout` | The provider missed the deadline. [Close the order and recover the unused budget](#close-an-order-after-success-or-failure) |
| Warning `--deliver-in … leaves the provider no grace period` | Raise `--deliver-in` above 90 |
| `node is on network …, but --network is …` | The bridge and the node are on different networks |
