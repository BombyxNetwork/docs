# 节点 RPC 参考

节点 RPC 让钱包、矿工、区块浏览器和其他服务能够读取链上数据、提交交易，并接收 Bombyx 节点的实时通知。它是通过 HTTP 和 WebSocket 提供的 JSON-RPC 2.0 API。

本页介绍如何发送请求和解读响应。传输、限额和方法约定见[节点 RPC规范](../specs/node-rpc.md)。

## 连接

### 公共 RPC

向 `https://rpc.devnet.bombyx.network/` 发送 HTTPS POST，每次一条 JSON-RPC 请求，无需凭据。支持的方法和频率见[公共 RPC 限额](../guides/public-devnet.md#公共-rpc-限额)。批量调用、订阅和管理操作请使用自己的节点。

```bash
curl -fsS -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo","params":[]}' https://rpc.devnet.bombyx.network/
```

核对响应中的 `id` 与请求是否一致，即使 HTTP 返回 200 也要检查 `error`。遇到 `-32601` 时检查方法名，遇到 `-32602` 时检查参数类型和长度。公共端点对不开放的方法返回 HTTP 403。遇到 HTTP 429 时请等待后再重试。

在 [`getinfo`](#getinfo) 的结果中，`height` 和 `tip` 标识最新账本块，`final_height` 是最近一个最终账本块的高度。奖励和截止时间使用挖矿高度 `mining_height`。

- 将账本高度传给 [`getblockhash`](#getblockhash)，再用返回的区块 ID 调用 [`getreceipts`](#getreceipts)，核对合约执行结果。
- 将 96 位十六进制交易 ID 传给 [`txstatus`](#txstatus)，检查交易是否入块。
- 将 64 位十六进制账户 ID 传给 [`getaccount`](#getaccount)，查看合约状态。

### 启动自建节点

JSON-RPC 默认关闭。使用 `--json-rpc` 开启：

```bash
bombyxd --data node.redb run --listen 127.0.0.1:18901 --json-rpc 127.0.0.1:18911
```

| 选项 | 说明 |
|---|---|
| `--json-rpc <ip:port>` | 监听地址 |
| `--rpc-allow <CIDR>` | 同时接受来自此网段的客户端。可重复指定。当 `--json-rpc` 不是回环地址时必须提供，否则节点不会启动 |
| `--rpc-user <name>` | 使用固定用户名代替 cookie。必须同时提供 `--rpc-password-file` |
| `--rpc-password-file <file>` | 首行为密码的文件。必须同时提供 `--rpc-user` |

始终接受来自回环地址的客户端。对于既不是回环地址、也不在 `--rpc-allow` 网段内的地址，其连接会被关闭，不会收到响应。

### 鉴权

自建节点的每个 HTTP 请求和每次 WebSocket 升级都需要 HTTP Basic 鉴权。有两种设置凭据的方式：

- **Cookie（默认）。** 每次启动时，节点都会将 `__cookie__:<64 hex characters>` 写入一个只有文件所有者可读的文件。该文件与数据文件位于同一目录，扩展名为 `.cookie`：对于 `node.redb`，对应文件为 `node.cookie`。文件内容为用户名和密码。每次启动都会生成新密码，`stop` 方法会删除该文件。
- **用户名和密码。** 使用 `--rpc-user <name> --rpc-password-file <file>` 启动节点。此时不会写入 cookie 文件。用户名不能包含 `:`，密码不能通过命令行传入。

任何持有这些凭据的人都可以控制节点，包括停止节点。

### 发送请求

发送 `POST /`，请求体使用 JSON-RPC 格式：

```bash
curl -s --user "$(cat node.cookie)" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo"}' http://127.0.0.1:18911/
```

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
    "final_height": 1099,
    "height": 1189,
    "mempool": {
      "bytes": 0,
      "txs": 0
    },
    "mining_height": 2504,
    "network": "bombyx-devnet",
    "orphans": 0,
    "peers": 0,
    "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
    "tip": "89c89b7acefc811b2b2248c6228be42b71cfbf59264c01703c8ef3c58712812f876902516602aa9e053765a9610419e0",
    "version": "0.6.0"
  }
}
```

`bombyxd rpc` 可从命令行发起相同的调用：

```bash
bombyxd rpc --rpc 127.0.0.1:18911 --rpc-cookie node.cookie getinfo
```

在方法名后以 JSON 数组或对象传入参数：

```bash
bombyxd rpc --rpc 127.0.0.1:18911 --rpc-cookie node.cookie getblockhash '[183]'
```

使用密码鉴权时，将 `--rpc-cookie` 替换为 `--rpc-user` 和 `--rpc-password-file`。命令仅输出结果：字符串原样输出，其他类型以单行 JSON 输出。失败时，向 stderr 输出 `error: rpc <code>: <message>`，若有错误数据则附在后面，并以退出码 1 退出。

### 参数

`params` 可以是按方法参数表顺序排列的数组，也可以是以参数名为键的对象。以下两种写法等价：

```json
{"jsonrpc":"2.0","id":1,"method":"getblock","params":[183,0]}
```

```json
{"jsonrpc":"2.0","id":1,"method":"getblock","params":{"block":183,"verbosity":0}}
```

省略可选参数或传入 `null` 即使用默认值。数组中多余的元素和未知参数名都会报错。

### 批量请求

发送包含 1 到 50 个请求的数组，即可在一次往返中执行这些请求。响应也是数组，顺序与请求相同。

```json
[
  {"jsonrpc":"2.0","id":1,"method":"getinfo"},
  {"jsonrpc":"2.0","id":2,"method":"getmempool"}
]
```

不带 `id` 的请求是通知：节点执行请求但不回复。如果整个 HTTP 请求全部由通知组成，则返回 HTTP 204，且没有响应体。

### WebSocket

使用相同的 Basic 鉴权连接到 `ws://<ip:port>/`。每个文本帧包含一个请求或一组批量请求，回复也以文本帧发送。所有方法都可通过 WebSocket 调用。[订阅](#订阅)只能通过 WebSocket 使用。

## 约定

### 编码

| 值 | 编码 |
|---|---|
| 金额 | 以 atoms 为单位的十进制字符串，例如 `"150000000"`。1 BOMX = 100,000,000 atoms |
| 区块 ID、交易 ID、订单 ID | 96 位小写十六进制字符 |
| 程序 ID、账户 ID | 64 位小写十六进制字符 |
| 交易、区块等二进制数据 | 小写十六进制，不带 `0x` |
| 高度、计数、大小、 gas | JSON number，小于 2^53 |
| 时间 | JSON number，Unix 秒 |
| 地址参数 | 节点所属网络的 Bech32m 文本，例如 `dbx1…`，或 64 位十六进制字符 |

### 高度与最终确定

链上有两种区块。矿工产出**挖矿区块**，其中包含区块奖励。每两秒会跟上一个**账本区块**，它收录最新的挖矿区块并为交易排序。`height` 始终是账本高度。`mining_height` 统计挖矿区块；订单截止期限和奖励结算都以它为准。

区块在获得足够多投票密钥的确认后成为**最终确定**的区块，最迟在其深度达到 720 个挖矿区块时。最终确定的区块永远不会被撤销。付款所在区块最终确定后，才应视为完成。

大多数查询在没有匹配项时返回 `null`，不会报错。示例取自本地链，地址和 ID 均为完整值，`…` 表示省略的二进制数据。

### 限额

| 项目 | 限额 | 超限时 |
|---|---|---|
| 连接数，包括 WebSocket | 64 | HTTP 503，并关闭连接 |
| 请求体或 WebSocket 消息 | 8 MiB | HTTP 413；WebSocket 连接关闭 |
| 每批请求数 | 50 | 整批返回一个 `-32600` 错误 |
| 发送请求头的时间 | 10 s | 关闭连接 |
| 发送请求体的时间 | 10 s | HTTP 408 |
| 每个连接的 `newtip` 和 `newtx` 订阅数 | 合计 16 | 错误 `-32005` |
| 每个连接的 `addr:` 订阅数 | 64 | 错误 `-32005` |
| 每个连接的未读通知数 | 256 | WebSocket 以关闭码 1008 关闭 |

### 错误

请求到达 JSON-RPC 层后，即使失败也会返回 HTTP 200。失败响应中包含一个 `error` 对象，其中有 `code`、`message`，有时还包含 `data`：

```json
{
  "error": {
    "code": -32601,
    "message": "method not found: nosuchmethod"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

| 代码 | 含义 |
|---|---|
| `-32700` | 请求不是有效的 JSON |
| `-32600` | 请求对象无效、批量请求为空，或一批超过 50 个请求 |
| `-32601` | 方法不存在 |
| `-32602` | 参数个数、类型或格式错误，包括十六进制长度错误和地址属于其他网络 |
| `-32603` | 节点内部错误，例如存储失败 |
| `-32001` | 交易被拒绝。`data` 为原因 |
| `-32002` | 区块被拒绝。`data` 为原因 |
| `-32003` | 挖矿模板未知或已过期 |
| `-32004` | 该方法只能通过 WebSocket 调用 |
| `-32005` | 此连接的订阅过多 |
| `-32006` | 另一次 `simulatecall` 正在执行 |

在到达 JSON-RPC 层之前发生的错误使用 HTTP 状态码：

| 状态码 | 含义 |
|---|---|
| 400 | 无法读取请求体 |
| 401 | 凭据缺失或错误。包含响应头 `WWW-Authenticate: Basic realm="bombyxd"` |
| 405 | 既不是 `POST`，也不是 WebSocket 升级请求 |
| 408 | 请求体读取耗时超过 10 秒 |
| 413 | 请求体大于 8 MiB |
| 503 | 已有 64 个连接 |

## 链

### getinfo

返回节点及其最佳链的状态。

**参数**

无。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `network` | string | 网络名称 |
| `chain_id` | string (hex) | 链 ID |
| `height` | number | 最佳链的账本高度 |
| `mining_height` | number | 最佳链的挖矿高度 |
| `final_height` | number | 最新的最终确定区块的账本高度 |
| `tip` | string (hex) | 最佳链上最新账本区块的 ID |
| `state_root` | string (hex) | 链尖区块执行后所有合约账户的根哈希 |
| `peers` | number | 已连接节点数 |
| `mempool.txs` | number | 交易池中的交易数 |
| `mempool.bytes` | number | 这些交易的总大小，以字节为单位 |
| `orphans` | number | 节点在等待父区块时暂存的区块数 |
| `version` | string | 节点软件版本 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getinfo"}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
    "final_height": 1099,
    "height": 1189,
    "mempool": {
      "bytes": 0,
      "txs": 0
    },
    "mining_height": 2504,
    "network": "bombyx-devnet",
    "orphans": 0,
    "peers": 0,
    "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
    "tip": "89c89b7acefc811b2b2248c6228be42b71cfbf59264c01703c8ef3c58712812f876902516602aa9e053765a9610419e0",
    "version": "0.6.0"
  }
}
```

### getblockhash

返回最佳链上指定高度的账本区块 ID。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `height` | number | 是 | 账本高度 |

**结果**

string (hex)：区块 ID；如果高度高于链尖，则为 `null`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblockhash", "params": [1051]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068"
}
```

高于链尖的高度：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblockhash", "params": [1000000000]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": null
}
```

### getblock

根据高度或 ID 返回账本区块。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `block` | number or string | 是 | 最佳链上的账本高度或区块 ID。ID 也可以指向侧链上的区块 |
| `verbosity` | number | 否，默认 `1` | `0` 返回十六进制编码的区块，`1` 返回包含交易 ID 的对象，`2` 返回包含完整交易的对象 |

**结果**

区块不存在时返回 `null`。当 `verbosity` 为 `0` 时，返回 string (hex)，即编码后的区块。否则返回对象：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 区块 ID |
| `height` | number | 账本高度 |
| `mining_height` | number | 该区块之后的挖矿高度：它或其祖先收录的最新挖矿区块的高度 |
| `active` | boolean | 区块在最佳链上时为 `true`，在侧链上时为 `false` |
| `final` | boolean | 区块已最终确定时为 `true` |
| `size` | number | 编码后区块的大小，以字节为单位 |
| `header` | object | [`getblockheader`](#getblockheader) 中列出的区块头字段，从 `version` 到 `hex` |
| `mined[].id` | string (hex) | 该区块收录的某个挖矿区块的 ID |
| `mined[].height` | number | 其挖矿高度 |
| `mined[].coinbase` | string (hex) | 其区块奖励交易的 ID |
| `aux.votes` | number | 区块携带的投票数 |
| `aux.evidence` | number | 区块携带的重复签名证据数 |
| `aux.final_proof` | boolean | 区块携带使更早区块最终确定的证明时为 `true` |
| `txids` | array of strings (hex) | 按区块顺序排列的交易 ID：先是 `mined` 的奖励交易，然后是其他交易。仅在 `verbosity` 为 `1` 时返回 |
| `txs` | array of objects | 按相同顺序排列的交易。仅在 `verbosity` 为 `2` 时返回 |
| `txs[].txid` | string (hex) | 交易 ID |
| `txs[].hex` | string (hex) | 编码后的交易 |

**示例**

下面的区块收录了八个挖矿区块；响应只列出第一个，以及第一个和最后一个交易 ID。

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblock", "params": ["5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068", 1]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "active": true,
    "aux": {
      "evidence": 0,
      "final_proof": false,
      "votes": 1
    },
    "final": true,
    "header": {
      "aux_root": "0b5f268be566f23323d1a5fc50e4b17191b49d8df0287e4a457be63b38045ad19d3aa4fcbab5832a4bd6f4998226ea10",
      "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
      "final_epochs": 68,
      "hex": "01000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…",
      "leader_key": "0bc795b49686b142c5e3963fa24edf4db0a0c37ecc9379287fb23c8f28d33a35ccf23850b376cc6e9fe49bc966b13eed",
      "mined_root": "2a3fa76039c9d99be07d8f017f0158ec3753e343e4b2a667a50871d37878a174e6e1b12b4277e74857f534ef8247023d",
      "parent": "362f12bd5bb808db3bd7412a1dc1098c836a13f660b0d5545e2f5f6ae6c451ff2aca59ae8c234a42b78593583ad33f29",
      "slot": 280541,
      "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
      "time": 1797133882,
      "tx_root": "cfb1ab64ae43cafd925f9b56910abc571bca1fbf1656ac5f881296ea81639dcb033d08b7c2aeaa1f48926fa50db2b92d",
      "version": 1
    },
    "height": 1051,
    "id": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "mined": [
      {
        "coinbase": "fb6fac44bf4cf03628fbdc733d2e55015d85cdfb7219720395e608e7569c3be1216dd25b15575566370b053fedff7e92",
        "height": 1393,
        "id": "c3cdc1aebdbf7b91582d064479be52ed716ddbdc9324bdaae375ae7b23d61a713ecc7e97123d79c280b38ab72b42bbf7"
      }
    ],
    "mining_height": 1400,
    "size": 26852,
    "txids": [
      "fb6fac44bf4cf03628fbdc733d2e55015d85cdfb7219720395e608e7569c3be1216dd25b15575566370b053fedff7e92",
      "e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"
    ]
  }
}
```

`verbosity` 为 `0` 时：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblock", "params": [1051, 0]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "01000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…"
}
```

**错误**

如果 `block` 既不是高度也不是区块 ID，或 `verbosity` 大于 2，则返回 `-32602`：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblock", "params": ["xyz"]}
```

响应：

```json
{
  "error": {
    "code": -32602,
    "message": "block must be a height or a 96-hex block id"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

### getblockheader

根据高度或 ID 返回账本区块头。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `block` | number or string | 是 | 最佳链上的账本高度或区块 ID。ID 也可以指向侧链上的区块 |

**结果**

区块不存在时返回 `null`。否则返回对象：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 区块 ID |
| `height` | number | 账本高度 |
| `mining_height` | number | 该区块之后的挖矿高度：它或其祖先收录的最新挖矿区块的高度 |
| `active` | boolean | 区块在最佳链上时为 `true`，在侧链上时为 `false` |
| `final` | boolean | 区块已最终确定时为 `true` |
| `version` | number | 区块格式版本 |
| `chain_id` | string (hex) | 链 ID |
| `slot` | number | 产出该区块的时隙。每个时隙 2 秒 |
| `time` | number | 时隙开始时间，以 Unix 秒表示 |
| `parent` | string (hex) | 上一个账本区块的 ID |
| `mined_root` | string (hex) | 该区块收录的挖矿区块的根哈希 |
| `tx_root` | string (hex) | 区块内交易的根哈希 |
| `state_root` | string (hex) | 该区块执行后所有合约账户的根哈希 |
| `leader_key` | string (hex) | 为该区块签名的投票密钥 |
| `final_epochs` | number | 截至该区块已最终确定的投票届数 |
| `aux_root` | string (hex) | 区块携带的投票和证据的根哈希 |
| `hex` | string (hex) | 编码后的区块头，364 字节 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblockheader", "params": [1051]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "active": true,
    "aux_root": "0b5f268be566f23323d1a5fc50e4b17191b49d8df0287e4a457be63b38045ad19d3aa4fcbab5832a4bd6f4998226ea10",
    "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
    "final": true,
    "final_epochs": 68,
    "height": 1051,
    "hex": "01000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…",
    "id": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "leader_key": "0bc795b49686b142c5e3963fa24edf4db0a0c37ecc9379287fb23c8f28d33a35ccf23850b376cc6e9fe49bc966b13eed",
    "mined_root": "2a3fa76039c9d99be07d8f017f0158ec3753e343e4b2a667a50871d37878a174e6e1b12b4277e74857f534ef8247023d",
    "mining_height": 1400,
    "parent": "362f12bd5bb808db3bd7412a1dc1098c836a13f660b0d5545e2f5f6ae6c451ff2aca59ae8c234a42b78593583ad33f29",
    "slot": 280541,
    "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
    "time": 1797133882,
    "tx_root": "cfb1ab64ae43cafd925f9b56910abc571bca1fbf1656ac5f881296ea81639dcb033d08b7c2aeaa1f48926fa50db2b92d",
    "version": 1
  }
}
```

### getseat

返回某个挖矿区块的奖励状态。每个挖矿区块的奖励，连同它作为账本领导者挣得的手续费，在其之后第 500 个挖矿区块结算：要么支付到该区块的收款地址，要么在该区块的投票密钥未参与投票时被销毁。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `mining_height` | number | 是 | 最佳链上的挖矿高度 |

**结果**

最佳链在该高度没有挖矿区块时返回 `null`。否则返回对象：

| 字段 | 类型 | 说明 |
|---|---|---|
| `mblock_id` | string (hex) | 挖矿区块的 ID |
| `mining_height` | number | 其挖矿高度 |
| `status` | string | 奖励结算前为 `pending`，结算后为 `paid` 或 `burned` |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getseat", "params": [900]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "mblock_id": "373b5aaf0098e9f2108dfc7c34a11f748d341c30208170298eca8b1f2d4e032f55aabfaf59eb06950a2700bb7f2cfd61",
    "mining_height": 900,
    "status": "paid"
  }
}
```

### getsettlement

返回某个账本区块结算的奖励。该区块推进经过的每个挖矿高度，都会结算比它低 500 的那个挖矿区块。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `block` | number or string | 是 | 最佳链上的账本高度或区块 ID |

**结果**

区块不在最佳链上时返回 `null`。否则返回按挖矿高度升序排列的数组：

| 字段 | 类型 | 说明 |
|---|---|---|
| `mining_height` | number | 被结算区块的挖矿高度 |
| `mblock_id` | string (hex) | 被结算区块的 ID |
| `status` | string | `paid` 或 `burned` |
| `reward` | string (atoms) | 被结算区块的区块奖励 |
| `fees` | string (atoms) | 被结算区块作为账本领导者挣得的手续费 |
| `outputs` | array of objects | 本次结算产生的输出。销毁时为空 |
| `outputs[].txid` | string (hex) | 区块奖励交易；手续费输出则为由挖矿区块派生的单独 ID |
| `outputs[].index` | number | 输出的位置 |
| `outputs[].amount` | string (atoms) | 金额 |
| `outputs[].txout_hex` | string (hex) | 编码后的输出 |

**示例**

响应只列出八项中的第一项。

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getsettlement", "params": [1051]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "fees": "0",
      "mblock_id": "2476e202a331b6a18ff92b6f69f0cb6ca39ca0a7121b64afc9f517b37f74ed42a57fe998d71b90b89ace4e028e178948",
      "mining_height": 893,
      "outputs": [
        {
          "amount": "1000000000",
          "index": 0,
          "txid": "02554cca9fded4055bcdc314994e02fe535b7410a5c8f6df9d8897e4d260e8ecbece35c110452bbc12e727d6efa9c107",
          "txout_hex": "00ca9a3b000000000080325e3814d5fae5dcccf01df65823685f7f60b0dde9fc…"
        }
      ],
      "reward": "1000000000",
      "status": "paid"
    }
  ]
}
```

在新网络上，前 400 个挖矿区块的奖励会被销毁：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getsettlement", "params": [600]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "fees": "0",
      "mblock_id": "7f93c77971ef784d67151fb8ef6f083324678155c2819d39e927d8106102ff750a860d284d78855428fd8bc5c0e1b155",
      "mining_height": 100,
      "outputs": [],
      "reward": "1000000000",
      "status": "burned"
    }
  ]
}
```

## 交易

### gettx

返回位于最佳链某个区块中的交易。对于仍在等待确认的交易，请使用 [`getmempooltx`](#getmempooltx)。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `txid` | string (hex) | 是 | 交易 ID |

**结果**

交易不在最佳链上时返回 `null`。否则返回对象：

| 字段 | 类型 | 说明 |
|---|---|---|
| `hex` | string (hex) | 编码后的交易 |
| `height` | number | 包含该交易的区块的账本高度 |
| `mining_height` | number | 该区块的挖矿高度 |
| `block` | string (hex) | 该区块的 ID |
| `index` | number | 在区块中的位置，从 0 开始，先计入其挖矿区块的奖励交易 |
| `final` | boolean | 区块已最终确定时为 `true` |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "gettx", "params": ["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "block": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "final": true,
    "height": 1051,
    "hex": "0101010000657d2c1b55e719c458883806f7c270520080f22e7ed25a785ad0cc…",
    "index": 8,
    "mining_height": 1400
  }
}
```

### txstatus

返回交易是正在等待确认、已确认，还是以当前形式已无法确认。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `txid` | string (hex) | 是 | 交易 ID |
| `hex` | string (hex) | 否 | 编码后的交易。让节点能够检查其尚未持有的交易的输入 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `status` | string | 下列值之一 |
| `height` | number | 区块的账本高度。仅在 `confirmed` 时返回 |
| `final` | boolean | 区块已最终确定时为 `true`。仅在 `confirmed` 时返回 |
| `block` | string (hex) | 区块 ID。仅在 `confirmed` 时返回 |

| 状态 | 返回条件 | 含义 |
|---|---|---|
| `mempool` | 始终可能返回 | 在交易池中等待 |
| `confirmed` | 始终可能返回 | 位于最佳链的某个区块中。`final` 为 `true` 后即为完成 |
| `unknown` | 仅在未提供 `hex` 时 | 既不在交易池中，也不在最佳链上 |
| `missing` | 仅在提供 `hex` 时 | 两处都不在，但所有输入在最佳链上均未花费 |
| `conflicted` | 仅在提供 `hex` 时 | 两处都不在，且至少一个输入在最佳链上已花费或不存在 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "txstatus", "params": ["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "block": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "final": true,
    "height": 1051,
    "status": "confirmed"
  }
}
```

节点未知的交易：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "txstatus", "params": ["000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "status": "unknown"
  }
}
```

**错误**

如果 `hex` 不是有效交易或与 `txid` 不匹配，则返回 `-32602`。

### sendrawtx

提交已签名的交易。节点会检查交易，将其加入交易池，并转发给其他节点。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `hex` | string (hex) | 是 | 编码后的已签名交易 |

**结果**

string (hex)：交易 ID。请将其与本地计算的 ID 比较。

**示例**

提交已在链上的交易会被拒绝：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "sendrawtx", "params": ["01010100801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d3…"]}
```

响应：

```json
{
  "error": {
    "code": -32001,
    "data": "input OutPoint { txid: Hash48(801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2), index: 0 } not found in confirmed UTXO set",
    "message": "transaction rejected"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

**错误**

| 代码 | 原因 |
|---|---|
| `-32001` | 交易被拒绝。`data` 为原因 |
| `-32602` | `hex` 不是有效的交易编码 |

### testtx

检查节点是否会接受一笔交易，不将其加入交易池，也不转发。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `hex` | string (hex) | 是 | 编码后的已签名交易 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | boolean | 交易会被接受时为 `true` |
| `txid` | string (hex) | 交易 ID |
| `fee` | string (atoms) | 交易手续费，不计任何合约存入金额。仅在 `ok` 为 `true` 时返回 |
| `size` | number | 交易大小，以字节为单位。仅在 `ok` 为 `true` 时返回 |
| `error` | string | 交易会被拒绝的原因。仅在 `ok` 为 `false` 时返回 |

对于会被拒绝的交易，返回正常结果，而不是 JSON-RPC 错误。

**示例**

已在链上的交易：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "testtx", "params": ["01010100801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d3…"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "error": "input OutPoint { txid: Hash48(801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2), index: 0 } not found in confirmed UTXO set",
    "ok": false,
    "txid": "afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"
  }
}
```

**错误**

如果 `hex` 不是有效的交易编码，则返回 `-32602`。

### estimatefee

估算交易在指定区块数内确认所需的费率。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `target_blocks` | number | 否，默认 `6` | 愿意等待的区块数。至少为 1 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `atoms_per_byte` | number | 估算费率，以交易每字节的 atoms 数表示 |
| `blocks` | number | 估算时有数据可用的近期区块数，最多 50 个 |

**估算方式**

节点收集最近 50 个区块中交易的费率，并选取一个百分位数：

| `target_blocks` | 百分位数 |
|---|---|
| 1–2 | 第 75 百分位 |
| 3–6 | 第 50 百分位 |
| 7 或更多 | 第 25 百分位 |

- 每笔交易的费率为其字节手续费除以交易大小，向下取整。字节手续费不包含 gas 费用：对于合约调用，扣除 gas 上限乘以 gas 价格；对于部署，扣除按最低价格计算的部署 gas 费用。合约存入金额不属于手续费，不计入其中。
- 订单交易和区块奖励不按字节付费，因此不纳入计算。
- 可供参考的交易少于 20 笔时，返回最低转发费率，即每字节 1 atom。结果永远不会低于该值。
- 将费率按升序排列后，节点取索引为 ⌊(n − 1) × 百分位数 / 100⌋ 的条目。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "estimatefee", "params": [2]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "atoms_per_byte": 1,
    "blocks": 50
  }
}
```

### getmempool

返回交易池中所有交易的 ID。

**参数**

无。

**结果**

Array of strings (hex)：交易 ID，无特定顺序。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getmempool"}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": []
}
```

### getmempooltx

返回交易池中的一笔交易。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `txid` | string (hex) | 是 | 交易 ID |

**结果**

string (hex)：编码后的交易；如果交易不在交易池中，则为 `null`。

**示例**

不在交易池中的交易：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getmempooltx", "params": ["afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": null
}
```

## 地址

这些方法用于查询普通支付输出。锁定在订单中的资金通过[订单](#订单)查询，合约余额通过[合约](#合约)查询。

### getutxos

返回地址的未花费输出，不包含已被交易池中某笔交易花费的输出。交易池中交易产生的输出也不包含在内。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `address` | string (address) | 是 | 要查询的地址 |
| `timed` | boolean | 否 | 同时返回现在可花费的 Timed 输出。默认 `false` |

**结果**

对象数组：

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 创建该输出的交易 |
| `index` | number | 该输出在交易中的位置 |
| `amount` | string (atoms) | 金额 |
| `mining_height` | number | 创建该输出的区块的挖矿高度。对于已结算的奖励，为挣得该奖励的区块的挖矿高度 |
| `coinbase` | boolean | 输出为区块奖励或结算时支付的手续费时为 `true` |
| `unlock` | number | 仅 Timed 输出有：解锁的挖矿高度。签名时被花费输出的锁按 `Timed(address, unlock)` 计 |

列出的每个输出都可以花费。区块奖励在结算后才会出现在这里；尚未结算的奖励请用 [`getseat`](#getseat) 查询。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getutxos", "params": ["dbx1q8nwspmjnkjdduw7pyadwdsmlnjptceqp0as3nt28v23xqwxxy4nsx5zyss"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "amount": "150000000",
      "coinbase": false,
      "index": 0,
      "mining_height": 1400,
      "txid": "e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"
    }
  ]
}
```

### getpolicy

返回地址在最优链上登记的花费策略。地址第一次签名花费时登记策略，之后的花费只引用它、不再重复公钥，每笔约小 1.9 KB。钱包据此估算手续费。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `address` | string（地址） | 是 | 要查询的地址 |

**结果**

地址尚未登记时为 `null`，否则：

| 字段 | 类型 | 说明 |
|---|---|---|
| `policy` | string（hex） | 花费策略编码 |
| `height` | number | 登记所在块的账本高度 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getpolicy", "params": ["dbx1q8nwspmjnkjdduw7pyadwdsmlnjptceqp0as3nt28v23xqwxxy4nsx5zyss"]}
```

响应（`policy` 已截断）：

```json
{"id": 1, "jsonrpc": "2.0", "result": {"height": 1402, "policy": "0103a4f1…"}}
```

### getaddresstxs

返回向某个地址付款或从该地址花费的已确认交易，从新到旧排列。包含合约支付的款项，不包含创世区块和交易池中的交易。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `address` | string (address) | 是 | 要查询的地址 |
| `before` | string | 否 | 上一页 `next` 中的游标，格式为 `<height>:<index>`。只返回更早的交易 |
| `limit` | number | 否，默认 `50` | 每页交易数，1 到 100 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `txs[].txid` | string (hex) | 交易 ID |
| `txs[].height` | number | 包含该交易的区块的账本高度 |
| `txs[].index` | number | 在区块内的位置，从 0 开始 |
| `next` | string or null | 下一页的游标；如果本页交易数少于 `limit`，则为 `null` |

**分页**

首次查询不传 `before`，之后将每页的 `next` 作为 `before` 传入，直到 `next` 为 `null`。如果历史记录恰好在一页末尾结束，最后一页为空。

**示例**

第一页：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaddresstxs", "params": {"address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek", "limit": 2}}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "next": "171:1",
    "txs": [
      {
        "height": 183,
        "index": 1,
        "txid": "afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"
      },
      {
        "height": 171,
        "index": 1,
        "txid": "801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2"
      }
    ]
  }
}
```

下一页：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaddresstxs", "params": {"address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek", "before": "183:0", "limit": 2}}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "next": "168:1",
    "txs": [
      {
        "height": 171,
        "index": 1,
        "txid": "801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2"
      },
      {
        "height": 168,
        "index": 1,
        "txid": "520dd2ae344766c030ef8caa7e63ae141a28498cc215fb0ce0ef41b4ba357441e4459c5f224facc1c31b44e68a012432"
      }
    ]
  }
}
```

**错误**

如果 `limit` 超出范围或 `before` 不是有效游标，则返回 `-32602`。

### addressesused

返回每个地址是否曾在最佳链上付款或收款。钱包从恢复短语恢复时，用它查找自己的地址。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `addresses` | array of strings (address) | 是 | 1 到 256 个地址 |

**结果**

Array of booleans，顺序与 `addresses` 相同。即使地址中的全部资金都已花费，该地址仍为 `true`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "addressesused", "params": [["dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek", "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh"]]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    true,
    true
  ]
}
```

### validateaddress

检查字符串是否为此节点接受的地址。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `str` | string | 是 | 要检查的文本 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `valid` | boolean | 节点接受该地址时为 `true` |
| `network` | string | Bech32m 地址所属的网络：`main`、`test` 或 `dev`。输入为十六进制或文本无法解析时不返回此字段 |
| `hex` | string (hex) | 以 64 位十六进制字符表示的地址。仅在 `valid` 为 `true` 时返回 |
| `error` | string | 地址无效的原因。仅在 `valid` 为 `false` 时返回 |

对于属于其他网络的地址，`valid` 为 `false`，并返回其所属的 `network`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "validateaddress", "params": ["dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "hex": "979d7eb15bc4f1659d6a73e29dc54d49f4d3ed0d18e19e0084a018578e51a097",
    "network": "dev",
    "valid": true
  }
}
```

无效地址：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "validateaddress", "params": ["tbx1qqqq"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "error": "address text has an empty prefix or short checksum",
    "valid": false
  }
}
```

## 订单

订单的运作方式见 [AI 服务订单](../concepts/ai-orders.md)。`txout_hex` 是编码后的输出，包含完整的订单条款。

### getorder

返回订单的链上状态。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `order_id` | string (hex) | 是 | 订单 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `mining_height` | number | 查询时最佳链的挖矿高度。订单期限以挖矿高度计 |
| `escrow` | object or null | 订单未花费的托管输出 |
| `escrow.txid` | string (hex) | 创建该输出的交易 |
| `escrow.index` | number | 该输出在交易中的位置 |
| `escrow.amount` | string (atoms) | 托管金额 |
| `escrow.txout_hex` | string (hex) | 编码后的输出 |
| `bond` | object or null | 服务商为此订单提供的保证金，字段与 `escrow` 相同 |
| `escrow_spent_in_mempool` | boolean | 交易池中有交易花费该托管输出时为 `true` |

对于已关闭或从未存在的订单，不会返回 `null`，而是返回一个 `escrow` 和 `bond` 均为 `null` 的结果。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getorder", "params": ["3e9726fc0f1fd76754ef67deac551ca3349a72cfb1270554d507097aa6d2d6a7ea75ffa651a85398df224ea3d06940d7"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "bond": null,
    "escrow": null,
    "escrow_spent_in_mempool": false,
    "mining_height": 4935
  }
}
```

### getordersof

返回某个地址参与的尚未关闭的订单。不包含已关闭的订单。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `address` | string (address) | 是 | 客户、服务商、网关或仲裁人的地址 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `mining_height` | number | 查询时最佳链的挖矿高度。订单期限以挖矿高度计 |
| `orders[].order_id` | string (hex) | 订单 ID |
| `orders[].roles` | array of strings | 该地址在订单中的角色：`customer`、`provider`、`gateway`、`arbitrator` 中的任意角色，按此顺序排列 |
| `orders[].escrow.txid` | string (hex) | 创建托管输出的交易 |
| `orders[].escrow.index` | number | 该输出在交易中的位置 |
| `orders[].escrow.amount` | string (atoms) | 托管金额 |
| `orders[].escrow.txout_hex` | string (hex) | 编码后的输出 |
| `orders[].escrow_spent_in_mempool` | boolean | 交易池中有交易花费该托管输出时为 `true` |

订单按托管输出的交易 ID 和索引排序。查询历史订单请使用[区块浏览器 API](explorer-api.md)。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getordersof", "params": ["dbx1q6gr7unq9rkjxxavmvyklym4mvwqnlp2225rsr0lmzf8079u89gssq28gyw"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "mining_height": 4935,
    "orders": [
      {
        "escrow": {
          "amount": "500000000",
          "index": 0,
          "txid": "5257d023c918b47910f095f1e6e04a37489fe605a0034f7ed39554aa10c5a1c8f6ca87c98e326faaff2e97cb970a725a",
          "txout_hex": "0065cd1d00000000025b554b48d6e692d522f83fb38d90841517acf99d095b82…"
        },
        "escrow_spent_in_mempool": false,
        "order_id": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725",
        "roles": [
          "provider"
        ]
      }
    ]
  }
}
```

## 合约

账户、调用和 gas 的运作方式见[合约](../concepts/contracts.md)。

### getaccount

返回合约账户。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 账户 ID，64 位十六进制字符 |

**结果**

账户不存在时返回 `null`。否则返回对象：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 账户 ID |
| `owner` | string (hex) | 控制该账户的程序 ID |
| `balance` | string (atoms) | 账户持有的 BOMX |
| `executable` | boolean | 账户为程序时为 `true` |
| `data_hex` | string (hex) | 账户数据。对于程序账户，为其 WebAssembly 代码 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaccount", "params": ["0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "balance": "456000",
    "data_hex": "efa600280c458e954f8a7d547b4873d5e96ebd1ea4dca9854853797fd44fcdf10500000000000000",
    "executable": false,
    "id": "0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e",
    "owner": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
  }
}
```

程序账户：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaccount", "params": ["f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "balance": "4687000",
    "data_hex": "0061736d01000000012d086000017f60017f0060047f7f7f7f0060017f017f60…",
    "executable": true,
    "id": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022",
    "owner": "78f104f28948dcb76612f60d898631ea395977e0b8e041f72e5d8122d9f7434c"
  }
}
```

### getreceipts

返回区块中合约交易的执行结果。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `block_id` | string (hex) | 是 | 区块 ID。不接受高度 |

**结果**

区块不在最佳链上时返回 `null`。否则返回数组，每次合约调用或部署对应一个对象；如果区块中没有合约调用或部署，则数组为空。

| 字段 | 类型 | 说明 |
|---|---|---|
| `tx` | number | 交易在区块内的位置，从 0 开始 |
| `ok` | boolean | 执行成功时为 `true` |
| `gas_used` | number | 调用消耗的 gas 。部署时为 `0` |
| `exit_code` | number | 程序退出或中止时的代码。成功或发生其他类型的失败时为 `0` |
| `error` | string or null | 失败原因，成功时为 `null` |
| `return_hex` | string (hex) | 程序返回的数据 |
| `appended` | array of objects | 调用追加到交易中的输出：成功时为提款，失败时为存入金额的退款 |
| `appended[].index` | number | 输出在交易中的位置。在交易自身的输出之后继续计数 |
| `appended[].amount` | string (atoms) | 金额 |
| `appended[].txout_hex` | string (hex) | 编码后的输出 |
| `logs_hex` | array of strings (hex) | 调用写入的日志 |
| `log_programs` | array of strings (hex) | 写入每条日志的程序 ID，顺序与 `logs_hex` 相同。对于跨程序调用期间写入的日志，此处为被调用程序 |

`error` 为以下值之一，部分值后面会附上 `: ` 和详细信息：`exit`、`abort`、`out_of_gas`、`trap`、`access`、`limit`、`below_min_balance`、`reentrancy`、`bad_call`、`bad_module`、`internal`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getreceipts", "params": ["2086ab7781b35943ee6ef95e30ce1eb04b56531a4d1c6e9b709be9509ca1f641d2cdaad38a1a9f6a487dd9f3f0060639"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "appended": [],
      "error": null,
      "exit_code": 0,
      "gas_used": 347829,
      "log_programs": [
        "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
      ],
      "logs_hex": [
        "45565462756d70656400000b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e0500000000000000"
      ],
      "ok": true,
      "return_hex": "",
      "tx": 1
    }
  ]
}
```

### simulatecall

执行一次合约调用，不发送交易，也不改变任何状态。可用于读取合约中的值，或了解调用需要多少 gas 。

调用基于最佳链链尖的状态执行，高度设为链尖高度加一，时间设为链尖的时间。它忽略交易池，也不检查签名。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `program` | string (hex) | 是 | 程序 ID |
| `accounts` | array of objects | 是 | 调用可使用的账户，最多 31 个。每项为 `{"id": string (hex), "writable": boolean}`。不得重复，也不得列入程序自身 |
| `data_hex` | string (hex) | 是 | 指令数据，最多 16 KiB |
| `gas` | number | 是 | gas 上限。至少为 10,000 + 4,000 ×（账户数 + 1），最多为区块上限 1,000,000,000 |
| `deposit` | object | 否 | 要存入的 BOMX：`{"account": number, "amount": string (atoms)}`。`account` 为 `accounts` 中的位置，从 0 开始，且该账户必须可写。`amount` 必须大于零 |
| `signers` | array of strings (address) | 否 | 视为已签名的地址，最多 31 个。有存入金额时必填；调用失败时，第一个地址接收退款 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `tip` | string (hex) | 所用状态对应的区块 ID |
| `height` | number | 调用所见的高度：链尖高度加一 |
| `ok` | boolean | 调用成功时为 `true` |
| `gas_used` | number | 消耗的 gas |
| `exit_code` | number | 程序退出或中止时的代码。成功或发生其他类型的失败时为 `0` |
| `error` | string or null | 失败原因，取值与 [`getreceipts`](#getreceipts) 相同；成功时为 `null` |
| `return_hex` | string (hex) | 程序返回的数据 |
| `logs_hex` | array of strings (hex) | 调用写入的日志 |
| `log_programs` | array of strings (hex) | 写入每条日志的程序 ID，顺序与 `logs_hex` 相同 |
| `appended` | array of objects | 调用会追加的输出：成功时为提款，失败时为存入金额的退款 |
| `appended[].amount` | string (atoms) | 金额 |
| `appended[].txout_hex` | string (hex) | 编码后的输出 |
| `changed_accounts` | array of objects | 调用会更改的账户。调用失败时为空 |
| `changed_accounts[].id` | string (hex) | 账户 ID |
| `changed_accounts[].account` | object or null | 调用后的账户；如果调用删除了该账户，则为 `null` |
| `changed_accounts[].account.owner` | string (hex) | 控制该账户的程序 ID |
| `changed_accounts[].account.balance` | string (atoms) | 账户持有的 BOMX |
| `changed_accounts[].account.executable` | boolean | 账户为程序时为 `true` |
| `changed_accounts[].account.data_hex` | string (hex) | 账户数据 |

调用在合约内部失败时，返回 `ok` 为 `false` 的正常结果，而不是 JSON-RPC 错误。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "simulatecall", "params": {"program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022", "accounts": [{"id": "0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e", "writable": true}], "data_hex": "010500000000000000", "gas": 2000000, "signers": ["efa600280c458e954f8a7d547b4873d5e96ebd1ea4dca9854853797fd44fcdf1"]}}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "appended": [],
    "changed_accounts": [
      {
        "account": {
          "balance": "456000",
          "data_hex": "efa600280c458e954f8a7d547b4873d5e96ebd1ea4dca9854853797fd44fcdf10a00000000000000",
          "executable": false,
          "owner": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
        },
        "id": "0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e"
      }
    ],
    "error": null,
    "exit_code": 0,
    "gas_used": 347829,
    "height": 869,
    "log_programs": [
      "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
    ],
    "logs_hex": [
      "45565462756d70656400000b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e0a00000000000000"
    ],
    "ok": true,
    "return_hex": "",
    "tip": "5a67c3e66dc515b9cebe25172ba5d887ca25449e955303ac9a3cfa7a03f1fffa1945edeef3984c790670a2adc895ac8e"
  }
}
```

**错误**

| 代码 | 原因 |
|---|---|
| `-32602` | 调用格式不正确或超出限额 |
| `-32006` | 另一次模拟正在执行。节点一次只运行一次模拟，请重试 |

## 挖矿

大多数矿工使用[挖矿](../guides/mining.md)指南中介绍的 `bombyx-miner` 镜像。这些方法供自定义挖矿软件使用。

### gettemplate

返回一个供挖矿的挖矿区块。挖矿区块只含区块奖励；交易放在账本区块中，由账本区块收录挖矿区块。节点必须已加载投票密钥，因为新区块的席位用它投票。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `payee` | string (address) | 是 | 接收区块奖励的地址 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 模板 ID：计算工作量证明所依据的挑战值 |
| `height` | number | 新区块的挖矿高度 |
| `header_hex` | string (hex) | 编码后的区块头，392 字节 |
| `reward` | string (atoms) | 区块奖励 |
| `anchor` | string (hex) | 新区块所依据的账本区块：出模板时的账本链尖 |
| `vote_key` | string (hex) | 新区块席位的投票公钥标识 |

节点保留最近发出的 32 个模板。账本链尖变化时，请请求新模板。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "gettemplate", "params": ["dbx1qtyg93rdpz3fzrgd3a0nwlhsglh49yfkzmt4lglxhczwv2yr7f8aq8hy9e3"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "anchor": "00d266789c743a3e94c15ee6ef8727a1059eaa300efc27cc5c26a785b31e845427423f04d84e81ccafa1675f25abe843",
    "header_hex": "03000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…",
    "height": 510,
    "id": "192626ed3af6124e5ef994d096f684feed7347a6fc229368a7e36a277bbb39fc54338ddfeae30e5218a8c86005dffe46",
    "reward": "1000000000",
    "vote_key": "6c49f7d96ac9455220807790d326b4d240b15bd4d7e203a6079d0633269c3de5e1e305cbc89a121e6c2ade874f8d1028"
  }
}
```

### submitwork

提交已完成工作量证明的模板。节点根据保留的模板组装挖矿区块，检查后转发，再由账本组长收录进账本区块。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `header_hex` | string (hex) | 是 | 模板的 `header_hex`，其中填入了 `statement_commitment`（最后 48 字节）。所有其他字节必须保持不变 |
| `cert_version` | number | 是 | 证书格式版本，0 到 65535 |
| `cert_hex` | string (hex) | 是 | 证书中的证明，十六进制编码前最多 232 KiB |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `block_id` | string (hex) | 新挖矿区块的 ID。请将其与本地计算的 ID 比较 |
| `result` | string | 节点存下该区块时为 `accepted`，节点已经持有该区块时为 `already_known` |

较旧的模板仍然可以提交。其区块有效，但如果选中了更重的挖矿分支，它可能不会被收录进账本区块。

**示例**

节点未知的模板：

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "submitwork", "params": ["000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", 5, "00"]}
```

响应：

```json
{
  "error": {
    "code": -32003,
    "message": "unknown or expired template"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

**错误**

| 代码 | 原因 |
|---|---|
| `-32002` | 区块被拒绝。`data` 为原因 |
| `-32003` | 模板未知或已过期，或 `statement_commitment` 以外的区块头字段被更改 |
| `-32602` | 区块头或证书的格式不正确，或大小错误 |

## 网络

### getpeers

返回节点与其他节点的连接。

**参数**

无。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `book.new` | number | 此节点尚未连接过的已知节点地址数 |
| `book.tried` | number | 此节点曾连接过的已知节点地址数 |
| `auto_outbound` | number | 自动出站连接数，包括仍在建立的连接 |
| `peers[].id` | number | 连接 ID |
| `peers[].addr` | string | IP 地址和端口 |
| `peers[].kind` | string | 入站连接为 `in`，自动出站连接为 `out`，通过 `--connect` 设置的连接为 `static` |
| `peers[].best_height` | number | 已知的该对端最高区块高度：初始为其连接时报告的高度，之后若它发送更高的区块，则相应提高 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "getpeers"}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "auto_outbound": 0,
    "book": {
      "new": 0,
      "tried": 0
    },
    "peers": [
      {
        "addr": "127.0.0.1:64195",
        "best_height": 867,
        "id": 1,
        "kind": "in"
      },
      {
        "addr": "127.0.0.1:64197",
        "best_height": 0,
        "id": 2,
        "kind": "in"
      }
    ]
  }
}
```

### ban

封禁一个 IP 地址，并关闭其连接。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ip` | string | 是 | IPv4 或 IPv6 地址 |
| `seconds` | number | 否，默认 `86400` | 封禁时长，1 到 315,360,000 秒（10 年） |

**结果**

`true`。如果该地址已有的封禁到期时间更晚，则保留该时间。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "ban", "params": ["203.0.113.7", 600]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": true
}
```

### unban

解除封禁。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `ip` | string | 是 | IPv4 或 IPv6 地址 |

**结果**

boolean：该地址原先被封禁时为 `true`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "unban", "params": ["203.0.113.7"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": true
}
```

### listbanned

返回被封禁的 IP 地址，按地址排序。

**参数**

无。

**结果**

对象数组：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ip` | string | IP 地址 |
| `until` | number | 封禁结束时间，以 Unix 秒表示 |

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "listbanned"}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": []
}
```

### stop

停止节点。节点在回复约 200 ms 后删除 cookie 文件并退出。正在挖矿的节点会先完成当前区块。

**参数**

无。

**结果**

字符串 `"stopping"`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "stop"}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "stopping"
}
```

## 订阅

订阅通过 [WebSocket](#websocket) 向客户端推送事件。通过 HTTP 调用这些方法会返回错误 `-32004`。

### subscribe

开始发送某个主题的事件。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `topic` | string | 是 | `newtip`、`newtx` 或 `addr:<address>` |

| 主题 | 发送事件的时机 |
|---|---|
| `newtip` | 最佳链的链尖变化 |
| `newtx` | 交易进入交易池 |
| `addr:<address>` | 向该地址付款或从该地址花费的交易进入交易池或得到确认 |

**结果**

string：订阅 ID，是在此连接内递增的数字，在其他连接中没有意义。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 1, "method": "subscribe", "params": ["newtip"]}
```

响应：

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "1"
}
```

订阅地址：

请求：

```json
{"jsonrpc": "2.0", "id": 2, "method": "subscribe", "params": ["addr:dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh"]}
```

响应：

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": "2"
}
```

**错误**

| 代码 | 原因 |
|---|---|
| `-32004` | 通过 HTTP 调用 |
| `-32005` | 连接已有合计 16 个 `newtip` 和 `newtx` 订阅，或 64 个 `addr:` 订阅 |
| `-32602` | 主题未知或地址无效 |

发送 `subscribe` 时务必带上 `id`。省略时仍会创建订阅，但客户端无法获知其 ID。

### unsubscribe

结束订阅。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `subscription` | string | 是 | 订阅 ID |

**结果**

boolean：订阅原先存在时为 `true`。

**示例**

请求：

```json
{"jsonrpc": "2.0", "id": 3, "method": "unsubscribe", "params": ["1"]}
```

响应：

```json
{
  "id": 3,
  "jsonrpc": "2.0",
  "result": true
}
```

### 通知

每个事件都以消息形式到达，方法为 `subscription`，不带 `id`：

| 字段 | 类型 | 说明 |
|---|---|---|
| `params.subscription` | string | 订阅 ID |
| `params.result` | object | 事件，其字段取决于主题 |

通知可能在请求与响应之间到达，因此应通过 `id` 匹配响应。

#### newtip

链尖每次变化发送一个事件，包括重组。

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 新链尖的 ID |
| `height` | number | 新链尖的账本高度 |
| `mining_height` | number | 新链尖的挖矿高度 |
| `disconnected` | number | 从原最佳链移除的区块数。未发生重组时为 `0` |

```json
{
  "jsonrpc": "2.0",
  "method": "subscription",
  "params": {
    "result": {
      "disconnected": 0,
      "height": 1605,
      "id": "f454273033330340f5ca3d8f8248f504d0d410df526d9a3e19a0eb2989c7d2a54a8a9104ed38f26874e7f14805f03ef0",
      "mining_height": 4950
    },
    "subscription": "1"
  }
}
```

#### newtx

每笔进入交易池的交易都会发送一个事件，无论交易是提交到本节点、由其他节点转发，还是因重组而回到交易池。

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |

重组使交易回到交易池时，`newtip` 事件先于这些交易的 `newtx` 事件发送。

#### addr

匹配的交易进入交易池时发送一个事件，确认时再发送一个。

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |
| `height` | number | 包含该交易的区块的账本高度。交易仍在交易池中时不返回此字段 |

```json
{
  "jsonrpc": "2.0",
  "method": "subscription",
  "params": {
    "result": {
      "txid": "83d1464f1073605cfc3b2129e42da704e85c6d771f8b85b0c9604cc2387a300036e5db0b9165d1aee18d3f81d34dbfe5"
    },
    "subscription": "2"
  }
}
```

链尖变化时，已确认交易按链上顺序送达。每次变化中，每个订阅最多收到 100 笔；如果超过该数量，则只发送最新的 100 笔。

### 事件送达规则

- **不重放。** 只会收到订阅之后发生的事件。先订阅，再用 [`getinfo`](#getinfo)、[`getmempool`](#getmempool) 或 [`getaddresstxs`](#getaddresstxs) 加载当前状态。重新连接后，需要重新订阅并再次加载。
- **地址事件只是提示。** 重组可能再次发送同一笔交易，而较大的更新可能遗漏部分交易。应以 [`getaddresstxs`](#getaddresstxs) 和 [`getutxos`](#getutxos) 的结果为准。
- **重组。** 当 `disconnected` 大于 0 时，表示有相应数量的区块离开最佳链。请重新加载之前从这些区块中存储的所有数据。
- **订阅随连接结束。** 不会延续到新连接。

节点可能使用以下关闭码之一关闭连接：

| 代码 | 原因 |
|---|---|
| 1001 | 节点正在关闭 |
| 1003 | 客户端发送了二进制帧 |
| 1008 | 客户端落后超过 256 个事件 |
| 1011 | 节点处理请求时发生错误 |

## 另请参阅

- [节点运维](../guides/node-operations.md)
- [挖矿](../guides/mining.md)
- [TypeScript SDK](../developers/typescript.md) 和 [Python SDK](../developers/python.md)
- [AI 服务订单](../concepts/ai-orders.md)
- [合约](../concepts/contracts.md)
