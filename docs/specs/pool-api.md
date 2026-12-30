# 矿池 HTTP API

矿池服务（`bombyx-pool`）、证明进程（`bombyx-prover --pool`）、推理挖矿 worker（`bombyx-worker` / `bombyx_native.Miner`）与浏览器只读页面使用本接口。

通过 HTTPS 读取[矿池公开统计](https://pool.devnet.bombyx.network/v1/stats)。支持 `GET /v1/info`、`/v1/stats`、`/v1/blocks`、`/v1/payouts` 和 `/v1/miner/{address}`。[矿工](../guides/mining.md)通过 `pool.devnet.bombyx.network:18460` 的加密连接提交份额。

```bash
curl -fsS https://pool.devnet.bombyx.network/v1/info
```

## 1. 总览

### 1.1 传输

| 监听 | 参数 | 传输 | 路由 | 绑定地址 |
|---|---|---|---|---|
| 主端点（默认） | `--listen` + `--key` | ML-KEM-768 服务通道，矿池地址密钥证明身份 | 全部（§2） | 任意 |
| 主端点（开发） | `--listen` + `--plaintext` | 明文 HTTP/1.1 | 全部（§2） | 只允许回环或私网 |
| 只读公开端点 | `--public-listen` | 明文 HTTP/1.1 | 只读子集：`info / miner / blocks / payouts / stats`（无 `job`、`share`） | 只允许回环或私网；公开部署放在反向代理后面 |

- “私网”= IPv4 回环与 RFC 1918；IPv6 回环与 `fc00::/7`。
- 加密通道：每连接先握手（ML-KEM 封装 + ML-DSA 身份帧），再在解密流上跑 HTTP/1.1。握手按来源限速（每秒 4、突发 16，IPv6 按 /64，回环不限），同时握手 ≤ 64，连接 ≤ 256，握手超时 10 s，空闲 120 s，连接寿命 600 s。
- 客户端端点写法：`host:port` = 加密通道；`plain://host:port` = 明文。
- 两种传输都向处理函数提供 `ConnectInfo<SocketAddr>`（TCP 对端地址），份额按对端 IP 限速用它（§4）。

### 1.2 鉴权

- 只有 `POST /v1/share` 要签名；其余接口匿名。
- 签名与防重放同网关，服务地址 = 矿池地址（`/v1/info.pool`）。
- 请求头：

| 头 | 值 |
|---|---|
| `x-bombyx-time` | Unix 秒，十进制 |
| `x-bombyx-nonce` | u64 十进制，每个请求随机 |
| `x-bombyx-auth` | `Authorization`（ML-DSA 签名策略 + 签名）字节的 hex |

- 被签摘要（整数小端）：

```text
body_hash      = H(GATEWAY_BODY, 请求体)
request_digest = H(GATEWAY_REQUEST, chain_id ‖ 矿池地址 ‖ u32 长度 ‖ "POST" ‖ u32 长度 ‖ 路径（含查询串）
                                    ‖ body_hash ‖ time:u64 ‖ nonce:u64)
```

- 路径取请求行原文 `path_and_query`，**含 `?worker=…`**。改写 worker 名即改了摘要，签名失效；他人截获份额也改不了 worker 名或记账地址。
- 时间窗：`|time − 服务器时间| ≤ 120 s`（`MAX_CLOCK_SKEW_SECS`）。
- 防重放：已见摘要记到 `time + 120`；重复摘要 401。缓存上限 500 000 条，满时先清过期条目，仍满则 503。
- **份额记在签名者地址名下**（不是请求里的任何字段）。

### 1.3 通用约定

- §1.4 所列的每个响应（含错误）都带 `Content-Type: application/json`、`Access-Control-Allow-Origin: *`。唯一例外是到达端点之前就被 HTTP 层拒绝的请求，如格式错误的 HTTP。
- **金额**：`<name>_atoms`，原子单位十进制字符串。无 `_bomx` 字段。
- **工作量与算力**（U256）：`0x` 前缀小写 hex，无前导零（零为 `"0x0"`）。
- **份额目标** `share_target`：64 位小写 hex（32 字节大端），**无** `0x` 前缀。
- 地址：响应中为 Bech32m 文本（开发网 `dbx1…`、测试网 `tbx1…`、主网 `bx1…`）；唯 `/v1/info.pool` 为 64 位 hex。路径参数兼收 Bech32m 与 64 位 hex（主网只收 Bech32m），别的网络的地址 400。
- 区块 ID、txid、`chain_id`：96 位小写 hex。时间：Unix 秒整数。
- **错误**：`{"error": "<说明>"}`。

### 1.4 状态码总表

| 码 | 含义 |
|---|---|
| 200 | 成功（含 `block_rejected`，§3.3） |
| 400 | 参数错误；份额格式错、未知 job、证书无效、未达份额目标 |
| 401 | 签名缺失或无效、时间窗外、重放 |
| 404 | 无此路径（`{"error": "no such endpoint"}`） |
| 405 | 路径存在但方法不符（`{"error": "method not allowed"}`，带 JSON 与 CORS 头） |
| 409 | `duplicate share` / `stale job` |
| 413 | 份额请求体超长 |
| 429 | 份额限速（§4） |
| 500 | 矿池存储错误、阻塞任务失败（`internal`） |
| 502 | `/v1/job` 取节点模板或链尖失败 |
| 503 | 重放缓存满或损坏 |

## 2. 路径一览

| 方法与路径 | 签名 | 公开端点 | 返回（200） |
|---|---|---|---|
| `GET /v1/info` | 否 | 有 | 矿池参数（§3.1） |
| `GET /v1/job` | 否 | 无 | 当前 job（§3.2） |
| `POST /v1/share[?worker=<名>]` | 是 | 无 | 份额结果（§3.3） |
| `GET /v1/miner/{addr}` | 否 | 有 | 矿工统计与算力（§3.4） |
| `GET /v1/blocks?before=&limit=` | 否 | 有 | 出块与记账，高度倒序（§3.5） |
| `GET /v1/payouts?before=&limit=` | 否 | 有 | 打款，序号倒序（§3.6） |
| `GET /v1/stats` | 否 | 有 | 全池统计（§3.7） |

处理逻辑（除 `/v1/info`）在阻塞线程池执行（ML-DSA、证书验证、redb、节点 RPC 都是同步的）。

## 3. 接口

### 3.1 `GET /v1/info`

无参数，不访问存储与节点，总是 200。

| 字段 | 类型 | 说明 |
|---|---|---|
| `pool` | string | 矿池地址，64 位 hex（客户端以此为签名服务地址） |
| `pool_address` | string | 同一地址的 Bech32m 文本 |
| `chain_id` | string | 96 位 hex，签名摘要用 |
| `network` | string | 节点网络名（如 `bombyx-devnet`） |
| `share_shift` | int | 份额目标位移（§3.2） |
| `fee_bps` | int | 矿池费，基点 |
| `window_factor` | int | PPLNS 窗口 = `window_factor` × 区块期望工作量 |

### 3.2 `GET /v1/job`

| 字段 | 类型 | 说明 |
|---|---|---|
| `id` | string | job ID = 头的 challenge，96 位 hex |
| `height` | int | 模板高度 |
| `header_hex` | string | 392 B 头编码的 hex（`statement_commitment` 由矿工填） |
| `reward_atoms` | string | 挖矿块的区块奖励 |
| `share_target` | string | 64 位 hex，32 字节大端 |

- `share_target = max(round_to_compact(block_target << share_shift), block_target)`；左移溢出取 `U256::MAX`。`share_shift ≤ 64`。
- 换模板：链尖变化（最多每 100 ms 查一次节点，或节点 `newtip` 推送；矿池自己出块成为链尖时立即切换），或当前模板满 30 s（`JOB_REFRESH_SECS`，纳入新交易）。矿池保留最近 16 个 job（`MAX_JOBS`）。
- 状态码：200；502（节点 `info`/`template` 失败）；500（`internal`）。
- 客户端（`pool_job`）核对：`id`、`height` 与头一致；`share_target` 恰 64 位 hex 且不低于区块目标。

### 3.3 `POST /v1/share`

**查询串**：只允许 `worker=<名>`，其他参数 400（`unknown query parameter`）。
- worker 名：≤ 32 字节，字符集 `[A-Za-z0-9._-]`，不做百分号解码；空串或不给 = 未命名。重复出现时取最后一个。
- 查询串是被签路径的一部分（§1.2）。

**请求体**（二进制）：

| 偏移 | 长度 | 内容 |
|---|---|---|
| 0 | 392 | 区块头编码（`HEADER_LEN`） |
| 392 | 2 | 版本 u16 LE：证书版本，或 `0x8005` = 明文见证份额（§3.3b） |
| 394 | ≤ 237 568 / ≤ 522 262 | 证书证明字节（`MAX_CERTIFICATE_BYTES` = 232 KiB）或明文见证（`MAX_PLAIN_SHARE_BYTES`），到请求体末尾 |

请求体上限 `MAX_SHARE_BODY` = 392 + 2 + max(237 568, 522 262) = 522 656 字节。

**处理顺序**（第 1–10 步任一步失败即返回，不记录；第 10 步通过即记入份额，第 11 步代证或提交失败时份额仍保留，结果为 `block_rejected`）：

| 步 | 检查 | 失败 |
|---|---|---|
| 1 | 限长读取请求体（≤ `MAX_SHARE_BODY`） | 413 `share body too large` |
| 2 | 按对端 IP 限速（有 `ConnectInfo` 时） | 429 `too many shares from this IP` |
| 3 | 解析查询串 worker 名 | 400 |
| 4 | 验签、时间窗、防重放（§1.2） | 401；503（重放缓存） |
| 5 | 按签名者地址限速 | 429 `too many shares from this miner` |
| 6 | 解析：请求体 ≥ 394 B，头恰 392 B 可解码 | 400 `share body too short` / `header: …` |
| 7 | 按 challenge 查 job；基础头字段须与 job 逐字节一致（矿工只能填声明承诺） | 400 `unknown job` |
| 8 | 旧 job：高度低于最新模板高度，且不在宽限内 | 409 `stale job` |
| 9 | 证书先按区块目标验证；只差在目标时再按份额目标验证。明文份额见 §3.3b | 400 `certificate: …` / `share: …` / `plain share: …` |
| 10 | 去重键 `challenge ‖ statement_commitment`，与记录同一事务 | 409 `duplicate share` |
| 11 | 达到区块目标：经节点 `submitwork` 提交（明文份额先由矿池代证）；节点接受后记出块并按 PPLNS 记账 | 见下 |

- 宽限（第 8 步）：最新模板高度变化后 2 s 内（`STALE_GRACE_SECS`），只低一块的 job 仍收（矿工尚未取到新 job）。更早的 job 一律旧。
- 每份额至多一次 ZK 验证（中奖值检查在 ZK 验证之前）。
- 同一 witness 的证明重随机化后声明承诺不变 → 判为重复。
- 份额工作量 = `block_work(share_target)`，达到区块目标的份额也按份额目标计。

**结果**（200）：

| `result` | 字段 | 含义 |
|---|---|---|
| `share` | `seq` | 已记为份额 |
| `block` | `seq, block_id, outcome` | 同时是挖矿块，节点已接受；`outcome` ∈ `accepted`、`already_known` |
| `block_rejected` | `seq, reason` | 达到区块目标但节点拒收或提交失败；仍记为份额 |

- `seq`：全局份额序号（u64，从 0 递增）。
- 500：存储错误。注意：出块记账（`record_block`）失败时份额已记录，但返回 500。

**状态码**：200 / 400 / 401 / 409 / 413 / 429 / 503 / 500（`GET` 为 405）。

### 3.3b 明文见证份额

矿工不做 ZK 证明，直接交中奖 tile 的明文见证；矿池按电路的同一命题重算。**不进共识**：全网只见矿池代证后的 ZK 证书。

**隐私**：明文份额让矿池看到中奖 tile 的 8 行 A（某一层激活片段）与 8 行 Bᵀ（公开权重）。只发给矿工自选的矿池。订单可以通过链外字段禁止明文份额（默认允许）：客户在建批 `metadata.plain_shares` 写 `"forbid"`（client-api §4.2），网关随微批记录并在启动供应商模型命令时设 `BOMBYX_PLAIN_SHARES=forbid`；推理 worker（`bombyx-worker run --plain-shares`）见到 forbid 时改交 ZK 份额。该字段靠供应商软件自律执行，链与矿池都无法强制。

**编码**（版本 `SHARE_PLAIN` = `0x8005`，即 `0x8000 | 证书版本 0x0005`；小端）：

| 偏移 | 长度 | 内容 |
|---|---|---|
| 0 | 4 | m（A 的行数，≤ 2^24） |
| 4 | 4 | n（Bᵀ 的行数，≤ 2^24） |
| 8 | 4 | k（1024 ≤ k ≤ 16384，k % 64 = 0） |
| 12 | 2 | rank（64 或 128；且 max(1024, 16r) ≤ k ≤ 4r²） |
| 14 | 4 | `t_rows`：tile 行起点 |
| 18 | 4 | `t_cols`：tile 列起点 |
| 22 | na × 1024 | A 的 Merkle 叶（下标升序） |
| … | sa × 32 | A 的兄弟哈希 |
| … | nb × 1024 | Bᵀ 的 Merkle 叶 |
| … | sb × 32 | Bᵀ 的兄弟哈希 |

- tile 图样固定 `[0,1,8,9,64,65,72,73]`（8×8）。行 = `t_rows` + 图样，列 = `t_cols` + 图样。起点须满足 `t & 0x49 = 0`，且 `t + 73 < 维度`。
- A（m×k）、Bᵀ（n×k）为 int7 字节矩阵，行主序，补零到 1024 字节边界；各建 keyed-BLAKE3 Merkle 树（证明库的 `pearl_blake3`，键 = `job_key`，1024 字节叶）。树根不上线，由打开路径重算。
- na、sa、nb、sb 由形状推出：叶下标 = 每个 tile 行 r 覆盖的 `[⌊r·k/1024⌋, ⌊((r+1)·k−1)/1024⌋]` 的并集；兄弟个数按证明库的 `get_multileaf_proof` 逐层模拟。总长必须恰好相等，否则拒绝，不允许尾随字节。
- 上限 `MAX_PLAIN_SHARE_BYTES` = 22 + 2 × (136 × 1024 + 136 × 28 × 32) = 522 262 B，实际远小于此（k = 1536 约 25 KiB，k = 4096 约 66 KiB）。
- 规范向量：[bombyx 仓库](https://github.com/BombyxNetwork/bombyx/tree/main/chain)的 `chain/` 目录下的 `scripts/vectors/plain_share.py`（形状表 + 确定性份额的 SHA-384）。

**矿池第 9 步（替代证书验证）**：

1. 份额目标合法（同 §3.2）；限长规范解码，失败 → `plain share: malformed certificate`。
2. 重算：打开路径重建两棵树的根 → 证明库的 `parse_plain_proof`（钉死树大小、取行、以电路 BLAKE 程序复核根）→ `sanity_check` 与 int7 值域 → 由头派生噪声（与证明器同一函数）→ tile 折叠 → 中奖哈希 → 164 B 公共数据。失败 → `plain share: …`。
3. 公共数据过 `check_profile`；`H(POUW_STATEMENT, 0x0005 ‖ 公共数据)` 必须等于头里的 `statement_commitment`，否则拒绝。所以矿工也要先算出公共数据并填进头。去重键（第 10 步）与 ZK 份额相同，同一见证无论以哪种形式提交都只记一次。
4. 中奖值按份额目标判定（证书难度界与工作量计算，同节点），不满足 → `share: work does not meet target`；再按区块目标判定是否为区块。

**达到区块目标**：先记份额并占位 `(height, parent)`，随后在后台专用线程用同一见证生成 ZK 证书（证明器内部串行；配置 `--hold-lock` 时持有共享锁通知本机自挖进程让步）、核对公共数据与第 2 步逐字节一致并 `submitwork` 记块。HTTP 立即返回 `{"result": "share", "seq": …, "proving_block": true, "block_id": "…"}`（兼容不支持异步字段的旧客户端，避免 HTTP 代理超时）。

**矿池未启用明文后端**（宿主机哈希占位版 `bombyx-pool`）：400 `plain shares not accepted by this pool`。PoUW 版 `bombyx-pool-pouw` 默认启用。

**矿工**：`bombyx-prover-pouw --pool … --plain-shares`。

### 3.4 `GET /v1/miner/{addr}`

`addr`：Bech32m 或 64 位 hex（§1.3）；解析失败 400。没有记录的地址返回全零，不是 404。存储错误 500。

| 字段 | 说明 |
|---|---|
| `address` | Bech32m |
| `shares` | 累计接受的份额数（全部历史） |
| `work` | 累计份额工作量（`0x` hex） |
| `pending_atoms` | 待成熟区块中的记账之和 |
| `matured_atoms` | 已成熟记账累计（`MATURED` 表：已成熟区块的记账 + 水龙头直接计入）；`paid + in_flight + owed = matured` |
| `orphaned_atoms` | 作废（orphaned 或 burned）区块中的记账之和 |
| `paid_atoms` | `confirmed` 打款之和 |
| `in_flight_atoms` | `prepared` / `broadcast` 打款之和 |
| `owed_atoms` | 应付 = `MATURED` 表 − `COMMITTED` 表（§5.2） |
| `hashrate` | 见下 |

`hashrate`：`{window_secs, shares, work, rate, workers:[{name, shares, work, rate, last_share}]}`

- `window_secs` = 900（`HASHRATE_WINDOW_SECS`）。只计时间 ∈ `[now − 900, now]` 的份额（来自 `RECENT` 表）。
- `shares`、`work`：窗口内份额数与工作量之和。
- 算力 `rate_of(work, first, now) = work / span`，`span = clamp(now − first, 60, 900)` 秒（`HASHRATE_MIN_SPAN_SECS` = 60），整数向下取整，单位“工作量/秒”。
  - 总计：`first` = 该矿工窗口内最早份额时间；无份额时 `rate` 为 `0x0`。
  - 每个 worker：`first` 为该 worker 自己的最早份额时间，`rate` 单独计算（各 worker `rate` 之和不一定等于总计）。
- `workers` 按名字字节序排序；未命名 worker 的 `name` 为 `""`。`last_share` 为该 worker 窗口内最近份额时间。

### 3.5 `GET /v1/blocks`

**分页**（与 §3.6 共用）：
- `limit`：默认 20，上限 100（更大按 100）；不是 64 位正整数的值（含 0、负数、空值）返回 400。
- `before`：游标（不含），默认不限；不是 64 位非负整数的值返回 400。
- 查询串不做百分号解码；未知参数忽略。

出块按 (高度, 份额序号) 排序后倒序；取 `height < before`。取满 `limit` 后继续补齐最后一个高度的其余块（同高侧链块不拆开），所以一页可能多于 `limit` 条。

`{blocks: [...], next_before}`
- `next_before`：本页最后高度，且存在更低高度的块时给出；否则 `null` = 没有更多。下一页用 `before = next_before`，不漏不重。

| 列表项字段 | 说明 |
|---|---|
| `id` | 区块 ID |
| `height` | 高度 |
| `time` | 矿池记录时间 |
| `coinbase_atoms` | coinbase 总额（奖励 + 手续费） |
| `pool_atoms` | 矿池所得（费 + 取整余数） |
| `finder` | 出块份额的签名者，Bech32m |
| `status` | `pending`（待成熟）/ `matured`（成熟时在主链且奖励已发放）/ `orphaned`（成熟时不在主链，记账作废）/ `burned`（在主链但席位不合格、奖励销毁，记账作废） |
| `credits` | `[{address, amount_atoms}]`，按地址字节序 |

- 成熟判定（每 `--settle-secs`）：节点链尖高度 ≥ 出块高度 + coinbase 成熟期时，查主链该高度是否仍为此块。
- 状态码：200 / 400 / 500。

### 3.6 `GET /v1/payouts`

参数同 §3.5，`before` 为打款序号游标（取 `id < before`），按 `id` 倒序，一页恰 ≤ `limit` 条。

`{payouts: [...], next_before}`：还有更多时 `next_before` = 本页最后 `id`，否则 `null`。

| 列表项字段 | 说明 |
|---|---|
| `id` | 打款序号（从 0 递增） |
| `status` | `prepared` / `broadcast` / `confirmed` / `dropped` / `aborted`；后三者为终态，`dropped` / `aborted` 金额退回应付；`confirmed` 为打款所在块已最终 |
| `txid` | 打款交易 ID |
| `created` | 创建时间 |
| `fee_atoms` | 交易手续费 |
| `seen_height` | 最近看到的入块高度，0 = 未入块 |
| `entries` | `[{address, amount_atoms}]` |

状态码：200 / 400 / 500。

### 3.7 `GET /v1/stats`

| 字段 | 说明 |
|---|---|
| `hashrate.window_secs` | 900 |
| `hashrate.miners` | 窗口内有份额的不同矿工地址数 |
| `hashrate.shares` / `hashrate.work` | 全池窗口内份额数与工作量 |
| `hashrate.rate` | `rate_of(work, 全池窗口内最早份额时间, now)`；无份额为 `0x0` |
| `shares` | 份额表总条数（全部历史） |
| `blocks.pending` / `blocks.matured` / `blocks.orphaned` / `blocks.burned` | 各状态出块数 |

状态码：200 / 500。

## 4. 份额限速

内存令牌桶（整数毫令牌，无浮点）。每个键一个桶：容量 `burst`，每秒补 `rate` 个，每个请求花 1 个；新键满桶起步。

| 表 | 键 | 速率 | 突发 | 时机 |
|---|---|---|---|---|
| `by_ip` | TCP 对端 IP | `rate × 4`（`IP_FACTOR`） | `burst × 4` | 读完请求体后、验签前 |
| `by_miner` | 签名者地址 | `rate` | `burst` | 验签后、解析前 |

- 默认 `--share-rate 20`、`--share-burst 100`（IP：80/s、突发 400）。`rate = 0` 关闭两张表的限速。`burst` 下限 1。
- 只作用于 `POST /v1/share`；读接口不限速。
- 每张表 ≤ 100 000 个键（`MAX_KEYS`）。表满且来了新键：先清掉已补满的桶（等同从未见过）；仍满则拒绝该新键（429），已有键不受影响。
- 被拒的请求不退还令牌；IP 被拒时不会验签，也不消耗矿工桶。
- 反向代理后面：对端 IP 是代理的 IP（不读 `X-Forwarded-For`），所有客户端共用一个 IP 桶。加密通道主端点不应放在 HTTP 代理后。
- 限速状态不落盘，重启清零。

## 5. 存储（redb，schema 5）

### 5.1 表

| 表 | 键 | 值 |
|---|---|---|
| `meta` | `schema` / `next_seq` / `next_payout` / `last_claim` | u64 |
| `open_payouts` | 打款序号 | 空值 |
| `shares` | 份额序号 | 份额记录，见下 |
| `seen` | challenge ‖ `statement_commitment`（96 B） | 份额高度（清理用：低于 链尖 − 17 删除） |
| `miners` | 地址（32 B） | 份额数 u64 LE ‖ 累计工作量 32 B 大端 |
| `blocks` | 区块 ID | 出块记录 V1：版本 ‖ id ‖ height ‖ coinbase ‖ seq ‖ time ‖ finder ‖ pool ‖ status（u64 LE） |
| `credits` | 区块 ID ‖ 地址 | 记账 atom |
| `matured` | 地址 | 已成熟记账累计 atom（含水龙头直接计入） |
| `committed` | 地址 | 已承诺打款累计 atom |
| `payouts` | 打款序号 | 打款记录 V1（含广播前落盘的原始交易） |
| `recent` | 地址 ‖ 份额序号（大端） | 工作量 32 B 大端 ‖ 时间 u64 LE ‖ worker 名（长度字节 ‖ 名字）；时间早于 now − 900 的条目在每次成熟判定时删除 |

份额记录：`0x02` ‖ 矿工 32 B ‖ 工作量 32 B 大端 ‖ 时间 u64 LE ‖ 高度 u64 LE ‖ worker 长度 u8 ‖ worker 名（0–32 B）。worker 长度之前的部分共 81 B。

### 5.2 余额

```text
matured(a)   = Σ 已成熟区块中 a 的记账 + 直接计入（水龙头）
committed(a) = Σ 未作废、未放弃的打款中付给 a 的金额
owed(a)      = matured(a) − committed(a) ≥ 0
```

建打款记录的事务内逐项检查 `committed ≤ matured`，违反即整体回滚。多笔打款可同时在途，各自占用不同输入，在途交易的输出待最终确认后才可使用。重启按交易 ID 对账，缺失时原样重播，仅在确认另一笔最终交易花掉同一输入后才恢复相应欠款。水龙头把最新领取记录与限额一起持久化，根据最后入账 ID 幂等重放。

### 5.3 存储版本

- 新建的库写入 `meta.schema = 5`。
- 打开版本 4 时将 `open_payout` 的在途序号原子迁移到 `open_payouts`。拒绝其余版本。

## 6. 客户端

### 6.1 `bombyx-prover`

```text
bombyx-prover --pool <host:port | plain://host:port> --key <密钥文件> [--pool-id <矿池地址>] [--worker <名>] [--blocks N] [--interval-ms N]
```

- 启动时 `pool_info` 取 `pool`（hex）、`chain_id`、`network`；给了 `--pool-id` 时，返回的 `pool` 须等于该地址；走加密通道时，矿池还须证明该身份。`--pool-id` 为 Bech32m 形式时，其前缀所示网络须与返回的 `network` 一致；64 位 hex 形式不含网络信息，不做此检查。
- 循环：`pool_job` → 求证书 → `pool_share`（签名，`worker` 非空时路径为 `/v1/share?worker=<名>`）。
- `--worker` 本地先按 ≤ 32 字节、`[A-Za-z0-9._-]` 校验。
- `--blocks N`：矿池模式下为被接受的份额数，达到后退出。

### 6.2 Python（`bombyx_native` / `bombyx-worker`）

- `bombyx_native.Miner(pool="host:port", key="<密钥文件>", pool_id=None, worker=None)`；`worker=None` 等同 `""`（未命名）。
- `bombyx-worker run … --pool <端点> --key <密钥> [--pool-id <地址>] [--worker <名>]`，`--worker` 原样传给 `Miner(worker=…)`。

### 6.3 `bombyx-pool` 命令行

```text
bombyx-pool serve --rpc … --listen <ip:port> (--key <文件>[:索引] | --plaintext --address <地址>) --data <file.redb> [选项]
```

| 参数 | 默认 | 说明 |
|---|---|---|
| `--listen` | – | 主端点；加密模式可绑定任意地址 |
| `--key` | – | 矿池地址密钥：coinbase 收款人、通道身份、`--payout` 打款热钱包；加密模式必需 |
| `--address` | 取自 `--key` | 两者都给时须一致；只给 `--address` 须同时 `--plaintext` |
| `--plaintext` | 否 | 明文 HTTP，主端点只允许回环或私网 |
| `--public-listen` | 无 | 只读明文端点（§1.1），只允许回环或私网 |
| `--data` | – | 存储文件 |
| `--share-shift` | 8 | 份额目标位移（≤ 64） |
| `--fee-bps` | 100 | 矿池费 |
| `--window-factor` | 2 | PPLNS 窗口倍数（≥ 1） |
| `--settle-secs` | 10 | 成熟判定、清理与打款间隔（下限 1） |
| `--payout` | 否 | 启用打款（需 `--key`） |
| `--min-payout` | `1` | 单个矿工应付达此额才付（BOMX） |
| `--payout-outputs` | 50 | 一笔打款的收款人上限 |
| `--share-rate` | 20 | 每矿工每秒份额数（IP ×4）；0 不限速 |
| `--share-burst` | 100 | 份额突发（IP ×4） |

查询子命令（`--pool` 端点写法同 §1.1，输出 JSON 到 stdout）：

| 命令 | 请求 | 输出 |
|---|---|---|
| `bombyx-pool stats --pool <端点> --address <地址>` | `GET /v1/miner/{地址}` | 原样输出响应 |
| `bombyx-pool blocks --pool <端点>` | `GET /v1/blocks?limit=100[&before=…]` 逐页 | 全部列表项合并为一个数组 |
| `bombyx-pool payouts --pool <端点>` | `GET /v1/payouts?limit=100[&before=…]` 逐页 | 同上 |

翻页在 `next_before` 为 `null` 或与上一页游标相同时停止。
