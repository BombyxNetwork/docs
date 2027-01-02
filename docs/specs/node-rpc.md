# 节点 RPC v2（JSON-RPC 2.0）

本规范定义传输、限额和方法约定。连接步骤和调用示例见[节点 RPC 参考](../reference/node-rpc.md)。

## 1. 传输

| 项 | 规定 |
|---|---|
| 监听 | `bombyxd run --json-rpc <ip:port>`。非回环地址必须同时给出 `--rpc-allow <CIDR>`（可多次），否则拒绝启动 |
| 来源检查 | 对端 IP 为回环，或落在某个 `--rpc-allow` 网段内；否则不读请求直接关闭连接 |
| HTTP | `POST /`，`Content-Type: application/json`，正文为单个请求或批量数组 |
| WebSocket | `GET /` 携带 `Upgrade: websocket`；每个文本帧是一个请求或批量数组，回复同样是文本帧；推送见 §5 |
| 鉴权 | HTTP Basic（`Authorization: Basic base64(user:password)`），HTTP 请求与 WS 升级请求都要求 |
| cookie | 未给 `--rpc-user` 时，每次启动都在数据文件旁新写一个 cookie 文件，文件名是把数据文件的扩展名换成 `.cookie`（`node.redb` → `node.cookie`）；权限 0600，内容 `__cookie__:<64 位十六进制随机数>`（256 位）。`stop` 方法会删除它 |
| 用户密码 | `--rpc-user <名>` + `--rpc-password-file <文件>`（取首行，去掉行尾换行；不接受命令行明文密码） |

## 2. 限额

| 项 | 值 | 超限 |
|---|---|---|
| 并发连接（含 WS） | 64 | HTTP 503，立即关闭 |
| 请求正文 / WS 消息 | 8 MiB | HTTP 413 / 关闭 WS 连接 |
| 批量数组长度 | 50 | 整批返回一个错误 `-32600` |
| 读请求头 / 正文 | 各 10 s | 关闭连接 / HTTP 408 |
| 每个 WS 连接的订阅数 | `newtip`/`newtx` 共 16，`addr:` 另计 64 | 错误 `-32005` |
| WS 推送积压 | 256 条 | 断开该 WS（慢消费者） |

## 3. 编码约定

- 哈希（区块 ID、txid、订单号）：96 位小写十六进制。程序 ID 与账户 ID：64 位小写十六进制。
- 地址输入：64 位十六进制，或本网络的 Bech32m（其他网络的 Bech32m 报 `-32602`）。地址输出：64 位十六进制（机器协议）。
- 金额：原子单位的**十进制字符串**（如 `"150000000"`），不用 JSON 数字。
- 高度、计数、字节数、 gas：JSON 数字（均 < 2^53）。
- `height` 为账本高度（交易块序号）；`mining_height` 为挖矿高度（订单期限、锚定、奖励结算按它计）；`final` 为该块已最终（投票最终或挖矿深度 720），最终块不会被重组。
- 二进制（交易、区块、头、证书、输出、日志、返回数据）：小写十六进制字符串，字段名以 `_hex` 结尾或为 `hex`。
- 按 ID 查不到时结果为 `null`，不是错误。

## 4. 错误

HTTP 层：204（整个请求都是通知时，无正文）、400（请求正文读取失败）、401（未鉴权，带 `WWW-Authenticate: Basic realm="bombyxd"`；先在请求体限长与读超时内读掉并丢弃请求体再答复，避免关连接时 RST 冲掉响应）、405（非 POST 且非 WS 升级）、408、413、503。其余一律 HTTP 200 + JSON-RPC 错误对象。

| code | 含义 |
|---|---|
| -32700 | JSON 解析失败 |
| -32600 | 不是合法请求对象 / 空批量 / 批量超过 50 |
| -32601 | 方法不存在 |
| -32602 | 参数个数、类型或格式错误（如十六进制长度不对、地址属于其他网络） |
| -32603 | 节点内部错误（存储错误等） |
| -32001 | 交易被拒（`sendrawtx`）；`data` 为拒绝原因字符串（`testtx` 不报错，结果里给 `ok:false`） |
| -32002 | 区块或工作被拒（`submitwork`）；`data` 为原因 |
| -32003 | 模板过期或未知（`submitwork`） |
| -32004 | 只能在 WebSocket 上调用（`subscribe`、`unsubscribe`） |
| -32005 | 订阅数超限 |
| -32006 | 另一次 `simulatecall` 正在执行（同时只跑一次） |

参数可用位置数组或命名对象，两者等价；下表按位置顺序列出（名称即命名参数的键；`=x` 为缺省值，`?` 为可选）。`block` 参数为高度（JSON 数字，取最佳链）或区块 ID（96 位十六进制，可为侧链块）。

## 5. 方法

| 方法 | 参数 | 结果 |
|---|---|---|
| `getinfo` | – | `{network, chain_id, height, mining_height, final_height, tip, state_root, peers, mempool:{txs, bytes}, orphans, version}`；`final_height` 为最终块的账本高度 |
| `getpeers` | – | `{book:{new, tried}, auto_outbound, peers:[{id, addr, kind:"in"\|"out"\|"static", best_height}]}` |
| `getblockhash` | `height` | 最佳链该高度的区块 ID 或 `null` |
| `getseat` | `mining_height` | 最佳链该挖矿高度的挖矿块 `{mblock_id, mining_height, status:"pending"\|"paid"\|"burned"}` 或 `null`；`status` 在 500 个挖矿块后奖励结算时确定 |
| `getsettlement` | `block` | 主链账本块结算的席位（该块跨过的每个挖矿高度 m，对应 m − 500 处的挖矿块），按挖矿高度升序：`[{mining_height, mblock_id, status:"paid"\|"burned", reward, fees, outputs:[{txid, index, amount, txout_hex}]}]`；`reward` 为挖矿块 coinbase 额，`fees` 为该席位作组长所得手续费，`outputs` 为本块生成的输出（销毁时为空；奖励沿用 coinbase txid，手续费输出 txid 为 `seat_fees_txid`）。块不在主链上为 `null` |
| `getblock` | `block`, `verbosity`=1 | 账本块不存在时返回 `null`。`0` 返回区块编码的十六进制。`1` 返回 `{id, height, mining_height, active, final, size, header:{…}, mined:[{id, height, coinbase, cert_bytes}], aux:{votes, evidence, final_proof}, txids:[…]}`。`header` 字段同 `getblockheader`。`mined` 列出本块收录的挖矿块。`coinbase` 为奖励交易 ID。`cert_bytes` 为证书 `proof` 的字节数，含公开数据，不含版本号和长度前缀。旧节点或证书不可用时省略该字段。`txids` 先列这些 coinbase，再列交易。`2` 同 `1`，但用 `txs:[{txid, hex}]` 代替 `txids` |
| `getblockheader` | `block` | `{id, height, mining_height, active, final, version, chain_id, slot, time, parent, mined_root, tx_root, state_root, leader_key, final_epochs, aux_root, hex}` 或 `null`；`time` = 创世时间 + 时隙 × 时隙秒数 |
| `gettx` | `txid` | `{hex, height, mining_height, block, index, final}`（最佳链，交易索引）或 `null`；`index` 为块内序号（先挖矿块 coinbase，后交易）；交易池中的用 `getmempooltx` |
| `txstatus` | `txid`, `hex`? | `{status:"mempool"}` / `{status:"confirmed", height, final, block}` / `{status:"missing"}` / `{status:"conflicted"}`。不给 `hex` 时只能区分前两者与 `"unknown"`；给出时按输入是否仍未花费区分 missing 与 conflicted |
| `getutxos` | `address`, `timed`=false | `[{txid, index, amount, mining_height, coinbase, unlock?}]`：该地址的 Pay 输出（交易池已花费的不列出）；`timed` 为真时另列 `unlock` 不高于链尖挖矿高度的 Timed 输出并带 `unlock`，签名时按 `Timed(address, unlock)` 而非 `Pay` 计；全部可花费；`coinbase` 为席位结算发放的奖励或手续费，待结算的奖励用 `getseat` 查 |
| `getpolicy` | `address` | `{policy, height}` 或 `null`：该地址首次签名花费时在最优链上登记的花费策略（`policy` 为策略编码的 hex，`height` 为登记所在的账本高度）。已登记地址用引用见证花费 |
| `getaddresstxs` | `address`, `before`?, `limit`=50 | `{txs:[{txid, height, index}], next}`：最佳链上收到或花费过该地址 Pay 输出（含合约追加输出）的交易，从新到旧；`index` 为块内序号。`limit` ∈ [1, 100]；`before` 为上一页的 `next`（游标 `"<高度>:<序号>"`，只取严格更早的）；本页满 `limit` 条时 `next` 为最后一条的游标，否则 `null`。不含创世块与交易池 |
| `addressesused` | `addresses` | `[bool]`：与输入同序，各地址是否在最佳链上收到或花费过 Pay 输出（钱包缺口扫描用；花光的地址仍为 `true`）。1–256 个地址 |
| `sendrawtx` | `hex` | txid |
| `testtx` | `hex` | `{ok:true, txid, fee, size}` 或 `{ok:false, txid, error}`；不入池、不广播 |
| `estimatefee` | `target_blocks`=6 | `{atoms_per_byte, blocks}`：最近 300 个最佳链块中按字节计价交易的费率分位数（目标 ≤ 2 块取 P75，≤ 6 取 P50，其余 P25），见 §5.1 |
| `getmempool` | – | txid 数组 |
| `getmempooltx` | `txid` | 交易十六进制或 `null` |
| `getorder` | `order_id` | `{mining_height, escrow, bond, escrow_spent_in_mempool}`；`escrow`/`bond` 为 `{txid, index, amount, txout_hex}` 或 `null`。锁定内容由 SDK 解码为 JSON |
| `getordersof` | `address` | `{mining_height, orders:[{order_id, roles, escrow:{txid, index, amount, txout_hex}, escrow_spent_in_mempool}]}`：该地址作为客户、供应商、网关或仲裁方参与的**未了结**订单（托管输出仍在 UTXO 集中），按托管输出点字节序；`roles` ⊆ `["customer","provider","gateway","arbitrator"]`，按此顺序。已了结订单不列出（历史见浏览器索引） |
| `getaccount` | `id` | `{id, owner, balance, executable, data_hex}` 或 `null` |
| `getmultipleaccounts` | `ids` | 单次 MVCC 快照批量读取 1–100 个 64 位十六进制账户 ID，按输入顺序返回 `[{id, owner, balance, executable, data_hex} \| null]` |
| `getprogramaccounts` | `program`, `prefix_hex`?, `data_size`?, `after`?, `limit`=50 | `{accounts:[{id, owner, balance, executable, data_hex}], next, truncated}`：查询归属于 `program` 的账户，可选按 `prefix_hex`（≤ 64 字节）和精确 `data_size` 过滤；`limit` ∈ [1, 100]，单次最多扫描 20,000 条。禁止放入批量请求 |
| `getlogs` | `program`, `from_height`?, `to_height`?, `topic`?, `limit`=100 | `{from_height, to_height, logs:[{height, block, tx, txid, program, data_hex}], truncated}`：按区块范围查询 `program` 发出的合约日志（默认最近 64 块，最多 256 块），可选按 1–8 字节 ASCII 事件 `topic` 过滤；`limit` ∈ [1, 200]。禁止放入批量请求 |
| `getrecentpriorityfees` | `accounts`? | `{window_blocks, mempool_txs, mempool_bytes, byte_fee_p50, byte_fee_p90, gas_price_p50, gas_price_p90, samples:[…]}`：统计最近最多 20 个最佳链块的字节费率与合约 `gas_price` 分位数，可选传入最多 16 个 `accounts` 过滤热点写账户的近期优先费 |
| `getreceipts` | `block_id` | 不在最佳链上为 `null`；否则 `[{tx, ok, gas_used, exit_code, error, return_hex, appended:[{index, amount, txout_hex}], logs_hex:[…], log_programs:[…]}]`；`log_programs` 与 `logs_hex` 一一对应，为写出该条日志的程序 ID（CPI 中被调程序写的归被调程序）；`tx` 为块内序号，追加输出 `index` 从该交易声明输出数起算，`error` 成功时为 `null` |
| `simulatecall` | `program`, `accounts`, `data_hex`, `gas`, `deposit`?, `signers`? | 在最佳链末端状态的只读快照上模拟一次调用（与区块连接同一段执行代码；环境 = 末端高度 + 1、末端时间戳；不看交易池、不验签、不写状态）。`accounts` = `[{id, writable}]`（≤ 31）；`gas` ≤ `max_block_gas`；`deposit` = `{account, amount}`（`account` 为声明账户序号）；`signers` = 视为签名者的地址（≤ 31）；有 `deposit` 时至少须有一个地址，调用失败时由第一个地址接收退款。结果 `{tip, height, ok, gas_used, exit_code, error, return_hex, logs_hex:[…], log_programs:[…], appended:[{amount, txout_hex}], changed_accounts:[{id, account}]}`；`account` 同 `getaccount` 去掉 `id`，被删除为 `null`；失败时 `changed_accounts` 为空。请求不合法（无状态检查失败、超限）为 -32602；同时只跑一次，忙时 -32006 |
| `gettemplate` | `payee` | `{id, height, header_hex, reward, anchor, vote_key}`（`id` = challenge）；节点未加载投票密钥时报错 |
| `submitwork` | `header_hex`, `cert_version`, `cert_hex` | `{block_id, result:"accepted"\|"already_known"}` |
| `validateaddress` | `str` | `{valid, network?, hex?, error?}` |
| `ban` | `ip`, `seconds`=86400 | `true`。`seconds` ∈ [1, 315360000]；断开该 IP 的现有连接；已有更晚的到期时间时保留较晚者 |
| `unban` | `ip` | 是否原先被封 |
| `listbanned` | – | `[{ip, until}]`，`until` 为 Unix 秒，按 IP 排序 |
| `stop` | – | `"stopping"`；约 200 ms 后删除 cookie 并退出（进程内矿工在当前一块结束后停止） |
| `subscribe` | `topic` | 订阅 ID（字符串，连接内递增的十进制数，不跨连接）。仅 WS。`topic` = `"newtip"` \| `"newtx"` \| `"addr:<地址>"` \| `"logs:<program_id>"` \| `"account:<account_id>"`（地址格式同 §3，不合法报 `-32602`） |
| `unsubscribe` | `subscription` | 是否存在 |

### 5.1 手续费估算

- 样本：每笔入块的**按字节计价交易**一个，费率 = ⌊字节手续费 / 交易字节数⌋。字节手续费：转账为手续费；合约调用扣除 `gas_limit × gas_price`，部署扣除 `deploy_gas × 最低 gas 价`（押金本就不计入手续费）；订单动作只付共识矿工份额、不按字节计价，不采样。与交易池最低转发费率用同一口径。
- 样本来自节点本地表 `blockfees`（连接时写入、断开时删除，最终后保留最近 1800 块）。升级前连接的块没有记录；`blocks` 为窗口内有记录的块数。
- 样本少于 20 个时返回最低转发费率（1 atom/字节）；结果不低于最低转发费率。分位数取升序样本的第 ⌊(n−1)·p/100⌋ 个。

推送（仅 WS）：`{"jsonrpc":"2.0","method":"subscription","params":{"subscription":<ID>,"result":<事件>}}`。

| 主题 | 事件 |
|---|---|
| `newtip` | `{id, height, mining_height, disconnected}`：链尖变化（含重组）后一次；`disconnected` 为断开的旧链块数 |
| `newtx` | `{txid}`：交易进入交易池（本地提交、对端转发、重组回填）。同一次链尖变化中，`newtip` 先于回填交易的 `newtx` |
| `addr:<地址>` | 交易入池且收到或花费该地址的 Pay 输出：`{txid}`；链尖变化后，新连接区块中这样的交易每笔一条 `{txid, height}`（按链上顺序，每个订阅每次最多 100 条） |

- 事件只发给订阅之后发生的变化，不补发历史；客户端订阅后应先用 `getinfo` / `getmempool` / `getaddresstxs` 取当前状态。
- `addr:` 是提示，不是账本：重组后同一交易可能再推一次，一次超过 100 笔时只推最近的 100 笔；客户端收到后以 `getaddresstxs`、`getutxos` 为准。新连接交易的判定：高度大于“本连接已知的旧链尖高度 − 断开块数”的地址历史；旧链尖高度在首个 `addr:` 订阅时取自节点，之后随 `newtip` 更新。
- 订阅表属于单个 WS 连接，连接关闭即全部失效。以通知形式（无 `id`）调用 `subscribe` 也会建立订阅，但客户端拿不到 ID。
- 关闭码：积压超过 256 条（慢消费者）1008；节点停止 1001；请求处理异常 1011；二进制帧 1003。

## 6. 一致性

符合本规范的节点：对 §5 的每个方法，参数个数或类型错误时返回 `-32602`；结果字段与 §5 所列完全一致；执行 §2 的全部限额与 §4 的全部 HTTP 状态。

## 7. 客户端约定

- 所有客户端二进制用同一组参数连接节点：`--rpc <ip:port>` + `--rpc-cookie <cookie 文件>`，或 `--rpc-user <名> --rpc-password-file <文件>`（二者恰取其一）。Python 矿工绑定接受同样的选项：`bombyx_native.Miner(rpc=…, rpc_cookie=… | rpc_user=…, rpc_password_file=…)`。
- 脚本与运维：`bombyxd rpc --rpc … --rpc-cookie … <方法> ['<参数 JSON>']`；结果为字符串时原样输出，否则输出单行 JSON；错误时退出码 1，stderr 为 `error: rpc <code>: <message>[: <data>]`。
- 客户端对结果做严格解析：金额只接受纯十进制数字串并 checked 转换；`sendrawtx` 返回的 txid、`submitwork` 返回的区块 ID 与本地计算值核对；`getorder`/`getreceipts` 的 `amount` 与 `txout_hex` 解码值必须一致。
- 链尖推送：客户端订阅 `newtip`，订阅建立后用 `getinfo` 取当前链尖（推送不补发历史）；断线期间视为未知（不判模板过时），2 s 后重连。
