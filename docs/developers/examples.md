# 示例

先运行计数器，再按需要实现的功能选择合约或客户端应用示例。

## 完整计数器

[合约快速上手](../guides/contract-quickstart.md)会生成完整的 Rust 程序和测试。要重新编写 `src/lib.rs`，先放入[导入语句和指令声明](syntax.md)，再加入[存储常量及两个处理函数](accounts.md)。在项目目录运行 `reel test`。测试会验证所有者可以连续递增两次，其他签名者无法改变计数值。

## 合约示例

| 程序 | 阅读重点 |
|---|---|
| [代币](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/token) | 记录余额并授权转账。 |
| [金库](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/vault) | 提款前检查成员签名。 |
| [拍卖](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/auction) | 比较出价、检查截止时间并结算拍卖。 |
| [BRC-1](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/brc1) | 创建铸币账户、发行代币并管理授权额度。 |
| [托管](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/escrow) | 通过调用 BRC-1 交换代币。 |
| [多签](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/multisig) | 执行提案前收集批准。 |

完整练习见[合约教程](../tutorials/index.md)，账户布局和指令格式见[标准合约规范](../specs/standard-contracts.md)。

## 客户端应用

- [代币应用](https://github.com/BombyxNetwork/sdk/tree/main/examples/token-dapp)使用 TypeScript 和两个钱包演示铸币、转账与授权。
- [批量标注](https://github.com/BombyxNetwork/sdk/tree/main/examples/label-batch)使用 Python 读取 CSV 或 JSONL，提交推理批次并核对标签与账单。
- [TypeScript](https://github.com/BombyxNetwork/sdk/tree/main/ts/examples) 和 [Python](https://github.com/BombyxNetwork/sdk/tree/main/python/examples) 示例目录展示如何通过钱包完成支付、代币操作和推理。
