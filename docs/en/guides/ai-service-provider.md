# AI service providers

Earn BOMX by running AI models for customers. This guide covers running a gateway, running a provider, accepting orders, and getting paid.

## How it works

A provider works with two programs, both in `bombyx-gw`:

| Program | What it does |
|---|---|
| Gateway (`bombyx-gw serve`) | Stores customers' inputs and your results, and signs a confirmation that each result is available. It holds no funds |
| Provider (`bombyx-gw provider work`) | Accepts orders, runs your model on each micro-batch, and submits the results |

When you accept an order, you lock a bond from your own funds and pay the opening fee. The customer locks a budget in escrow. As the customer accepts results, they sign receipts for the measured cost. You settle those receipts on-chain whenever you like, and the bond returns to you when the order closes.

All requests to the gateway are signed with ML-DSA and sent over an encrypted ML-KEM channel.

## What you need

- A running node and its connection details. See [Node operations](node-operations.md).
- A provider key, plus a gateway key if you host the gateway yourself. The provider key needs spendable BOMX for bonds and opening fees.
- A model command that reads OpenAI Batch request lines and writes response lines. See [Your model command](#your-model-command).

Build the programs:

```bash
cd chain && cargo build --release -p bombyx-gateway
export PATH="$PWD/target/release:$PATH"
```

## Use the public gateway

The public gateway at `gateway.devnet.bombyx.network:18470` serves `qwen3.5-0.8b`, `qwen3.5-2b`, and `qwen3.5-4b`. Install `bombyx-worker` and its `bombyx_native` mining module. Put each model you serve in a directory named after it, with the Hugging Face weights at the revision in the [model catalog](https://gateway.devnet.bombyx.network/v1/info) and the catalog's manifest saved as `manifest.json`:

```bash
CATALOG=https://gateway.devnet.bombyx.network/v1
ID=$(curl -s $CATALOG/info | jq -r '.models[] | select(.name == "qwen3.5-2b") | .manifest')
curl -s $CATALOG/models/$ID/manifest > qwen3.5-2b/manifest.json
```

Run from the directory containing your provider and mining keys. Give one `--manifest` per model; the gateway sends you only those models.

```bash
GATEWAY=gateway.devnet.bombyx.network:18470
POOL=pool.devnet.bombyx.network:18460
bombyx-gw provider work --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d \
  --manifest qwen3.5-2b/manifest.json \
  --cmd "bombyx-worker run --model \"\$BOMBYX_MODEL_DIR\" --pool $POOL --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --key miner.key --worker rig-a"
```

Find your address on the [provider dashboard](https://provider.devnet.bombyx.network). This command leaves acceptance manual. To accept automatically, review the policy below and set `--arbitrator` to an address you trust. [Network information](public-devnet.md#official-services) lists the official arbitrator.

### On a Mac

Macs with Apple silicon run the worker natively and mine on the GPU with Metal. You need Python 3.11 or later, [Rust](https://rustup.rs/), and the Xcode Command Line Tools.

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
python3 -m venv ~/.bombyx-worker
source ~/.bombyx-worker/bin/activate
pip install ./worker
worker/macos/build-native.sh
```

The first build takes several minutes and ends with `bombyx_native True`. Run `bombyx-gw provider work` from the same shell. The worker reports `"device": "metal:…"` in its statistics; set `BOMBYX_DEVICE=cpu` to mine on the CPU instead.

While a Mac serves a model, each certificate takes about 25 seconds, and the pool rejects many shares as stale. With a pool you trust, add `--plain-shares` to the `bombyx-worker` command so the pool creates the certificates. See [Plain shares](mining.md#plain-shares).

### On an NVIDIA GPU

The CUDA image runs the worker on NVIDIA GPUs from the GTX 10 series onward. You need driver 580 or later, Docker, and the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html).

```bash
IMG=ghcr.io/bombyxnetwork/bombyx-worker:cuda
docker pull $IMG
bombyx-gw provider work --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d \
  --manifest qwen3.5-2b/manifest.json \
  --cmd "docker run --rm -i --gpus all -v \"\$BOMBYX_MODEL_DIR:/model:ro\" -v \"$PWD/miner.key:/miner.key:ro\" $IMG \
    python3 -m bombyx_worker run --model /model --pool $POOL --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --key /miner.key --worker rig-a"
```

The worker reports `"device": "cuda:…"` in its statistics. An RTX 4090 generates about 150 tokens per second with `qwen3.5-2b` and 16 requests per batch while mining. Each certificate takes about 13 seconds on 8 CPU threads; change this with `--prove-threads`.

## Host your own gateway

### Describe your model

Each model is described by a manifest, which sets the price, and a tokenizer, which defines how tokens are counted. Customers' bridges use the same files to check what they are charged.

To try the system, create a toy model that echoes its input in upper case:

```bash
bombyx-gw dev-model --dir model --price-in 5000000000 --price-out 1250000000
```

```
manifest 494b4bb33d2ebbb39103cc47257d1a1009e4d86c6c692ca7afdc12b609f162beaa5bdf15977bf35ce9cb5ecc72169e6c
```

This writes `model/manifest.json` and `model/tokenizer.json` for a model named `toy-1`. Prices are in atoms per 1,000 tokens; 1 BOMX = 100,000,000 atoms. The [pricing reference](../specs/service-pricing.md) describes the manifest format and how usage is measured.

### Run the gateway

```bash
bombyxd keygen --out gw.key
bombyx-gw serve --data gw.d --key gw.key --rpc 127.0.0.1:18911 --rpc-cookie node.cookie \
  --listen 127.0.0.1:23123 --manifest model/manifest.json --tokenizer model/tokenizer.json
```

| Option | Meaning |
|---|---|
| `--data <directory>` | Where the gateway stores inputs, results, and its index |
| `--key <key>` | Gateway key. Customers name its address in their orders |
| `--listen <ip:port>` | Address for providers and customers to connect to |
| `--manifest`, `--tokenizer` | One pair per model. Repeat for several models |
| `--retain-days <N>` | Delete inputs and results of finished batches after N days. Kept forever by default |
| `--plaintext` | Unencrypted HTTP, for testing on loopback or a private network. Clients then use `plain://host:port` |
| `--public-listen <ip:port>` | Read-only HTTP for browsers: `GET /v1/info`, `/v1/providers`, `/v1/models/{manifest}/manifest`, `/v1/models/{manifest}/tokenizer`. Loopback or private address only; put a reverse proxy in front |

Give customers the gateway's `host:port`, your provider address, and the arbitrators you accept.

### Run a provider on your own gateway

```bash
bombyx-gw provider work --gateway 127.0.0.1:23123 --key prov.key --dir prov.d \
  --cmd "bombyx-gw dev-echo" --workers 2 \
  --auto-accept --rpc 127.0.0.1:18911 --rpc-cookie node.cookie \
  --arbitrator <arbitrator address> --max-budget 10 --max-bond-ratio 500 --max-bond-total 6
```

The provider reports each step:

```
accepted 3e9726fc0f1fd76754ef67deac551ca3349a72cfb1270554d507097aa6d2d6a7ea75ffa651a85398df224ea3d06940d7 budget 800000000 bond 200000000
done 3e9726fc0f1fd76754ef67deac551ca3349a72cfb1270554d507097aa6d2d6a7ea75ffa651a85398df224ea3d06940d7 1 avail_after 377
```

| Option | Default | Meaning |
|---|---|---|
| `--cmd <command>` | Required | Your model command |
| `--manifest <file>` | All models of the gateway | A model you serve. Repeat for each model |
| `--workers <N>` | `1` | Micro-batches to run at the same time, for example one per GPU |
| `--dir <directory>` | `.` | Signed orders and receipts. Keep this directory: you need it to get paid |
| `--heartbeat-secs <seconds>` | `30` | How often to tell the gateway you are online |
| `--once` | Off | Exit after the current work is done |

## Your model command

Each worker runs your command with `sh -c`. The micro-batch arrives on stdin as JSONL, one OpenAI Batch request per line. Write one OpenAI Batch response line per request to stdout, in the same order and with the same `custom_id`. `bombyx-gw dev-echo` is a minimal example.

Your command can read these environment variables:

| Variable | Meaning |
|---|---|
| `BOMBYX_WORKER` | Worker number, from 0. Use it to choose a GPU |
| `BOMBYX_ORDER`, `BOMBYX_SEQ` | Order ID and micro-batch number |
| `BOMBYX_MANIFEST` | Manifest ID of the micro-batch's model |
| `BOMBYX_MODEL`, `BOMBYX_MODEL_DIR` | Name of that model and the directory of its `--manifest` file |
| `BOMBYX_PLAIN_SHARES` | `forbid` if the customer asked that their data not be revealed to a mining pool; otherwise `allow` |

If the gateway rejects a result, it reports why. Failed micro-batches are not retried.

### Mine while serving orders

Set `bombyx-worker run` as the model command to mine with the integer matrix multiplications from inference. The worker reads a micro-batch from standard input and writes the result lines expected by the gateway.

```bash
--cmd "bombyx-worker run --model \"\$BOMBYX_MODEL_DIR\" \
  --pool $POOL --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --key /data/miner.key --worker rig-a \
  --hold-lock /data/mining.lock"
```

To keep mining when there are no orders, run the miner on the same machine with the same lock file:

```bash
bombyx-miner --pool pool.devnet.bombyx.network:18460 --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --worker rig-a --yield-to /data/mining.lock
```

While a micro-batch runs, the worker holds the lock and the miner pauses. When the batch is done, the miner resumes. Both use the same key, so the pool credits all shares to one address. The worker takes the output limit from `manifest.json` in the model directory.

## Choose which orders to accept

With `--auto-accept`, the provider accepts an order only if all of these hold:

| Rule | Option |
|---|---|
| The arbitrator is one you trust. Arbitrators can award part of your bond to the customer | `--arbitrator <address>`, repeatable |
| The budget is not above your limit | `--max-budget <BOMX>` |
| The bond is not more than this share of the budget, in thousandths | `--max-bond-ratio <0–1000>` |
| Your bonds in all open orders, plus this one, stay within your limit | `--max-bond-total <BOMX>` |

Skipped proposals are logged with the reason. They stay open, so you can still accept them by hand.

To accept orders by hand instead, leave out `--auto-accept`:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyx-gw provider proposals --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d
bombyxd-pouw order accept "${RPC[@]}" --key prov.key --draft prov.d/<order>.proposal --out <order>.accepted
bombyx-gw provider post-accepted --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --order <order> --draft <order>.accepted
```

`order accept` shows the terms, adds your bond, pays the opening fee, and signs. The customer then submits the order.

## Get paid

Customers sign receipts off-chain as they accept results. Fetch the latest one and settle it:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyx-gw provider fetch-receipt --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d --order <order> --seq <n>
bombyxd-pouw order act "${RPC[@]}" --order <order> --wait checkpoint --receipt prov.d/<order>-<n>.receipt
```

A checkpoint pays you for everything accepted so far and keeps the order open. To finish an order:

- **Together with the customer**: both sign the final amount, then either party submits it.

  ```bash
  bombyxd-pouw order sign --key prov.key --order <order> --out provider.auth close --cumulative <BOMX>
  bombyxd-pouw order act "${RPC[@]}" --order <order> --wait coop-close --customer customer.auth --provider provider.auth
  ```

- **On your own**: start closing with your latest receipt, wait for the challenge window, then finalize.

  ```bash
  bombyxd-pouw order sign --key prov.key --order <order> --out start.auth start --party provider
  bombyxd-pouw order act "${RPC[@]}" --order <order> --wait start-close --auth start.auth --receipt prov.d/<order>-<n>.receipt
  bombyxd-pouw order act "${RPC[@]}" --order <order> --wait finalize
  ```

Each payment is split: 2% to miners, 1% to the development fund, and the rest to you. When the order closes, your bond is returned.

If the customer starts closing with less than your latest receipt, `provider work` with `--rpc` challenges it automatically within the window.

`--wait` waits until the action is in a block, and resubmits it if it expires before that.

## When a customer does not accept

Each micro-batch has a delivery deadline. If the customer neither accepts nor rejects your result, you can deliver it on-chain yourself:

```bash
bombyx-gw provider fetch-avail   --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d --order <order> --seq <n>
bombyxd-pouw order act "${RPC[@]}" --order <order> --wait deliver \
  --batch prov.d/<order>-<n>.batch --avail prov.d/<order>-<n>.avail
```

The gateway releases the availability confirmation (`avail`) only after a short grace period, shown as `avail_after` in the provider output, and never for a result the customer has accepted. Delivery must be in a block before the deadline. If an earlier micro-batch has a receipt you have not settled, add `--receipt` to settle it in the same transaction.

After delivery, the customer can dispute within the review window by paying a deposit. Then:

- If nobody disputes, anyone can run `bombyxd-pouw order act … --wait expire` after the window to pay you the quoted price.
- If the arbitrator rules for you, you are paid and receive the customer's deposit.
- If the arbitrator rules for the customer, part of your bond, up to the order's maximum penalty, goes to the customer.

If you miss a delivery deadline, the customer can close the order and get the unused budget back. Your bond is still returned.

## Self-hosted provider console

The provider console shows your income and the providers online at your gateway. It reads them through a local status service that signs requests with your provider key:

```bash
bombyx-gw provider status-serve --gateway 127.0.0.1:23123 --key prov.key --dir pstatus --listen 127.0.0.1:8093
```

The service listens on loopback only and creates an access token in `pstatus/status.token`. Start the provider console with `PROVIDER_STATUS_URL=http://127.0.0.1:8093` and `PROVIDER_STATUS_TOKEN` set to the token. The service only reads; it never changes anything at the gateway.

## Troubleshooting

| Message | Fix |
|---|---|
| `skip proposal …: arbitrator … is not on the --arbitrator list` | The order names an arbitrator you have not listed |
| `skip proposal …: budget … exceeds --max-budget …` and similar | The order is outside your limits. Raise them or ask the customer to change the terms |
| Not enough funds when accepting | Bonds and fees come from the provider key. Fund it. Mining rewards can be spent only after they settle, 500 mining blocks after they are earned |
| The gateway rejects a result | Your command's output does not match the input line for line. Compare it with `bombyx-gw dev-echo` |
| `fetch-avail` returns 403 | The grace period has not passed, or the customer already accepted. Settle with the receipt instead |
| `--workers must be 1..=<limit>` | Too many workers for the gateway |
| The gateway exits at startup about the network | The node runs a different network |
