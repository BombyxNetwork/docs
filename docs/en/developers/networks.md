# Networks and endpoints

| | Local | Public devnet |
|---|---|---|
| Start | `reel node` | Always on |
| Network | `bombyx-devnet` | `bombyx-devnet-pouw` |
| reel.toml `chain` | `devnet` | `devnet-pouw` |
| RPC | `http://127.0.0.1:18545` | `https://rpc.devnet.bombyx.network` |
| Auth | Cookie, read automatically | None |
| WebSocket subscriptions | Yes | No |
| Keys | `dev:0`–`dev:9`, 100 BOMX each | Your wallet, funded by the [faucet](https://faucet.devnet.bombyx.network) |
| Explorer | None | <https://explorer.devnet.bombyx.network> |
| State | Deleted on exit unless `--data <dir>` | Persistent |

Both use `dbx1…` addresses, but their `chain_id`s differ: a transaction signed for one is rejected by the other. Settings, service endpoints and rate limits of the public devnet are in [Network information](../guides/public-devnet.md).

## Choose a network

Reel reads `[networks.<name>]` from `reel.toml` and defaults to `local`:

```toml
[project]
default_network = "local"

[networks.local]
rpc = "http://127.0.0.1:18545"
chain = "devnet"
key = "dev:0"

[networks.devnet]
rpc = "https://rpc.devnet.bombyx.network"
chain = "devnet-pouw"
key = "wallet.json:0"
explorer = "https://explorer.devnet.bombyx.network"
```

```bash
reel --network devnet deploy
reel --rpc http://127.0.0.1:18546 call counter bump by=1
```

`--rpc` and `--key` override the selected network. Reel checks the node's `chain_id` before signing.

In the SDKs:

```ts
import { NodeRpc, Explorer } from "@bombyx/sdk";
import { localNode } from "@bombyx/sdk/node";

const local = localNode();
const devnet = new NodeRpc({ url: "https://rpc.devnet.bombyx.network" });
const explorer = new Explorer({ url: "https://explorer-api.devnet.bombyx.network" });
```

```python
import bombyx as b

local = b.local_node()
devnet = b.NodeRpc("https://rpc.devnet.bombyx.network")
explorer = b.Explorer("https://explorer-api.devnet.bombyx.network")
```

`localNode()` reads the cookie that `reel node` writes for its port and fails if no node is running.

## Local node

| Option | Effect |
|---|---|
| `--port <n>` | RPC port, default 18545 |
| `--data <dir>` | Keep the chain between runs |
| `--host <ip>` | Listen beyond loopback, e.g. `0.0.0.0` in [Docker](installation.md#docker) |

It mines a ledger block every 2 seconds and has no peers, explorer or faucet. A rebuilt chain has a new identity; see [Network identity changed](troubleshooting.md#network-identity-changed).

## Your own node

`bombyxd` serves RPC only with `--json-rpc <ip:port>`. See [Node RPC](../reference/node-rpc.md) for authentication, WebSocket topics and limits.
