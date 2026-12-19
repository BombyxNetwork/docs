# 智能合约教程

完成[安装](../developers/installation.md)后，在同一个 Bash 会话中按顺序完成五篇教程。

| 教程 | 构建内容 |
|---|---|
| [编写代币合约](01-token.md) | 本地节点上的 BRC-1 代币：铸币与转账 |
| [在沙箱中测试合约](02-testing.md) | 代币状态转移的沙箱测试 |
| [事件、IDL 和生成的客户端](03-events-and-clients.md) | 由 IDL 生成、能解码转账事件的 TypeScript 客户端 |
| [调用其他程序](04-cross-program-calls.md) | 调用 BRC-1 的托管交换 |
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
