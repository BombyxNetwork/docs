# 节点运维

运行 Bombyx 节点，将其连接到其他节点，并通过 JSON-RPC 查询它。

## 连接公共开发网

使用 PoUW 版本和独立的数据文件。配置静态节点需要先解析 `seed.devnet.bombyx.network:18444` 的 IP 地址。如果只需发现其他节点，`--seed` 可直接接受域名。

```bash
bombyxd-pouw --data node.redb run --connect seed.devnet.bombyx.network:18444 \
  --json-rpc 127.0.0.1:18911
```

另开终端执行 `bombyxd-pouw rpc --rpc 127.0.0.1:18911 --rpc-cookie node.cookie getinfo`，确认网络为 `bombyx-devnet-pouw`，并与[区块浏览器](https://explorer-api.devnet.bombyx.network/api/stats)对比高度。公共 RPC 限额见[公共开发网](public-devnet.md)。

## 启动独立网络

从源码构建的 `bombyxd` 运行的是开发网络（devnet）。如果你还没有构建，请按照[快速上手](quickstart.md)的第 1–2 步操作。

```bash
bombyxd --data node.redb run --listen 127.0.0.1:18901 --json-rpc 127.0.0.1:18911
```

节点将整条链存储在 `node.redb` 中，每接受一个区块就打印一行日志：

```
[node] bombyx-devnet listening on 127.0.0.1:18901
[node] json-rpc on 127.0.0.1:18911
```

节点会一直运行，直到你按下 Ctrl-C 或发送 `stop` RPC 调用。

### 选项

| 选项 | 默认值 | 作用 |
|---|---|---|
| `--data <file>` | `bombyx-devnet.redb` | 链数据文件 |
| `--listen <ip:port>` | 关闭 | 接受来自其他节点的连接 |
| `--connect <ip:port>` | — | 始终与该节点保持连接。可重复指定 |
| `--seed <host:port>` | — | 向该节点索取其他节点的地址。可重复指定 |
| `--max-outbound <n>` | `8` | 自动连接的节点数量 |
| `--allow-private` | 关闭 | 接受其他节点提供的回环地址和私有地址。仅在私有网络中使用 |
| `--json-rpc <ip:port>` | 关闭 | 启用 JSON-RPC 接口 |
| `--rpc-allow <CIDR>` | — | 允许来自该网段的 JSON-RPC 客户端。`--json-rpc` 使用非回环地址时必须设置 |
| `--mine-key <key>` | 关闭 | 挖矿出块，并将奖励支付给该密钥。需要同时设置 `--vote-keystore` |
| `--mine-interval-ms <ms>` | `0` | 两次挖矿尝试之间的等待时间 |
| `--vote-keystore <file>` | 关闭 | 用于产出账本区块、投票和提供挖矿模板的投票密钥。可重复指定 |
| `--vote-password-file <file>` | — | 文件第一行为所有投票密钥库的密码。不设置时节点会在终端中询问 |
| `--vote-guard <file>` | `<数据文件>.vote-guard.redb` | 防止投票密钥签署两个相互冲突区块的记录。请与投票密钥库放在一起 |

`--data` 和 `--network` 适用于所有命令，可放在子命令之前或之后。运行 `bombyxd run --help` 查看完整列表。

节点之间的所有连接都使用 ML-KEM（一种后量子密钥交换）加密。

## 连接多个节点

启动第二个节点，并将其指向第一个节点：

```bash
bombyxd --data node2.redb run --listen 127.0.0.1:18902 --json-rpc 127.0.0.1:18912 \
  --connect 127.0.0.1:18901
```

第二个节点会从第一个节点下载整条链，然后跟随新区块。只跟随链的节点不需要投票密钥。

## 出块

链上有两种区块。矿工产出**挖矿区块**，区块奖励由挖矿区块挣得。每两秒会跟上一个**账本区块**，由该时隙的领导投票密钥签名，其中包含最新的挖矿区块和等待中的交易。账本高度和挖矿高度分别计数：RPC 结果中的 `height` 是账本高度，`mining_height` 是挖矿高度。

出块的节点需要投票密钥。可以从钱包派生，也可以随机生成：

```bash
bombyxd wallet vote-key --file wallet.json --out vote.json
bombyxd wallet vote-key --random --out vote.json
```

然后带上投票密钥和挖矿密钥启动节点：

```bash
bombyxd --data node.redb run --listen 127.0.0.1:18901 --json-rpc 127.0.0.1:18911 \
  --vote-keystore vote.json --mine-key wallet.json:0
```

`--mine-key` 可以是钱包地址，例如 `wallet.json:0` 表示某个钱包的 0 号地址；也可以是用 `bombyxd keygen --out <file>` 创建的单个密钥。外部矿工和矿池同样需要节点加载投票密钥，因为模板由节点提供，但节点本身不需要 `--mine-key`。

### 奖励与最终确定

每个挖矿区块挣得 10 BOMX。奖励在挣得它的区块之后第 **500 个挖矿区块**结算，届时才能花费。结算之前，[`getseat`](../reference/node-rpc.md#getseat) 显示其为 `pending`；结算之后为 `paid` 或 `burned`。新网络前 400 个挖矿区块的奖励会被销毁。

账本区块在获得足够多投票密钥的确认后成为**最终确定**的区块，最迟在 720 个挖矿区块之后。最终确定的区块永远不会被撤销。钱包和服务在付款所在区块最终确定后才视其为完成；`txstatus` 和 `gettx` 会返回 `final`。

要让新的 devnet 一开始就有可花费的币，先在启动节点前离线挖出最初的区块：

```bash
bombyxd --data node.redb mine --key wallet.json:0 --blocks 1000 --vote-keystore vote.json
```

## JSON-RPC

节点通过 HTTP（`POST /`）和 WebSocket 响应 JSON-RPC 2.0 请求。完整的方法列表见[节点 RPC 参考](../specs/node-rpc.md)。

### 身份验证

每个请求都需要 HTTP Basic 认证。默认情况下，节点会把一个随机密码写入数据文件旁的 cookie 文件（例如 `node.cookie`），并在每次启动时重新生成它。该文件只有一行 `__cookie__:<password>`，即用户名和密码。

如需改用固定密码，请使用 `--rpc-user <name> --rpc-password-file <file>` 启动节点。节点会读取该文件的第一行。

节点只接受来自回环地址以及 `--rpc-allow` 所列网段的连接。不要将 JSON-RPC 暴露到互联网：任何持有密码的人都能控制该节点。

### 调用方法

所有 `bombyxd` 客户端命令都使用相同的连接选项。把它们存进一个 shell 数组：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyxd rpc "${RPC[@]}" getinfo
```

```
{"chain_id":"e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078","final_height":1099,"height":1189,"mempool":{"bytes":0,"txs":0},"mining_height":2504,"network":"bombyx-devnet","orphans":0,"peers":0,"state_root":"534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b","tip":"89c89b7acefc811b2b2248c6228be42b71cfbf59264c01703c8ef3c58712812f876902516602aa9e053765a9610419e0","version":"0.1.0"}
```

`bombyxd rpc <method> [params]` 接受 JSON 数组或对象形式的参数。字符串结果按原样打印；其他结果打印为一行 JSON。错误输出到 stderr，并以退出码 1 退出：

```
error: rpc -32601: method not found: nosuch
```

使用 curl：

```bash
curl -s --user "$(cat node.cookie)" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getblockhash","params":[0]}' http://127.0.0.1:18911/
```

```
{"id":1,"jsonrpc":"2.0","result":"1149fea1c1b979c1cd15bd6b61ab13f56638842291253b09a3050b9e893f5d18c2defead7bd63425cc2d10dcae5877e7"}
```

### 常用方法

| 任务 | 命令 |
|---|---|
| 链各高度和链顶 | `bombyxd node-info "${RPC[@]}"` |
| 已连接的节点 | `bombyxd node-peers "${RPC[@]}"` |
| 某高度的区块 ID | `bombyxd rpc "${RPC[@]}" getblockhash '[1]'` |
| 区块 | `bombyxd rpc "${RPC[@]}" getblock '[1, 1]'` |
| 交易 | `bombyxd rpc "${RPC[@]}" gettx '["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]'` |
| 交易状态 | `bombyxd rpc "${RPC[@]}" txstatus '["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]'` |
| 某地址上的币 | `bombyxd rpc "${RPC[@]}" getutxos '["dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2"]'` |
| 某地址的交易 | `bombyxd rpc "${RPC[@]}" getaddresstxs '["dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2"]'` |
| 某个挖矿区块的奖励 | `bombyxd rpc "${RPC[@]}" getseat '[1400]'` |
| 手续费估算 | `bombyxd rpc "${RPC[@]}" estimatefee` |
| 封禁某 IP 地址一小时 | `bombyxd rpc "${RPC[@]}" ban '["<ip>", 3600]'` |
| 停止节点 | `bombyxd rpc "${RPC[@]}" stop` |

RPC 结果中的金额是以 atom 为单位的十进制字符串。1 BOMX = 100,000,000 atom。

## 使用单个密钥转账

[钱包](wallet.md)指南介绍了如何从钱包付款。要从单个密钥文件付款：

```bash
read -r -p "Recipient address: " RECIPIENT
bombyxd node-send "${RPC[@]}" --key miner --to "$RECIPIENT" --amount 1.5
```

```
txid 2bf49635bccf3ac0a25fc63437e3598f4ae0485a2780e07215ba9a7399cf99791cbcba43efd5685a147901fc928b1892
fee 0.00014734 BOMX size 7367
```

`--amount` 以 BOMX 为单位，最多 8 位小数。手续费默认为每交易字节 2 atom；设置 `--fee <atoms>` 可以修改。

## 故障排查

| 消息 | 解决方法 |
|---|---|
| `HTTP 401` | cookie 文件不对，或节点已重启并写入了新的 cookie |
| `unexpected argument '--rpc 127.0.0.1:18911 --rpc-cookie node.cookie' found` | zsh 不会把字符串变量拆分成多个参数。请把 `RPC` 定义为数组：`RPC=(…)` |
| `insufficient spendable funds` | 区块奖励尚未结算（需 500 个挖矿区块），或有一笔待确认交易已经花费了这些币 |
| `--mine-key needs --vote-keystore` | 挖矿节点需要投票密钥。用 `bombyxd wallet vote-key` 创建 |
| `address is for the … network, this node runs …` | 该地址属于其他网络 |
| `testnet requires real PoUW certificates …` | 从源码构建的 `bombyxd` 只运行 devnet。去掉 `--network testnet` |
| 使用非回环 `--json-rpc` 地址时节点拒绝启动 | 添加 `--rpc-allow <CIDR>` |
