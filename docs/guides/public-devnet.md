# 公共开发网

无需运行节点，就能创建钱包、领取 BOMX 并核对第一笔交易。

1. 安装[钱包扩展](https://wallet.devnet.bombyx.network)，创建钱包并离线备份助记词。
2. 打开[水龙头](https://faucet.devnet.bombyx.network)，连接钱包并完成 Turnstile 验证，再按钱包提示签署地址归属证明。页面会列出每次领取的额度和冷却时间。若余额不足，等水龙头补充资金后再试。
3. 请求进入队列后，到账可能需要一些时间。在[区块浏览器](https://explorer.devnet.bombyx.network)中搜索自己的收款地址，查看转入交易是否已确认。若水龙头显示交易 ID，也可以直接点击查看。

## 网络参数

| 字段 | 值 |
|---|---|
| 网络名 | `bombyx-devnet-pouw` |
| `chain_id` | `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e` |
| 地址前缀 | `dbx1` |
| 单位 | 1 BOMX = 100,000,000 atom |

## 公网端点

| 服务 | 端点 |
|---|---|
| 官网 | <https://bombyx.network> |
| 文档 | <https://docs.bombyx.network> |
| 区块浏览器与[索引器 API](../reference/explorer-api.md) | <https://explorer.devnet.bombyx.network> |
| 钱包 | <https://wallet.devnet.bombyx.network> |
| 水龙头 | <https://faucet.devnet.bombyx.network> |
| AI 控制台 | <https://console.devnet.bombyx.network> |
| 服务商面板 | <https://provider.devnet.bombyx.network> |
| [JSON-RPC](../reference/node-rpc.md) | <https://rpc.devnet.bombyx.network/> |
| [矿池统计](../specs/pool-api.md) | <https://pool.devnet.bombyx.network> |
| 网关模型目录 | <https://gateway.devnet.bombyx.network> |
| 客户和服务商使用的加密网关 | `gateway.devnet.bombyx.network:18470` |
| P2P 种子节点 | `seed.devnet.bombyx.network:18444` |
| 矿池 Stratum | `pool.devnet.bombyx.network:18460` |

查询数据优先使用区块浏览器，例如[链上统计](https://explorer-api.devnet.bombyx.network/api/stats)和[实时事件流](https://explorer-api.devnet.bombyx.network/api/stream)。矿池和网关的 HTTPS 端点仅接受只读请求。

## 公共 RPC 限额

向根路径 `/` 发送 HTTPS POST，每次只提交一条 JSON-RPC 2.0 请求。不支持批量请求与 WebSocket。按客户端限流，IPv6 按 /64 统计，并发上限为 16。未列出的方法返回 HTTP 403。遇到 HTTP 429 时先等待再重试，若持续限流则逐次延长等待时间。

| 类别 | 方法 | 请求体上限 | 每分钟请求数 |
|---|---|---|---|
| 读取 | `getinfo`, `getblockhash`, `getblock`, `getblockheader`, `getseat`, `getsettlement`, `gettx`, `txstatus`, `getutxos`, `getaddresstxs`, `addressesused`, `estimatefee`, `getmempool`, `getmempooltx`, `getorder`, `getordersof`, `getaccount`, `getreceipts`, `validateaddress` | 32 KiB | 合计 120 |
| 模拟 | `simulatecall` | 64 KiB | 10 |
| 交易 | `sendrawtx`, `testtx` | 约 2 MiB | 合计 10 |

## 连接节点

使用 PoUW 版 `bombyxd` 和独立的数据文件。PoUW 版的可执行文件名为 `bombyxd-pouw` 和 `bombyx-prover-pouw`。

```bash
bombyxd-pouw --data node.redb run --connect seed.devnet.bombyx.network:18444
```

按[节点运维](node-operations.md)开启本机 RPC，检查 `getinfo` 返回的网络名和链 ID 是否与上表一致。

## 加入矿池

使用自己的挖矿密钥，并指定矿池地址以验证矿池身份。

```bash
bombyx-prover-pouw --pool pool.devnet.bombyx.network:18460 \
  --pool-id dbx1qpv08lejtyr5wtznyqdqc5wmqdt4hwa7r2r4tntqsle0gmde8z78q9ulp4l \
  --key miner.key --worker rig-a
```

密钥配置见[挖矿指南](mining.md)，近期工作量见[矿池统计](https://pool.devnet.bombyx.network/v1/stats)。网络会销毁前 400 个挖矿块的奖励。此后的挖矿奖励在获得奖励的区块之后再经过 500 个挖矿块才结算。挖矿高度超过 400 后才有终局，此前 `final_height` 为零是正常的。这里使用的是挖矿高度，与账本高度不同。

## 购买或提供 AI 推理服务

官方模型为 `qwen3-1.7b`。先在[模型目录](https://gateway.devnet.bombyx.network/v1/info)中查询它的 `manifest`，再从同一 HTTPS 主机读取 `/v1/models/{manifest}/manifest`，获取每千个输入或输出 token 的价格，单位为 atom。分词器位于 `/v1/models/{manifest}/tokenizer`。下单前可查看[在线服务商](https://gateway.devnet.bombyx.network/v1/providers)。

| 角色 | 地址 |
|---|---|
| 网关 | `dbx1q5e0hhd8u9xdwwmudf3yjk86dfxmdn0gpn9v0ruf5tvg8dtavzdxss6mwx4` |
| 服务商 | `dbx1qun6sft3npfpl4gd0zxdslm7qd53y4k7dc0dvwq2nlv6vng039wvs9pv7j4` |
| 仲裁人 | `dbx1qmnpdw9cn945a20uwx02jaard73kqx3t8auyg4wxtmxshxd3szaysqjqm9d` |

- **客户**可以用自己的节点[启动本机桥接](ai-service-customer.md)，在[控制台](https://console.devnet.bombyx.network)上传 JSONL 文件，确认报价后创建批次。
- **服务商**可以[用 CPU 运行模型](ai-service-provider.md)，通过 18470 端口连接加密网关。接单前请核对保证金和仲裁人。
