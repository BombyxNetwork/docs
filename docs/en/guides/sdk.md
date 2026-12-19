# TypeScript and Python SDKs

Build applications that send payments, call contracts, and buy AI inference. Every class and function is listed in the [TypeScript SDK reference](../reference/sdk-typescript.md) and the [Python SDK reference](../reference/sdk-python.md).

## What the SDKs cover

| | TypeScript (`@bombyx/sdk`) | Python (`bombyx`) |
|---|---|---|
| Runtime | Node.js 20.19 or later, or a browser | Python 3.10 or later, standard library only |
| Node queries and live updates | `NodeRpc` | `NodeRpc` |
| Block explorer | `Explorer` | `Explorer` |
| Payments and contract calls through your wallet | `Wallet` | `Wallet` |
| AI batches | `BatchClient` | `BatchClient`, `openai_client` |
| Addresses, transactions, contract encoding | `address`, `tx`, `contract`, `codec`, `auth`, `verify` | `address`, `tx`, `contract`, `auth`, `verify` |

For a browser app, start with [Explorer](../reference/explorer-api.md) to read indexed blocks, addresses, orders and contracts. Use [NodeRpc](../reference/node-rpc.md) for direct reads and subscriptions, [Wallet](../reference/wallet-api.md) to check a balance and request signatures, or [BatchClient](../developers/inference.md) to list models and collect inference results. Run authenticated clients in a local script or on a trusted server.

Amounts are always whole numbers of atoms (`bigint` in TypeScript, `int` in Python), never floating point. 1 BOMX = 100,000,000 atoms. `formatBomx` and `format_bomx` turn atoms into BOMX text.

### Your keys stay in the wallet

The `Wallet` client requests signatures from the [local wallet service](wallet.md#open-a-local-wallet-in-a-browser). The browser extension uses the separate `@bombyx/sdk/signing` entry inside the extension. Before confirming a payment, the SDK decodes the signed transaction and checks the recipient, amount, change and fee. A mismatch raises `BombyxError`. Use `maxFee` in TypeScript or `max_fee` in Python to cap the fee.

## Install

Follow the [TypeScript](../developers/typescript.md) or [Python](../developers/python.md) instructions to install from npm or PyPI and read your first block. For Rust applications that sign with their own keys, use the [Rust SDK](../developers/rust.md). Node.js helpers for reading files such as the RPC cookie are in `@bombyx/sdk/node`.

For Python’s optional OpenAI integration, install the `openai` extra in your virtual environment.

```bash
python -m pip install 'bombyx[openai]'
```

## Send a payment

[Connect to your wallet](../reference/wallet-api.md#connect) and unlock it. Set `WALLET_URL` privately to its full session link and `RECIPIENT` to the destination address. Choose one example. Each run sends 1.5 BOMX with a fee cap of 100,000 atoms.

```ts
import { Wallet } from "@bombyx/sdk";

const { WALLET_URL, RECIPIENT } = process.env;
if (!WALLET_URL || !RECIPIENT) throw new Error("Set WALLET_URL and RECIPIENT");
const w = Wallet.fromUrl(WALLET_URL);
const { txid } = await w.send({ to: RECIPIENT, amount: 150_000_000n }, { maxFee: 100_000n });
console.log(txid);
```

```python
import os
import bombyx as b

w = b.Wallet.from_url(os.environ["WALLET_URL"])
r = w.send(os.environ["RECIPIENT"], 150_000_000, max_fee=100_000)
print(r.txid)
```

### Contracts

`callContract` and `deploy` (`call_contract` and `deploy` in Python) work the same way. Pass `fromIndex` / `from_index` to sign from one wallet address and keep the change there. Use this when a contract recognizes a fixed address, such as a token's mint authority.

To generate typed helpers for a contract, run `bombyxd contract gen`; see the [contract quickstart](contract-quickstart.md#generate-client-code).

## Run AI batches

Start the [customer bridge](ai-service-customer.md) and save a [batch input](ai-service-customer.md#run-a-batch) as `requests.jsonl`. Set `BOMBYX_API_KEY` in your environment. Each example submits a batch with a spending cap of 5 BOMX. Choose one language and a unique key per job.

```ts
import { readFile } from "node:fs/promises";
import { BatchClient } from "@bombyx/sdk";

const apiKey = process.env.BOMBYX_API_KEY;
if (!apiKey) throw new Error("Set BOMBYX_API_KEY");
const c = new BatchClient({ url: "http://127.0.0.1:8090", apiKey });
const file = await c.uploadFile(await readFile("requests.jsonl"));
const created = await c.createBatch({
  inputFileId: file.id, maxPrice: 500_000_000n, idempotencyKey: "run-42"
});
const batch = await c.waitBatch(created.id);
const { output, errors } = await c.results(batch);
console.log(output, errors);
```

```python
import os
import bombyx as b

c = b.BatchClient("http://127.0.0.1:8090", api_key=os.environ["BOMBYX_API_KEY"])
f = c.upload_file("requests.jsonl")
created = c.create_batch(f["id"], max_price_atoms=500_000_000, idempotency_key="run-42")
batch = c.wait_batch(created["id"])
output, errors = c.results(batch)
print(output, errors)
```

- Use the bridge address without `/v1`.
- To retry creation, reuse the same file ID, settings and idempotency key. Uploading the file again changes the request.
- With `--manual-accept`, review the result before waiting for completion. Pass the reviewed response to `acceptBatch(id, seen)` or `disputeBatch(id, seen)`. In Python use `accept_batch(id, seen)` or `dispute_batch(id, seen)`. Both clients obtain `seen` with `review(id)`.
- `b.openai_client(url, api_key=…)` returns a configured `openai.OpenAI` client.

## Query a node

Use your [local node](../reference/node-rpc.md#start-your-own-node) and run from the directory containing `node.cookie`. These subscriptions wait for new blocks. Press Ctrl-C to stop.

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18911/", "node.cookie");
console.log((await rpc.getInfo()).height);
const ws = await rpc.socket();
for await (const tip of await ws.subscribeTips()) console.log(tip.height);
```

```python
import bombyx as b

rpc = b.NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
print(rpc.getinfo()["height"])
for ev in rpc.subscribe("newtip"):
    print(ev["height"])
```

Use a WebSocket implementation that supports authorization headers. If the runtime has no suitable global `WebSocket`, pass a connection factory to `rpc.socket({ connect })`. Keep credentials off web pages. Use a same-origin proxy for browser clients.

## Examples

[Client examples](../developers/examples.md) links to the token app, batch labeling workflow and SDK scripts. The token and labeling examples include a `run-devnet.sh` script that starts a local network, runs the example and stops the services.

## Troubleshooting

| Problem | Fix |
|---|---|
| `BombyxError` with `mismatch` or `fee` | The wallet's summary did not match the signed transaction, or the fee was above your cap. Nothing was sent |
| Wallet returns 401 or 423 | The session token changed after a restart, or the wallet is locked |
| Bridge returns 409 | You reused an idempotency key with a different request, or a result changed before you accepted it |
| `@bombyx/sdk` cannot be found | Run `npm install @bombyx/sdk` in your application directory |
