# 区块浏览器索引服务与 HTTP API

本规范定义索引规则和响应格式。连接步骤和调用示例见[区块浏览器 API 参考](../reference/explorer-api.md)。

## 1. 数据来源：节点 JSON-RPC v2

索引服务通过 JSON-RPC v2 从节点读取数据，只用只读方法。

- 端点：`--rpc <ip:port>`。
- 鉴权：HTTP Basic。`--rpc-cookie <cookie 文件>`，或 `--rpc-user` + `--rpc-password-file`，二者恰取其一。cookie 方式遇 401 时重读 cookie 文件再试一次（节点重启会换 cookie）。
- 传输错误与节点错误会重试；数据不一致单独报告。

| RPC 方法 | 用途 |
|---|---|
| `getinfo` | 取 `network`、`height`、`tip`、`mempool.txs` |
| `getblock [h, 1]`，再 `getblock [id, 0]` | 先取元数据，再按 ID 取编码（ID 不可变，避免两次按高度查询之间重组）；`size` 须与编码长度一致 |
| `getblockhash [h]` | 重组检查，不传整块 |
| `getreceipts [block_id]` | 合约回执；不在最佳链上为 `null` |
| `getmempool` | txid 列表 |
| `getmempooltx [txid]` | 交易编码；不在池中为 `null` |
| `getaccount [id]` | 合约账户当前状态（节点链尖），不存在为 `null` |

## 2. 索引服务

### 2.1 跟随节点

每轮（`--poll-ms`）：

1. `getinfo`。节点网络名与索引不同 → 数据错误，停止。记录 `node_height`、`mempool_txs`。
2. 重组检查：本地链尖 (h, id) 与节点 `getblockhash h` 不同 → 回滚一块，直到一致。高度 0 也不一致（创世块不同）→ 数据错误。
3. 前进：逐块取 `block_at(h+1)`，再取 `receipts(id)`。
   - 回执为 `null`：两次请求之间发生重组，回到第 2 步。
   - 块的父块不是本地链尖（`NotChild`）：同上。
   - 在**一个 redb 写事务**里应用该块；区块与其撤销记录同事务提交。
   - 回执须与块内 Deploy/Call 交易按序一一对应，否则按数据不一致停止。
4. 交易池轮询（`poll_mempool`，每轮跟随之后执行）：`getmempool`，对上一轮没见过的 txid 推送 SSE `tx` 事件（每轮至多 1000 笔）；传输错误时跳过本轮。

- 回滚只用本地撤销记录，不再向节点请求旧块。重组深度超过 `--undo-keep` 时报数据错误并停止前进（`/api/stats` 的 `error`），须删除索引库后重新同步。
- 错误分类：
  - 传输错误（节点不可达等）：记入 `error`，下一轮成功后清除。
  - 数据错误（解码失败、与本地索引不一致）：记入 `error` 并置 `halted`，不再前进，直到人工处理后重启。不写入半个块。
  - 状态在 `/api/stats` 的 `error` 与 `/api/health` 中报告。
- **只做观察，不做验证**：只索引节点主链上的块，不重复共识检查（不查签名、不查订单规则）；只要求本地索引自洽（输入存在且未花费等）。
- 金额一律用原子单位整数（u64，checked 运算），JSON 中以**十进制字符串**输出，避免 JS 精度丢失。

### 2.2 存储

- 存储格式版本记在 `meta.schema`，**当前 10**（版本 5：回执日志带来源程序 ID；版本 6：地址汇总加累计挖矿收入；版本 7：地址、程序 ID 与账户 ID 按 32 字节存储；版本 8：索引账本块、被收录的挖矿块与席位结算。版本 9 增加活动统计、合约状态与持有人历史。版本 10 增加矿块高度索引）。版本不符的旧库拒绝打开：删除数据库文件后重新同步。
  - 2：`txs` 带合约回执、`meta.contracts`；3：回执带 `exit_code/error/return_data`；4：订单参与方、供应商统计、订单分账、程序与账户交易表、`BlockSummary.order_fees`。
- 高度、块内序号在键中为大端，便于范围扫描。

| 表 | 键 | 值 |
|---|---|---|
| `blocks` | 账本高度 | `BlockSummary`：高度、ID、父块、时隙、时间戳、挖矿高度、组长密钥、`final_epochs`、`tx_root`、size、被收录的挖矿块 ID、settled、burned、fees、`order_fees`、txids、结算条目 txids |
| `block_ids` | `block_id` | 高度 |
| `txs` | txid | 高度 ‖ 块内序号 ‖ 交易编码 ‖ 合约回执?（挖矿块 coinbase 按其收录位置存储） |
| `outputs` | txid ‖ 输出序号 | 输出、创建高度、结算标志、`spent_by?`（含合约追加输出，序号接在声明输出之后）。coinbase 输出在其席位结算时创建，而非收录时 |
| `addr_txs` | 地址 ‖ 高度 ‖ 块内序号 | txid ‖ 收入 ‖ 支出（只计 Pay 输出） |
| `addr_stats` | 地址 | Pay 余额、Bond 金额、交易数、累计挖矿收入、出块数、待结算挖矿奖励 |
| `orders` | `order_id` | 最新 Escrow 状态 + 是否关闭 + 已结算额 |
| `order_events` | `order_id` ‖ 高度 ‖ 块内序号 | txid ‖ 动作 ‖ 已结算额 |
| `order_party` | 参与方地址 ‖ 开单高度 ‖ 块内序号 ‖ `order_id` | 角色位：1 客户、2 供应商、4 网关、8 仲裁方（同一地址身兼多职时合并） |
| `order_seq` | 开单高度 ‖ 块内序号 ‖ `order_id` | 空（全网开单序） |
| `provider_stats` | 供应商地址 | `ProviderStats`（§3.4） |
| `programs` | 程序 ID | 部署高度 ‖ 序号 ‖ deploy txid ‖ 代码长度 ‖ 部署押金 |
| `account_txs` | 账户 ID ‖ 高度 ‖ 块内序号 | txid ‖ 标志位（§3.5） |
| `seats` | 挖矿块 ID | 挖矿高度 ‖ 收录账本高度 ‖ coinbase txid ‖ 结算（账本高度 ‖ 是否发放 ‖ 席位手续费）? |
| `seat_txs` | 结算条目 txid | 挖矿块 ID ‖ 条目类型（奖励或席位手续费） |
| `program_accounts` | 程序 ID ‖ 账户 ID | 首次出现高度：成功调用该程序时声明为可写的账户（程序自身除外） |
| `mining_blocks` | 挖矿高度 | 矿块 ID、块头时间、目标、收款地址、证书长度与收录账本块 ID |
| `activity` | 账本时间和高度 | 非空块中的交易数与矿工收款地址 |
| `contract_state` | 账户 ID | 重放后的合约账户 |
| `holder_events` | 铸币账户、高度、交易序号、持有账户 ID | 所有者、交易 ID 和前后余额 |
| `meta` | `tip` / `supply` / `burned` / `contracts` / `orders` / `network` / `schema` | 链尖（高度 ‖ id）、流通量（UTXO + 合约账户）、累计销毁的席位奖励与手续费、合约账户持有额、订单累计（`OrderTotals`）、网络名、存储格式版本 |
| `undo` | 高度 | 本块对以上各表的每次写入：(表, 键, 旧值?)，按写入顺序；回滚时逆序恢复 |

- **合约交易**：追加输出来自节点回执。流入合约账户的部分（部署押金、调用存入）不是手续费，计入 `meta.contracts`；追加输出（取出、退款）从中扣回。
- **合约账户**：只从交易本身建索引——调用声明的账户与被调程序、部署派生的程序 ID；不保存账户内容。账户最新状态由 API 转查节点链尖（`getaccount`）。
- **订单分账**：每次已结算额从 s 增到 s′，按共识对 (s, s′) 的分账规则拆成供应商 / 开发基金 / 矿工三份，累计到 `meta.orders` 与 `provider_stats`。矿工份额不付给任何输出，表现为交易的输入 − 输出，因此计入该块 `fees`，并在 `BlockSummary.order_fees` 单列。
  - 订单关闭（Escrow 被花费且同一交易没有该订单新 Escrow，只有 CoopClose / Finalize）：最终结算额取 CoopClose 的 `cumulative`，或 Finalize 时 closing 中的 `cumulative`。
- **订单计数**：Dispute 计一次争议；Ruling 按 `for_provider` 计 `rulings_for` / `rulings_against`，`penalty` 累计到 `penalties`。

## 3. HTTP JSON API

API 只读，使用 `GET`，CORS 允许任意来源。

通用：
- 每个响应都带 `Access-Control-Allow-Origin: *`；除 SSE 外 `Content-Type: application/json`。非 `GET` 返回 405。
- 地址一律输出 Bech32m 文本（开发网 `dbx1…`、测试网 `tbx1…`、主网 `bx1…`）；路径与查询参数兼收 Bech32m 和 64 位十六进制，别的网络的地址返回 400。
- 区块 ID、txid、订单 ID 用 96 位小写十六进制；程序 ID 与账户 ID 用 64 位。
- **金额**：每个金额输出为 `<name>_atoms`（原子单位十进制字符串）与 `<name>_bomx`（不带单位、8 位小数、不四舍五入的字符串）。下文只写 `<name>_atoms`，`_bomx` 省略。
- **分页**：`limit` 默认 20、上限 100（更大按 100）；0 或非数字返回 400。`before` 为高度游标（取高度 < before），非数字 400。一页不在同一高度中间截断：取满 `limit` 后补齐最后一个高度的其余条目，因此一页可能多于 `limit` 条；下一页用 `before = 本页最后高度`，不漏不重。
- **错误**：`{"error": "..."}`。400 参数错误；404 不存在或没有此路径；500 索引内部错误；502 节点不可达、节点网络与索引不符或节点回复不能解码；503 见各接口。
- 一次请求内的存储读取来自同一个只读快照。

### 3.1 路径一览

| 路径 | 参数 | 返回（200） |
|---|---|---|
| `/api/health` | – | §3.2 |
| `/api/stats` | – | §3.2 |
| `/api/blocks` | `before, limit` | 区块列表，高度倒序（§3.3） |
| `/api/block/{height\|id}` | – | 区块详情（§3.3） |
| `/api/tx/{txid}` | – | 交易详情（§3.3） |
| `/api/transactions` | `cursor, limit, kind, status, address, direction, min, max, from, to` | 已索引交易（§3.3） |
| `/api/accounts` | `limit` | Pay 余额排行（§3.3） |
| `/api/address/{addr}` | `before, limit` | 地址（§3.3） |
| `/api/mempool` | `limit` | 交易池（§3.3） |
| `/api/supply` | `from, to` | 发行表分段（§3.3） |
| `/api/issuance` | – | 发行与流通（§3.3） |
| `/api/miners` | `window` | 出块分布（§3.3） |
| `/api/order/{id}` | – | 订单详情（§3.4） |
| `/api/orders` | `party, status, before, limit` | 订单列表（§3.4） |
| `/api/order-stats` | – | 全网订单累计（§3.4） |
| `/api/providers` | `limit` | 供应商列表（§3.4） |
| `/api/provider/{addr}` | – | 供应商汇总（§3.4） |
| `/api/program/{id}` | `before, limit` | 程序（§3.5） |
| `/api/programs` | `after, limit, hash` | 已索引的部署（§3.5） |
| `/api/tokens` | `owner, mint, cursor, limit` | BRC-1 铸币账户或持仓（§3.5.1） |
| `/api/token/{mint}` | – | 当前铸币账户详情（§3.5.1） |
| `/api/token/{mint}/holders/history` | `cursor, limit` | 已索引的持有账户变化（§3.5.1） |
| `/api/token-transfers` | `kind, mint, cursor, limit` | 可解析的 BRC-1 事件（§3.5.1） |
| `/api/program/{id}/accounts` | `after, limit` | 程序账户（§3.5） |
| `/api/account/{id}` | `before, limit` | 合约账户（§3.5） |
| `/api/mining-block/{height_or_id}` | – | 矿块详情 |
| `/api/mining-blocks` | `cursor, limit` | 最新矿块 |
| `/api/search` | `q` | `{kind, key}`（§3.3） |
| `/api/stream` | – | SSE（§3.6） |

### 3.2 健康与统计

**`/api/health`**：`{ok, indexed_height, node_height, lag, halted, error}`。
- `ok` = 未 `halted` 且 `error` 为 null 且 `lag` ≤ 2（`HEALTH_MAX_LAG`）；`ok` 时 200，否则 503（同一正文）。
- `lag` = `node_height − indexed_height`（下限 0）；任一为 null 时 `lag` 为 null（即不健康）。
- 读取索引链尖失败时 503 `{ok: false, error}`。

**`/api/stats`**：`{network, height, tip, indexed_height, node_height, final_height, mining_height, supply_atoms, in_contracts_atoms, block_reward_atoms, mempool_txs, tx_count_24h, active_miners_24h, avg_block_secs_last_100, avg_mining_block_secs, error?}`
- `height`、`indexed_height` 为已索引账本链尖高度，`tip` 为其 ID，`mining_height` 为其挖矿高度（未索引时均为 null）；`node_height`、`final_height`、`mempool_txs` 来自最近一次成功的 `getinfo`（从未成功时为 null）。
- `supply` = 全部未花费输出 + 合约账户余额 = Σ已结算输出 − Σ交易手续费。待结算席位的奖励与手续费不计入流通。
- `in_contracts` = 合约账户持有额 = Σ流入合约额 − Σ追加输出。
- `block_reward` = `block_reward(mining_height+1)`（未索引时取挖矿高度 1）。
- 以账本块时间戳计，统计服务端当前时间往前 86,400 秒内的活动，左开右闭。`tx_count_24h` 含 coinbase，不重复计席位结算条目。`active_miners_24h` 统计收录的 coinbase 中不同的 Pay 收款地址，不要求已结算。
- `avg_mining_block_secs` 取最近至多 100 个已收录矿块，以首尾矿块头时间差除以间隔数（最多 99），向下取整，单位秒。不足两个或时间差为负返回 null。
- `avg_block_secs_last_100` = (链尖时间戳 − 高度 `height − n` 的时间戳) / n，n = min(height, 100)，整数秒向下取整；`height` 为 0 或未索引时 null。
- `error` 仅在有错误时出现（§2.1）。

### 3.3 区块、交易、地址、发行

**区块列表项**（`/api/blocks`）：`{height, id, slot, timestamp, mining_height, final, txs, mined_blocks, size, fees_atoms, order_fees_atoms, settled_atoms, burned_atoms}`
- 列表项为账本块。`mining_height` 为截至本块所收录的最后一个挖矿块的高度。`height` ≤ 节点 `final_height` 时 `final` 为 true。
- `txs` 为 `txids` 的条目数（先是被收录挖矿块的 coinbase，再是交易）；`mined_blocks` 为被收录的挖矿块数；`size` 为区块完整编码字节数。
- `fees` = 块内非 coinbase 交易手续费之和，含订单矿工份额；`order_fees` = 其中来自订单结算的矿工份额（§2.2）。
- `settled` = 本块结算的席位所创建的输出（奖励与席位手续费）；`burned` = 本块销毁的席位的奖励与席位手续费。

**`/api/mining-block/{height_or_id}`** 接受十进制挖矿高度或 96 位十六进制矿块 ID。返回 `{mining_height, mblock_id, timestamp, miner, difficulty, certificate_bytes, included_height, included_block_id, seat}`。时间戳取自矿块头。矿工为 coinbase 首个 Pay 地址，没有则为 null。难度是目标对应的整数工作量，表示为十进制字符串。证书统计证明载荷字节数，不含封装，索引时不可用则为 null。收录高度和 ID 指账本块。席位采用下方交易结构，包含当前结算状态。参数非法返回 400，矿块不存在返回 404。

**`/api/mining-blocks`** 返回 `{mining_blocks, next_cursor}`，每项同详情，按挖矿高度降序。首次游标留空或省略，后续传末项高度作为排他游标，下一游标为 null 表示结束。默认 20 条，最多 100 条。

**`/api/block/{height|id}`**：列表项 + `{parent, leader_key, final_epochs, tx_root, mined[], txids[], settled_txids[]}`。`mined` 按顺序列出被收录的挖矿块 ID；`txids` 的前几项依次是它们的 coinbase 交易 ID。`settled_txids` 列出结算条目，位置排在 `txids` 之后。纯数字按高度，否则须为 96 位 hex 区块 ID（只查已索引主链），都不是 400，找不到 404。

**`/api/transactions`** 返回 `{address, transactions:[…], next_cursor}`。其中 `address` 是筛选地址的 Bech32m 文本，未筛选时为 null。每项格式与下面的交易详情相同，省去 IDL 查找和解码字段。只列已索引的交易。

- 按（高度，块内序号）倒序。结算条目（见 `/api/tx`）排在该块交易之后，`kind` 为 `"settlement"`。这里使用精确位置游标 `cursor=高度-序号`（不含），允许在同一高度中间分页。保持筛选条件不变并原样传入 `next_cursor`，直到它为 null。达到扫描上限时可能返回空页和非空游标。
- 单次最多检查 128 笔交易，未指定 `address` 时最多检查 4096 个区块；因区块上限结束扫描时，`next_cursor` 为边界 `高度-0`。已读交易编码总长达到 4 MiB 或返回的输出数达到 4096 时，处理完当前交易后停止。
- `kind` 为下面五种交易类型之一或 `settlement`。`status=failed` 筛选执行失败的交易，`status=success` 筛选执行成功的合约交易和非合约交易。`from`、`to` 是区块时间的起止 Unix 秒数，含边界。
- 指定 `address` 时每项附有符号的 Pay 余额变化 `delta_atoms`。仅此时可按 `direction=in`（正数）、`direction=out`（负数）或变化绝对值 `min`、`max`（原子单位，含边界）筛选。参数无效或上下限颠倒返回 400。

**`/api/accounts`** 返回 `{accounts:[{address, balance_atoms, tx_count}], truncated}`，按 Pay 余额降序，不含待结算的奖励。按地址字节序最多扫描前 10000 个地址。`truncated` 为 true 时只能视为该范围内的排名。仅受返回条数限制时该标志仍为 false。

**`/api/tx/{txid}`**：

```text
{txid, height, block_id, index, timestamp, final, kind, seat?, contract?, order_action?, order_id?,
 inputs:[{txid, index, value_atoms, lock, …}], outputs:[{index, appended, value_atoms, lock, …, spent_by?}],
 net, fee_atoms, contract_in_atoms?, receipt?, size}
```
- 先查索引；不在索引中时查节点交易池（`getmempooltx`），都没有 404。交易池中：`height`、`block_id`、`index` 为 null，`final` 为 false，无 `receipt`。
- `net` 将输入和输出涉及的每个 Pay 地址映射到带符号的原子单位十进制字符串。汇总所有输出（含找零和追加付款）再减去输入。任一输入无法解析时整个字段为 null。
- `timestamp` 为区块时间（Unix 秒），交易池中的交易为 null。
- `height` ≤ 节点 `final_height` 时 `final` 为 true。
- `kind`：`coinbase | transfer | order | deploy | call | settlement`。
- `seat`（coinbase 与结算条目）：`{mblock_id, mining_height, included_height, coinbase, status, settled_height?, fees_atoms?}`。席位结算前 `status` 为 `pending`，结算后为 `paid` 或 `burned`。席位发放前 coinbase 没有输出。
- 结算条目：发放的席位在 coinbase txid 下创建其 coinbase 输出；若席位赚得手续费，另以单独的席位手续费 txid 向 coinbase 第一个 Pay 地址创建一个 Pay 输出。用席位手续费 txid 查询 `/api/tx`，以及历史中位于结算位置的行，返回 `{txid, height, block_id, index, timestamp, final, kind: "settlement", entry: "reward"|"seat_fees", seat, inputs: [], outputs, value_atoms, fee_atoms: "0"}`。
- `order_action`：订单交易为动作名（`checkpoint, coop_close, start_close, challenge, finalize, deliver, dispute, ruling, expire`）；创建 Escrow 输出的转账为 `open`。`order_id` 取自花费或创建的 Escrow。
- `inputs`：输出已索引时附 `value_atoms` 与锁字段；否则（交易池交易花费未确认输出）`value_atoms`/`value_bomx` 为 null、无锁字段。
- `outputs`：先列声明输出（`appended: false`），再列回执中的追加输出（`appended: true`，取出或失败退款，序号接续）。已被花费时附 `spent_by`。
- `lock` 字段与 `lock` 同级，不嵌套：`pay` 附 `address`；`bond` 附 `provider` 与可选 `order`；`escrow` 附 `order_id`。
- `fee` = 输入 − 声明输出 − `contract_in`；coinbase 为 0；任一输入金额未知时 `fee_atoms`/`fee_bomx` 为 null。追加输出不参与手续费计算。
- `contract_in`（仅 Deploy/Call）= 流入合约账户的金额：部署为部署押金（`deploy_deposit(代码长度)`，含程序账户与程序元数据账户两份最低余额），调用为存入额。
- `contract`（仅 Deploy/Call）：部署为 `{program_id, accounts: [], code_bytes}`，`program_id` 由 txid 按共识规则派生；调用为 `{program_id, accounts:[{id, writable}]}`。只描述交易内容，不能据此推断执行成功或账户当前存在。
- `receipt`（只在已上链的 Deploy/Call）：`{ok, fuel_used, exit_code, error, return_data, logs, log_programs}`
  - `error` 成功时为 null；`return_data` 为 hex；`logs` 为 hex 数组；`log_programs` 与 `logs` 一一对应，为写出该条日志的程序 ID（CPI 中被调程序写的归被调程序）。
  - 调用时 IDL 按程序查找（§3.5，查找顺序同 `/api/program`）：
    - `events`：被调程序或任一日志来源程序有有效 IDL 时出现；与 `logs` 一一对应，按**该条日志来源程序**的 IDL 解码为 `{program, name, fields:{字段名: 字符串值}}`，某条日志的来源程序无 IDL 或该条解码不了时，对应元素为 null；
    - `idl_source`：被调程序有有效 IDL 时出现，`"registry"`、`"chain"` 或 `"operator"`；
    - `error_name`：被调程序有有效 IDL 且调用失败时出现，IDL 中该 `exit_code` 的错误名，没有为 null。
  - IDL 缺失或无效时不出现对应字段（不报错）。
- `size` 为交易编码字节数。

**`/api/address/{addr}?before=&limit=`**：`{address, balance_atoms, pending_atoms, bonded_atoms, mined_atoms, mined_blocks, tx_count, txs:[{txid, height, delta_atoms}]}`。`mined_atoms` 为该地址历史上收到的全部已结算奖励与席位手续费 Pay 输出之和（含已花费），`mined_blocks` 为其 coinbase 向该地址支付过的已发放席位数；重组时随撤销记录回退
- `balance` = 未花费 Pay 输出之和；`pending` = 席位尚未结算的已收录 coinbase 的 Pay 输出；`bonded` = 以该地址为供应商的未花费 Bond。
- `txs` 按（高度, 序号）倒序；`delta_atoms` 与 `delta_bomx` 为带符号字符串，只计 Pay 输出的变化。
- 没有任何历史的合法地址返回 200 和全零。

**`/api/mempool?limit=`**：`[{txid, size, fee_atoms?}]`，按节点 `getmempool` 顺序取前 `limit` 个 txid；取交易时已离开交易池的跳过（因此可能少于 `limit` 条）。输入都已索引时才有 `fee`，否则省略该字段。

**`/api/supply?from=&to=`**：发行表 `[{height_from, height_to, reward_atoms}]`。`from` 默认 0，`to` 默认索引链尖的挖矿高度（未索引时 0）；高度均为挖矿高度；`from > to` 返回 400。按共识区块奖励表分段。

**`/api/issuance`**：`{height, mining_height, settled_mining_height, scheduled_atoms, supply_atoms, burned_atoms, in_contracts_atoms, schedule:[{height_from, height_to, reward_atoms}]}`
- `height` 与 `mining_height` 描述索引链尖；未索引时 503。`settled_mining_height` = `mining_height − coinbase_maturity`（下限 0）：此高度及以下的席位均已结算。
- `scheduled` = Σ `block_reward(h)`，h = 0..=`settled_mining_height`；`schedule` 为同区间的分段（同 `/api/supply`）。
- `supply` 同 `/api/stats`；`burned` 为已销毁席位的累计奖励与席位手续费。
- `in_contracts` 同 `/api/stats`。

**`/api/miners?window=`**：`{from_height, to_height, blocks, miners:[{address, blocks, share_bps}]}`
- 统计最近 `window` 个已索引账本块所收录的挖矿块；`window` 默认 1000、上限 10000（更大按上限），0 返回 400。
- 每个挖矿块归属其 coinbase 的第一个 Pay 地址。`blocks` 为已归属的挖矿块数；`from_height`/`to_height` 为窗口两端的账本高度（未索引时 null）。
- `miners` 按块数倒序、同数按地址字节序；`share_bps` = 块数 × 10000 / `blocks`，整数向下取整。

**`/api/search?q=`**：`{kind: block|mining-block|tx|address|order, key}`。
- 缺 `q` 或为空 400。
- 纯数字：按高度查区块，`key` 为区块 ID；没有该高度 404。
- `m` 后接十进制高度查矿块，类型为 `mining-block`，键为矿块 ID。
- 96 位 hex 依次匹配：矿块、账本块、交易（含节点交易池，节点错误忽略）、订单；都没有 404。
- 64 位 hex：按地址查询，没有历史返回 404。不查程序 ID 与账户 ID，请用 `/api/account/{id}`。
- 其他值：按 Bech32m 地址解析，合法即返回 `address`（不要求有历史）；不合法或属别的网络 400。

### 3.4 订单与供应商

**`/api/order/{id}`**：`{order_id, status, customer, provider, budget_atoms, settled_atoms, seq, penalty_atoms, deadlines{…}, events:[{height, txid, action, settled_atoms}]}`；没有 404。
- `status`：`open | closing | pending_delivery | disputed | closed`，优先级 `closed > disputed > pending_delivery > closing > open`。
- `settled`：未关闭时为 Escrow 中的已结算额；关闭时为最终结算额（§2.2）。
- `deadlines` 键：`challenge_blocks`、`review_blocks`、`arb_blocks`（挖矿块数），以及存在时的 `close_deadline`、`review_deadline`、`arb_deadline`（挖矿高度）。
- `events` 按（高度, 序号）正序；`action` 为 `open` 或 §3.3 的订单动作名。

**`/api/orders?party=&status=&before=&limit=`**：`{orders:[…], next_before, truncated}`
- 列表项：`{order_id, status, opened_height, roles?, customer, provider, budget_atoms, settled_atoms}`，按开单（高度, 序号）倒序。
- `party`（地址，可选）：只列该地址参与的订单（`order_party`），此时附 `roles`：`customer | provider | gateway | arbitrator` 的数组；省略时为全网（`order_seq`），无 `roles`。
- `status`（可选）：只列该状态；取值须为 `/api/order/{id}` 所列状态之一，其他值返回 400。按状态过滤时以 100 单为一批向前扫描，直到凑满 `limit` 或累计检查约 10000 单（`SCAN_CAP`，在批末判断）为止，因此一页可能少于 `limit` 甚至为空，但 `next_before` 仍非 null。
- `before` 为开单高度游标；一页以完整高度结束，可能多于 `limit` 条。
- `next_before`：下一页的 `before`，即本页已检查的最后高度；为 null 表示没有更多。页满（或达到 `SCAN_CAP`）时只多探一行判断该高度之下是否还有订单，因此恰好满页的最后一页也为 null。
- `truncated`：恒等于 `next_before` 非 null，即本页之后（`next_before` 之下）还有未检查的订单（同 `/api/providers` 的"超出读取范围还有行"）。带 `status` 时这些订单未必匹配该状态，下一页可能为空。

**`/api/order-stats`**：`{orders, closed, disputes, settled_atoms, provider_atoms, dev_fund_atoms, miner_atoms, penalties_atoms}`
- `orders` 开单数，`closed` 关闭数，`disputes` 争议次数。
- `settled` = 已结算累计额 = `provider + dev_fund + miner`（按 `fee_split` 拆分，§2.2）；`penalties` = 裁决从保证金扣给客户的累计额。

**供应商汇总**（`ProviderStats`）：`{address, orders, closed, disputes, rulings_for, rulings_against, settled_atoms, earned_atoms, penalties_atoms}`
- `orders`/`closed`：以该地址为供应商的订单数与其中已关闭数。
- `settled` = 已结算累计额（分账前）；`earned` = 其中供应商所得（`fee_split` 的 provider 部分）。
- `rulings_for`/`rulings_against`：裁决判供应商胜 / 判客户胜的次数；`penalties`：裁决扣罚累计。

**`/api/providers?limit=`**：`{providers:[供应商汇总…], truncated}`
- 按 `settled` 倒序，同额按地址字节序；取前 `limit` 个。
- 至多读取 10000 个供应商（`SCAN_CAP`，按地址字节序）后再排序；超出时 `truncated: true`，此时排序只在已读部分内成立。

**`/api/provider/{addr}`**：单个供应商汇总；该地址从未作为供应商开单时 404。

### 3.5 程序与合约账户

**IDL 查找**（`/api/program`、`/api/tx` 共用）：
1. 程序元数据账户中登记的 IDL（`contract-idl.md` §8），读自节点链尖 → `idl_source: "registry"`。
2. 否则取部署代码中的 wasm 自定义段 `bombyx.idl`（`contract-idl.md` §1；`bombyxd contract deploy` 默认去掉该段，`--keep-idl` 保留）→ `idl_source: "chain"`。
3. 否则 `--idl-dir` 下的 `<程序 ID>.json`（大于 16 KiB 视为无效，读入后去掉末尾空白）→ `"operator"`。
4. 都没有：无 IDL。存在但无效（段格式错、非 UTF-8、JSON 不合 IDL 规范、超长）：作为 `idl_error` 报告，不再查找下一个来源。读取元数据账户时节点出错，同样作为 `idl_error` 报告。

**`/api/programs?after=&limit=`** 返回 `{programs:[{program_id, deploy_txid, height, code_bytes, deposit_atoms}], next_after}`，按程序 ID 字节序升序。将末项 ID 作为 `after`（不含，64 位十六进制），直到 `next_after` 为 null。 传 `hash=1` 时每项另含 `code_sha256`，每页最多 10 个部署。

**`/api/program/{id}?before=&limit=`**：`{program_id, deploy_txid, height, code_bytes, code_sha256, deposit_atoms, authority?, idl, idl_source?, idl_error?, txs:[…]}`
- `code_sha256` 为实际部署的 WASM 字节的 SHA-256 摘要，使用小写十六进制。比对本地文件只能确认字节是否匹配，源码和身份需另行验证。
- 只认已索引的部署；没有 404。
- `height` 部署高度；`code_bytes` 代码长度；`deposit` 部署押金（程序账户与程序元数据账户的最低余额之和）。
- `authority`：可以修改登记 IDL 的地址；权限已放弃时为 null；连不上节点时不含此字段。
- `idl`：IDL JSON 对象，没有或无效时 null；有效时附 `idl_source`，无效时附 `idl_error`（字符串）。
- `txs`：涉及该程序的合约交易，项为 `{txid, height, ok, writable, program, deploy}`，按（高度, 序号）倒序，`before`/`limit` 分页同通用规则。
  - 标志：`writable` 声明为可写；`ok` 调用成功（部署恒为 true）；`program` 该 ID 是被调用的程序；`deploy` 该交易部署了此程序。

**`/api/program/{id}/accounts?after=&limit=`**：`{accounts:[{id, first_height}], next_after}`
- 成功调用该程序时声明为可写的账户（程序自身除外），按账户 ID 升序；`first_height` 为首次出现高度。
- `after`：上一页最后一个账户 ID（不含），须为 64 位 hex，否则 400。
- `next_after`：本页满 `limit` 条时为最后一个 ID，否则 null。程序没有 404。

**`/api/account/{id}?before=&limit=`**：`{id, network, source: "node", indexed_height, node_height, state, owner?, owner_kind?, executable?, balance_atoms?, data_len?, data_hex?, data_truncated?, value_hash?, txs:[…]}`
- `txs`：来自索引 `account_txs`，项与分页同 `/api/program` 的 `txs`。
- 账户状态通过节点 `getaccount` 读取（节点链尖），不写索引，也不是某个区块高度的历史快照；`indexed_height` 为索引的链尖高度，`node_height` 为本次请求调用节点 `getinfo` 得到的高度，两者可以不同。
- `state`：
  - `"latest"`：节点有该账户，附 `owner, owner_kind, executable, balance_atoms, data_len, data_hex, data_truncated, value_hash`；
  - `"absent"`：节点没有该账户但索引有交易历史，不附状态字段。
- `owner_kind`：`loader | unowned | program`；`owner` 是 64 位 hex 程序 ID，不是 Pay 地址。程序账户 `executable: true`，其 data 为 WASM。
- `data_len` 为完整字节数；`data_hex` 最多前 256 字节，超出时 `data_truncated: true`。`value_hash` 是完整账户规范编码的值哈希，不是状态证明。
- 错误：ID 不合法 400；节点没有且索引无历史 404；节点不可达、节点网络与索引不一致或回复不能解码 502（即使索引有历史）。

#### 3.5.1 代币发现与活动

浏览器按 BRC-1 账户布局和事件识别代币。布局匹配不能证明程序身份或元数据真实性。铸币账户和持仓来自节点最新状态，可能与索引区块不同。`node_height` 为开始查询时的节点高度。节点出错或网络不一致时返回 502。代币的 `supply`、`amount` 均为代币最小单位的十进制字符串，按该铸币账户的 `decimals`（0–18）换算，与 BOMX 精度无关。

**`/api/token/{mint}`** 返回 `{mint, program_id, authority, supply, decimals, metadata, node_height}`。铸币 ID 为 64 位十六进制。铸币账户不存在或所属程序未被索引时返回 404。全零发行人显示为 null，元数据为 `{name, symbol}` 或 null。

**`/api/tokens`** 返回 `{items, node_height, scanned, next_cursor}`。按 ID 升序扫描已索引的程序及其在成功调用中声明可写的账户，发现范围限于这些账户。单次最多检查 32 个新程序，并限制节点账户查询次数。

- 无筛选时，每项为上述铸币信息，`node_height` 在页面顶层给出。
- 指定持有人地址 `owner` 或铸币 ID `mint` 时，改为返回非零持仓 `{mint, program_id, account, owner, address, amount, decimals}`。两个条件可组合。`owner` 为原始 ID，`address` 为对应网络编码。持仓账户必须符合程序派生地址规则，且与铸币账户属于同一程序。

**`/api/token/{mint}/holders/history`** 返回 `{mint, events, next_cursor}`。每项包含 `{kind, height, index, txid, account, owner, before, after}`。索引时重放成功调用，包括跨程序调用。每笔交易对每个持有账户最多产生一次净变化。账户不存在时余额为 null，存在时用代币最小单位十进制字符串表示，包含零。事件类型为 `created`、`balance_changed`、`closed`。账户和所有者均为 64 位十六进制 ID。

按账本高度、交易序号和账户 ID 降序。首个游标可留空或省略，此后对同一 mint 原样传回 `next_cursor`，直到为 null。默认 20 条，最多 100 条。未知 mint 返回空列表。

**`/api/token-transfers`** 返回 `{items, node_height, scanned, unresolved, next_cursor}`。每项为 `{mint, program_id, kind, from, to, amount, decimals, txid, height, timestamp, log_index}`。可按 `mint` 或 `kind`（`mint`、`transfer`、`burn`）筛选。收付双方为持仓账户 ID，铸币时来源为 null，销毁时目标为 null。

- 从新到旧扫描成功交易的回执，单笔交易内按日志顺序读取。单次扫描达到 256 笔交易、8 MiB 交易编码或节点账户查询上限时停止。根据事件来源程序和账户当前状态确定铸币 ID。布局匹配但已无法确认归属的事件（例如持仓账户已关闭）跳过并计入 `unresolved`。
- 两个列表的 `scanned` 分别表示本次检查的候选账户数或交易数。保持筛选条件不变，把非空的 `next_cursor` 原样作为 `cursor` 继续查询。即使一页没有结果也需检查游标，只有 null 才代表已扫描完毕。

### 3.6 推送 `/api/stream`（SSE）

`GET /api/stream`：`text/event-stream`，带 `Access-Control-Allow-Origin: *`。只推送订阅之后的事件，不补发历史；客户端连上后应先用 REST 接口取当前状态。

| 事件名 | data（JSON） | 来源 |
|---|---|---|
| `block` | `{height, id, txs}` | 新索引的区块；`txs` 为交易数 |
| `rollback` | `{height, id}` | 回滚掉的链尖（重组时逐块，先于新块） |
| `tx` | `{txid}` | 交易池中新出现的交易（§2.1 第 4 步，每轮至多 1000 笔） |

- 每个订阅者积压上限 256 个事件（`EVENT_BACKLOG`）：落后更多即断开连接，客户端重连后用 REST 补齐。服务关闭时也断开。
- 同时连接数上限 256（`MAX_STREAMS`）：超出返回 503 `{"error": "too many streams"}`（`Content-Type: application/json`）。
- 每 15 s 发送一次 keep-alive 注释。

## 4. 网页

- 路由：`/`（统计 + 最近区块 + 交易池）、`/block/[id]`、`/tx/[id]`、`/address/[id]`、`/order/[id]`，顶部一个搜索框。
- 官网原 `/explorer/*` 地址保留跳转。
- API 基址：`https://explorer-api.devnet.bombyx.network`。

- 网页支持 `/account/{id}` 程序/合约账户详情，以及搜索 `account:<64hex>`、`program:<64hex>` 直达；直接输入 64 位 hex 时先按程序或账户查，再按地址查。
