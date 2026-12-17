# Public devnet

Create a wallet, get BOMX and check your first transaction without running a node.

1. Install the [wallet extension](https://wallet.devnet.bombyx.network). Create a wallet and back up the recovery phrase offline.
2. Open the [faucet](https://faucet.devnet.bombyx.network), connect the wallet and complete the Turnstile check. Sign the ownership message when the wallet prompts you. The page shows the amount and cooldown. If the faucet is empty, return after it has been refilled.
3. A queued request can take time to appear on-chain. Search for your receiving address in the [explorer](https://explorer.devnet.bombyx.network) and check for a confirmed incoming transfer. If the faucet shows a transaction ID, you can follow it directly.

## Network

| Field | Value |
|---|---|
| Network | `bombyx-devnet-pouw` |
| `chain_id` | `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e` |
| Address prefix | `dbx1` |
| Unit | 1 BOMX = 100,000,000 atoms |

## Endpoints

| Service | Endpoint |
|---|---|
| Website | <https://bombyx.network> |
| Documentation | <https://docs.bombyx.network> |
| Explorer | <https://explorer.devnet.bombyx.network> |
| [Indexer API](../reference/explorer-api.md) | [https://explorer-api.devnet.bombyx.network](https://explorer-api.devnet.bombyx.network/api/health) |
| Wallet | <https://wallet.devnet.bombyx.network> |
| Faucet | <https://faucet.devnet.bombyx.network> |
| AI console | <https://console.devnet.bombyx.network> |
| Provider dashboard | <https://provider.devnet.bombyx.network> |
| [JSON-RPC](../reference/node-rpc.md) | `https://rpc.devnet.bombyx.network/` |
| [Pool statistics](../specs/pool-api.md) | <https://pool.devnet.bombyx.network/v1/stats> |
| Gateway catalog | <https://gateway.devnet.bombyx.network/v1/info> |
| Encrypted gateway for customers and providers | `gateway.devnet.bombyx.network:18470` |
| P2P seed | `seed.devnet.bombyx.network:18444` |
| Pool Stratum | `pool.devnet.bombyx.network:18460` |

Use the explorer for reads. Try [chain statistics](https://explorer-api.devnet.bombyx.network/api/stats) or [the live event stream](https://explorer-api.devnet.bombyx.network/api/stream). The pool and gateway HTTPS endpoints accept read-only requests.

## Public RPC limits

Send one JSON-RPC 2.0 request per HTTPS POST to `/`. Batches and WebSocket connections are unavailable. These limits apply per client, with IPv6 clients grouped by /64. Keep at most 16 requests in flight. Other methods return HTTP 403. On HTTP 429, wait before retrying and increase the delay on repeated failures.

| Class | Methods | Body limit | Requests per minute |
|---|---|---|---|
| Read | `getinfo`, `getblockhash`, `getblock`, `getblockheader`, `getseat`, `getsettlement`, `gettx`, `txstatus`, `getutxos`, `getaddresstxs`, `addressesused`, `estimatefee`, `getmempool`, `getmempooltx`, `getorder`, `getordersof`, `getaccount`, `getreceipts`, `validateaddress` | 32 KiB | 120 shared |
| Simulation | `simulatecall` | 64 KiB | 10 |
| Transaction | `sendrawtx`, `testtx` | About 2 MiB | 10 shared |

## Connect a node

Build the PoUW node in Docker from the [mining repository](https://github.com/BombyxNetwork/mining). Run the commands below in the same Bash session.

Building the PoUW node image needs about 6 GiB of memory at its peak. Make sure Docker has at least 8 GiB available, and stop other containers if needed.

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
scripts/build-images.sh pouw
source scripts/image-tag.sh
IMAGE="bombyx-pouw-node:$POUW_TAG"
```

The build prints the image name on the `built:` line. The tag script sets `POUW_TAG` to the matching tag. Start a node with a separate data directory. Docker publishes JSON-RPC only on the host’s loopback address. The node allows the Docker bridge gateway to forward host requests.

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
DATA="$HOME/.bombyx/devnet-pouw"
mkdir -p "$DATA"
GATEWAY=$(docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}')
docker run -d --init --name bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$DATA:/data" -p 127.0.0.1:18911:18911 \
  --entrypoint "$NODE" "$IMAGE" --network devnet --data /data/node.redb run \
  --connect seed.devnet.bombyx.network:18444 \
  --json-rpc 0.0.0.0:18911 --rpc-allow "$GATEWAY/32"
```

Once the node starts, query it with the CLI in the container.

```bash
docker exec bombyx-devnet "$NODE" rpc --rpc 127.0.0.1:18911 \
  --rpc-cookie /data/node.cookie getinfo
```

Check that `network` is `bombyx-devnet-pouw` and `chain_id` is `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e`. Run the command again to check that `height` is increasing. Compare it with the [explorer height](https://explorer-api.devnet.bombyx.network/api/stats).

On the host, the node writes `node.redb` and `node.cookie` under `$HOME/.bombyx/devnet-pouw`. Test the mapped port and cookie with curl. Use the same address and cookie file for [bombyx-client](ai-service-customer.md).

```bash
printf 'user = "%s"\n' "$(cat "$DATA/node.cookie")" | curl -fsS -K - \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo","params":[]}' http://127.0.0.1:18911/
```

Use `docker stop bombyx-devnet` to stop the node and `docker start bombyx-devnet` to resume syncing.

## Send from the command line

The `bombyxd` built from the [bombyx repository](https://github.com/BombyxNetwork/bombyx) signs transactions only for the local network. Public devnet transfers use `bombyxd-pouw` from the PoUW node image. Once `bombyx-devnet` has synced and your [wallet](wallet.md) has received BOMX, switch to the directory containing `wallet.json`.

This command sends 0.1 BOMX. Enter the recipient address and your wallet password when prompted. `wallet send` rewrites the wallet file, so mount the whole directory with write access. A read-only file mount will fail.

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
IMAGE=$(docker inspect --format '{{.Config.Image}}' bombyx-devnet)
read -r -p "Recipient address: " RECIPIENT &&
docker run --rm -it --network container:bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$PWD:/w" -v "$HOME/.bombyx/devnet-pouw:/data" \
  --entrypoint "$NODE" "$IMAGE" wallet send --file /w/wallet.json \
  --rpc 127.0.0.1:18911 --rpc-cookie /data/node.cookie \
  --to "$RECIPIENT" --amount 0.1
```

Look up the returned `txid` in the [explorer](https://explorer.devnet.bombyx.network) to check confirmation.

## Mine in the pool

Use the image and `NODE` variable above with your own `miner.key` in the current directory. Pin the pool address to verify its identity.

```bash
docker run --rm --init --user "$(id -u):$(id -g)" -v "$PWD/miner.key:/miner.key:ro" \
  --entrypoint "${NODE%/*}/bombyx-prover-pouw" "$IMAGE" --pool pool.devnet.bombyx.network:18460 \
  --pool-id dbx1qpv08lejtyr5wtznyqdqc5wmqdt4hwa7r2r4tntqsle0gmde8z78q9ulp4l \
  --key /miner.key --worker rig-a
```

See [Mining](mining.md) for key setup and [pool statistics](https://pool.devnet.bombyx.network/v1/stats) for recent work. The network burns the rewards of the first 400 mining blocks. Rewards settle 500 mining blocks after they are earned. Finality begins after mining height 400, so `final_height` can be zero before then. These thresholds use mining height, distinct from ledger height.

## Order or provide AI inference

The official model is `qwen3-1.7b`. Look up its `manifest` in [the model catalog](https://gateway.devnet.bombyx.network/v1/info). Fetch `/v1/models/{manifest}/manifest` on the same HTTPS host for prices in atoms per 1,000 input or output tokens. The tokenizer is at `/v1/models/{manifest}/tokenizer`. Check [online providers](https://gateway.devnet.bombyx.network/v1/providers) before placing an order.

| Role | Address |
|---|---|
| Gateway | `dbx1q5e0hhd8u9xdwwmudf3yjk86dfxmdn0gpn9v0ruf5tvg8dtavzdxss6mwx4` |
| Provider | `dbx1qun6sft3npfpl4gd0zxdslm7qd53y4k7dc0dvwq2nlv6vng039wvs9pv7j4` |
| Arbitrator | `dbx1qmnpdw9cn945a20uwx02jaard73kqx3t8auyg4wxtmxshxd3szaysqjqm9d` |

- **Customers** can [start a local bridge](ai-service-customer.md) with their own node, then upload JSONL in the [console](https://console.devnet.bombyx.network), review the quote and create a batch.
- **Providers** can [run a CPU worker](ai-service-provider.md) and connect to the encrypted gateway on port 18470. Review the bond and arbitrator before accepting an order.
