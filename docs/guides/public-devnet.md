# 网络信息

公共开发网的参数、端点、限额与各网络阶段上线计划。问题与反馈请到 [Discord](https://discord.gg/DXY59GGCNB)。

## 网络上线时间表

| 网络 | 状态 / 预计时间 | 说明 |
|---|---|---|
| **Devnet**（`bombyx-devnet-pouw`） | **已上线运行**（2026 年第四季度起） | 公网 PoUW 挖矿、AI 推理网关、水龙头、浏览器与标准合约全栈开放；会随共识安全升级进行阶段性重置。 |
| **Testnet**（公开测试网） | **预计 2027 年第一季度** | 多独立种子节点公网测试网，冻结共识参数并开放多方外部矿工、服务商与开发者长期联调压测。 |
| **Mainnet**（主网） | **预计 2027 年第二季度** | 在测试网稳定运行、真实外部业务验证与独立安全审计完成后启动创世上线。 |

> Testnet 与 Mainnet 时间为目标窗口，实际启动以安全审计与里程碑验收达标为准。

## 网络参数

| 字段 | 值 |
|---|---|
| 网络名 | `bombyx-devnet-pouw` |
| `chain_id` | `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e` |
| 地址前缀 | `dbx1` |
| 单位 | 1 BOMX = 100,000,000 atom |
| 出块间隔 | 挖矿块平均 120 秒；账本块每 2 秒一个 |
| 区块奖励 | 每个挖矿块 10 BOMX |
| 奖励结算 | 获得奖励的区块之后再经过 500 个挖矿块 |
| 销毁的奖励 | 前 400 个挖矿块 |
| 终局 | 经投票确认，最迟 720 个挖矿块之后。挖矿高度超过 400 后开始 |

挖矿高度与账本高度分别计数，RPC 结果中分别为 `mining_height` 和 `height`。

## 公网端点

| 服务 | 端点 |
|---|---|
| 官网 | <https://bombyx.network> |
| 下载页（Android APK） | <https://bombyx.network/download> |
| 网页矿机 | <https://mine.devnet.bombyx.network> |
| 文档 | <https://docs.bombyx.network> |
| 钱包扩展 | [Chrome 网上应用店](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip) |
| 钱包 | <https://wallet.devnet.bombyx.network> |
| 水龙头 | <https://faucet.devnet.bombyx.network> |
| 区块浏览器 | <https://explorer.devnet.bombyx.network> |
| [索引器 API](../reference/explorer-api.md) | [https://explorer-api.devnet.bombyx.network](https://explorer-api.devnet.bombyx.network/api/health) |
| [JSON-RPC](../reference/node-rpc.md) | `https://rpc.devnet.bombyx.network/` |
| AI 控制台 | <https://console.devnet.bombyx.network> |
| 服务商面板 | <https://provider.devnet.bombyx.network> |
| 网关模型目录 | <https://gateway.devnet.bombyx.network/v1/info> |
| 在线服务商 | <https://gateway.devnet.bombyx.network/v1/providers> |
| 客户和服务商使用的加密网关 | `gateway.devnet.bombyx.network:18470` |
| [矿池统计](../specs/pool-api.md) | <https://pool.devnet.bombyx.network/v1/stats> |
| 矿池 Stratum | `pool.devnet.bombyx.network:18460` |
| P2P 种子节点 | `seed.devnet.bombyx.network:18444` |

索引器还提供[链上统计](https://explorer-api.devnet.bombyx.network/api/stats)和[实时事件流](https://explorer-api.devnet.bombyx.network/api/stream)。网关 HTTPS 端点为只读；矿池 HTTPS 端点除供网页与移动端提交明文份额的 `POST /v1/web-share` 外均为只读。

## 官方服务

| 角色 | 地址 |
|---|---|
| 矿池 | `dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d` |
| 网关 | `dbx1qe97qhxpfeqj6z32hvv84j7q7rn24qmjkc22ex8z470tearxxkq2q2yhp24` |
| 服务商 | `dbx1q3apmpqazhpafxhqf7pu6uh5x0x3k0sanhesqdzhnsm7v0cve3cxq6q0zvt` |
| 仲裁人 | `dbx1qsdgp8krgx673vz0u2tgvmsshfxjxxcandwqqd78nejn5q5gacywquzck2n` |

[官方模型](models.md)为 `qwen3.5-0.8b`、`qwen3.5-2b` 和 `qwen3.5-4b`，其 `manifest` ID 见网关模型目录。在同一主机上，`/v1/models/{manifest}/manifest` 给出每千个输入或输出 token 的价格（单位为 atom），`/v1/models/{manifest}/tokenizer` 提供分词器。

## 公共 RPC 限额

向根路径 `/` 发送 HTTPS POST，每次一条 JSON-RPC 2.0 请求。不支持批量请求与 WebSocket。按客户端限流，IPv6 按 /64 统计，并发上限为 16。未列出的方法返回 HTTP 403。遇到 HTTP 429 时先退避再重试。

| 类别 | 方法 | 请求体上限 | 每分钟请求数 |
|---|---|---|---|
| 读取 | `getinfo`, `getblockhash`, `getblock`, `getblockheader`, `getseat`, `getsettlement`, `gettx`, `txstatus`, `getutxos`, `getpolicy`, `getaddresstxs`, `addressesused`, `estimatefee`, `getmempool`, `getmempooltx`, `getorder`, `getordersof`, `getaccount`, `getreceipts`, `validateaddress` | 32 KiB | 合计 120 |
| 模拟 | `simulatecall` | 64 KiB | 10 |
| 交易 | `sendrawtx`, `testtx` | 约 2 MiB | 合计 10 |
