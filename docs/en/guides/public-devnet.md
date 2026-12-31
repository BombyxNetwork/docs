# Network information

Settings, endpoints, limits, and the network launch schedule. Ask questions and report problems on [Discord](https://discord.gg/DXY59GGCNB).

## Network schedule

| Network | Status / Target | Notes |
|---|---|---|
| **Devnet** (`bombyx-devnet-pouw`) | **Live now** (since Q4 2026) | Public PoUW mining, AI inference gateway, faucet, explorer, and standard contracts. Subject to scheduled consensus upgrades and genesis resets. |
| **Testnet** | **Target Q1 2027** | Multi-seed public testnet with frozen consensus parameters, independent providers/miners, and extended load testing. |
| **Mainnet** | **Target Q2 2027** | Production genesis launch following testnet stability, external pilot verification, and independent security audits. |

> Target windows for Testnet and Mainnet are security- and milestone-gated.

## Network

| Field | Value |
|---|---|
| Network | `bombyx-devnet-pouw` |
| `chain_id` | `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e` |
| Address prefix | `dbx1` |
| Unit | 1 BOMX = 100,000,000 atoms |
| Block interval | Mining blocks: 120 seconds on average. Ledger blocks: one every 2 seconds |
| Block reward | 10 BOMX per mining block |
| Reward settlement | 500 mining blocks after the block that earned it |
| Burned rewards | The first 400 mining blocks |
| Finality | By vote, or at the latest 720 mining blocks later. Starts after mining height 400 |

Mining height and ledger height are counted separately. RPC results report them as `mining_height` and `height`.

## Endpoints

| Service | Endpoint |
|---|---|
| Website | <https://bombyx.network> |
| Downloads (Android APK) | <https://bombyx.network/download> |
| Web miner | <https://mine.devnet.bombyx.network> |
| Documentation | <https://docs.bombyx.network> |
| Wallet extension | [Chrome Web Store](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip) |
| Wallet | <https://wallet.devnet.bombyx.network> |
| Faucet | <https://faucet.devnet.bombyx.network> |
| Explorer | <https://explorer.devnet.bombyx.network> |
| [Indexer API](../reference/explorer-api.md) | [https://explorer-api.devnet.bombyx.network](https://explorer-api.devnet.bombyx.network/api/health) |
| [JSON-RPC](../reference/node-rpc.md) | `https://rpc.devnet.bombyx.network/` |
| AI console | <https://console.devnet.bombyx.network> |
| Provider dashboard | <https://provider.devnet.bombyx.network> |
| Gateway catalog | <https://gateway.devnet.bombyx.network/v1/info> |
| Online providers | <https://gateway.devnet.bombyx.network/v1/providers> |
| Encrypted gateway for customers and providers | `gateway.devnet.bombyx.network:18470` |
| [Pool statistics](../specs/pool-api.md) | <https://pool.devnet.bombyx.network/v1/stats> |
| Pool Stratum | `pool.devnet.bombyx.network:18460` |
| P2P seed | `seed.devnet.bombyx.network:18444` |

The indexer also serves [chain statistics](https://explorer-api.devnet.bombyx.network/api/stats) and [a live event stream](https://explorer-api.devnet.bombyx.network/api/stream). The gateway HTTPS endpoint is read-only; the pool HTTPS endpoint is read-only except for browser/mobile plain-share submissions at `POST /v1/web-share`.

## Official services

| Role | Address |
|---|---|
| Pool | `dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d` |
| Gateway | `dbx1qe97qhxpfeqj6z32hvv84j7q7rn24qmjkc22ex8z470tearxxkq2q2yhp24` |
| Provider | `dbx1q3apmpqazhpafxhqf7pu6uh5x0x3k0sanhesqdzhnsm7v0cve3cxq6q0zvt` |
| Arbitrator | `dbx1qsdgp8krgx673vz0u2tgvmsshfxjxxcandwqqd78nejn5q5gacywquzck2n` |

The [official models](models.md) are `qwen3.5-0.8b`, `qwen3.5-2b`, and `qwen3.5-4b`. Their `manifest` IDs are in the gateway catalog. On the same host, `/v1/models/{manifest}/manifest` gives prices in atoms per 1,000 input or output tokens and `/v1/models/{manifest}/tokenizer` serves the tokenizer.

## Public RPC limits

One JSON-RPC 2.0 request per HTTPS POST to `/`. No batches or WebSocket. Limits apply per client, with IPv6 clients grouped by /64, and at most 16 requests in flight. Other methods return HTTP 403. On HTTP 429, back off before retrying.

| Class | Methods | Body limit | Requests per minute |
|---|---|---|---|
| Read | `getinfo`, `getblockhash`, `getblock`, `getblockheader`, `getseat`, `getsettlement`, `gettx`, `txstatus`, `getutxos`, `getpolicy`, `getaddresstxs`, `addressesused`, `estimatefee`, `getmempool`, `getmempooltx`, `getorder`, `getordersof`, `getaccount`, `getreceipts`, `validateaddress` | 32 KiB | 120 shared |
| Simulation | `simulatecall` | 64 KiB | 10 |
| Transaction | `sendrawtx`, `testtx` | About 2 MiB | 10 shared |
