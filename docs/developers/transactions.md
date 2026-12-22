# 交易生命周期

```text
构建 → 签名 → 模拟 → 提交 → 内存池 → 确认 → 最终确认
```

| 阶段 | RPC | 结果 |
|---|---|---|
| 费率 | `estimatefee` | `atoms_per_byte` |
| 模拟调用 | `simulatecall` | `ok`、`gas_used`、`exit_code`、日志、变更的账户 |
| 检查已签名交易 | `testtx` | `ok`、`fee`、`size` 或 `error` |
| 提交 | `sendrawtx` | txid；或错误 `-32001`，原因在 `data` 中 |
| 状态 | `txstatus` | `mempool`、`confirmed`、`unknown` |
| 上链位置 | `gettx` | `height`、`block`、`index`、`final` |
| 合约结果 | `getreceipts` | 区块中每笔调用或部署一条回执 |

`reel` 和 SDK 钱包会替你完成这些步骤。各方法详见[节点 RPC](../reference/node-rpc.md)。

## 签名

txid 是去掉签名后的交易哈希。每个签名都覆盖 `chain_id`、整笔交易、每个被花费的输出以及自己所在的输入位置，因此不能拿到别的网络重放，也不能附到改动过的交易上。

## 确认与最终确认

账本块每 2 秒一个。交易被区块收录即为 `confirmed`；所在区块不可能再被重组时即为 `final`：经委员会投票，最迟 720 个挖矿块之后。涉及大额时，等到 `final` 再处理。`reel --final` 会等待最终确认。

区块被重组掉时，其中的交易回到内存池并重新检查。

## 调用失败也会确认

合约返回错误的调用照样上链并支付手续费。`txstatus` 显示 `confirmed`，要看回执：

```json
{ "tx": 1, "ok": false, "gas_used": 18211, "exit_code": 3, "error": "exit" }
```

| 失败时 | |
|---|---|
| 状态变更 | 丢弃 |
| 手续费 | 已用 gas 与字节费归矿工，未用 gas 退还 |
| `--deposit` | 退回第一个资金输入的签名者，与 gas 退款合为一个输出 |

`receipt.tx` 等于 `gettx.index`。Reel 会按 IDL 打印错误名，错误码见[排错](troubleshooting.md#合约错误)。

## 内存池

| 规则 | |
|---|---|
| 最低手续费 | 每字节 1 atom；调用另加 `gas_limit × gas_price` |
| 花费内存池中已被花费的输出 | 拒绝；不支持提价替换 |
| 花费未确认的输出 | 拒绝；等它确认 |
| 过期 | 无 |
| 内存池已满 | 先淘汰费率最低的交易 |

## 超时之后

保留已签名的 hex，带上 txid 和 hex 一起查询：

```bash
curl -s https://rpc.devnet.bombyx.network -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"txstatus","params":["<txid>","<hex>"]}'
```

| 状态 | 处理 |
|---|---|
| `mempool`、`confirmed` | 等待 |
| `missing` | 再次提交同一 hex，txid 不变 |
| `conflicted` | 某个输入已在别处花掉，重新构建交易 |

旧交易还在内存池时，不要用相同输入签新交易。

Reel 在提交前把每笔交易记录到 `.reel/<network>/state.json`。重跑同一命令会续上原交易，不会重复付款；`reel send` 和 `reel call` 要等上一笔确认后才发新交易。见[中断后重试](deployment.md#中断后重试)。
