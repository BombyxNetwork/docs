# Mining

Mine BOMX from a browser, on Android, or with the `bombyx-miner` Docker image (in a pool or against your own node).

## How mining works

Bombyx uses Proof of Useful Work (PoUW). For each block, a miner computes a large matrix multiplication derived from the block header. When the result meets the difficulty target, the miner creates a zero-knowledge certificate that proves the computation was done. Nodes check the certificate without repeating the work.

In a pool, miners submit shares against an easier target. The pool pays block rewards in proportion to the work each miner contributed over a recent window (PPLNS).

## Mine in a browser (desktop and iOS/Android)

The fastest way to mine on devnet requires no installation:

1. Open the [web miner](https://mine.devnet.bombyx.network) on a phone or computer (iOS users can mine directly in Safari).
2. Paste a `dbx1…` payout address from [Bombyx Wallet](wallet.md) (or open `https://mine.devnet.bombyx.network/?address=<your address>` to prefill it). Your private keys never enter the browser.
3. Tap **Start**. The page automatically uses WebGPU when supported (verified bit-for-bit against the WASM reference at startup) and falls back to multi-threaded WASM SIMD otherwise.

Browser miners submit plain shares (`0x8005`) over HTTPS to the public pool, which generates the zero-knowledge proof when a share wins a block. Keep the browser tab active on mobile while mining.

## Mine on Android (native APK)

For native ARM64 speed on Android 8.0+ (`arm64-v8a`), install the official signed APK from the [downloads page](https://bombyx.network/download) or [GitHub Releases](https://github.com/BombyxNetwork/mining/releases/tag/mobile-v0.1.2).

- Native Rust ARM64 PoUW mining with charging and thermal guards
- Optional offline `Qwen3.5-0.8B` int7 AI download with mining during prefill
- Payouts go directly to any `dbx1…` address you enter

## Mine with Docker (`bombyx-miner`)

The `bombyx-miner` image contains a CPU prover and a launcher that configures it.

## Requirements

- Docker on Linux (x86_64 or arm64) or Docker Desktop
- A multi-core CPU and about 4 GB of free memory. Each certificate takes several seconds to create.

Clone the [mining repository](https://github.com/BombyxNetwork/mining) with its submodule. Build the PoUW node image first. The miner uses it as its base image. If you already built the node from the same mining repository version, run only the last command from the mining directory.

Building the PoUW node image needs about 6 GiB of memory at its peak. Make sure Docker has at least 8 GiB available, and stop other containers if needed.

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
scripts/build-images.sh pouw
scripts/build-images.sh miner
```

Replace `bombyx-miner:<tag>` below with the full image name on the final `built:` line.

Always pass `--init` to `docker run`, so that `docker stop` stops the miner at once.

## Mine in a pool

The public pool listens at `pool.devnet.bombyx.network:18460`. Pin the pool identity shown in [pool info](https://pool.devnet.bombyx.network/v1/info). For another pool, replace both values.

```bash
docker run -d --init --name bombyx-miner -v bombyx-miner:/data \
  bombyx-miner:<tag> --pool "pool.devnet.bombyx.network:18460" \
  --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --worker rig-a
```

On first start, the miner creates a key in the `bombyx-miner` volume and prints your address:

```bash
docker logs bombyx-miner
```

```
[miner] created key /data/miner.key (back it up: it owns your mining rewards)
[miner] address dbx1qtnmks5ujkjhda0327k6thfz4954qkfzxkpek9k072zac7294l5yshkvv6p
[prover] pool height 119 seal 0.001s cert 8 B -> Share { seq: 0 }
```

Your rewards belong to this key. Back it up:

```bash
docker run --rm -v bombyx-miner:/data -v "$PWD":/backup --entrypoint cp \
  bombyx-miner:<tag> /data/miner.key /backup/miner.key
```

Restarting with the same volume reuses the key.

### Several machines

Machines can mine to the same address. Copy `miner.key` to each one and give each a different `--worker` name, so the pool reports them separately. A worker name is up to 32 characters from `A-Z a-z 0-9 . _ -`.

### Plain shares

With `--plain-shares true`, the miner sends the pool the raw data of each winning computation instead of a certificate. The pool creates the certificate only when a share wins a block. This uses far less CPU, but the pool sees part of your computation's input, so use it only with a pool you trust.

## Configuration file

Instead of passing options every time, put them in `/data/miner.toml`:

```toml
pool = "pool.devnet.bombyx.network:18460"
pool_id = "dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d"
worker = "rig-b"
```

```bash
docker run -d --init --name bombyx-miner -v bombyx-miner:/data \
  -v "$PWD/miner.toml:/data/miner.toml:ro" bombyx-miner:<tag>
```

Command-line options override the file. Use `--config <file>` for another path.

| Key | Option | Default | Meaning |
|---|---|---|---|
| `mode` | `--mode` | `pool` if `pool` is set, otherwise `solo` | `pool` or `solo` |
| `pool` | `--pool` | — | Pool endpoint |
| `pool_id` | `--pool-id` | — | Expected pool address |
| `key` | `--key` | `/data/miner.key` | Key that receives pool rewards. Created if missing |
| `worker` | `--worker` | none | Worker name |
| `plain_shares` | `--plain-shares` | `false` | Send plain shares |
| `rpc` | `--rpc` | — | Solo: node JSON-RPC address |
| `rpc_cookie` | `--rpc-cookie` | — | Solo: node cookie file |
| `payee` | `--payee` | — | Solo: address that receives block rewards |
| `interval_ms` | `--interval-ms` | `0` | Pause between attempts, in milliseconds |
| `yield_to` | `--yield-to` | none | Lock file shared with an inference worker. The miner pauses while the worker runs. See [Mine while serving orders](ai-service-provider.md#mine-while-serving-orders) |
| `network` | `--network` | `devnet` | Network used to display addresses |

The file accepts `key = value` lines with quoted strings, whole numbers, `true` or `false`, and `#` comments. Anything else, including unknown keys, stops the miner with an error that names the line.

## Mine solo

Solo mining needs your own node, and the node needs a vote key: it hands out mining templates and signs ledger blocks with it. This example runs a node and a miner from the same image. The miner shares the node's network and reads its cookie file.

Save the vote key password on the first line of `vote.pw` on the host, readable by the container user. Then:

```bash
docker volume create bombyx-node
docker volume create bombyx-miner
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw

docker run --rm -v bombyx-miner:/data --entrypoint $NODE bombyx-miner:<tag> keygen --out /data/miner.key
docker run --rm -it -v bombyx-node:/node --entrypoint $NODE bombyx-miner:<tag> \
  wallet vote-key --random --out /node/vote.json

docker run -d --name bombyx-node -v bombyx-node:/node -v "$PWD/vote.pw:/run/vote.pw:ro" \
  --entrypoint $NODE bombyx-miner:<tag> --data /node/chain.redb run --json-rpc 127.0.0.1:18445 \
  --vote-keystore /node/vote.json --vote-password-file /run/vote.pw

docker run -d --init --name bombyx-solo --network container:bombyx-node \
  -v bombyx-node:/node:ro -v bombyx-miner:/data \
  bombyx-miner:<tag> --mode solo --rpc 127.0.0.1:18445 --rpc-cookie /node/chain.cookie --payee <your address>
```

`wallet vote-key` asks you to choose the vote key password; use the one in `vote.pw`. Use the address printed by `keygen` as `--payee`, or any wallet address. When the miner finds a block, its log shows the block's mining height:

```
[prover] height 4411 id 16e322b0c1bfe47565350ac2d595c1ee5a5b08326ddde32fb6bb1b614f70b8178c0a43067eca55bfe4d6f2c64d4702fc reward 1000000000 seal 0.001s cert 8 B -> Accepted
```

The reward becomes spendable when it settles, 500 mining blocks later. Check it with the node's [`getseat`](../reference/node-rpc.md#getseat) method.

See [Node operations](node-operations.md) to connect your node to other nodes.

## Check rewards and hashrate

Replace the official miner address below with your own address.

```bash
curl https://pool.devnet.bombyx.network/v1/miner/dbx1q87dy6hawqla9dkp2l8ly0382yv47g5wj9krf5wtqyxl73vtwe7eqpuyatm
```

| Field | Meaning |
|---|---|
| `shares`, `work` | Accepted shares and total work |
| `pending_atoms` | Rewards in blocks that have not settled yet |
| `matured_atoms`, `owed_atoms`, `in_flight_atoms`, `paid_atoms` | Rewards that have settled, are owed to you, are being paid, and are paid |
| `hashrate.rate` | Work per second over the last 15 minutes |
| `hashrate.workers[]` | The same figures for each worker |

Amounts are in atoms; 1 BOMX = 100,000,000 atoms. Hashrate reads low in the first few minutes. All fields are listed in the [pool API reference](../specs/pool-api.md).

## Troubleshooting

| Message | Fix |
|---|---|
| `rejected: server 409: stale job` | A new block arrived while your share was being proved. Occasional rejections are normal |
| `rejected: server 409: duplicate share` | Two machines with the same key worked on the same job. Give each machine its own worker name |
| `rejected: server 429: … too many shares` | Too many machines share one address and IP. Use separate keys or add `--interval-ms` |
| `rejected: server 401` | Your clock is more than 2 minutes off. Synchronize it |
| `pool reports address …, expected …` | The endpoint does not belong to the pool you expected. Stop and check the endpoint |
| Repeated `fetch: connect …` | The pool is unreachable. Check the endpoint and your firewall |
| `Permission denied` on `/data/miner.key` | The key must belong to the container user and have mode 0600 |
| `docker stop` takes 10 seconds | Add `--init` |
