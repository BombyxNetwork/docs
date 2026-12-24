# 钱包 API

钱包 API 是一个本地 HTTP API，用于查询余额、发送 BOMX、签署 AI 服务订单和调用合约。网页钱包、SDK 和 `bombyx-client --wallet` 都使用此 API。私钥始终保留在钱包进程中，API 永远不会返回私钥。

本页介绍如何发送请求和解读响应。会话规则、权限和请求格式见[钱包 API规范](../specs/wallet-api.md)。

## 连接

在运行节点的同一台机器上启动钱包：

```bash
bombyxd wallet serve --file wallet.json --rpc 127.0.0.1:18911 --rpc-cookie node.cookie
```

它会打印一个链接：

```
http://127.0.0.1:8091/#token=…
```

`#token=` 后面的部分是会话令牌。每个请求都要携带它：

```bash
TOKEN='<value after #token=>'

curl http://127.0.0.1:8091/api/status \
  -H "Authorization: Bearer $TOKEN"
```

```json
{
  "explorer": false,
  "idle_lock_secs": null,
  "locked": false,
  "network": "bombyx-devnet",
  "next_index": 4,
  "node_height": 868,
  "node_reachable": true,
  "watch_only": false
}
```

### 用 SDK 查询余额

在本地私有环境变量 `WALLET_URL` 中设置完整的会话链接，保留 `#` 及其后面的内容。不要将其写入日志、版本库或浏览器代码包。用 [`/api/status`](#get-apistatus) 检查状态，解锁后再查询[余额](#get-apibalance)。

```ts
import { Wallet } from "@bombyx/sdk";

const url = process.env.WALLET_URL;
if (!url) throw new Error("Set WALLET_URL");
const wallet = Wallet.fromUrl(url);
console.log(await wallet.balance());
```

```python
import os
from bombyx import Wallet

wallet = Wallet.from_url(os.environ["WALLET_URL"])
print(wallet.balance())
```

重启后若收到 HTTP 401，请换用新的会话链接。HTTP 423 表示钱包已上锁。用 SDK [付款](../developers/typescript.md#发送-bomx)时以整数 atom 传入金额，用 `maxFee` 或 `max_fee` 限制手续费，并在确认前核对收款方、金额、找零和手续费。若未收到确认响应，再次付款前请用准备阶段返回的交易 ID 调用 [`txstatus`](node-rpc.md#txstatus) 查询状态。

### 启动选项

| 选项 | 默认值 | 说明 |
|---|---|---|
| `--file <file>` | — | 钱包文件。必须提供此选项或 `--watch` |
| `--watch <file>` | — | 由 `bombyxd wallet export-addresses` 导出的观察文件。钱包可以读取，但不能签名 |
| `--listen <ip:port>` | `127.0.0.1:8091` | 监听地址。必须是回环地址 |
| `--idle-lock-mins <minutes>` | `15` | 连续这么多分钟没有会话请求后上锁。`0` 表示永不上锁 |
| `--explorer <ip:port>` | — | 用于查询交易历史的浏览器。必须是回环地址 |
| `--rpc <ip:port>` | — | 要连接的节点 |
| `--rpc-cookie <file>` | — | 节点 cookie 文件。也可以同时使用 `--rpc-user <name>` 和 `--rpc-password-file <file>` |

钱包启动时处于上锁状态。使用 [`POST /api/unlock`](#post-apiunlock) 解锁。要在启动时解锁，请设置 `BOMBYX_WALLET_PASSWORD` 或 `BOMBYX_WALLET_PASSWORD_FILE`。

### 访问规则

- **仅限回环地址。** `Host` 请求头必须是 `127.0.0.1:<port>` 或 `localhost:<port>`；其他值均返回 421。
- **同源。** 如果请求带有 `Origin` 请求头，其值必须是钱包自身的源，否则返回 403。API 不发送 CORS 头，因此其他网站的网页无法调用它。
- **会话令牌。** 每次启动都会创建一个新的随机令牌。持有该令牌的任何人都可以使用已解锁的钱包。
- **桥令牌。** 由 [`POST /api/bridge/pair`](#post-apibridgepair) 签发。它只能用于[桥令牌端点](#桥令牌端点)，会话令牌不能用于这些端点。

### 请求限制

| 限制项 | 值 |
|---|---|
| `POST` 内容类型 | `application/json` |
| `POST` 请求体 | 始终必须提供一个 JSON 值。端点不接收任何字段时，发送 `{}` |
| 请求头 | 合计 16 KiB |
| 请求体 | 16 KiB |
| `/api/contract/deploy/prepare` 和 `/api/bridge/open/finish` 的请求体 | 1,052,672 字节（512 KiB 代码上限的两倍，再加 4 KiB） |
| 请求体编码 | `Content-Length`；不支持 `Transfer-Encoding` |
| 读取超时 | 10 秒 |

## 约定

### 金额

- 金额用以 atom 为单位的十进制字符串表示，例如 `"500000000"`。1 BOMX = 100,000,000 atom。
- `{atoms, bomx}` 对象以两种形式表示同一金额。代码中使用 `atoms`；`bomx` 用于展示。
- 唯一的例外是 [`POST /api/send/prepare`](#post-apisendprepare) 中的 `amount`，其单位为 BOMX。

### 地址和哈希

- 交易和订单 ID 为 96 个十六进制字符，程序和账户 ID 为 64 个。
- 除非端点注明使用十六进制，否则地址采用 `dbx1…` 这样的文本格式。十六进制地址由 64 个十六进制字符组成。
- 示例使用本地链上的地址和 ID。请使用自己的收款地址和本次准备请求返回的 ID。`…` 表示省略的会话信息和交易字节。

### 准备与确认

需要签名的操作分两次调用：

1. **准备**：构建操作，返回摘要和一个 `id`。此时不发送任何内容。
2. **确认**：接收 `{"id": "…"}`，仅执行该操作。

`id` 的有效期为 120 秒，只能使用一次。任何确认调用只要找到该 `id`，就会将其消耗，即使调用随后失败也是如此；重试时需重新准备。钱包上锁会丢弃所有已准备的操作。同时最多允许 16 个操作等待确认。

准备操作不会预留币。同时准备的两笔付款可能花费相同的币，此时只有一笔能被接受。

对于付款和合约操作，准备步骤还会在 `tx_hex` 中返回已签名的交易，在 `spent_hex` 中返回该交易花费的输出。客户端可以先解码这些内容，独立核对接收方、金额和交易 ID，再进行确认。

### 各状态下的可用功能

| 钱包状态 | 可用功能 |
|---|---|
| 已解锁 | 全部功能 |
| 已上锁 | 状态、解锁、上锁、合约 IDL、桥配对列表、解除配对、待批准请求，以及桥的 `info` 和 `result` 端点 |
| 观察模式 | 状态、余额、地址、历史、订单和合约 IDL。不能签署任何内容 |

### 错误

发生错误时，返回仅含 `error` 字段的 JSON 对象：

```json
{ "error": "missing or bad session token" }
```

| 状态码 | 含义 |
|---|---|
| 400 | 字段无效、JSON 格式错误，或请求超出大小限制 |
| 401 | 会话令牌缺失或错误；或桥令牌缺失、错误或已过期 |
| 403 | 口令错误、钱包处于观察模式、跨源请求，或此钱包或配对无权签署的操作 |
| 404 | 端点、订单、程序或配对未知；或 `id` 未知、已使用或已丢弃 |
| 409 | 订单在准备与确认之间发生了变化 |
| 410 | 准备步骤返回的 `id` 已过期 |
| 415 | `POST` 未携带 `Content-Type: application/json` |
| 421 | `Host` 请求头错误 |
| 423 | 钱包已上锁 |
| 429 | 已准备的操作、配对或待批准请求过多 |
| 500 | 钱包无法完成请求 |
| 502 | 节点或浏览器发生错误或拒绝了请求 |

## 会话

### GET /api/status

返回钱包状态及其与节点的连接状态。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `network` | string | 网络名称 |
| `locked` | boolean | 钱包是否已上锁。观察模式的钱包始终为 `true` |
| `watch_only` | boolean | 钱包是否仅包含地址 |
| `idle_lock_secs` | number or null | 无活动后自动上锁的等待秒数；永不上锁时为 `null` |
| `node_height` | number or null | 节点最佳链的高度；节点不可达时为 `null` |
| `node_reachable` | boolean | 节点是否响应 |
| `next_index` | number | 下一个新地址的索引。观察模式的钱包为 `0` |
| `explorer` | boolean | 是否配置了浏览器 |

**示例**

参见[连接](#连接)。每个携带有效会话令牌的请求都会被计为活动，因此轮询此端点会使钱包保持解锁状态。

### POST /api/unlock

解锁钱包。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `password` | string | 是 | 钱包口令 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `locked` | boolean | `false` |

**示例**

```bash
curl http://127.0.0.1:8091/api/unlock \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"password": "<passphrase>"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 403 | 口令错误，延迟一秒后返回。观察模式的钱包始终返回此状态码 |

### POST /api/lock

立即上锁钱包。清除内存中的密钥，并丢弃已准备的操作。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `locked` | boolean | `true` |

**示例**

```bash
curl http://127.0.0.1:8091/api/lock \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## 地址和余额

### GET /api/balance

返回可花费余额的总额及各地址的余额。已解锁的钱包还会从最后一个地址继续向后查找，以发现其他设备上创建的地址收到的付款，直到连续遇到 20 个未使用的地址为止。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `total` | object | 总额，格式为 `{atoms, bomx}` |
| `addresses` | array | 持有币的地址 |
| `addresses[].index` | number | 地址索引 |
| `addresses[].address` | string (address) | 地址 |
| `addresses[].atoms` | string (atoms) | 余额 |
| `addresses[].bomx` | string | 以 BOMX 为单位的余额，用于展示 |
| `addresses[].coins` | number | 可花费输出的数量 |
| `next_index` | number | 下一个新地址的索引。观察模式的钱包为地址数量 |

**示例**

```bash
curl http://127.0.0.1:8091/api/balance -H "Authorization: Bearer $TOKEN"
```

```json
{
  "addresses": [
    {
      "address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek",
      "atoms": "1000000000",
      "bomx": "10.00000000",
      "coins": 1,
      "index": 0
    },
    {
      "address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
      "atoms": "2339561309",
      "bomx": "23.39561309",
      "coins": 1,
      "index": 3
    }
  ],
  "next_index": 4,
  "total": {
    "atoms": "3339561309",
    "bomx": "33.39561309"
  }
}
```

### GET /api/addresses

返回目前已创建的所有地址，无论是否持有币。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `addresses[].index` | number | 地址索引。观察模式的钱包为该地址在观察文件中的位置 |
| `addresses[].address` | string (address) | 地址 |

**示例**

```bash
curl http://127.0.0.1:8091/api/addresses -H "Authorization: Bearer $TOKEN"
```

```json
{
  "addresses": [
    {
      "address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek",
      "index": 0
    },
    {
      "address": "dbx1qe0dh0y36vmzeu32k5fl33smcsa2lf4pmetpa5du5x5wum0txvh0s5sase6",
      "index": 1
    },
    {
      "address": "dbx1qrjtv8cdgqmuzf5ztkteqlxrgnwzqvej0dntthvh9v3qc74pz0lxqa50w90",
      "index": 2
    },
    {
      "address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
      "index": 3
    }
  ]
}
```

### POST /api/address/new

创建下一个地址，并将其保存到钱包文件中。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `index` | number | 地址索引 |
| `address` | string (address) | 新地址 |

**示例**

```bash
curl http://127.0.0.1:8091/api/address/new \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### GET /api/history

按从新到旧的顺序返回最近的交易，以及每笔交易给钱包带来的净变化。

未配置浏览器时，历史记录来自节点，涵盖最近的 50 笔交易。使用 `--explorer` 时，会合并各地址最多 100 笔交易。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `available` | boolean | `true` |
| `source` | string | 历史记录来自节点时为 `"node"`；来自浏览器时不含此字段 |
| `truncated` | boolean | 是否可能缺少更早的交易 |
| `txs[].txid` | string (hex) | 交易 ID |
| `txs[].height` | number or null | 区块高度；浏览器未提供时为 `null` |
| `txs[].delta_atoms` | string (atoms) | 净变化，钱包付款时为负值 |
| `txs[].delta_bomx` | string | 以 BOMX 为单位的净变化，用于展示 |

**示例**

```bash
curl http://127.0.0.1:8091/api/history -H "Authorization: Bearer $TOKEN"
```

响应中的前两笔交易：

```json
{
  "available": true,
  "source": "node",
  "truncated": false,
  "txs": [
    {
      "delta_atoms": "-500000000",
      "delta_bomx": "-5.00000000",
      "height": 409,
      "txid": "5257d023c918b47910f095f1e6e04a37489fe605a0034f7ed39554aa10c5a1c8f6ca87c98e326faaff2e97cb970a725a"
    },
    {
      "delta_atoms": "-1147147",
      "delta_bomx": "-0.01147147",
      "height": 185,
      "txid": "94d39e761a85b584770277764c27f67a7e26873388e91830f4c297fd7c1b036c1c3061ad2d9a98167410cae022329612"
    },
    {
      "delta_atoms": "-9276810",
      "delta_bomx": "-0.09276810",
      "height": 184,
      "txid": "17cc8b6e60d852c285b4d4d4f01726481015a3f5a68106908c44b6abaa0ddb83913de5a52520e88b8468b7a3a57678c5"
    },
    {
      "delta_atoms": "-150010818",
      "delta_bomx": "-1.50010818",
      "height": 183,
      "txid": "afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"
    },
    {
      "delta_atoms": "3000000000",
      "delta_bomx": "30.00000000",
      "height": 171,
      "txid": "801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2"
    },
    {
      "delta_atoms": "1000000000",
      "delta_bomx": "10.00000000",
      "height": 168,
      "txid": "520dd2ae344766c030ef8caa7e63ae141a28498cc215fb0ce0ef41b4ba357441e4459c5f224facc1c31b44e68a012432"
    }
  ]
}
```

## 发送

### POST /api/send/prepare

构建并签署付款，但不发送。钱包优先花费金额最大的币，并将找零退回新地址。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `to` | string (address) | 是 | 与钱包处于同一网络的接收方。除主网外，也接受十六进制地址 |
| `amount` | string | 是 | 以 BOMX 为单位的金额，最多 8 位小数，例如 `"0.5"`。必须大于零 |
| `fee_atoms` | string (atoms) | 否，默认为每字节 2 atom | 确切的手续费 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 待确认的 ID |
| `txid` | string (hex) | 交易 ID |
| `to` | string (address) | 接收方 |
| `amount` | object | 付款金额，格式为 `{atoms, bomx}` |
| `fee` | object | 手续费，格式为 `{atoms, bomx}` |
| `change` | object | 退回的找零，格式为 `{atoms, bomx}` |
| `change_address` | string (address) | 接收找零的地址 |
| `inputs` | number | 花费的币的数量 |
| `inputs_total` | object | 花费的币的总金额，格式为 `{atoms, bomx}` |
| `size` | number | 交易大小，以字节为单位 |
| `tx_hex` | string (hex) | 已签名的交易 |
| `spent_hex` | array of string (hex) | 每个输入所花费输出的编码，按输入顺序排列 |
| `expires_in_secs` | number | 距 ID 过期的秒数 |

**示例**

```bash
curl http://127.0.0.1:8091/api/send/prepare \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh",
    "amount": "0.5"
  }'
```

```json
{
  "amount": {
    "atoms": "50000000",
    "bomx": "0.50000000"
  },
  "change": {
    "atoms": "2289550491",
    "bomx": "22.89550491"
  },
  "change_address": "dbx1qjsy36alwtawuph6dge8ulq0snj2rrutdkc9hvjkmguugvtq0t5nqmv42qc",
  "expires_in_secs": 120,
  "fee": {
    "atoms": "10818",
    "bomx": "0.00010818"
  },
  "id": "…",
  "inputs": 1,
  "inputs_total": {
    "atoms": "2339561309",
    "bomx": "23.39561309"
  },
  "size": 5409,
  "spent_hex": [
    "…"
  ],
  "to": "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh",
  "tx_hex": "…",
  "txid": "a4d62075406a4290a8f68cb8abfa6fbb3fae92af4cba79211b22e7cd36c954e7b5a38c8bd73d39abd2b942d82fd8d934"
}
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 地址或金额无效，或币不足 |

当 `amount` 有九位小数时：

```json
{ "error": "invalid amount \"1.123456789\"" }
```

### POST /api/send/confirm

发送已准备的付款。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | `POST /api/send/prepare` 返回的 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |

**示例**

```bash
curl http://127.0.0.1:8091/api/send/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 该 ID 不对应付款操作 |
| 404 | 该 ID 未知、已使用或已丢弃 |
| 410 | 该 ID 已过期 |
| 502 | 节点拒绝了交易 |

## 订单

### GET /api/orders

返回涉及本钱包任一地址的未关闭订单，包括订单的链上状态及本钱包为其签署的内容。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `height` | number | 链高度 |
| `orders` | array | 未关闭的订单 |

每个订单：

| 字段 | 类型 | 说明 |
|---|---|---|
| `order_id` | string (hex) | 订单 ID |
| `roles` | array of string | 本钱包的角色：`customer`、`provider`、`gateway`、`arbitrator` |
| `first_address_index` | number | 本钱包参与该订单的第一个地址的索引 |
| `escrow` | object | 持有订单资金的输出：`txid`、`index` 和以 atom 为单位的 `amount` |
| `spent_in_mempool` | boolean | 是否已有未确认交易花费该输出 |
| `terms` | object | 订单条款，见下表 |
| `settled` | string (atoms) | 链上已结算的累计金额 |
| `seq` | number | 已结算金额对应的序号 |
| `penalty` | string (atoms) | 订单关闭时从服务商保证金中扣给客户的金额 |
| `closing` | object or null | 正在进行的单方关闭：以 atom 为单位的 `cumulative`、`seq`（无收据支持时为 `0`），以及 `deadline`，超过此高度后可完成关闭 |
| `pending` | object or null | 已交付但尚未结算的微批，见最后一张表 |
| `signed` | object | 本钱包已签署的最高 `receipt` 和 `batch`，各自为 `{seq, cumulative}` 或 `null` |

`terms`:

| 字段 | 类型 | 说明 |
|---|---|---|
| `customer`, `provider`, `gateway`, `arbitrator` | string (address) | 各参与方 |
| `budget` | string (atoms) | 客户锁定的总金额 |
| `bond_required` | string (atoms) | 服务商的最低保证金 |
| `dispute_deposit` | string (atoms) | 客户发起争议时支付的押金 |
| `max_penalty` | string (atoms) | 整个订单中从服务商保证金累计扣罚的上限，不超过 `bond_required` |
| `challenge_blocks` | number | 对单方关闭提出挑战的区块数 |
| `review_blocks` | number | 复核交付结果的区块数 |
| `arb_blocks` | number | 仲裁人作出裁决的区块数 |

`pending`:

| 字段 | 类型 | 说明 |
|---|---|---|
| `seq` | number | 微批序号 |
| `cumulative` | string (atoms) | 接受该微批后的累计金额 |
| `price` | string (atoms) | 微批价格 |
| `review_deadline` | number | 争议必须被纳入高度低于此值的区块 |
| `arb_deadline` | number or null | 裁决必须被纳入高度低于此值的区块；微批未被发起争议时为 `null` |
| `input_commitment` | string (hex) | 微批输入的承诺 |
| `result_commitment` | string (hex) | 微批结果的承诺 |

**示例**

```bash
curl http://127.0.0.1:8091/api/orders -H "Authorization: Bearer $TOKEN"
```

```json
{
  "height": 868,
  "orders": [
    {
      "closing": null,
      "escrow": {
        "amount": "500000000",
        "index": 0,
        "txid": "5257d023c918b47910f095f1e6e04a37489fe605a0034f7ed39554aa10c5a1c8f6ca87c98e326faaff2e97cb970a725a"
      },
      "first_address_index": 3,
      "order_id": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725",
      "penalty": "0",
      "pending": null,
      "roles": [
        "customer"
      ],
      "seq": 0,
      "settled": "0",
      "signed": {
        "batch": {
          "cumulative": "300000000",
          "seq": 1
        },
        "receipt": {
          "cumulative": "277500000",
          "seq": 1
        }
      },
      "spent_in_mempool": false,
      "terms": {
        "arb_blocks": 60,
        "arbitrator": "dbx1qfqnn76l0wgtqxr6n8zujend49pmly093qp3l5a3fu6qqxwuqujeskpp7nc",
        "bond_required": "200000000",
        "budget": "500000000",
        "challenge_blocks": 20,
        "customer": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
        "dispute_deposit": "100000000",
        "gateway": "dbx1qvd96u555ps3dv3l4rnup5vey5sl43jex5v88g3g79sn2d63qg27qfmtchq",
        "max_penalty": "100000000",
        "provider": "dbx1q6gr7unq9rkjxxavmvyklym4mvwqnlp2225rsr0lmzf8079u89gssq28gyw",
        "review_blocks": 60
      }
    }
  ]
}
```

### POST /api/order/{id}/authorize/prepare

预览订单授权。路径中的 `{id}` 为订单 ID。如果钱包拥有客户地址，则以客户身份签名，否则以服务商身份签名。

| `kind` | 签名方 | 字段 | 授权内容 |
|---|---|---|---|
| `receipt` | 客户 | `seq`, `cumulative` | 为已交付的工作付款 |
| `batch` | 客户 | `seq`, `cumulative`, `price`, `deliver_by`, `input` | 在服务商执行前授权一个微批 |
| `close` | 客户或服务商 | `cumulative` | 协作关闭订单 |
| `start` | 客户或服务商 | `role` | 发起单方关闭 |
| `dispute` | 客户 | `seq` | 对已交付的微批发起争议 |

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `kind` | string | 是 | 上述类型之一 |
| `seq` | number | `receipt`、`batch`、`dispute` 必填 | 序号。收据或微批的序号必须大于已结算的序号。发起争议时，为处于复核中的微批序号 |
| `cumulative` | string (atoms) | `receipt`、`batch`、`close` 必填 | 订单累计金额，不低于已结算金额且不超过预算 |
| `price` | string (atoms) | `batch` 必填 | 微批价格。`cumulative − price` 不得低于已结算金额 |
| `deliver_by` | number | `batch` 必填 | 交付的最晚高度。必须高于当前高度 |
| `input` | string (hex) | `batch` 必填 | 微批输入的承诺 |
| `role` | string | `start` 必填 | `customer` 或 `provider`；必须是本钱包签名时所用的角色 |

收据只能递增：`seq` 和 `cumulative` 均不得低于本钱包此前为该订单签署的收据中的对应值。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 待确认的 ID |
| `preview` | object | 待签署的内容 |
| `expires_in_secs` | number | 距 ID 过期的秒数 |

`preview` 包含以下字段。不适用于该类型的字段为 `null`。

| 字段 | 类型 | 说明 |
|---|---|---|
| `order` | string (hex) | 订单 ID |
| `kind` | string | 授权类型 |
| `role` | string | 钱包签名时所用的角色：`customer` 或 `provider` |
| `signer` | string (hex) | 签名地址 |
| `counterparty` | string (hex) | 另一方的地址 |
| `seq` | number or null | 序号 |
| `cumulative` | string (atoms) or null | 累计金额 |
| `delta` | string (atoms) or null | `cumulative` 超出已结算金额与本钱包已签最高收据金额两者中较大值的部分 |
| `price` | string (atoms) or null | 微批价格 |
| `deliver_by` | number or null | 交付的最晚高度 |
| `input` | string (hex) or null | 微批输入的承诺 |
| `budget` | string (atoms) | 订单预算 |
| `settled` | string (atoms) | 链上已结算金额 |

**示例**

```bash
ORDER='5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725'

curl "http://127.0.0.1:8091/api/order/$ORDER/authorize/prepare" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"kind": "receipt", "seq": 2, "cumulative": "300000000"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 字段无效，或订单状态不允许该授权 |
| 403 | 钱包既不是客户，也不是服务商 |
| 404 | 该订单在链上未处于开立状态 |

### POST /api/order/{id}/authorize/confirm

签署已准备的授权。钱包先根据当前链上状态重新生成预览，仅在内容没有任何变化时签名。已签署的收据和微批记录在钱包文件同目录的 `<wallet file name>.auths.json` 中。

结果为已签名的文本。此调用不会将其发送给任何人。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 同一订单的 `authorize/prepare` 返回的 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `auth` | string | 已签名的授权，以 `bombyx-auth v1` 开头 |
| `preview` | object | 已签署的内容，格式与 `authorize/prepare` 相同 |

**示例**

```bash
curl "http://127.0.0.1:8091/api/order/$ORDER/authorize/confirm" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 该 ID 不属于此订单，或订单的新状态不再允许该授权 |
| 404 | 该 ID 未知、已使用或已丢弃；或订单已关闭 |
| 409 | 订单或本钱包的签名记录已变化。请重新准备 |
| 410 | 该 ID 已过期 |

## 合约

### POST /api/contract/call/prepare

构建并签署合约调用，然后进行模拟。不发送任何内容。

> 模拟失败的调用仍会返回 200 和可用的 `id`。确认前请检查 `simulation.ok`：调用失败仍会收取手续费。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `program` | string (hex) | 是 | 程序 ID |
| `accounts` | array | 是 | 调用可使用的账户，最多 31 个，格式为 `{id, writable}`。`id` 为十六进制，`writable` 为 boolean |
| `data_hex` | string (hex) | 否，默认为空 | 指令数据，最多 16 KiB。同时受 16 KiB 请求体限制，因此实际必须小于 8 KiB |
| `deposit` | object | 否 | 要存入的 BOMX：`account` 为 `accounts` 中从 0 开始的位置，`amount` 为以 atom 为单位的字符串 |
| `gas_limit` | number | 否 | 调用可使用的 gas 上限。默认先模拟调用，将上限设为 gas 用量的 1.5 倍加 10,000，但不超过区块上限 |
| `gas_price` | number | 否，默认为 `1` | 每单位 gas 的 atom 数 |
| `fee_atoms` | string (atoms) | 否 | 确切的总手续费，包含 gas 。默认为 `gas_limit × gas_price` 加上每字节 2 atom |
| `from_index` | number | 否 | 只花费此地址的币，并将找零退回此地址 |

**签名方。** 为交易提供资金的地址就是签名者，合约可以看到这些地址。调用失败时，任何退款都由第一个地址接收。未设置 `from_index` 时，钱包可以从其任意地址选择币。如果合约要求特定签名者，例如代币持有人或具有铸造权的地址，请设置 `from_index`。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 待确认的 ID |
| `kind` | string | `"call"` |
| `txid` | string (hex) | 交易 ID |
| `program` | string (hex) | 程序 ID |
| `accounts` | array | 账户，格式为 `{id, writable}` |
| `data_hex` | string (hex) | 指令数据 |
| `deposit` | object or null | 存入的款项，格式为 `{account, amount}`，其中 `amount` 为 `{atoms, bomx}` |
| `gas_limit` | number | gas 上限 |
| `gas_price` | number | 每单位 gas 的 atom 数 |
| `fee` | object | 总手续费，格式为 `{atoms, bomx}` |
| `locked` | object | 存入金额，格式为 `{atoms, bomx}` |
| `change` | object | 退回的找零，格式为 `{atoms, bomx}` |
| `change_address` | string (address) | 接收找零的地址 |
| `from_index` | number or null | 请求中的 `from_index` |
| `signers` | array of string (address) | 合约看到的签名者，按输入顺序排列 |
| `refund_address` | string (address) | 第一个签名者，接收任何退款 |
| `inputs` | number | 花费的币的数量 |
| `inputs_total` | object | 花费的币的总金额，格式为 `{atoms, bomx}` |
| `size` | number | 交易大小，以字节为单位 |
| `tx_hex` | string (hex) | 已签名的交易 |
| `spent_hex` | array of string (hex) | 每个输入所花费输出的编码，按输入顺序排列 |
| `simulation` | object | 模拟结果，见下文 |
| `expires_in_secs` | number | 距 ID 过期的秒数 |

`simulation`:

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | boolean | 调用是否成功 |
| `error` | string or null | 失败类型，例如 `"exit"`（程序返回了错误码）或 `"out_of_gas"` |
| `exit_code` | number | 程序返回的错误码，或 `0` |
| `gas_used` | number | gas 用量 |
| `height` | number | 模拟调用所用的高度：下一个区块 |
| `tip` | string (hex) | 模拟运行所基于的区块 |
| `return_hex` | string (hex) | 程序返回的数据 |
| `logs_hex` | array of string (hex) | 日志条目 |
| `log_programs` | array of string (hex) | 写入各条日志的程序 |
| `appended` | array | 调用将产生的付款，格式为 `{amount, txout_hex}`，其中 `amount` 以 atom 为单位 |
| `changed_accounts` | array | 调用后的账户，格式为 `{id, account}`。`account` 为 `{owner, balance, executable, data_hex}`，账户被删除时为 `null`。调用失败时为空 |

**示例**

此调用在模拟中失败：程序以错误码 100 退出。

```bash
curl http://127.0.0.1:8091/api/contract/call/prepare \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022",
    "accounts": [
      {
        "id": "ce164d526c23f0933ebae6a1ca258d8c492a372918f33259c78e67d9b1521efd",
        "writable": true
      }
    ],
    "data_hex": "010500000000000000"
  }'
```

```json
{
  "accounts": [
    {
      "id": "ce164d526c23f0933ebae6a1ca258d8c492a372918f33259c78e67d9b1521efd",
      "writable": true
    }
  ],
  "change": {
    "atoms": "2339199452",
    "bomx": "23.39199452"
  },
  "change_address": "dbx1qjsy36alwtawuph6dge8ulq0snj2rrutdkc9hvjkmguugvtq0t5nqmv42qc",
  "data_hex": "010500000000000000",
  "deposit": null,
  "expires_in_secs": 120,
  "fee": {
    "atoms": "361857",
    "bomx": "0.00361857"
  },
  "from_index": null,
  "gas_limit": 347011,
  "gas_price": 1,
  "id": "…",
  "inputs": 1,
  "inputs_total": {
    "atoms": "2339561309",
    "bomx": "23.39561309"
  },
  "kind": "call",
  "locked": {
    "atoms": "0",
    "bomx": "0.00000000"
  },
  "program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022",
  "refund_address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
  "signers": [
    "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c"
  ],
  "simulation": {
    "appended": [],
    "changed_accounts": [],
    "error": "exit",
    "exit_code": 100,
    "gas_used": 224674,
    "height": 869,
    "log_programs": [],
    "logs_hex": [],
    "ok": false,
    "return_hex": "",
    "tip": "5a67c3e66dc515b9cebe25172ba5d887ca25449e955303ac9a3cfa7a03f1fffa1945edeef3984c790670a2adc895ac8e"
  },
  "size": 7423,
  "spent_hex": [
    "…"
  ],
  "tx_hex": "…",
  "txid": "78409a484a2cf6797b44524e8d6afef4d51c59edd3c49f1172f6edc322ff8b7d238631ed5a4f1f11893f7b871b1c9e1e"
}
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 字段无效、币不足，或模拟无法运行（`simulation rejected: …`） |
| 400 | `from_index` 不对应钱包地址，或该地址没有币（`no spendable coins at from_index`） |

### POST /api/contract/deploy/prepare

构建并签署合约部署。不发送任何内容。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `code_hex` | string (hex) | 是 | 合约代码，最多 512 KiB |
| `fee_atoms` | string (atoms) | 否 | 确切的总手续费，包含 gas 。默认为部署 gas 费用加上每字节 2 atom |
| `from_index` | number | 否 | 只花费此地址的币，并将找零退回此地址 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 待确认的 ID |
| `kind` | string | `"deploy"` |
| `txid` | string (hex) | 交易 ID |
| `program_id` | string (hex) | 程序将使用的 ID |
| `code_bytes` | number | 代码大小，以字节为单位 |
| `fee` | object | 总手续费，格式为 `{atoms, bomx}` |
| `locked` | object | 存储押金，格式为 `{atoms, bomx}` |
| `change` | object | 退回的找零，格式为 `{atoms, bomx}` |
| `change_address` | string (address) | 接收找零的地址 |
| `from_index` | number or null | 请求中的 `from_index` |
| `signers` | array of string (address) | 提供资金的地址，按输入顺序排列 |
| `refund_address` | string (address) | 第一个提供资金的地址，接收任何退款 |
| `inputs` | number | 花费的币的数量 |
| `inputs_total` | object | 花费的币的总金额，格式为 `{atoms, bomx}` |
| `size` | number | 交易大小，以字节为单位 |
| `tx_hex` | string (hex) | 已签名的交易 |
| `spent_hex` | array of string (hex) | 每个输入所花费输出的编码，按输入顺序排列 |
| `expires_in_secs` | number | 距 ID 过期的秒数 |

**示例**

```bash
printf '{"code_hex": "%s"}' "$(xxd -p program.wasm | tr -d '\n')" |
  curl http://127.0.0.1:8091/api/contract/deploy/prepare \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    --data-binary @-
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 代码无效、币不足，或 `from_index` 无法使用 |

### POST /api/contract/call/confirm

发送已准备的合约调用。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | `POST /api/contract/call/prepare` 返回的 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |

**示例**

```bash
curl http://127.0.0.1:8091/api/contract/call/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**错误**

与 [`POST /api/send/confirm`](#post-apisendconfirm) 相同；400 表示该 ID 不对应合约调用。

### POST /api/contract/deploy/confirm

发送已准备的部署。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | `POST /api/contract/deploy/prepare` 返回的 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |

**示例**

```bash
curl http://127.0.0.1:8091/api/contract/deploy/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**错误**

与 [`POST /api/send/confirm`](#post-apisendconfirm) 相同；400 表示该 ID 不对应部署。

### GET /api/contract/idl/{program}

返回已部署程序代码中存储的接口描述（IDL）。钱包上锁或处于观察模式时也可使用。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `program` | string (hex) | 是 | 程序 ID，位于路径中 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `program` | string (hex) | 程序 ID |
| `idl` | object or null | IDL；程序没有 IDL 或 IDL 无效时为 `null` |
| `authority` | string (address) or null | 可以修改登记 IDL 的地址；权限已放弃时为 `null` |
| `idl_source` | string | IDL 在链上登记时为 `"registry"`，嵌入代码时为 `"chain"`；仅在 IDL 有效时存在 |
| `idl_error` | string | IDL 无效的原因；仅在 IDL 无效时存在 |

**示例**

```bash
curl http://127.0.0.1:8091/api/contract/idl/f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022 \
  -H "Authorization: Bearer $TOKEN"
```

```json
{
  "authority": "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh",
  "idl": {
    "bombyx_idl": 1,
    "errors": [
      {
        "code": 100,
        "name": "NOT_OWNER"
      }
    ],
    "events": [
      {
        "fields": [
          {
            "name": "counter",
            "type": "id"
          },
          {
            "name": "value",
            "type": "u64"
          }
        ],
        "name": "bumped",
        "topic": "62756d7065640000"
      }
    ],
    "instructions": [
      {
        "accounts": [
          {
            "name": "counter",
            "signer": false,
            "writable": true
          }
        ],
        "args": [
          {
            "name": "owner",
            "type": "id"
          }
        ],
        "name": "init",
        "tag": 0
      },
      {
        "accounts": [
          {
            "name": "counter",
            "signer": false,
            "writable": true
          }
        ],
        "args": [
          {
            "name": "by",
            "type": "u64"
          }
        ],
        "name": "bump",
        "tag": 1
      }
    ],
    "name": "counter",
    "version": "0.1.0"
  },
  "idl_source": "chain",
  "program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
}
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 程序 ID 不是 64 个十六进制字符 |
| 404 | 不存在使用此 ID 的已部署程序 |
| 502 | 节点错误 |

## 桥配对

配对允许 `bombyx-client` 使用钱包中的一个地址，为一个网关签名，并受支出额度限制。密钥始终保留在钱包中：

```bash
bombyx-client serve --wallet 127.0.0.1:8091 --wallet-token-file bridge.token
```

`bombyx-client serve` 的其他选项不变；`--wallet` 和 `--wallet-token-file` 替代 `--key`。参见 [AI 服务客户](../guides/ai-service-customer.md)。

### 额度

每个配对都有额度 `cap` 和累计支出 `spent`。如果请求的费用会使 `spent` 超过 `cap`，则不会立即签名，而是在钱包中等待批准，并返回 202：

| 字段 | 类型 | 说明 |
|---|---|---|
| `pending_id` | string (hex) | 传给 `GET /api/bridge/result/{id}` 的 ID |
| `cost` | string (atoms) | 请求的费用 |
| `allowance_left` | string (atoms) | 剩余额度 |

| 请求 | 费用 |
|---|---|
| 开立订单 | 全部预算，在提出订单时计入 |
| 通过此配对开立的订单的微批、收据和关闭操作 | 无 |
| 同一网关下其他订单的微批、收据和关闭操作 | 超出已计入最高累计金额的部分。同额的微批及其收据只计一次 |
| 争议交易 | 争议押金加上矿工份额，所有订单均计入 |
| 请求签名 | 无 |

- 对于并非通过此配对开立的订单，从其已结算金额与钱包已签最高收据金额中的较大值开始计入。
- 不产生费用的请求即使在额度用尽后也会签名。
- `spent` 永不减少，即使提出的订单最终没有开立。
- 配对不会为其他网关签名，也不会为客户地址不是配对地址的订单签名。这两种情况都返回 403。
- 最多允许 16 个请求等待批准。每个请求在 10 分钟后丢弃。

桥请求不计为活动，因此钱包仍会按时上锁。上锁不会移除配对；重启钱包会移除配对。

### 会话端点

这些端点使用会话令牌。

### POST /api/bridge/pair

创建配对并返回其令牌。钱包仅保留令牌的哈希，因此令牌只显示一次。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `gateway` | string (address) | 是 | 配对获准为其签名的网关 |
| `index` | number | 是 | 用于签名的已有钱包地址的索引 |
| `cap` | string (atoms) | 是 | 额度 |
| `ttl_secs` | number | 否，默认为 `86400` | 有效期，以秒为单位，从 60 到 2,592,000（30 天） |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `token` | string (hex) | 桥令牌 |
| `pairing` | object | 配对，格式同 [`GET /api/bridge/pairings`](#get-apibridgepairings) |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/pair \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"gateway": "<gateway address>", "index": 3, "cap": "600000000"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 字段无效，或 `index` 不对应钱包地址 |
| 423 | 钱包已上锁 |
| 429 | 已有 4 个配对 |

### GET /api/bridge/pairings

返回当前有效的配对。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `pairings[].id` | string (hex) | 配对 ID |
| `pairings[].address` | string (address) | 用于签名的地址 |
| `pairings[].index` | number | 该地址的索引 |
| `pairings[].gateway` | string (address) | 签名所面向的网关 |
| `pairings[].cap` | string (atoms) | 额度 |
| `pairings[].spent` | string (atoms) | 已用额度 |
| `pairings[].expires_in_secs` | number | 距过期的秒数 |
| `pairings[].orders` | number | 通过该配对提出的订单数量 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/pairings -H "Authorization: Bearer $TOKEN"
```

```json
{
  "pairings": [
    {
      "address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
      "cap": "600000000",
      "expires_in_secs": 86277,
      "gateway": "dbx1qvd96u555ps3dv3l4rnup5vey5sl43jex5v88g3g79sn2d63qg27qfmtchq",
      "id": "803394174342d143",
      "index": 3,
      "orders": 1,
      "spent": "500000000"
    }
  ]
}
```

### POST /api/bridge/unpair

移除配对。其令牌立即失效，待批准请求也会被丢弃。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 配对 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `unpaired` | string (hex) | 配对 ID |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/unpair \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "803394174342d143"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 404 | 未知配对 |

### GET /api/bridge/pending

返回待批准请求，不保证顺序。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `pending[].id` | string (hex) | 请求 ID |
| `pending[].pairing` | object | 配对，格式同 [`GET /api/bridge/pairings`](#get-apibridgepairings) |
| `pending[].request` | object | 待签署的内容，见下文 |
| `pending[].cost` | string (atoms) | 提出请求时的费用 |
| `pending[].allowance_left` | string (atoms) | 当前剩余额度 |
| `pending[].age_secs` | number | 自提出请求起经过的秒数 |

| `request.op` | `request` 中的其他字段 |
|---|---|
| `"open"` | `terms`：订单条款，格式同 [`GET /api/orders`](#get-apiorders) |
| `"authorize"` | `preview`：格式同 [`POST /api/order/{id}/authorize/prepare`](#post-apiorderidauthorizeprepare) |
| `"dispute"` | `order`：订单 ID；`seq`：微批序号；`deposit`：以 atom 为单位的争议押金 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/pending -H "Authorization: Bearer $TOKEN"
```

```json
{ "pending": [] }
```

### POST /api/bridge/approve

批准或拒绝待批准请求。批准时，钱包会重新检查请求及其费用，然后签名。费用会计入 `spent`，使其可能超过 `cap`。

批准前请先解锁钱包。钱包上锁时批准会使该请求永久失败，桥必须重新发起请求。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 请求 ID |
| `approve` | boolean | 是 | `true` 表示批准，`false` 表示拒绝 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 请求 ID |
| `result` | string | `"approved"`、`"rejected"` 或 `"failed"` |
| `error` | string | 失败原因；仅在结果为 `"failed"` 时存在 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/approve \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<request ID>", "approve": true}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 404 | 请求未知、已过期或已作出决定 |

### 桥令牌端点

这些端点使用桥令牌，示例中表示为 `$BRIDGE_TOKEN`。除 `info` 和 `result` 外，钱包上锁时均返回 423。观察模式的钱包对所有这些端点均返回 403。

### GET /api/bridge/info

返回此令牌所属的配对。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 配对 ID |
| `address` | string (hex) | 用于签名的地址 |
| `gateway` | string (hex) | 签名所面向的网关 |
| `network` | string | 网络名称 |
| `cap` | string (atoms) | 额度 |
| `spent` | string (atoms) | 已用额度 |
| `expires_in_secs` | number | 距过期的秒数 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/info -H "Authorization: Bearer $BRIDGE_TOKEN"
```

### POST /api/bridge/sign-request

为发往配对网关的一个 HTTP 请求签名。钱包只能看到请求体的哈希，看不到请求体本身。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `method` | string | 是 | `GET`、`POST`、`PUT` 或 `DELETE` |
| `path` | string | 是 | 包含查询字符串的请求路径。以 `/` 开头，最多 2,048 字节 |
| `body_hash` | string (hex) | 是 | 请求体的网关哈希，96 个十六进制字符 |
| `time` | number | 是 | 当前时间，以 Unix 秒数表示 |
| `nonce` | number | 是 | 随机整数，每个请求使用新的值 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `auth_hex` | string (hex) | 签名及其公钥，供网关验证 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/sign-request \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "method": "GET",
    "path": "/v1/orders",
    "body_hash": "<96 hex characters>",
    "time": <Unix seconds>,
    "nonce": <random integer>
  }'
```

### POST /api/bridge/open/propose

构建用于开立订单的未签名草案。将草案发送给服务商，由其加入保证金并签名，然后将草案传给 `open/finish`。

订单预算在此步骤计入已用额度。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `terms` | object | 是 | 订单条款：即 [`GET /api/orders`](#get-apiorders) 中 `terms` 的各字段，全部必填，地址使用十六进制 |

`terms.customer` 必须为配对地址，`terms.gateway` 必须为配对网关。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `draft` | string | 草案文本，以 `bombyx-open-draft v1` 开头 |
| `order` | string (hex) | 订单 ID |

需要批准时返回 202；参见[额度](#额度)。

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/open/propose \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "terms": {
      "customer": "<hex address>",
      "provider": "<hex address>",
      "gateway": "<hex address>",
      "arbitrator": "<hex address>",
      "budget": "500000000",
      "bond_required": "200000000",
      "dispute_deposit": "100000000",
      "max_penalty": "100000000",
      "challenge_blocks": 20,
      "review_blocks": 60,
      "arb_blocks": 60
    }
  }'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 403 | 条款中的客户或网关与配对不符，或请求已被拒绝 |
| 502 | 节点错误，或该地址的币不足 |

### POST /api/bridge/open/finish

签署服务商已完成的草案。草案必须对应通过此配对提出的订单，且客户支付的金额必须恰好等于预算。钱包不发送交易。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `draft` | string | 是 | 服务商返回的草案文本 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `tx_hex` | string (hex) | 已签名的交易 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/open/finish \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"draft": "<draft text>"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 草案无效，或支付金额不恰好等于预算 |
| 403 | 订单并非通过此配对提出 |

### POST /api/bridge/authorize

以客户身份一步完成订单授权签名。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `order` | string (hex) | 是 | 订单 ID |
| `kind`, `seq`, `cumulative`, `price`, `deliver_by`, `input`, `role` | — | 依类型而定 | 同 [`POST /api/order/{id}/authorize/prepare`](#post-apiorderidauthorizeprepare) |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `auth` | string | 已签名的授权，以 `bombyx-auth v1` 开头 |
| `preview` | object | 已签署的内容，格式同 [`POST /api/order/{id}/authorize/prepare`](#post-apiorderidauthorizeprepare) |

需要批准时返回 202；参见[额度](#额度)。

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/authorize \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"order": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725", "kind": "receipt", "seq": 2, "cumulative": "300000000"}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 字段无效，或订单状态不允许该授权 |
| 403 | 订单属于其他网关，或其客户是其他地址 |
| 404 | 该订单在链上未处于开立状态 |

### POST /api/bridge/dispute

构建并签署对已交付微批发起争议的交易。押金由配对地址支付。交易由桥发送，钱包不发送。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `order` | string (hex) | 是 | 订单 ID |
| `seq` | number | 是 | 处于复核中的微批序号 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `tx_hex` | string (hex) | 已签名的交易 |

需要批准时返回 202；参见[额度](#额度)。

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/dispute \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"order": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725", "seq": 1}'
```

**错误**

| 状态码 | 原因 |
|---|---|
| 400 | 微批不处于复核中 |
| 403 | 订单属于其他网关，或其客户是其他地址 |
| 404 | 该订单在链上未处于开立状态 |
| 502 | 无法构建交易 |

### GET /api/bridge/result/{id}

返回需要批准的请求的处理结果。`{id}` 为 `pending_id`。最多轮询 10 分钟。每个结果只能读取一次。

**结果**

| 状态码 | 响应体 |
|---|---|
| 202 | `{"status": "waiting"}`：尚未作出决定 |
| 200 | 已批准：原请求的结果 |

**示例**

```bash
curl http://127.0.0.1:8091/api/bridge/result/<pending_id> \
  -H "Authorization: Bearer $BRIDGE_TOKEN"
```

**错误**

| 状态码 | 原因 |
|---|---|
| 403 | 已在钱包中拒绝 |
| 404 | 请求未知或已过期，或结果已被读取 |
| 其他 | 已批准，但签名失败；状态码和消息说明原因 |

## 另请参阅

- [钱包指南](../guides/wallet.md)
- [TypeScript SDK](../developers/typescript.md) 和 [Python SDK](../developers/python.md)
- [AI 服务客户](../guides/ai-service-customer.md)
- [合约 IDL 规范](../specs/contract-idl.md)
