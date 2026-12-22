# 智能合约教程

安装 [Reel](../developers/installation.md) 后从计数器开始。每篇教程都在本地链上完成一个完整程序。

| 教程 | 构建内容 |
|---|---|
| [第一个合约](00-counter.md) | 一步一步写出计数器：状态、指令、所有者检查和事件 |
| [编写代币合约](01-token.md) | 支持铸币和转账的代币，用 Reel 部署和调用 |
| [在沙箱中测试代币](02-testing.md) | 代币的沙箱测试 |
| [事件、IDL 和生成的客户端](03-events-and-clients.md) | 生成的 TypeScript 客户端，读取账户并解码事件 |
| [调用其他程序](04-cross-program-calls.md) | 调用代币程序的托管合约 |
| [多签金库](05-multisig-vault.md) | 基于提案和批准的三选二金库 |

## 更多示例

| 程序 | 阅读重点 |
|---|---|
| [代币](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/token) | 记录余额并授权转账。 |
| [金库](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/vault) | 提款前检查成员签名。 |
| [拍卖](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/auction) | 比较出价、检查截止时间并结算拍卖。 |
| [BRC-1](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/brc1) | 创建铸币账户、发行代币并管理授权额度。 |
| [托管](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/escrow) | 通过调用 BRC-1 交换代币。 |
| [多签](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/multisig) | 执行提案前收集批准。 |

客户端应用：

- [代币应用](https://github.com/BombyxNetwork/sdk/tree/main/examples/token-dapp)使用 TypeScript 和两个钱包演示铸币、转账与授权。
- [批量标注](https://github.com/BombyxNetwork/sdk/tree/main/examples/label-batch)使用 Python 读取 CSV 或 JSONL，提交推理批次并核对标签与账单。
- [TypeScript](https://github.com/BombyxNetwork/sdk/tree/main/ts/examples) 和 [Python](https://github.com/BombyxNetwork/sdk/tree/main/python/examples) 示例目录展示如何通过钱包完成支付、代币操作和推理。
