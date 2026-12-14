# TypeScript and Python SDKs

Build applications that send payments, call contracts, and buy AI inference. Every class and function is listed in the [TypeScript SDK reference](../reference/sdk-typescript.md) and the [Python SDK reference](../reference/sdk-python.md).

## What the SDKs cover

| | TypeScript (`@bombyx/sdk`) | Python (`bombyx`) |
|---|---|---|
| Runtime | Node 20 or later, or a browser | Python 3.10 or later, standard library only |
| Node queries and live updates | `NodeRpc` | `NodeRpc` |
| Block explorer | `Explorer` | `Explorer` |
| Payments and contract calls through your wallet | `Wallet` | `Wallet` |
| AI batches | `BatchClient` | `BatchClient`, `openai_client` |
| Addresses, transactions, contract encoding | `address`, `tx`, `contract`, `codec`, `auth`, `verify` | `address`, `tx`, `contract`, `auth`, `verify` |

Amounts are always whole numbers of atoms (`bigint` in TypeScript, `int` in Python), never floating point. 1 BOMX = 100,000,000 atoms. `formatBomx` and `format_bomx` turn atoms into BOMX text.

### Your keys stay in the wallet

The standard client modules keep private keys in the wallet. The browser extension uses the separate `@bombyx/sdk/signing` entry inside its wallet context. The standard clients ask the [browser wallet](wallet.md#browser-wallet) to sign. Before approving, the SDK decodes the signed transaction itself and checks the recipient, amount, change, and fee against what the wallet reported. If anything differs, it refuses and raises `BombyxError`. Set `maxFee` / `max_fee` to cap fees in automated code.

## Install

The SDKs are installed from the repository.

TypeScript:

```bash
cd sdk/ts && npm ci && npm run build
```

Then add it to your project's `package.json`:

```json
{ "dependencies": { "@bombyx/sdk": "file:<path to bombyx>/sdk/ts" } }
```

Helpers that read files, such as a node cookie, are in `@bombyx/sdk/node`.

Python:

```bash
pip install -e sdk/python
pip install -e 'sdk/python[openai]'     # also installs the openai package
```

## Send a payment

Start the wallet with `bombyxd wallet serve`. Set `WALLET_URL` to the link it prints and `RECIPIENT` to your recipient’s address. A local run produced the address `dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2`.

```ts
import { Wallet } from "@bombyx/sdk";

const { WALLET_URL, RECIPIENT } = process.env;
if (!WALLET_URL || !RECIPIENT) throw new Error("Set WALLET_URL and RECIPIENT");
const w = Wallet.fromUrl(WALLET_URL);
const { txid } = await w.send({ to: RECIPIENT, amount: 150_000_000n }, { maxFee: 100_000n });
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

Start the customer bridge and create an API key as in [AI service customers](ai-service-customer.md).

```ts
import { BatchClient } from "@bombyx/sdk";

const c = new BatchClient({ url: "http://127.0.0.1:8090", apiKey: "bx-…" });
const file = await c.uploadFile(jsonl);
const created = await c.createBatch({ inputFileId: file.id, idempotencyKey: "run-42" });
const batch = await c.waitBatch(created.id);
const { output, errors } = await c.results(batch);
```

```python
c = b.BatchClient("http://127.0.0.1:8090", api_key="bx-…")
f = c.upload_file("requests.jsonl")
batch = c.wait_batch(c.create_batch(f["id"], max_price_atoms=500_000_000, idempotency_key="run-42")["id"])
output, errors = c.results(batch)
```

- Use the bridge address without `/v1`.
- `idempotencyKey` makes retries safe: the same key with the same request returns the original batch.
- If the bridge runs with `--manual-accept`, review and accept each result with `c.acceptBatch(id, await c.review(id))`, or `disputeBatch`. In Python: `c.accept_batch(id, c.review(id))`.
- `b.openai_client(url, api_key=…)` returns a configured `openai.OpenAI` client.

## Query a node

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18911/", "node.cookie");
console.log((await rpc.getInfo()).height);
const ws = await rpc.socket();
for await (const tip of await ws.subscribeTips()) console.log(tip.height);
```

```python
rpc = b.NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
print(rpc.getinfo()["height"])
for ev in rpc.subscribe("newtip"):
    print(ev["height"])
```

Never expose node RPC to a web page: anyone who can reach it with the password controls the node. Browsers cannot send the authentication header on WebSockets, so put a same-origin proxy in front and pass your own connection with `rpc.socket({ connect })`.

## Examples

| Example | What it shows |
|---|---|
| `sdk/examples/token-dapp` | Deploy a token, mint, transfer, and approve between two wallets (TypeScript) |
| `sdk/examples/label-batch` | Label the sentiment of a CSV file with AI batches, then check the results and the bill (Python) |
| `sdk/ts/examples/devnet-e2e.mjs`, `sdk/python/examples/devnet_e2e.py` | Payments, a token, and an AI batch signed through the wallet |

`token-dapp` and `label-batch` each include a `run-devnet.sh` that starts a local network, runs the example, and stops everything.

## Troubleshooting

| Problem | Fix |
|---|---|
| `BombyxError` with `mismatch` or `fee` | The wallet's summary did not match the signed transaction, or the fee was above your cap. Nothing was sent |
| Wallet returns 401 or 423 | The session token changed after a restart, or the wallet is locked |
| Bridge returns 409 | You reused an idempotency key with a different request, or a result changed before you accepted it |
| `@bombyx/sdk` cannot be found | Run `npm run build` in `sdk/ts` |
