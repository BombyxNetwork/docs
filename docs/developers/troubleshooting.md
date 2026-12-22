# 排错

## Reel 提示

| 提示 | 处理 |
|---|---|
| `cargo build failed (target installed? …)` | `rustup target add wasm32v1-none` |
| `rpc request: … Connection refused` | 启动 `reel node`，或检查 `--rpc` |
| `rpc HTTP 401` | 该端口没有 `reel node` 的 cookie。用 `reel node` 启动节点 |
| `RPC chain_id does not match …` | `reel.toml` 中的 `chain` 与节点不符：本地用 `devnet`，公共开发网用 `devnet-pouw` |
| `Network identity changed …` | 见[下文](#网络身份已变更) |
| `Simulation failed with NAME (exit code n)` | 合约拒绝了调用，见[合约错误](#合约错误)。没有发送任何交易 |
| `On-chain execution failed: …` | 调用已上链并失败，手续费已花掉，见[调用失败](transactions.md#调用失败也会确认) |
| `insufficient spendable funds: have …, need …` | 给付款方充值。新到的币确认后才能花 |
| `Account … not found. Check the ID and network.` | ID 有误，或账户建在另一个网络上 |
| `Unknown program "name"` | 先部署，或写进 [`[programs]`](../guides/reel.md) |
| `this ID belongs to a program …` | 程序和账户 ID 不能接收 BOMX，请在调用时用 `--deposit` |
| `Confirmation timeout. Rerun the same command to continue.` | 重跑该命令，Reel 会续上已记录的交易 |
| `Step … input changed` | 参数与记录的步骤不同。先核对它的 txid，再用 `--restart <step>` |

加 `--json` 时，错误以 `{"error": "…"}` 输出到 stdout。

## 网络身份已变更

不带 `--data` 的 `reel node` 每次启动都是一条新链，`.reel/local/` 里的记录指向已不存在的交易。清掉这些记录：

```bash
reel --network local --reset
```

用 `reel node --data .chain` 可跨次运行保留链。

## 合约错误

| 错误码 | 名称 | 常见原因 |
|---|---|---|
| 1 | `BAD_INSTRUCTION` | 未知指令、数据有误或账户不足 |
| 2 | `MISSING_SIGNER` | 缺少必需的签名者 |
| 3 | `WRONG_ACCOUNT` | 账户不归该程序所有，或 ID、类型不对 |
| 4 | `ALREADY_INITIALIZED` | 账户已存在 |
| 5 | `INSUFFICIENT` | 余额或代币不足 |
| 6 | `OVERFLOW` | 算术溢出 |
| 7 | `NOT_WRITABLE` | 账户未以可写方式传入 |
| 8 | `BAD_TIMING` | 时间过早或过晚 |
| 9 | `BAD_ARGUMENT` | 参数无效 |
| 10 | `BUFFER_FULL` | 输出或事件数据过大 |
| 100+ | 你的 [`#[error_code]`](syntax.md#error_code) | 名称见 IDL |
| −1 | | 合约 panic |

回执的 `error` 字段说明失败类型：

| `error` | 含义 |
|---|---|
| `exit` | 合约返回了错误码 |
| `abort` | 合约 panic |
| `out_of_gas` | 提高 gas 上限 |
| `below_min_balance: i` | 账户 `i` 余额低于[存储押金](limits.md#存储押金) |
| `access: …` | 写了不归自己所有或未标可写的账户 |
| `limit: …` | 超出[限制](limits.md) |
| `reentrancy` | 跨程序调用重入了调用栈上已有的程序 |
| `trap: …`、`bad_module: …`、`bad_call: …` | 模块或调用无效 |

## 节点与网关错误

| 错误 | 含义 |
|---|---|
| RPC `-32001 transaction rejected` | `data` 给出原因，例如输入已花费或手续费过低 |
| RPC `-32602` | 参数无效 |
| RPC `-32004` | 订阅需要 WebSocket，公共 RPC 不提供 |
| HTTP 429 `Request limit reached` | 公共 RPC 限额，见[限额](../guides/public-devnet.md) |
| HTTP 413 `Request too large` | 请求体超出公共限额 |

全部错误码见[节点 RPC](../reference/node-rpc.md)。

## SDK 错误

| TypeScript | Python | 触发场景 |
|---|---|---|
| `RpcError` | `RpcError` | JSON-RPC 错误，`code` 和 `data` 同上 |
| `HttpError` | `ApiError` | 节点、网关或浏览器返回的 HTTP 状态 |
| `BombyxError` | `BombyxError` | 地址、金额或参数无效，或钱包返回与请求不符 |
