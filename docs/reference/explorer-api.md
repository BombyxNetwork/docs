# 区块浏览器 API

通过普通 HTTP 和 JSON 读取区块、交易、地址、订单、服务商、合约和代币数据。可用于构建钱包、仪表盘、区块浏览器和监控工具。API 由 `bombyx-explorer` 提供，它从 Bombyx 节点为链建立索引。

## 连接

### 公共索引器

访问 `https://explorer-api.devnet.bombyx.network` 无需鉴权。下文的响应示例用于说明格式，查询具体记录时请使用自己查到的 ID。

```bash
curl -fsS https://explorer-api.devnet.bombyx.network/api/health
```

### 自建索引器

启动一个[启用 JSON-RPC](../guides/node-operations.md#json-rpc) 的节点，然后启动索引服务：

```bash
bombyx-explorer serve --rpc 127.0.0.1:18911 --rpc-cookie node.cookie --db explorer.redb
```

| 选项 | 默认值 | 说明 |
|---|---|---|
| `--rpc <ip:port>` | 必填 | 节点 JSON-RPC 地址 |
| `--rpc-cookie <file>` | – | 节点 cookie 文件。此选项与 `--rpc-user` 加 `--rpc-password-file` 的组合二选一 |
| `--rpc-user <name>` | – | RPC 用户名；需同时提供 `--rpc-password-file` |
| `--rpc-password-file <file>` | – | 第一行为 RPC 密码的文件；需同时提供 `--rpc-user` |
| `--db <file>` | 必填 | 索引数据库文件 |
| `--listen <ip:port>` | `127.0.0.1:8094` | HTTP 地址。只接受回环地址和私网地址：IPv4 私网地址范围及 IPv6 `fc00::/7`。对外提供服务时使用反向代理 |
| `--network <name>` | `devnet` | `devnet` 或 `testnet`。节点处于其他网络时，索引服务会拒绝启动 |
| `--poll-ms <ms>` | `1000` | 轮询节点的间隔，单位为毫秒。最小值为 50 |
| `--idl-dir <directory>` | – | 合约 IDL 目录，文件名为 `<program ID>.json`，用于未在链上发布 IDL 的程序 |
| `--undo-keep <blocks>` | `720` | 链重组时索引可回滚的最近区块数。最小值为 1。应设为不小于节点的 `--undo-keep`。之后调大此值不会恢复已删除的记录 |

默认基址为 `http://127.0.0.1:8094`。无需身份验证：

```bash
curl http://127.0.0.1:8094/api/health
```

API 为只读，只接受 `GET`。每个 `GET` 响应都带有 `Access-Control-Allow-Origin: *`，因此任意来源的网页都可以调用。除 [`/api/stream`](#get-apistream) 的事件流外，响应均为 JSON。

## 约定

### 地址与 ID

- **地址**以 Bech32m 文本返回：开发网为 `dbx1…`，测试网为 `tbx1…`，主网为 `bx1…`。参数接受 Bech32m 或 64 位十六进制字符。其他网络的地址会返回 400。
- 区块、交易和订单的 **ID** 为 96 位小写十六进制字符，程序和合约账户的 ID 为 64 位。账户状态、订单和区块仅反映最佳链。
- 示例使用本地链上的完整地址和 ID。查询其他节点时请替换为相应链上的值。

### 区块与高度

链上有两种区块。矿工产出**挖矿块**。**账本块**每 2 秒产出一个，收录后续的挖矿块和交易；本 API 列出的就是账本块。账本块经投票成为**最终**块，最终块永远不会被撤销。

- `height` 始终是账本高度。`mining_height` 按挖矿块计数。
- 区块奖励、奖励表和订单期限都按挖矿块计数。
- 挖矿块的奖励和手续费称为它的**席位**，在该块被收录后 500 个挖矿块时支付；若其投票密钥未参与投票，则销毁。在此之前它们处于**待结算**状态，不能花费。参见[有用工作量证明](../concepts/proof-of-useful-work.md)。

### 金额

每个金额以两种形式出现：

| 形式 | 示例 | 说明 |
|---|---|---|
| `<name>_atoms` | `"1000000000"` | 以十进制字符串表示的整数原子单位金额。1 BOMX 为 100,000,000 atoms |
| `<name>_bomx` | `"10.00000000"` | 同一金额以 BOMX 表示，固定 8 位小数，不四舍五入 |

下列表格仅列出 `_atoms` 字段。每个字段都有对应的 `_bomx` 字段。计算时请使用 `_atoms`。

### 分页

按高度分页的列表接受两个查询参数：

| 名称 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `before` | number | 无 | 仅返回高度低于此值的条目 |
| `limit` | number | `20` | 期望的条目数。大于 100 的值按 100 处理；0 会报错 |

条目按从新到旧的顺序排列。分页不会拆开同一高度的条目：达到 `limit` 后，仍会包含该高度的剩余条目，因此一页可能超过 `limit` 条。获取下一页时，将 `before` 设为最后一个条目的高度。这样不会遗漏或重复。

有些列表改为返回下一页游标：[`GET /api/orders`](#get-apiorders) 返回 `next_before`，[`GET /api/transactions`](#get-apitransactions) 和[代币列表](#代币)返回 `next_cursor`，[`GET /api/programs`](#get-apiprograms) 和 [`GET /api/program/{id}/accounts`](#get-apiprogramidaccounts) 按 ID 分页，返回 `next_after`。

### 错误

错误响应返回仅含 `error` 字段的 JSON 对象：

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/blocks?limit=0'
```

```json
{
  "error": "limit must be at least 1"
}
```

| 状态码 | 含义 |
|---|---|
| 400 | 参数无效 |
| 404 | 未找到，或端点不存在 |
| 405 | 使用了 `GET` 以外的方法 |
| 500 | 索引内部错误 |
| 502 | 节点不可达、与索引处于不同网络，或返回了无法解码的响应 |
| 503 | 不可用：服务不健康（[`/api/health`](#get-apihealth)）、尚未索引任何区块（[`/api/issuance`](#get-apiissuance)），或事件流过多（[`/api/stream`](#get-apistream)） |

每次请求都从同一个一致快照读取索引。

## 状态

### GET /api/health

报告索引是否已跟上最新进度。健康时返回 200，否则返回 503，响应正文相同，因此可直接用于健康检查。

**参数**：无。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | boolean | 索引未停止、没有错误且 `lag` 不大于 2 时为 `true` |
| `indexed_height` | number or null | 最新已索引区块的高度；首个区块索引前为 null |
| `node_height` | number or null | 上次成功轮询时的节点高度；从未成功轮询时为 null |
| `lag` | number or null | 索引落后节点的区块数，不低于 0；任一高度为 null 时也为 null，此时 `ok` 也为 false |
| `halted` | boolean | 索引因数据错误而停止时为 `true`。在服务重启前会一直处于停止状态 |
| `error` | string or null | 最近一次错误。连接错误会在下一次成功轮询后清除 |

如果无法读取索引本身，则返回 503，正文仅含 `ok`（`false`）和 `error`。

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/health
```

```json
{
  "error": null,
  "halted": false,
  "indexed_height": 1207,
  "lag": 0,
  "node_height": 1207,
  "ok": true
}
```

### GET /api/stats

返回链和索引的概况。

**参数**：无。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `network` | string | 网络名称 |
| `height` | number or null | 最新已索引区块的高度；首个区块索引前为 null |
| `tip` | string (hex) or null | 该区块的 ID |
| `indexed_height` | number or null | 与 `height` 相同 |
| `mining_height` | number or null | 最新已索引区块达到的挖矿高度 |
| `node_height` | number or null | 上次成功轮询时的节点高度 |
| `final_height` | number or null | 上次成功轮询时节点最新最终块的高度 |
| `supply_atoms` | string (atoms) | 流通量：全部未花费输出加上合约账户余额。不含待结算的奖励和手续费 |
| `in_contracts_atoms` | string (atoms) | 流通量中由合约账户持有的部分 |
| `block_reward_atoms` | string (atoms) | 下一个挖矿块的计划区块奖励 |
| `mempool_txs` | number or null | 上次成功轮询时节点交易池中的交易数 |
| `avg_block_secs_last_100` | number or null | 最近 100 个账本块之间的平均间隔（链较短时区块数更少），以整秒表示，向下取整。高度为 0 或首个区块索引前为 null |
| `error` | string | 最近一次索引错误。仅在有错误时出现 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/stats
```

```json
{
  "avg_block_secs_last_100": 2,
  "block_reward_atoms": "1000000000",
  "block_reward_bomx": "10.00000000",
  "final_height": 1117,
  "height": 1207,
  "in_contracts_atoms": "18543000",
  "in_contracts_bomx": "0.18543000",
  "indexed_height": 1207,
  "mempool_txs": 0,
  "mining_height": 2650,
  "network": "bombyx-devnet",
  "node_height": 1207,
  "supply_atoms": "1750000000000",
  "supply_bomx": "17500.00000000",
  "tip": "0ab998b9e79840dbcfbcd1a9337352c135a281b97deedeb95643ae98336d6111cb94ff2aabebbf797d791df717c9f79e"
}
```

## 区块

### GET /api/blocks

列出账本块，从新到旧排列。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `before` | number | 否 | 仅返回低于此高度的区块 |
| `limit` | number | 否，默认 `20` | 区块数，最多 100 |

**结果**：区块数组。

| 字段 | 类型 | 说明 |
|---|---|---|
| `height` | number | 区块高度 |
| `id` | string (hex) | 区块 ID |
| `slot` | number | 产出该区块的时隙 |
| `timestamp` | number | 区块时间，单位为 Unix 秒 |
| `mining_height` | number | 截至此块已收录的最后一个挖矿块的高度 |
| `final` | boolean | 区块已为最终块时为 `true` |
| `txs` | number | `txids` 中的条目数：先是所收录挖矿块的币基交易，再是普通交易 |
| `mined_blocks` | number | 收录的挖矿块数 |
| `size` | number | 编码后的区块大小，单位为字节 |
| `fees_atoms` | string (atoms) | 区块内交易的手续费总额，包含 `order_fees_atoms` |
| `order_fees_atoms` | string (atoms) | 手续费中来自订单结算的部分 |
| `settled_atoms` | string (atoms) | 在此块结算的席位支付的奖励和手续费 |
| `burned_atoms` | string (atoms) | 在此块结算的席位销毁的奖励和手续费 |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/blocks?before=902&limit=2'
```

```json
[
  {
    "burned_atoms": "0",
    "burned_bomx": "0.00000000",
    "fees_atoms": "0",
    "fees_bomx": "0.00000000",
    "final": true,
    "height": 901,
    "id": "0d61dddf033fc4f12a97b1c00a8336c392ee00e40a38a6681bc93b81ae43a639af5e2e0a9dd682937119093959b3a171",
    "mined_blocks": 1,
    "mining_height": 901,
    "order_fees_atoms": "0",
    "order_fees_bomx": "0.00000000",
    "settled_atoms": "1000000000",
    "settled_bomx": "10.00000000",
    "size": 4550,
    "slot": 54055,
    "timestamp": 1796680910,
    "txs": 1
  },
  {
    "burned_atoms": "1000000000",
    "burned_bomx": "10.00000000",
    "fees_atoms": "0",
    "fees_bomx": "0.00000000",
    "final": true,
    "height": 900,
    "id": "80fa8360d5c7c065c7ec358055eba3a75762d43792913676b47b9287ba5042e3ca5d160804024e16eda80c2075d58685",
    "mined_blocks": 1,
    "mining_height": 900,
    "order_fees_atoms": "0",
    "order_fees_bomx": "0.00000000",
    "settled_atoms": "0",
    "settled_bomx": "0.00000000",
    "size": 4550,
    "slot": 53995,
    "timestamp": 1796680790,
    "txs": 1
  }
]
```

### GET /api/block/{height|id}

返回最佳链上的一个账本块。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `height` 或 `id` | number or string (hex) | 是 | 路径参数。仅由数字组成的值按高度解析；否则必须是区块 ID |

**结果**：包含 [`GET /api/blocks`](#get-apiblocks) 的所有字段，另加：

| 字段 | 类型 | 说明 |
|---|---|---|
| `parent` | string (hex) | 前一个账本块的 ID |
| `leader_key` | string (hex) | 产出该区块的投票密钥 |
| `final_epochs` | number | 截至此块已成为最终的投票周期数 |
| `tx_root` | string (hex) | 区块头中的交易根 |
| `mined` | array of string (hex) | 所收录挖矿块的 ID，按顺序排列。它们的币基交易是 `txids` 的前几项 |
| `txids` | array of string (hex) | 先是所收录挖矿块的币基交易，再是区块内的交易，按顺序排列 |
| `settled_txids` | array of string (hex) | 在此块创建的[结算条目](#结算条目)。它们的位置排在 `txids` 之后 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/block/901
```

```json
{
  "burned_atoms": "0",
  "burned_bomx": "0.00000000",
  "fees_atoms": "0",
  "fees_bomx": "0.00000000",
  "final": true,
  "final_epochs": 18,
  "height": 901,
  "id": "0d61dddf033fc4f12a97b1c00a8336c392ee00e40a38a6681bc93b81ae43a639af5e2e0a9dd682937119093959b3a171",
  "leader_key": "b3109414d62ff29f99e35dab824d050b55827db617792cf64d5df2450b1b348d9fc1266e3f35617bad5d071f1437bee2",
  "mined": [
    "4f09f3b1f2cc98eb88de5e955994b8494e1c584a4e62e0b6bf0a4a4b673dde7af0b4df9c39a69f3fb56f78a32e2cadab"
  ],
  "mined_blocks": 1,
  "mining_height": 901,
  "order_fees_atoms": "0",
  "order_fees_bomx": "0.00000000",
  "parent": "80fa8360d5c7c065c7ec358055eba3a75762d43792913676b47b9287ba5042e3ca5d160804024e16eda80c2075d58685",
  "settled_atoms": "1000000000",
  "settled_bomx": "10.00000000",
  "settled_txids": [
    "5781b03699021b1b306f970d56c3c2854c30e906f59ccf52790439c8074c9569aa8cc919251df727f2e7b9cf8343e726"
  ],
  "size": 4550,
  "slot": 54055,
  "timestamp": 1796680910,
  "tx_root": "54e63da75a2faa38120a8e361cc7be96ca33df8f75d180bbfe2bd5c10566f39a5b05e4bd8fa79aba069f84f770b7a6a4",
  "txids": [
    "d96a53fc42ed4b62ece89d1825154b037f1f1aa53d3da36668871b390abb3ad3df5c5d11dd559717dd721d7f09eaf669"
  ],
  "txs": 1
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | 该值既不是高度，也不是 96 位字符的区块 ID |
| 404 | 最佳链上没有此区块 |

```bash
curl https://explorer-api.devnet.bombyx.network/api/block/999999999
```

```json
{
  "error": "block not found"
}
```

## 交易

### GET /api/tx/{txid}

返回一笔交易或一个结算条目。先查找已索引的交易，再查找节点交易池。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `txid` | string (hex) | 是 | 路径参数。交易 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |
| `height` | number or null | 包含该交易的区块高度；交易在交易池中时为 null |
| `block_id` | string (hex) or null | 该区块的 ID；交易在交易池中时为 null |
| `index` | number or null | 在区块中的位置；交易在交易池中时为 null |
| `timestamp` | number or null | 区块时间，单位为 Unix 秒；交易在交易池中时为 null |
| `final` | boolean | 区块已为最终块时为 `true`；交易在交易池中时为 `false` |
| `kind` | string | `coinbase`、`transfer`、`order`、`deploy`、`call` 或 `settlement` |
| `seat` | object | 仅币基交易和结算条目包含。参见[席位](#席位) |
| `order_action` | string | 该交易对订单执行的操作。参见[订单交易](#订单交易) |
| `order_id` | string (hex) | 该交易开立或操作的订单 |
| `contract` | object | 仅部署和调用交易包含。参见[合约交易](#合约交易) |
| `contract_in_atoms` | string (atoms) | 仅部署和调用交易包含。流入合约账户的资金：部署时的存储押金，或调用时的存入额 |
| `receipt` | object | 仅已索引的部署和调用交易包含。执行结果。参见[合约交易](#合约交易) |
| `inputs` | array | 此交易花费的输出 |
| `outputs` | array | 此交易创建的输出 |
| `fee_atoms` | string (atoms) or null | 输入减去声明输出，再减去 `contract_in_atoms`。币基交易为零；若有输入金额未知则为 null |
| `size` | number | 编码后的交易大小，单位为字节 |

`inputs` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 创建被花费输出的交易 |
| `index` | number | 该输出在那笔交易中的位置 |
| `value_atoms` | string (atoms) or null | 金额。如果交易池中的交易花费尚未进入区块的输出，则为 null；此时也不包含锁字段 |
| `lock`, … | | 锁字段，见下表 |

`outputs` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `index` | number | 输出位置 |
| `appended` | boolean | 交易中声明的输出为 `false`。合约执行追加的输出为 `true`，例如取出资金和调用失败时的退款；这些输出排在最后，不影响手续费 |
| `value_atoms` | string (atoms) | 金额 |
| `lock`, … | | 锁字段，见下表 |
| `spent_by` | string (hex) | 花费该输出的已索引交易的 ID。尚未花费时不包含此字段 |

`lock` 字段指明谁可以花费该输出，并决定与它同级的其他字段：

| `lock` | 含义 | 字段 |
|---|---|---|
| `pay` | 普通付款 | `address`：所有者，string (address) |
| `bond` | 服务商的保证金 | `provider`：string (address)。`order`：绑定的订单，string (hex)；未绑定时不包含此字段 |
| `escrow` | 客户的订单资金 | `order_id`：string (hex) |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff
```

```json
{
  "block_id": "566e3f4d2388b2ad88a7ba8d6fcf12b08ed79246422d297ed98e0318d5990b67f48130f96042b5869b7995123b0218bc",
  "fee_atoms": "14734",
  "fee_bomx": "0.00014734",
  "final": true,
  "height": 1023,
  "index": 9,
  "inputs": [
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "index": 0,
      "lock": "pay",
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
      "value_atoms": "1995734605",
      "value_bomx": "19.95734605"
    }
  ],
  "kind": "transfer",
  "outputs": [
    {
      "address": "dbx1qxc4mta5dfsqg3489cp86ssyn7yp7nthjp9ayq73zjk0ktrupzncqvvpf5u",
      "appended": false,
      "index": 0,
      "lock": "pay",
      "value_atoms": "250000000",
      "value_bomx": "2.50000000"
    },
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "appended": false,
      "index": 1,
      "lock": "pay",
      "value_atoms": "1745719871",
      "value_bomx": "17.45719871"
    }
  ],
  "size": 7367,
  "timestamp": 1797135568,
  "txid": "3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `txid` 不是 96 位十六进制字符 |
| 404 | 交易既未被索引，也不在交易池中 |
| 502 | 交易未被索引，且无法向节点查询其交易池 |

#### 席位

每个挖矿块的币基交易支付其奖励。奖励和该挖矿块赚取的手续费构成它的席位，在收录后 500 个挖矿块时结算。`seat` 的字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `mblock_id` | string (hex) | 挖矿块 ID |
| `mining_height` | number | 其挖矿高度 |
| `included_height` | number | 收录它的账本块高度 |
| `coinbase` | string (hex) | 其币基交易的 ID |
| `status` | string | 结算前为 `pending`，之后为 `paid` 或 `burned` |
| `settled_height` | number | 结算所在账本块的高度。待结算时不包含此字段 |
| `fees_atoms` | string (atoms) | 席位赚取的手续费。待结算时不包含此字段 |

席位为 `paid` 之前，币基交易不列出输出；已销毁席位的币基交易始终没有输出。

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/6e59a8fd77620096983c3950ffeba613125454a982c7a79711f5795c151d1a14e4e31122c899e5dc0869790d9df180f6
```

```json
{
  "block_id": "0ab998b9e79840dbcfbcd1a9337352c135a281b97deedeb95643ae98336d6111cb94ff2aabebbf797d791df717c9f79e",
  "fee_atoms": "0",
  "fee_bomx": "0.00000000",
  "final": false,
  "height": 1207,
  "index": 0,
  "inputs": [],
  "kind": "coinbase",
  "outputs": [],
  "seat": {
    "coinbase": "6e59a8fd77620096983c3950ffeba613125454a982c7a79711f5795c151d1a14e4e31122c899e5dc0869790d9df180f6",
    "included_height": 1207,
    "mblock_id": "2c86def8d73c7bf72cf311ec17bad6bb76da7e6ac3a54a6a7be740294524fbe6d3888532a33ced5333a21618b8c53398",
    "mining_height": 2643,
    "status": "pending"
  },
  "size": 53,
  "timestamp": 1797135936,
  "txid": "6e59a8fd77620096983c3950ffeba613125454a982c7a79711f5795c151d1a14e4e31122c899e5dc0869790d9df180f6"
}
```

#### 结算条目

席位支付时，它在结算所在的账本块中以结算条目的形式创建输出，列在该区块的 `settled_txids` 中：

- 奖励条目使用币基交易 ID，其输出即币基交易的输出。
- 若席位赚取了手续费，另有一个席位手续费条目以独立 ID 将其支付给币基交易的第一个 `pay` 地址。

查询席位手续费条目的 ID 返回：

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid`、`height`、`block_id`、`index`、`timestamp`、`final` | | 与交易相同。`height` 和 `block_id` 为结算所在的区块；`index` 排在该区块的交易之后 |
| `kind` | string | `settlement` |
| `entry` | string | `reward` 或 `seat_fees` |
| `seat` | object | 被结算的[席位](#席位) |
| `inputs` | array | 始终为空 |
| `outputs` | array | 创建的输出 |
| `value_atoms` | string (atoms) | `outputs` 的总额 |
| `fee_atoms` | string (atoms) | 始终为 `"0"` |

查询币基交易 ID 时返回币基交易本身，位于其收录位置。奖励条目以 `kind: "settlement"` 出现在 [`GET /api/transactions`](#get-apitransactions) 中。

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/b9f7caba12da15e8c50480e4b0884e9958c7c8479fe78cd2852161389a058031eb2b67c3f798ea5b090cd7d1721c2cb4
```

```json
{
  "block_id": "5be6cf3c741dbd68114df888c07e2be75466c395e1ad1554c27de9fd57783d5bf14b3dc466212f5e88f23d242cd6b906",
  "entry": "seat_fees",
  "fee_atoms": "0",
  "fee_bomx": "0.00000000",
  "final": true,
  "height": 1077,
  "index": 10,
  "inputs": [],
  "kind": "settlement",
  "outputs": [
    {
      "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
      "appended": false,
      "index": 0,
      "lock": "pay",
      "value_atoms": "44716",
      "value_bomx": "0.00044716"
    }
  ],
  "seat": {
    "coinbase": "5c93e4e9a18bf09e81380ace038cdb4c7a1d13c4a93fc9c378da60ed03531fca3c0c0d6b9f7c08e13195919538828018",
    "fees_atoms": "44716",
    "fees_bomx": "0.00044716",
    "included_height": 1014,
    "mblock_id": "c5c63874d531d34c208ea75a595b3d0608b77f91967a5bec76427d96e3b708dd842f6b8d58d3d64c1c71e595673bfffd",
    "mining_height": 1104,
    "settled_height": 1077,
    "status": "paid"
  },
  "timestamp": 1797135676,
  "txid": "b9f7caba12da15e8c50480e4b0884e9958c7c8479fe78cd2852161389a058031eb2b67c3f798ea5b090cd7d1721c2cb4",
  "value_atoms": "44716",
  "value_bomx": "0.00044716"
}
```

#### 订单交易

当交易花费或创建订单的托管输出时，会包含 `order_id`。`order_action` 为以下值之一：

| `order_action` | 含义 |
|---|---|
| `open` | 开立订单的转账 |
| `checkpoint` | 结算最新收据；订单保持开立 |
| `coop_close` | 通过协商关闭订单 |
| `start_close` | 发起关闭 |
| `challenge` | 用更新的收据替换关闭金额 |
| `finalize` | 在挑战期结束后关闭订单 |
| `deliver` | 服务商在链上交付一个微批 |
| `dispute` | 客户对交付发起争议 |
| `ruling` | 仲裁人对争议作出裁决 |
| `expire` | 结束窗口已过的交付或争议 |

订单的完整生命周期见 [AI 服务订单](../concepts/ai-orders.md)。

#### 合约交易

`contract` 的字段。它们描述交易请求执行什么，并不表示执行是否成功：

| 字段 | 类型 | 说明 |
|---|---|---|
| `program_id` | string (hex) | 被调用的程序，或部署创建的程序 |
| `accounts` | array | 调用声明的账户，每个条目包含 `id`（string, hex）和 `writable`（boolean）。部署时为空 |
| `code_bytes` | number | 仅部署交易包含。程序代码大小，单位为字节 |

`receipt` 的字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | boolean | 执行是否成功 |
| `fuel_used` | number | 消耗的燃料 |
| `exit_code` | number | 程序退出码 |
| `error` | string or null | 错误消息；成功时为 null |
| `return_data` | string (hex) | 程序返回的数据 |
| `logs` | array of string (hex) | 执行期间写出的日志条目 |
| `log_programs` | array of string (hex) | 写出 `logs` 中各条目的程序，顺序与日志一致。跨程序调用时，可能与被调用的程序不同 |
| `events` | array | 仅调用交易包含。`logs` 中各条目的解码结果，顺序与日志一致。被调用的程序或任一写出日志的程序具有有效 IDL 时出现 |
| `idl_source` | string | 仅调用交易包含。被调用程序的 IDL 来源：`registry`、`chain` 或 `operator`。没有有效 IDL 时不包含此字段 |
| `error_name` | string or null | 仅失败的调用包含。IDL 为 `exit_code` 指定的名称；未指定时为 null。被调用程序没有有效 IDL 时不包含此字段 |

如果无法使用写出日志的程序的 IDL 解码该日志，`events` 中对应的条目为 null。否则包含：

| 字段 | 类型 | 说明 |
|---|---|---|
| `program` | string (hex) | 写出日志的程序 |
| `name` | string | 事件名称 |
| `fields` | object | 按名称列出的事件字段。值始终为字符串：十进制整数、`true` 或 `false`，或十六进制 |

IDL 的来源见 [`GET /api/program/{id}`](#get-apiprogramid)。

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114
```

```json
{
  "block_id": "55a99c31593dbe766a86955b64f58d8523d1f8e5c0a129a40697bd79630a90b4c4f4a0650a6403970861cde41f81aa1c",
  "contract": {
    "accounts": [
      {
        "id": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
        "writable": true
      },
      {
        "id": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc",
        "writable": true
      }
    ],
    "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
  },
  "contract_in_atoms": "0",
  "contract_in_bomx": "0.00000000",
  "fee_atoms": "1228491",
  "fee_bomx": "0.01228491",
  "final": true,
  "height": 1011,
  "index": 8,
  "inputs": [
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "index": 0,
      "lock": "pay",
      "txid": "1f8d65d618ee720c61553b120fc20bc5a03139755315ae4910510ae0a28dde15ad4ce4f3647ad8e5761a69e5a1eaf1d4",
      "value_atoms": "1996963096",
      "value_bomx": "19.96963096"
    }
  ],
  "kind": "call",
  "outputs": [
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "appended": false,
      "index": 0,
      "lock": "pay",
      "spent_by": "3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff",
      "value_atoms": "1995734605",
      "value_bomx": "19.95734605"
    }
  ],
  "receipt": {
    "error": null,
    "events": [
      {
        "fields": {
          "amount": "40000000000",
          "from": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
          "to": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc"
        },
        "name": "transfer",
        "program": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
      }
    ],
    "exit_code": 0,
    "fuel_used": 802386,
    "idl_source": "chain",
    "log_programs": [
      "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
    ],
    "logs": [
      "4556547472616e736665721a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99cf83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc00902f5009000000"
    ],
    "ok": true,
    "return_data": ""
  },
  "size": 7456,
  "timestamp": 1797135544,
  "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114"
}
```

### GET /api/transactions

列出全链或某个地址的已索引交易，从新到旧排列。不包含交易池中的交易。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `address` | string (address) | 否 | 仅列出改变此地址 `pay` 输出的交易 |
| `kind` | string | 否 | `coinbase`、`transfer`、`order`、`deploy`、`call` 或 `settlement` |
| `status` | string | 否 | `failed` 为执行失败的合约交易；`success` 为执行成功的合约交易及所有其他交易 |
| `from` | number | 否 | 最早区块时间，单位为 Unix 秒，包含该时间 |
| `to` | number | 否 | 最晚区块时间，单位为 Unix 秒，包含该时间 |
| `direction` | string | 否 | 需同时提供 `address`。`in` 为余额增加，`out` 为余额减少 |
| `min` | number | 否 | 需同时提供 `address`。余额变化绝对值的下限，单位为 atoms，包含该值 |
| `max` | number | 否 | 需同时提供 `address`。余额变化绝对值的上限，单位为 atoms，包含该值 |
| `cursor` | string | 否 | 上一页返回的 `next_cursor` |
| `limit` | number | 否，默认 `20` | 交易数，最多 100 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `address` | string (address) or null | 规范化后的 `address` 筛选值；未提供时为 null |
| `transactions` | array | 交易，字段与 [`GET /api/tx/{txid}`](#get-apitxtxid) 相同，但不含解码后的 `events`、`idl_source` 和 `error_name`。[结算条目](#结算条目)排在其所在区块的交易之后 |
| `next_cursor` | string or null | 以相同筛选条件将此值作为 `cursor` 传入以获取下一页。没有更多时为 null |

提供 `address` 时，每个条目另含 `delta_atoms`：该地址 `pay` 输出的带符号变化。

每次请求只检查有限范围的链，因此即使 `next_cursor` 不为 null，一页也可能不足甚至为空。请持续请求，直到 `next_cursor` 为 null。游标形如 `<height>-<index>`，可以停在区块中间。

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/transactions?address=dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g&limit=1'
```

```json
{
  "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
  "next_cursor": "1023-9",
  "transactions": [
    {
      "block_id": "566e3f4d2388b2ad88a7ba8d6fcf12b08ed79246422d297ed98e0318d5990b67f48130f96042b5869b7995123b0218bc",
      "delta_atoms": "-250014734",
      "delta_bomx": "-2.50014734",
      "fee_atoms": "14734",
      "fee_bomx": "0.00014734",
      "final": true,
      "height": 1023,
      "index": 9,
      "inputs": [
        {
          "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
          "index": 0,
          "lock": "pay",
          "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
          "value_atoms": "1995734605",
          "value_bomx": "19.95734605"
        }
      ],
      "kind": "transfer",
      "outputs": [
        {
          "address": "dbx1qxc4mta5dfsqg3489cp86ssyn7yp7nthjp9ayq73zjk0ktrupzncqvvpf5u",
          "appended": false,
          "index": 0,
          "lock": "pay",
          "value_atoms": "250000000",
          "value_bomx": "2.50000000"
        },
        {
          "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
          "appended": false,
          "index": 1,
          "lock": "pay",
          "value_atoms": "1745719871",
          "value_bomx": "17.45719871"
        }
      ],
      "size": 7367,
      "timestamp": 1797135568,
      "txid": "3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff"
    }
  ]
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `kind`、`status` 或 `direction` 未知；`cursor` 格式错误；未提供 `address` 却使用了 `direction`、`min` 或 `max`；`min` 大于 `max`，或 `from` 晚于 `to` |

## 地址

### GET /api/address/{addr}

返回地址的余额和交易。没有历史记录的有效地址返回零值，而非 404。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `addr` | string (address) | 是 | 路径参数。地址 |
| `before` | number | 否 | 仅返回低于此高度的交易 |
| `limit` | number | 否，默认 `20` | 参见[分页](#分页) |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `address` | string (address) | 地址 |
| `balance_atoms` | string (atoms) | 未花费的普通（`pay`）输出。全部可以花费 |
| `pending_atoms` | string (atoms) | 仍待结算的[席位](#席位)中的挖矿奖励和手续费。不计入余额 |
| `bonded_atoms` | string (atoms) | 此地址作为服务商持有的未花费保证金。不计入余额 |
| `mined_atoms` | string (atoms) | 历史上支付给此地址的全部挖矿奖励和席位手续费，包含已花费的部分 |
| `mined_blocks` | number | 币基交易向此地址付款且已支付的席位数 |
| `tx_count` | number | 涉及此地址的交易和结算条目总数 |
| `txs` | array | 交易和结算条目，从新到旧排列 |

`txs` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |
| `height` | number | 区块高度 |
| `delta_atoms` | string (atoms) | 地址余额的变化；支出多于收入时为负数。不计保证金 |

**示例**

一个矿工地址，`txs` 只保留了返回的八个条目中的两个。分页不会拆开同一高度，因此尽管 `limit=2`，高度 1207 的八个结算条目仍全部返回。

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/address/dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca?limit=2'
```

```json
{
  "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
  "balance_atoms": "1742010595701",
  "balance_bomx": "17420.10595701",
  "bonded_atoms": "0",
  "bonded_bomx": "0.00000000",
  "mined_atoms": "1750010771101",
  "mined_blocks": 1750,
  "mined_bomx": "17500.10771101",
  "pending_atoms": "500000000000",
  "pending_bomx": "5000.00000000",
  "tx_count": 1769,
  "txs": [
    {
      "delta_atoms": "1000000000",
      "delta_bomx": "10.00000000",
      "height": 1207,
      "txid": "f60a599e6f0c21d6b664520a46df3e983d1cfcf30267beb769a5a58afc785fab788bc7492b7bb861df4eae462ace581d"
    },
    {
      "delta_atoms": "1000000000",
      "delta_bomx": "10.00000000",
      "height": 1207,
      "txid": "b906aa56b29f0383a246db66695f95cee8b305db684efb03e24a7b970f6b986a9eee65a2c163dbe5a3a7f6ca1668f0ae"
    }
  ]
}
```

### GET /api/accounts

列出余额最大的地址。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `limit` | number | 否，默认 `20` | 地址数，最多 100 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `accounts` | array | 地址，按 `balance_atoms` 从大到小排列。每项包含 `address`、`balance_atoms` 和 `tx_count`，与 [`GET /api/address/{addr}`](#get-apiaddressaddr) 相同。不计待结算奖励 |
| `truncated` | boolean | 全网地址超过 10,000 个时为 `true`。此时仅对按地址排列的前 10,000 个地址进行排名 |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/accounts?limit=3'
```

```json
{
  "accounts": [
    {
      "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
      "balance_atoms": "1742010595701",
      "balance_bomx": "17420.10595701",
      "tx_count": 1769
    },
    {
      "address": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "balance_atoms": "1995440036",
      "balance_bomx": "19.95440036",
      "tx_count": 5
    },
    {
      "address": "dbx1q8fh24m29sd73z6kxyvevf98yelgy64r2kka5qvtmjxzskm7ucpms43ts9q",
      "balance_atoms": "1978201392",
      "balance_bomx": "19.78201392",
      "tx_count": 5
    }
  ],
  "truncated": false
}
```

## 交易池

### GET /api/mempool

按节点的顺序列出节点交易池中等待处理的交易。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `limit` | number | 否，默认 `20` | 交易数，最多 100。没有 `before` 游标 |

**结果**：数组；如果有交易在请求期间离开交易池，条目数可能少于 `limit`。

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |
| `size` | number | 编码后的交易大小，单位为字节 |
| `fee_atoms` | string (atoms) | 手续费。如果交易花费了尚未进入区块的输出，则不包含此字段 |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/mempool?limit=5'
```

```json
[
  {
    "fee_atoms": "14734",
    "fee_bomx": "0.00014734",
    "size": 7367,
    "txid": "7554a957a372d21a7597a5ca385b16e48d82bb3ef64ac77a123109b217091c07787a68791ed6d74bdabfd62200e8ca10"
  }
]
```

**错误**

| 状态码 | 条件 |
|---|---|
| 502 | 节点不可达 |

## 发行

### GET /api/supply

返回指定挖矿高度范围内的区块奖励表，按奖励不变的区间分段。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `from` | number | 否，默认 `0` | 起始挖矿高度 |
| `to` | number | 否，默认为最新已索引的挖矿高度 | 结束挖矿高度，包含该高度。可以是未来高度。首个区块索引前默认为 0 |

**结果**：分段数组。

| 字段 | 类型 | 说明 |
|---|---|---|
| `height_from` | number | 该段的起始挖矿高度 |
| `height_to` | number | 该段的结束挖矿高度，包含该高度 |
| `reward_atoms` | string (atoms) | 每个挖矿块的计划区块奖励 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/supply
```

```json
[
  {
    "height_from": 0,
    "height_to": 0,
    "reward_atoms": "0",
    "reward_bomx": "0.00000000"
  },
  {
    "height_from": 1,
    "height_to": 2650,
    "reward_atoms": "1000000000",
    "reward_bomx": "10.00000000"
  }
]
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `from` 大于 `to` |

### GET /api/issuance

比较计划发行量与实际流通量。只统计已结算的席位。

**参数**：无。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `height` | number | 最新已索引高度 |
| `mining_height` | number | 该区块的挖矿高度 |
| `settled_mining_height` | number | 此挖矿高度及以下的席位均已结算：`mining_height` 减 500，最小为 0 |
| `scheduled_atoms` | string (atoms) | 从挖矿高度 0 到 `settled_mining_height` 的计划区块奖励总和 |
| `supply_atoms` | string (atoms) | 流通量：全部未花费输出加上合约账户余额 |
| `burned_atoms` | string (atoms) | 所有已销毁席位的奖励和手续费 |
| `in_contracts_atoms` | string (atoms) | 流通量中由合约账户持有的部分 |
| `schedule` | array | 从挖矿高度 0 到 `settled_mining_height` 的奖励分段，与 [`GET /api/supply`](#get-apisupply) 相同 |

交易手续费将币从流通量转入席位，因此 `scheduled_atoms` 等于 `supply_atoms` 加 `burned_atoms`，再加仍待结算席位的手续费。

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/issuance
```

```json
{
  "burned_atoms": "400000000000",
  "burned_bomx": "4000.00000000",
  "height": 1207,
  "in_contracts_atoms": "18543000",
  "in_contracts_bomx": "0.18543000",
  "mining_height": 2650,
  "schedule": [
    {
      "height_from": 0,
      "height_to": 0,
      "reward_atoms": "0",
      "reward_bomx": "0.00000000"
    },
    {
      "height_from": 1,
      "height_to": 2150,
      "reward_atoms": "1000000000",
      "reward_bomx": "10.00000000"
    }
  ],
  "scheduled_atoms": "2150000000000",
  "scheduled_bomx": "21500.00000000",
  "settled_mining_height": 2150,
  "supply_atoms": "1750000000000",
  "supply_bomx": "17500.00000000"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 503 | 尚未索引任何区块 |

### GET /api/miners

展示最近账本块所收录的挖矿块在各矿工之间的分布。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `window` | number | 否，默认 `1000` | 要查看的最近账本块数。大于 10000 的值按 10000 处理；0 会报错 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `from_height` | number or null | 窗口的起始账本高度；首个区块索引前为 null |
| `to_height` | number or null | 窗口的结束账本高度；首个区块索引前为 null |
| `blocks` | number | 窗口内收录的挖矿块数 |
| `miners` | array | 矿工，按出块数从多到少排列 |

每个挖矿块记在其币基交易的第一个 `pay` 地址名下。`miners` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `address` | string (address) | 矿工地址 |
| `blocks` | number | 窗口内的挖矿块数 |
| `share_bps` | number | 占 `blocks` 的比例，以基点表示，向下取整：`10000` 为 100% |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/miners?window=100'
```

```json
{
  "blocks": 800,
  "from_height": 1108,
  "miners": [
    {
      "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
      "blocks": 800,
      "share_bps": 10000
    }
  ],
  "to_height": 1207
}
```

## 搜索

### GET /api/search

识别搜索词所指的对象。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `q` | string | 是 | 高度、地址，或区块、交易、订单的 96 位 ID |

搜索词按以下规则匹配：

- **仅含数字**：区块高度。
- **96 位十六进制字符**：依次查找区块、交易（包括交易池）和订单，返回第一个匹配项。节点不可达时跳过交易池。
- **64 位十六进制字符**：地址，仅在有历史记录时匹配。不搜索程序和合约账户。
- **其他内容**：Bech32m 地址。任何有效地址均可匹配，即使没有历史记录。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `kind` | string | `block`、`tx`、`address` 或 `order` |
| `key` | string | 区块 ID、交易 ID、地址或订单 ID |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/search?q=901'
```

```json
{
  "key": "0d61dddf033fc4f12a97b1c00a8336c392ee00e40a38a6681bc93b81ae43a639af5e2e0a9dd682937119093959b3a171",
  "kind": "block"
}
```

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/search?q=dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g'
```

```json
{
  "key": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
  "kind": "address"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `q` 缺失或为空，或既不是高度、本网络的地址，也不是 96 位十六进制字符 |
| 404 | 没有匹配项 |

## 订单

### GET /api/order/{id}

返回一个 AI 服务订单及其历史记录。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 路径参数。订单 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `order_id` | string (hex) | 订单 ID |
| `status` | string | `open`、`closing`、`pending_delivery`、`disputed` 或 `closed`。见下表 |
| `customer` | string (address) | 客户 |
| `provider` | string (address) | 服务商 |
| `budget_atoms` | string (atoms) | 客户锁定的预算 |
| `settled_atoms` | string (atoms) | 迄今已结算总额，未扣除费用；关闭后为最终金额 |
| `seq` | number | 发起关闭之前，最后一张在链上结算的收据或最后一个在链上处理完毕的微批的序号；没有则为 `0` |
| `penalty_atoms` | string (atoms) | 裁决从服务商保证金中扣给客户的总额，在订单关闭时支付 |
| `deadlines` | object | 时间窗口和期限 |
| `events` | array | 链上历史记录，从旧到新排列 |

| `status` | 含义 |
|---|---|
| `open` | 已开立，没有待处理事项 |
| `closing` | 处于关闭前的挑战期内 |
| `pending_delivery` | 一次交付正等待客户复核 |
| `disputed` | 一次交付正等待仲裁人处理 |
| `closed` | 已关闭 |

如果多个状态同时适用，优先取 `closed`，然后依次为 `disputed`、`pending_delivery` 和 `closing`。

`deadlines` 的字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `challenge_blocks` | number | 挑战期长度，单位为挖矿块 |
| `review_blocks` | number | 复核窗口长度，单位为挖矿块 |
| `arb_blocks` | number | 仲裁窗口长度，单位为挖矿块 |
| `close_deadline` | number | 挑战期结束的挖矿高度。发起关闭后出现 |
| `review_deadline` | number | 复核窗口结束的挖矿高度。交付待处理时出现 |
| `arb_deadline` | number | 仲裁窗口结束的挖矿高度。争议待处理时出现 |

`events` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `height` | number | 区块高度 |
| `txid` | string (hex) | 交易 ID |
| `action` | string | [订单操作](#订单交易)之一 |
| `settled_atoms` | string (atoms) | 此事件之后的已结算总额 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/order/f1ffb828c8ce35b06a771db51b4dee1a6f6adf117ac84f88506733d22a0bdb3e2f7ef240779974d5cb53a1be1f3012d6
```

```json
{
  "budget_atoms": "500000000",
  "budget_bomx": "5.00000000",
  "customer": "dbx1qjc3sfnuwa3msxe9svymkhu0jhqq7xesu32w8lqk3u4lh4ppjyezs3ee726",
  "deadlines": {
    "arb_blocks": 5,
    "challenge_blocks": 5,
    "close_deadline": 1157,
    "review_blocks": 5
  },
  "events": [
    {
      "action": "open",
      "height": 1012,
      "settled_atoms": "0",
      "settled_bomx": "0.00000000",
      "txid": "0d5324f30d8faaa6d35612d977fad1f3ea2be43c8b5ba78586dc79aa3fc86c7d04602db841facec73bfd738aeb2e456f"
    },
    {
      "action": "checkpoint",
      "height": 1013,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "3f48a3fce76e31eab472a4899537f43fb9bdb10c214830104b758873c3b3f7e70e0001f44cbc6bf34413e680aaa691ab"
    },
    {
      "action": "deliver",
      "height": 1014,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "0044f8fe51a980df99d3c409fdb63e02143b79199b1157bc8342501e4f9a8983d92f77fc24d1f333e3147f4da353b6f3"
    },
    {
      "action": "dispute",
      "height": 1015,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "7781af76114412938b4878fdced576e2c3e2054b0fb3986dd74fbf2dd5dbc4c3e10c717ed0d0813f83c8f08c34e00c99"
    },
    {
      "action": "ruling",
      "height": 1016,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "b89fb37a0e583121e58fd55ca12fc14eb8e375890aed8ff13c0358a7477a3e5098bf03d19d5c2bfbc9d9ad53cd764648"
    },
    {
      "action": "start_close",
      "height": 1017,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "42538e7024160e2315933dee0cd1e076b3347bf05673e95f2e8ea22f9c7c030827e7fb78529354bad7c9b357d5473269"
    },
    {
      "action": "challenge",
      "height": 1018,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "d417d40b6dab2a8b49f58ec906f177b4a7e5e0f81d3bbce7a8c7eddb66131bcb5c7706d8a1dd57f82fd261125a8901de"
    },
    {
      "action": "finalize",
      "height": 1022,
      "settled_atoms": "150000000",
      "settled_bomx": "1.50000000",
      "txid": "ecbfc3c823b4a141620a9a163220959b6883b970988f0d9ed4cdf6dd65bb8815d267c6554f4b364ff2dd1478416d78ed"
    }
  ],
  "order_id": "f1ffb828c8ce35b06a771db51b4dee1a6f6adf117ac84f88506733d22a0bdb3e2f7ef240779974d5cb53a1be1f3012d6",
  "penalty_atoms": "50000000",
  "penalty_bomx": "0.50000000",
  "provider": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
  "seq": 2,
  "settled_atoms": "150000000",
  "settled_bomx": "1.50000000",
  "status": "closed"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 404 | 没有此订单 |

### GET /api/orders

列出订单，最近开立的排在最前。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `party` | string (address) | 否 | 仅列出此地址参与的订单 |
| `status` | string | 否 | 仅列出具有此[状态](#get-apiorderid)的订单。其他任何值均返回 400 |
| `before` | number | 否 | 仅返回开立高度低于此值的订单 |
| `limit` | number | 否，默认 `20` | 参见[分页](#分页) |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `orders` | array | 订单 |
| `next_before` | number or null | 将此值作为 `before` 传入以获取下一页；没有更多订单时为 null |
| `truncated` | boolean | 当且仅当 `next_before` 不为 null 时为 `true` |

`orders` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `order_id` | string (hex) | 订单 ID |
| `status` | string | 订单状态 |
| `opened_height` | number | 订单开立时的高度 |
| `roles` | array of string | `party` 在订单中的角色：`customer`、`provider`、`gateway`、`arbitrator`。仅在提供 `party` 时出现 |
| `customer` | string (address) | 客户 |
| `provider` | string (address) | 服务商 |
| `budget_atoms` | string (atoms) | 预算 |
| `settled_atoms` | string (atoms) | 迄今已结算总额；关闭后为最终金额 |

使用 `status` 时，服务器每批检查 100 个订单，并返回所读取批次中的所有匹配项，因此一页的条目数可能远超 `limit`。检查约 10,000 个订单后便会停止，因此即使仍有更多订单，一页也可能不足或为空。请持续请求下一页，直到 `next_before` 为 null。

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/orders?party=dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044&limit=2'
```

```json
{
  "next_before": null,
  "orders": [
    {
      "budget_atoms": "300000000",
      "budget_bomx": "3.00000000",
      "customer": "dbx1qjc3sfnuwa3msxe9svymkhu0jhqq7xesu32w8lqk3u4lh4ppjyezs3ee726",
      "opened_height": 1023,
      "order_id": "8991e67eb8ab895f3f2d54288ef677647c1123b13bbff4e6ed758fe6e9b49258d86ddce38a968dc1f16d0af0082bf52c",
      "provider": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "roles": [
        "provider"
      ],
      "settled_atoms": "0",
      "settled_bomx": "0.00000000",
      "status": "open"
    },
    {
      "budget_atoms": "500000000",
      "budget_bomx": "5.00000000",
      "customer": "dbx1qjc3sfnuwa3msxe9svymkhu0jhqq7xesu32w8lqk3u4lh4ppjyezs3ee726",
      "opened_height": 1012,
      "order_id": "f1ffb828c8ce35b06a771db51b4dee1a6f6adf117ac84f88506733d22a0bdb3e2f7ef240779974d5cb53a1be1f3012d6",
      "provider": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "roles": [
        "provider"
      ],
      "settled_atoms": "150000000",
      "settled_bomx": "1.50000000",
      "status": "closed"
    }
  ],
  "truncated": false
}
```

### GET /api/order-stats

返回全网订单的汇总数据。

**参数**：无。

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `orders` | number | 已开立订单数 |
| `closed` | number | 已关闭订单数 |
| `disputes` | number | 发起的争议次数 |
| `settled_atoms` | string (atoms) | 已结算总额：以下三个金额之和 |
| `provider_atoms` | string (atoms) | 支付给服务商的份额 |
| `dev_fund_atoms` | string (atoms) | 支付给开发基金的份额 |
| `miner_atoms` | string (atoms) | 以手续费形式留给矿工的份额 |
| `penalties_atoms` | string (atoms) | 裁决从服务商保证金中判给客户的总额 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/order-stats
```

```json
{
  "closed": 1,
  "dev_fund_atoms": "1500000",
  "dev_fund_bomx": "0.01500000",
  "disputes": 1,
  "miner_atoms": "3000000",
  "miner_bomx": "0.03000000",
  "orders": 2,
  "penalties_atoms": "50000000",
  "penalties_bomx": "0.50000000",
  "provider_atoms": "145500000",
  "provider_bomx": "1.45500000",
  "settled_atoms": "150000000",
  "settled_bomx": "1.50000000"
}
```

### GET /api/providers

按已结算总额从高到低列出服务商。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `limit` | number | 否，默认 `20` | 服务商数量，最多 100。没有游标 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `providers` | array | 服务商，字段与 [`GET /api/provider/{addr}`](#get-apiprovideraddr) 相同 |
| `truncated` | boolean | 全网服务商超过 10,000 个时为 `true`。此时仅对按地址排列的前 10,000 个服务商进行排名 |

`truncated` 并不表示列表是否因 `limit` 而被截断。

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/providers?limit=2'
```

```json
{
  "providers": [
    {
      "address": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "closed": 1,
      "disputes": 1,
      "earned_atoms": "145500000",
      "earned_bomx": "1.45500000",
      "orders": 2,
      "penalties_atoms": "50000000",
      "penalties_bomx": "0.50000000",
      "rulings_against": 1,
      "rulings_for": 0,
      "settled_atoms": "150000000",
      "settled_bomx": "1.50000000"
    }
  ],
  "truncated": false
}
```

### GET /api/provider/{addr}

返回一个服务商的历史表现记录。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `addr` | string (address) | 是 | 路径参数。服务商地址 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `address` | string (address) | 服务商地址 |
| `orders` | number | 与此服务商开立的订单数 |
| `closed` | number | 其中已关闭的订单数 |
| `disputes` | number | 客户发起的争议次数 |
| `rulings_for` | number | 裁决支持服务商的次数 |
| `rulings_against` | number | 裁决支持客户的次数 |
| `settled_atoms` | string (atoms) | 已结算总额，未扣除费用 |
| `earned_atoms` | string (atoms) | 扣除费用后服务商从中获得的份额 |
| `penalties_atoms` | string (atoms) | 裁决作出的扣罚总额 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/provider/dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044
```

```json
{
  "address": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
  "closed": 1,
  "disputes": 1,
  "earned_atoms": "145500000",
  "earned_bomx": "1.45500000",
  "orders": 2,
  "penalties_atoms": "50000000",
  "penalties_bomx": "0.50000000",
  "rulings_against": 1,
  "rulings_for": 0,
  "settled_atoms": "150000000",
  "settled_bomx": "1.50000000"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 404 | 从未与此服务商开立过订单 |

## 合约

### GET /api/program/{id}

返回一个已部署程序、其 IDL 以及涉及该程序的交易。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 路径参数。程序 ID |
| `before` | number | 否 | 仅返回低于此高度的交易 |
| `limit` | number | 否，默认 `20` | 参见[分页](#分页) |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `program_id` | string (hex) | 程序 ID |
| `deploy_txid` | string (hex) | 部署该程序的交易 |
| `height` | number | 部署时的高度 |
| `code_bytes` | number | 代码大小，单位为字节 |
| `code_sha256` | string (hex) | 已部署代码的 SHA-256。与本地构建结果一致只说明字节相同，不能证明源码身份 |
| `deposit_atoms` | string (atoms) | 部署时锁定在程序及其元数据账户中的存储押金 |
| `idl` | object or null | [IDL](../specs/contract-idl.md#3-json-格式)；不存在或无效时为 null |
| `authority` | string (address) or null | 可以修改登记 IDL 的地址；权限已放弃时为 null。连不上节点时不包含此字段 |
| `idl_source` | string | IDL 已[在链上登记](../specs/contract-idl.md#8-链上登记)时为 `registry`，嵌入已部署代码时为 `chain`，来自区块浏览器运营方的 `--idl-dir` 时为 `operator`。仅在 IDL 有效时出现 |
| `idl_error` | string | IDL 无效的原因。仅在 IDL 无效时出现 |
| `txs` | array | 合约交易，从新到旧排列 |

登记的 IDL 优先，其次是代码中嵌入的 IDL。运营方提供的 IDL 文件最大为 16 KiB。

`txs` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `txid` | string (hex) | 交易 ID |
| `height` | number | 区块高度 |
| `ok` | boolean | 调用是否成功；部署时始终为 `true` |
| `writable` | boolean | 调用是否将此 ID 声明为可写账户 |
| `program` | boolean | 此 ID 是否为被调用的程序 |
| `deploy` | boolean | 该交易是否部署了此程序 |

**示例**

IDL 的 `events` 和 `instructions` 各只保留一项。

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/program/d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657?limit=2'
```

```json
{
  "authority": "dbx1q8fh24m29sd73z6kxyvevf98yelgy64r2kka5qvtmjxzskm7ucpms43ts9q",
  "code_bytes": 15612,
  "code_sha256": "5f66eb65cd2c4665fac1ca4951c30bafcf32869602b4d29ac449e172dd5d8aec",
  "deploy_txid": "510bd5f50621c3a4c9779975204454a769bb40243422232d391f4e393f39c92487d8b4d27781d2b6e022cbad14ec4f58",
  "deposit_atoms": "16445000",
  "deposit_bomx": "0.16445000",
  "height": 1005,
  "idl": {
    "bombyx_idl": 1,
    "errors": [
      {
        "code": 100,
        "name": "RENOUNCED"
      },
      {
        "code": 101,
        "name": "ALLOWANCE_CHANGED"
      },
      {
        "code": 102,
        "name": "NOT_EMPTY"
      }
    ],
    "events": [
      {
        "fields": [
          {
            "name": "from",
            "type": "id"
          },
          {
            "name": "to",
            "type": "id"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ],
        "name": "transfer",
        "topic": "7472616e73666572"
      }
    ],
    "instructions": [
      {
        "accounts": [
          {
            "name": "from",
            "signer": false,
            "writable": true
          },
          {
            "name": "to",
            "signer": false,
            "writable": true
          }
        ],
        "args": [
          {
            "name": "amount",
            "type": "u64"
          }
        ],
        "name": "transfer",
        "tag": 3
      }
    ],
    "name": "bombyx-std-brc1",
    "version": "0.1.0"
  },
  "idl_source": "chain",
  "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
  "txs": [
    {
      "deploy": false,
      "height": 1011,
      "ok": true,
      "program": true,
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
      "writable": false
    },
    {
      "deploy": false,
      "height": 1010,
      "ok": true,
      "program": true,
      "txid": "0bb7eeac35df763e1bbf5e570a810dba951cf334b578c144745cb7610d3d77d9f4a8789ffbd9d4e5d59b7c1fb0bad4fe",
      "writable": false
    }
  ]
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 404 | 此程序尚未部署 |

### GET /api/programs

按 ID 升序列出已部署的程序。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `after` | string (hex) | 否 | 仅返回此 ID 之后的程序 |
| `limit` | number | 否，默认 `20` | 程序数，最多 100 |
| `hash` | string | 否 | 为 `1` 时每项另含 `code_sha256`。此时一页最多 10 个程序 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `programs` | array | 程序，每项包含 `program_id`、`deploy_txid`、`height`、`code_bytes` 和 `deposit_atoms`，与 [`GET /api/program/{id}`](#get-apiprogramid) 相同 |
| `next_after` | string (hex) or null | 将此值作为 `after` 传入以获取下一页。没有更多时为 null |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/programs?limit=2'
```

```json
{
  "next_after": null,
  "programs": [
    {
      "code_bytes": 15612,
      "deploy_txid": "510bd5f50621c3a4c9779975204454a769bb40243422232d391f4e393f39c92487d8b4d27781d2b6e022cbad14ec4f58",
      "deposit_atoms": "16445000",
      "deposit_bomx": "0.16445000",
      "height": 1005,
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
    }
  ]
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `after` 不是 64 位十六进制字符 |

### GET /api/program/{id}/accounts

列出程序使用的账户：在成功调用该程序时声明为可写的所有账户，不包含程序自身。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 路径参数。程序 ID |
| `after` | string (hex) | 否 | 仅返回此 ID 之后的账户 |
| `limit` | number | 否，默认 `20` | 账户数，最多 100 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `accounts` | array | 按 ID 升序排列的账户 |
| `next_after` | string (hex) or null | 将此值作为 `after` 传入以获取下一页。当前页条目数少于 `limit` 时为 null |

`accounts` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 账户 ID |
| `first_height` | number | 首次此类调用的高度 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/program/d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657/accounts
```

```json
{
  "accounts": [
    {
      "first_height": 1008,
      "id": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c"
    },
    {
      "first_height": 1007,
      "id": "3feb0c54f81d36fc2cdfe39ae7e28b79b70ca5b6c2aca4897c4e05723bef559b"
    },
    {
      "first_height": 1006,
      "id": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd"
    },
    {
      "first_height": 1009,
      "id": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc"
    }
  ],
  "next_after": null
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `id` 或 `after` 不是 64 位十六进制字符 |
| 404 | 此程序尚未部署 |

### GET /api/account/{id}

返回合约账户的当前状态及涉及该账户的交易。

状态实时从节点读取，因此可能比索引更新；请比较 `node_height` 与 `indexed_height`。`txs` 来自索引。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string (hex) | 是 | 路径参数。账户 ID |
| `before` | number | 否 | 仅返回低于此高度的交易 |
| `limit` | number | 否，默认 `20` | 参见[分页](#分页) |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string (hex) | 账户 ID |
| `network` | string | 网络名称 |
| `source` | string | 始终为 `node` |
| `indexed_height` | number or null | 最新已索引高度 |
| `node_height` | number | 本次请求获取的节点高度 |
| `state` | string | 账户存在于节点时为 `latest`。节点上不存在但索引有其交易记录时为 `absent` |
| `txs` | array | 合约交易，从新到旧排列，字段与 [`GET /api/program/{id}`](#get-apiprogramid) 相同 |

以下字段仅在 `state` 为 `latest` 时出现：

| 字段 | 类型 | 说明 |
|---|---|---|
| `owner` | string (hex) | 拥有该账户的程序 ID。这不是付款地址 |
| `owner_kind` | string | `program`；内置程序加载器为 `loader`；不属于任何程序时为 `unowned` |
| `executable` | boolean | 账户为程序时为 `true`。此时其数据为 WASM 代码 |
| `balance_atoms` | string (atoms) | 余额 |
| `data_len` | number | 数据的完整长度，单位为字节 |
| `data_hex` | string (hex) | 数据，最多包含前 256 字节 |
| `data_truncated` | boolean | 数据超过 256 字节时为 `true` |
| `value_hash` | string (hex) | 完整编码账户的哈希。这不是状态证明 |

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/account/1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c?limit=2'
```

```json
{
  "balance_atoms": "473000",
  "balance_bomx": "0.00473000",
  "data_hex": "417ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd8f7e72e041b32af5690c7ce2c9bfc31c2af9e0a294070ce81b1f3f41a6c08273005847f80d000000",
  "data_len": 73,
  "data_truncated": false,
  "executable": false,
  "id": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
  "indexed_height": 1207,
  "network": "bombyx-devnet",
  "node_height": 1207,
  "owner": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
  "owner_kind": "program",
  "source": "node",
  "state": "latest",
  "txs": [
    {
      "deploy": false,
      "height": 1011,
      "ok": true,
      "program": false,
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
      "writable": true
    },
    {
      "deploy": false,
      "height": 1010,
      "ok": true,
      "program": false,
      "txid": "0bb7eeac35df763e1bbf5e570a810dba951cf334b578c144745cb7610d3d77d9f4a8789ffbd9d4e5d59b7c1fb0bad4fe",
      "writable": true
    }
  ],
  "value_hash": "9535f6cc5f3e1a891f83b80210c2bcb3714b9d74a3ce65831b204cf343ecff7b8c0357843034f6d97172b22d1f7e6449"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `id` 不是 64 位十六进制字符 |
| 404 | 节点没有此账户，且索引中没有其交易记录 |
| 502 | 节点不可达、处于其他网络或返回了无法读取的响应，即使索引中有交易记录也会返回此错误 |

## 代币

区块浏览器通过账户布局和事件识别遵循 BRC-1 标准的代币。匹配并不证明代币由哪个程序发行，也不证明其元数据准确。铸币和持有状态实时从节点读取，因此可能比索引更新；每个响应都带有节点的 `node_height`。

代币数量是以代币基本单位表示的十进制字符串。显示时除以 10^`decimals`（0 到 18）；这与 BOMX 的 8 位小数无关。

代币列表每次请求只扫描索引的有限部分，因此即使 `next_cursor` 不为 null，一页也可能不足甚至为空。以相同筛选条件将 `next_cursor` 原样作为 `cursor` 传入，直到它为 null。

### GET /api/token/{mint}

返回铸币账户的当前状态。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `mint` | string (hex) | 是 | 路径参数。铸币账户 ID |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `mint` | string (hex) | 铸币账户 ID |
| `program_id` | string (hex) | 拥有该铸币账户的程序 |
| `authority` | string (hex) or null | 可以继续铸造的 ID；铸造权限已放弃时为 null |
| `supply` | string | 总供应量，以基本单位表示 |
| `decimals` | number | 小数位数 |
| `metadata` | object or null | `name` 和 `symbol`；铸币账户没有元数据时为 null |
| `node_height` | number | 读取状态时的节点高度 |

**示例**

```bash
curl https://explorer-api.devnet.bombyx.network/api/token/7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd
```

```json
{
  "authority": "3a6eaaed45837d116ac62332c494e4cfd04d546ab5bb40317b91850b6fdcc077",
  "decimals": 8,
  "metadata": {
    "name": "Silk",
    "symbol": "SILK"
  },
  "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
  "node_height": 1207,
  "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
  "supply": "100000000000"
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `mint` 不是 64 位十六进制字符 |
| 404 | 没有此铸币账户，或其程序未被索引 |
| 502 | 节点不可达、处于其他网络或返回了无法读取的响应 |

### GET /api/tokens

列出铸币账户；按持有人或铸币账户筛选时列出代币持有。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `owner` | string (address) | 否 | 仅列出此地址的持有 |
| `mint` | string (hex) | 否 | 仅列出此铸币账户的持有 |
| `cursor` | string | 否 | 上一页返回的 `next_cursor` |
| `limit` | number | 否，默认 `20` | 条目数，最多 100 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `items` | array | 铸币账户；提供 `owner` 或 `mint` 时为持有 |
| `node_height` | number | 读取状态时的节点高度 |
| `scanned` | number | 本页检查的账户数 |
| `next_cursor` | string or null | 将此值作为 `cursor` 传入以继续。没有更多时为 null |

不带筛选时，每项包含 [`GET /api/token/{mint}`](#get-apitokenmint) 中除 `node_height` 外的字段。带筛选时，每项为一笔非零持有：

| 字段 | 类型 | 说明 |
|---|---|---|
| `mint` | string (hex) | 铸币账户 ID |
| `program_id` | string (hex) | 代币程序 |
| `account` | string (hex) | 持有账户 ID |
| `owner` | string (hex) | 持有人的 32 字节 ID |
| `address` | string (address) | 同一持有人的地址形式 |
| `amount` | string | 持有数量，以基本单位表示 |
| `decimals` | number | 小数位数 |

只能发现在成功调用中被声明为可写的账户。

**示例**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/tokens?owner=dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g'
```

```json
{
  "items": [
    {
      "account": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "amount": "60000000000",
      "decimals": 8,
      "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
      "owner": "8f7e72e041b32af5690c7ce2c9bfc31c2af9e0a294070ce81b1f3f41a6c08273",
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
    }
  ],
  "next_cursor": null,
  "node_height": 1207,
  "scanned": 4
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `owner`、`mint` 或 `cursor` 无效 |
| 404 | 提供了 `mint` 但没有此铸币账户 |
| 502 | 节点不可达、处于其他网络或返回了无法读取的响应 |

### GET /api/token-transfers

列出代币的铸造、转账和销毁，从新到旧排列。

**参数**

| 名称 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `mint` | string (hex) | 否 | 仅列出此铸币账户的事件 |
| `kind` | string | 否 | `mint`、`transfer` 或 `burn` |
| `cursor` | string | 否 | 上一页返回的 `next_cursor` |
| `limit` | number | 否，默认 `20` | 事件数，最多 100 |

**结果**

| 字段 | 类型 | 说明 |
|---|---|---|
| `items` | array | 事件 |
| `node_height` | number | 读取状态时的节点高度 |
| `scanned` | number | 本页检查的交易数 |
| `unresolved` | number | 因无法确定铸币账户而跳过的事件数，例如账户已关闭之后 |
| `next_cursor` | string or null | 将此值作为 `cursor` 传入以继续。没有更多时为 null |

`items` 中的每个条目：

| 字段 | 类型 | 说明 |
|---|---|---|
| `mint` | string (hex) | 铸币账户 ID |
| `program_id` | string (hex) | 代币程序 |
| `kind` | string | `mint`、`transfer` 或 `burn` |
| `from` | string (hex) or null | 被扣减的持有账户；铸造时为 null |
| `to` | string (hex) or null | 被增加的持有账户；销毁时为 null |
| `amount` | string | 数量，以基本单位表示 |
| `decimals` | number | 小数位数 |
| `txid` | string (hex) | 发出该事件的交易 |
| `height` | number | 区块高度 |
| `timestamp` | number | 区块时间，单位为 Unix 秒 |
| `log_index` | number | 事件在该交易日志中的位置 |

**示例**

接续之前分页的一次请求。之前各页中没有代币事件。

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/token-transfers?limit=2&cursor=1016-5-0'
```

```json
{
  "items": [
    {
      "amount": "40000000000",
      "decimals": 8,
      "from": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
      "height": 1011,
      "kind": "transfer",
      "log_index": 0,
      "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
      "timestamp": 1797135544,
      "to": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc",
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114"
    },
    {
      "amount": "100000000000",
      "decimals": 8,
      "from": null,
      "height": 1010,
      "kind": "mint",
      "log_index": 0,
      "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
      "timestamp": 1797135542,
      "to": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
      "txid": "0bb7eeac35df763e1bbf5e570a810dba951cf334b578c144745cb7610d3d77d9f4a8789ffbd9d4e5d59b7c1fb0bad4fe"
    }
  ],
  "next_cursor": "879-0-0",
  "node_height": 1207,
  "scanned": 256,
  "unresolved": 0
}
```

**错误**

| 状态码 | 条件 |
|---|---|
| 400 | `mint`、`kind` 或 `cursor` 无效 |
| 502 | 节点不可达、处于其他网络或返回了无法读取的响应 |

## 实时更新

### GET /api/stream

以[服务器发送事件](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events)的形式推送新区块和交易。在浏览器中使用 `EventSource`。

**参数**：无。

**事件**

| 事件 | 数据 | 发送时机 |
|---|---|---|
| `block` | `{height, id, txs}` | 账本块被索引时。`txs` 为其 `txs` 计数，与 [`GET /api/blocks`](#get-apiblocks) 相同 |
| `rollback` | `{height, id}` | 链重组中移除区块时。每移除一个区块发送一次，从链顶向下发送，先于替代它们的新区块 |
| `tx` | `{txid}` | 节点交易池中出现交易时。每次轮询最多发送 1000 笔，其余不通知 |

**示例**

```bash
curl -N https://explorer-api.devnet.bombyx.network/api/stream
```

```text
event: block
data: {"height":1208,"id":"cf9e1bbf37051a8b8218314fe37fab986b690159475f9059e264912d3798c310d133d387ebdb551eb305dbc66c9d18a4","txs":8}

event: block
data: {"height":1209,"id":"26d1fb45fdafad87d36c6be12359e519270901b1e32c855ab53ce2a4cf7e5c22c2a5d4d64a68df8412efa449dce08e54","txs":8}

event: tx
data: {"txid":"7554a957a372d21a7597a5ca385b16e48d82bb3ef64ac77a123109b217091c07787a68791ed6d74bdabfd62200e8ca10"}
```

**保持同步**

- 事件不会重放。连接后，通过其他端点获取当前状态。
- 客户端落后超过 256 个事件时会被断开连接。服务停止时也会关闭连接。重连后，获取遗漏的数据。
- 每 15 秒发送一次保活注释。

**错误**

| 状态码 | 条件 |
|---|---|
| 503 | 已有 256 个事件流连接。正文为 `{"error": "too many streams"}` |

## 另见

- [区块浏览器索引服务与 HTTP API 规范](../specs/explorer-api.md)：规范细节
- [节点 RPC](node-rpc.md)：提交交易并直接查询节点
- [合约 IDL](../specs/contract-idl.md)：事件与错误的描述方式
- [AI 服务订单](../concepts/ai-orders.md)：订单的工作方式
- [SDK 指南](../guides/sdk.md)：此 API 的客户端库
