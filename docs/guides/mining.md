# 挖矿

可以通过浏览器、Android 官方安装包，或使用 `bombyx-miner` Docker 镜像（加入矿池或连接自己的节点）挖取 BOMX。

## 挖矿的工作方式

Bombyx 使用有用工作量证明（Proof of Useful Work，PoUW）。对于每个区块，矿工要计算一次由区块头派生的大型矩阵乘法。当结果满足难度目标时，矿工会生成一份零知识证书，证明这次计算确实已经完成。节点无需重复计算即可验证证书。

在矿池中，矿工针对一个更容易的目标提交份额。矿池按每个矿工在最近一个窗口内贡献的工作量，按比例分配区块奖励（PPLNS）。

## 浏览器一键挖矿（电脑与 iOS / Android）

零安装即可在开发网开挖：

1. 在手机或电脑浏览器中打开[网页矿机](https://mine.devnet.bombyx.network)（iOS 用户可直接在 Safari 中挖矿）。
2. 填入来自 [Bombyx 钱包](wallet.md)的 `dbx1…` 收款地址（也支持通过 `https://mine.devnet.bombyx.network/?address=<你的地址>` 预填）。私钥不会进入浏览器。
3. 点击 **Start**。页面在支持 WebGPU 的浏览器上自动启用 GPU 加速（启动时与 WASM 参考核逐位校验一致），其余设备自动降级为多线程 WASM SIMD。

网页矿机通过 HTTPS 向公共矿池提交明文份额（`0x8005`），份额命中区块目标时由矿池代为生成零知识证明。手机端挖矿时请保持页面处于前台。

## Android 原生挖矿（官方签名 APK）

Android 8.0 及以上（`arm64-v8a`）设备可从[下载页](https://bombyx.network/download)或 [GitHub Releases](https://github.com/BombyxNetwork/mining/releases/tag/mobile-v0.1.2) 获取官方签名直下 APK：

- 原生 Rust ARM64 多核 PoUW 挖矿，内置充电与温控门控
- 可选下载离线 `Qwen3.5-0.8B` int7 模型，在端侧推理 Prefill 阶段边推理边挖矿
- 收益直接打入你填写的 `dbx1…` 地址

## 使用 Docker 挖矿（`bombyx-miner`）

`bombyx-miner` 镜像包含一个 CPU 证明器和一个负责配置它的启动器。

## 环境要求

- Linux（x86_64 或 arm64）上的 Docker，或 Docker Desktop
- 多核 CPU 以及约 4 GB 空闲内存。每份证书需要数秒才能生成。

克隆 [mining 仓库](https://github.com/BombyxNetwork/mining)及其子模块。矿工镜像以 PoUW 节点镜像为基础，请先构建节点镜像。如果已在 mining 目录中构建过节点，只需在 mining 目录下运行最后一条命令。

构建 PoUW 节点镜像时内存峰值约 6 GiB。请确保 Docker 至少有 8 GiB 可用内存，必要时先停掉其他容器。

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
scripts/build-images.sh pouw
scripts/build-images.sh miner
```

将下文的 `bombyx-miner:<tag>` 替换为最后一行 `built:` 中的完整镜像名。

请始终给 `docker run` 加上 `--init`，这样 `docker stop` 能立即停止矿工。

## 在矿池中挖矿

公共矿池的地址为 `pool.devnet.bombyx.network:18460`。指定[矿池信息](https://pool.devnet.bombyx.network/v1/info)中的矿池身份。连接其他矿池时请同时替换两项。

```bash
docker run -d --init --name bombyx-miner -v bombyx-miner:/data \
  bombyx-miner:<tag> --pool "pool.devnet.bombyx.network:18460" \
  --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --worker rig-a
```

首次启动时，矿工会在 `bombyx-miner` 卷中创建一个密钥，并打印你的地址：

```bash
docker logs bombyx-miner
```

```
[miner] created key /data/miner.key (back it up: it owns your mining rewards)
[miner] address dbx1qtnmks5ujkjhda0327k6thfz4954qkfzxkpek9k072zac7294l5yshkvv6p
[prover] pool height 119 seal 0.001s cert 8 B -> Share { seq: 0 }
```

你的奖励归属于这个密钥。请备份它：

```bash
docker run --rm -v bombyx-miner:/data -v "$PWD":/backup --entrypoint cp \
  bombyx-miner:<tag> /data/miner.key /backup/miner.key
```

使用同一个卷重启时会沿用该密钥。

### 多台机器

多台机器可以挖到同一个地址。把 `miner.key` 复制到每台机器上，并为每台机器设置不同的 `--worker` 名称，这样矿池会分别统计它们。worker 名称最长 32 个字符，取自 `A-Z a-z 0-9 . _ -`。

### 明文份额

使用 `--plain-shares true` 时，矿工向矿池发送每次中标计算的原始数据，而不是证书。只有当某个份额挖出区块时，矿池才会生成证书。这样占用的 CPU 少得多，但矿池能看到你计算输入的一部分，因此只应在你信任的矿池中使用。

## 配置文件

不必每次都传入选项，可以将它们写入 `/data/miner.toml`：

```toml
pool = "pool.devnet.bombyx.network:18460"
pool_id = "dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d"
worker = "rig-b"
```

```bash
docker run -d --init --name bombyx-miner -v bombyx-miner:/data \
  -v "$PWD/miner.toml:/data/miner.toml:ro" bombyx-miner:<tag>
```

命令行选项会覆盖配置文件。使用 `--config <file>` 指定其他路径。

| 键 | 选项 | 默认值 | 含义 |
|---|---|---|---|
| `mode` | `--mode` | 设置了 `pool` 时为 `pool`，否则为 `solo` | `pool` 或 `solo` |
| `pool` | `--pool` | — | 矿池端点 |
| `pool_id` | `--pool-id` | — | 预期的矿池地址 |
| `key` | `--key` | `/data/miner.key` | 接收矿池奖励的密钥。不存在时自动创建 |
| `worker` | `--worker` | 无 | worker 名称 |
| `plain_shares` | `--plain-shares` | `false` | 发送明文份额 |
| `rpc` | `--rpc` | — | 独立挖矿：节点 JSON-RPC 地址 |
| `rpc_cookie` | `--rpc-cookie` | — | 独立挖矿：节点 cookie 文件 |
| `payee` | `--payee` | — | 独立挖矿：接收区块奖励的地址 |
| `interval_ms` | `--interval-ms` | `0` | 两次尝试之间的间隔，单位为毫秒 |
| `yield_to` | `--yield-to` | 无 | 与推理 worker 共用的锁文件。worker 运行时矿工暂停，参见[接单时挖矿](ai-service-provider.md#接单时挖矿) |
| `network` | `--network` | `devnet` | 用于显示地址的网络 |

该文件接受 `key = value` 形式的行，值可以是带引号的字符串、整数、`true` 或 `false`，并支持 `#` 注释。其他任何内容（包括未知的键）都会使矿工报错停止，错误信息会指明出错的行。

## 独立挖矿

独立挖矿需要你自己的节点，而且节点需要投票密钥：它用投票密钥提供挖矿模板并签署账本区块。本例用同一个镜像同时运行节点和矿工。矿工共享节点的网络，并读取节点的 cookie 文件。

在宿主机上把投票密钥密码写进 `vote.pw` 的第一行，并确保容器用户可以读取。然后运行：

```bash
docker volume create bombyx-node
docker volume create bombyx-miner
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw

docker run --rm -v bombyx-miner:/data --entrypoint $NODE bombyx-miner:<tag> keygen --out /data/miner.key
docker run --rm -it -v bombyx-node:/node --entrypoint $NODE bombyx-miner:<tag> \
  wallet vote-key --random --out /node/vote.json

docker run -d --name bombyx-node -v bombyx-node:/node -v "$PWD/vote.pw:/run/vote.pw:ro" \
  --entrypoint $NODE bombyx-miner:<tag> --data /node/chain.redb run --json-rpc 127.0.0.1:18445 \
  --vote-keystore /node/vote.json --vote-password-file /run/vote.pw

docker run -d --init --name bombyx-solo --network container:bombyx-node \
  -v bombyx-node:/node:ro -v bombyx-miner:/data \
  bombyx-miner:<tag> --mode solo --rpc 127.0.0.1:18445 --rpc-cookie /node/chain.cookie --payee <your address>
```

`wallet vote-key` 会让你设置投票密钥密码，请使用 `vote.pw` 中的密码。将 `keygen` 打印的地址或任意钱包地址用作 `--payee`。矿工挖到区块时，日志会显示该区块的挖矿高度：

```
[prover] height 4411 id 16e322b0c1bfe47565350ac2d595c1ee5a5b08326ddde32fb6bb1b614f70b8178c0a43067eca55bfe4d6f2c64d4702fc reward 1000000000 seal 0.001s cert 8 B -> Accepted
```

奖励在 500 个挖矿区块之后结算，届时才能花费。可以用节点的 [`getseat`](../reference/node-rpc.md#getseat) 方法查看。

如需将你的节点连接到其他节点，参见[节点运维](node-operations.md)。

## 查看奖励和算力

将下面的官方矿工地址替换为自己的地址。

```bash
curl https://pool.devnet.bombyx.network/v1/miner/dbx1q87dy6hawqla9dkp2l8ly0382yv47g5wj9krf5wtqyxl73vtwe7eqpuyatm
```

| 字段 | 含义 |
|---|---|
| `shares`、`work` | 已接受的份额和总工作量 |
| `pending_atoms` | 尚未结算的区块中的奖励 |
| `matured_atoms`、`owed_atoms`、`in_flight_atoms`、`paid_atoms` | 分别为已结算、应付给你、正在支付和已支付的奖励 |
| `hashrate.rate` | 最近 15 分钟内每秒的工作量 |
| `hashrate.workers[]` | 每个 worker 的相同数据 |

金额以 atom 为单位；1 BOMX = 100,000,000 atom。最初几分钟内显示的算力会偏低。所有字段见[矿池 API 参考](../specs/pool-api.md)。

## 故障排查

| 消息 | 解决方法 |
|---|---|
| `rejected: server 409: stale job` | 在为你的份额生成证明期间出现了新区块。偶尔被拒绝属于正常现象 |
| `rejected: server 409: duplicate share` | 两台使用相同密钥的机器处理了同一个任务。为每台机器设置各自的 worker 名称 |
| `rejected: server 429: … too many shares` | 共用同一地址和 IP 的机器过多。使用不同的密钥，或添加 `--interval-ms` |
| `rejected: server 401` | 你的时钟偏差超过 2 分钟。请同步时钟 |
| `pool reports address …, expected …` | 该端点不属于你预期的矿池。停止挖矿并检查端点 |
| 反复出现 `fetch: connect …` | 无法连接矿池。检查端点和防火墙 |
| `/data/miner.key` 上出现 `Permission denied` | 该密钥必须属于容器用户，且权限为 0600 |
| `docker stop` 需要 10 秒 | 添加 `--init` |
