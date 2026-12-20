# 网络与端点

| | 本地 | 公共开发网 |
|---|---|---|
| 启动 | `reel node` | 常驻运行 |
| 网络名 | `bombyx-devnet` | `bombyx-devnet-pouw` |
| reel.toml `chain` | `devnet` | `devnet-pouw` |
| RPC | `http://127.0.0.1:18545` | `https://rpc.devnet.bombyx.network` |
| 认证 | Cookie，自动读取 | 无 |
| WebSocket 订阅 | 支持 | 不支持 |
| 密钥 | `dev:0`–`dev:9`，各 100 BOMX | 自己的钱包，用[水龙头](https://faucet.devnet.bombyx.network)领币 |
| 浏览器 | 无 | <https://explorer.devnet.bombyx.network> |
| 状态 | 退出即删除，除非用 `--data <dir>` | 持久保存 |

两者都用 `dbx1…` 地址，但 `chain_id` 不同：为一方签名的交易会被另一方拒绝。公共开发网的参数、服务端点和限额见[网络信息](../guides/public-devnet.md)。

## 选择网络

Reel 从 `reel.toml` 读取 `[networks.<name>]`，默认用 `local`：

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

`--rpc` 和 `--key` 覆盖所选网络的设置。Reel 签名前会核对节点的 `chain_id`。

在 SDK 中：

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

`localNode()` 读取 `reel node` 为该端口写入的 cookie；没有节点在运行时报错。

## 本地节点

| 选项 | 作用 |
|---|---|
| `--port <n>` | RPC 端口，默认 18545 |
| `--data <dir>` | 跨次运行保留链数据 |
| `--host <ip>` | 在回环以外监听，例如 [Docker](installation.md#docker) 中用 `0.0.0.0` |

本地节点每 2 秒出一个账本块，没有对等节点、浏览器和水龙头。重建的链身份不同，见[网络身份已变更](troubleshooting.md#网络身份已变更)。

## 自己的节点

`bombyxd` 只有加 `--json-rpc <ip:port>` 才提供 RPC。认证、WebSocket 主题和限额见[节点 RPC](../reference/node-rpc.md)。
