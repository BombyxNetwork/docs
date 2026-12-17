# 开发工具

根据开发任务选择本地命令，或通过在线服务查看公共开发网。

## 本地命令

| 工具 | 用途 |
|---|---|
| [Reel](../guides/reel.md) | 创建 Rust 合约，编译为 WebAssembly，运行沙箱测试并部署。 |
| [bombyxd](../guides/node-operations.md) | 运行节点，通过[节点 RPC](../reference/node-rpc.md) 查询链上状态。 |
| [bombyx-wallet](../guides/wallet.md) | 在命令行中管理钱包并签署交易。 |
| [bombyx-client](../guides/ai-service-customer.md) | 将客户应用连接到 [AI 推理 API](inference.md)。 |

开发合约请先[安装 Reel](installation.md)。如需在自己的链上测试应用，请[运行本地节点](../guides/quickstart.md)。

## 网络服务

1. 配置[钱包](https://wallet.devnet.bombyx.network)，从[水龙头](https://faucet.devnet.bombyx.network)领取测试币。
2. 在[区块浏览器](https://explorer.devnet.bombyx.network)中跟踪交易。如果找不到区块，请检查[索引器状态](https://explorer-api.devnet.bombyx.network/api/health)，并对照已索引高度与节点高度。
3. 在[控制台](https://console.devnet.bombyx.network)中管理推理批次，或在[供应商面板](https://provider.devnet.bombyx.network)中跟踪算力订单。

开发挖矿客户端请先看[挖矿指南](../guides/mining.md)，再用[矿池 API](../specs/pool-api.md) 查询矿池统计数据。
