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
| 区块浏览器 | <https://explorer.devnet.bombyx.network> |
| [索引器 API](../reference/explorer-api.md) | [https://explorer-api.devnet.bombyx.network](https://explorer-api.devnet.bombyx.network/api/health) |
| 钱包 | <https://wallet.devnet.bombyx.network> |
| 水龙头 | <https://faucet.devnet.bombyx.network> |
| AI 控制台 | <https://console.devnet.bombyx.network> |
| 服务商面板 | <https://provider.devnet.bombyx.network> |
| [JSON-RPC](../reference/node-rpc.md) | `https://rpc.devnet.bombyx.network/` |
| [矿池统计](../specs/pool-api.md) | <https://pool.devnet.bombyx.network/v1/stats> |
| 网关模型目录 | <https://gateway.devnet.bombyx.network/v1/info> |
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

从 [mining 仓库](https://github.com/BombyxNetwork/mining)用 Docker 构建 PoUW 节点。以下命令请在同一个 Bash 会话中执行。

构建 PoUW 节点镜像时内存峰值约 6 GiB。请确保 Docker 至少有 8 GiB 可用内存，必要时先停掉其他容器。

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
scripts/build-images.sh pouw
source scripts/image-tag.sh
IMAGE="bombyx-pouw-node:$POUW_TAG"
```

构建输出的 `built:` 行列出镜像名，标签脚本会将对应标签写入 `POUW_TAG`。用独立的数据目录启动节点。Docker 仅在宿主机的回环地址发布 JSON-RPC 端口，节点允许 Docker 网桥的网关转发宿主机请求。

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
DATA="$HOME/.bombyx/devnet-pouw"
mkdir -p "$DATA"
GATEWAY=$(docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}')
docker run -d --init --name bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$DATA:/data" -p 127.0.0.1:18911:18911 \
  --entrypoint "$NODE" "$IMAGE" --network devnet --data /data/node.redb run \
  --connect seed.devnet.bombyx.network:18444 \
  --json-rpc 0.0.0.0:18911 --rpc-allow "$GATEWAY/32"
```

节点启动后，用容器内的命令行工具查询节点。

```bash
docker exec bombyx-devnet "$NODE" rpc --rpc 127.0.0.1:18911 \
  --rpc-cookie /data/node.cookie getinfo
```

确认 `network` 为 `bombyx-devnet-pouw`，`chain_id` 为 `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e`。再次执行该命令，确认 `height` 在增长，并与[区块浏览器的高度](https://explorer-api.devnet.bombyx.network/api/stats)对比。

节点将 `node.redb` 和 `node.cookie` 写入宿主机的 `$HOME/.bombyx/devnet-pouw` 目录。用 curl 验证映射端口和 cookie。[bombyx-client](ai-service-customer.md) 使用同一地址和 cookie 文件。

```bash
printf 'user = "%s"\n' "$(cat "$DATA/node.cookie")" | curl -fsS -K - \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo","params":[]}' http://127.0.0.1:18911/
```

用 `docker stop bombyx-devnet` 停止节点，用 `docker start bombyx-devnet` 恢复同步。

## 用命令行转账

从 [bombyx 仓库](https://github.com/BombyxNetwork/bombyx)构建的 `bombyxd` 只能为本地网络签署交易。公共开发网使用 PoUW 节点镜像中的 `bombyxd-pouw`。等 `bombyx-devnet` 同步完成且[钱包](wallet.md)收到 BOMX 后，进入存放 `wallet.json` 的目录。

以下命令发送 0.1 BOMX。按提示输入收款地址和钱包密码。`wallet send` 会改写钱包文件，因此要以可写方式挂载整个目录，不能只挂载只读的钱包文件。

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
IMAGE=$(docker inspect --format '{{.Config.Image}}' bombyx-devnet)
read -r -p "Recipient address: " RECIPIENT &&
docker run --rm -it --network container:bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$PWD:/w" -v "$HOME/.bombyx/devnet-pouw:/data" \
  --entrypoint "$NODE" "$IMAGE" wallet send --file /w/wallet.json \
  --rpc 127.0.0.1:18911 --rpc-cookie /data/node.cookie \
  --to "$RECIPIENT" --amount 0.1
```

在[区块浏览器](https://explorer.devnet.bombyx.network)中搜索命令返回的 `txid`，查看交易是否已确认。

## 加入矿池

沿用上面的镜像和 `NODE` 变量，把自己的挖矿密钥 `miner.key` 放在当前目录，并指定矿池地址以验证矿池身份。

```bash
docker run --rm --init --user "$(id -u):$(id -g)" -v "$PWD/miner.key:/miner.key:ro" \
  --entrypoint "${NODE%/*}/bombyx-prover-pouw" "$IMAGE" --pool pool.devnet.bombyx.network:18460 \
  --pool-id dbx1qpv08lejtyr5wtznyqdqc5wmqdt4hwa7r2r4tntqsle0gmde8z78q9ulp4l \
  --key /miner.key --worker rig-a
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
