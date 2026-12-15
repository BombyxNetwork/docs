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
| Explorer and [indexer API](../reference/explorer-api.md) | <https://explorer.devnet.bombyx.network> |
| Wallet | <https://wallet.devnet.bombyx.network> |
| Faucet | <https://faucet.devnet.bombyx.network> |
| AI console | <https://console.devnet.bombyx.network> |
| Provider dashboard | <https://provider.devnet.bombyx.network> |
| [JSON-RPC](../reference/node-rpc.md) | <https://rpc.devnet.bombyx.network/> |
| [Pool statistics](../specs/pool-api.md) | <https://pool.devnet.bombyx.network> |
| Gateway catalog | <https://gateway.devnet.bombyx.network> |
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

Use the PoUW build of `bombyxd` with a separate data file. The PoUW binaries are named `bombyxd-pouw` and `bombyx-prover-pouw`.

```bash
bombyxd-pouw --data node.redb run --connect seed.devnet.bombyx.network:18444
```

For a local RPC connection, follow [Node operations](node-operations.md). Check that `getinfo` reports the network and chain ID above.

## Mine in the pool

Use your own mining key. Pin the pool address to verify its identity.

```bash
bombyx-prover-pouw --pool pool.devnet.bombyx.network:18460 \
  --pool-id dbx1qpv08lejtyr5wtznyqdqc5wmqdt4hwa7r2r4tntqsle0gmde8z78q9ulp4l \
  --key miner.key --worker rig-a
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
