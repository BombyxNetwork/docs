# 客户端桥 API v1

## 1. 作用与边界

浏览器、OpenAI SDK 不会说 ML-KEM 服务通道与 ML-DSA 签名请求。桥在客户本机运行、持有客户密钥，对外提供回环 HTTP（OpenAI Batch 兼容），对内连网关（`bombyx-gw serve`）与节点 JSON-RPC。客户只需上传 JSONL、建批、取结果；开单、预授权、拆微批、核对结果、按量签收都由桥完成。

- **只绑回环地址**；每个请求带本地 API key。
- **密钥**：启动时 `--key` 读入（密钥库只解锁一次，秘密在退出时从内存中清除）。也可改用 `--wallet <host:port> --wallet-token-file <文件>` 借用 `bombyxd wallet serve` 的签名：私钥不进桥进程，超出配对额度的签名等钱包使用者批准。
- **不信任网关的数字**：预授权价格由桥按 manifest 自己报价；收据累计额由桥按本地保存的输入、manifest 与所收结果自己计量（`service-pricing.md` §5）；结果须有链上条款中网关的 avail 签名，结果承诺由所收字节重算。

## 2. 启动

```
bombyx-client keys create --data <dir> --label <name>     # 打印一次 key（bx-…）；库里只存 SHA-256
bombyx-client serve --data <dir> --key <客户密钥> --gateway <host:port> --rpc <ip:port> --rpc-cookie <file> \
  --provider <地址> --arbitrator <地址> --bond <BOMX> --deposit <BOMX> --max-penalty <BOMX> \
  --min-budget <BOMX> --max-batch-price <BOMX> [--deliver-in 120] [--manual-accept] [--listen 127.0.0.1:8090]
```

| 参数 | 含义 |
|---|---|
| `--provider`/`--arbitrator`/`--bond`/`--deposit`/`--max-penalty`/`--*-blocks` | 新订单的条款模板（客户 = 本密钥，网关 = `--gateway`） |
| `--min-budget` | 新订单预算下限：预算 = max(本批剩余报价, 它)，余额留给后续批次复用 |
| `--max-batch-price` | **必填**。单个批次的花费上限；`metadata.max_price` 只能调低 |
| `--deliver-in` | 每个微批的交付截止 = 链尖 + 该块数。须 > 2K + 30 = 90，供应商才受防抢跑宽限期约束（低于时启动告警） |
| `--manual-accept` | 不自动签收：结果核对后停在 `review`，等 `accept`/`dispute` |

`<data>/client.redb` 存文件、批次与桥开过的订单；`<data>/evidence/<order>-<seq>.{batch,input,manifest,result,avail,receipt}` 是签名证据（与 `bombyx-gw customer` 同一格式），争议与链上交付要用，**不要删**。`<data>/api-keys` 每行 `<sha256> <创建时间> <标签>`，权限 0600，每个请求重读（运行中可增删）。

## 3. 鉴权与错误

请求头 `Authorization: Bearer <key>`。缺失或无效 → 401。错误体与 OpenAI 相同：`{"error":{"message","type","param":null,"code":null}}`；`no such …` → 404，幂等键被不同参数复用 → 409（§4.2），签收预览已变 → 409（§4 `accept`/`dispute`），其余校验失败 → 400。金额字段一律为 atom 的十进制字符串。

## 4. 端点

| 方法 | 路径 | 请求 → 响应 |
|---|---|---|
| GET | `/v1/models` | → `{object:"list", data:[{id: 模型名, object:"model", created:0, owned_by: 网关地址, bombyx: 网关 `/v1/info` 的模型项}]}` |
| GET | `/v1/models/{id}` | → 单个模型；`bombyx.available` 为 `true` 表示所配置的供应商在线且服务该模型 |
| POST | `/v1/files` | multipart：`purpose=batch`、`file` → File 对象（`status:"processed"`）。上限 128 MiB |
| GET | `/v1/files`、`/v1/files/{id}` | → File 列表 / 对象 |
| GET | `/v1/files/{id}/content` | → 文件字节（`application/octet-stream`） |
| POST | `/v1/quotes` | `{input_file_id}` → `{object:"quote", model, manifest, lines, micro_batches, input_tokens, max_output_tokens, max_price, unit:"atom"}`（不签名） |
| POST | `/v1/batches` | 可选请求头 `Idempotency-Key`；`{input_file_id, endpoint:"/v1/chat/completions", completion_window:"24h", metadata?}` → Batch 对象 |
| GET | `/v1/batches?limit=&after=` | → Batch 列表（新的在前，`limit` 1..=100，默认 20） |
| GET | `/v1/batches/{id}` | → Batch 对象 |
| POST | `/v1/batches/{id}/cancel` | 停止后续微批（进行中的微批等它了结）→ Batch |
| POST | `/v1/batches/{id}/accept` | 仅 `--manual-accept`：签收当前微批 → Batch。请求体**必填**客户所见预览 `{order, seq, receipt_cumulative, metered}`（取自 `review`，金额为原子单位十进制字符串；多余字段忽略，可原样回传 `review` 对象）。桥用同一函数重算，任一不同 → 409 `review changed: …`；登记签收与核对“仍处同一 `order`/`seq`/微批”在同一写事务内，驱动随后签的正是这份已存结果——所见即所签。缺字段或格式错 → 400 |
| POST | `/v1/batches/{id}/dispute` | 仅 `--manual-accept`：拒签当前微批并监视链上争议 → Batch。请求体与核对规则同 `accept`（必填所见预览，变了 → 409，缺字段 → 400）：拒签会让订单退役、可能动用争议押金，同样只针对客户看过的那个微批 |
| GET | `/v1/batches/{id}/review` | 只读的签收预览：仅 `bombyx.phase = "review"` 时，否则 400 `no result is awaiting review` → `{object:"batch.review", batch_id, order, seq, micro_batch, lines:{start,end}, request_counts, input_tokens, output_tokens, metered, authorized_price, receipt_cumulative, deliver_by, unit:"atom"}`。数字与 `accept` 签收时由同一函数对同一份已存结果计算：`receipt_cumulative` 即将签的收据累计额，`metered` 为本微批按量费用 |
| GET | `/v1/batches/{id}/review/content` | 待复核微批的结果 JSONL（即被计量的字节）；条件同上 |
| GET | `/v1/billing` | → 账单（§7） |
| POST | `/v1/orders/{order}/close` | 停用该订单，按最新回执发起关闭，挑战期结束后自动结算。未知订单 404，仍有批次在用 409 |

### 4.1 上传校验

接受 LF 或 CRLF，忽略空行，规范化为 LF 结尾的 JSONL。整文件检查：UTF-8、每行 JSON 对象、单行 ≤ 网关 `max_line_bytes`、`custom_id` **全文件**唯一、全文件同一 `body.model`。逐行的完整校验（字段白名单、token 上限等，`service-pricing.md` §3）在报价/建批时按微批进行。

### 4.1b 工具展开

工具型任务的数据由**桥在上传时**取回、钉住并写进消息。存下的文件（`/v1/files/{id}/content`）就是展开后的字节，报价、输入承诺、客户签名都针对它。所以网关、供应商与计价规则看到的只是标准行，不需要知道“工具”这个概念（`service-pricing.md` §3 的 `body` 键白名单本来就拒绝 `bombyx_tools`）。

**请求扩展。**行的 `body` 可以带 `bombyx_tools`：一个包含 1–8 个对象的数组，每个对象的键集合必须恰好如下：

| `tool` | 其余键 | 约束 |
|---|---|---|
| `"chain"` | `calls`：1–16 个 `{method, params}` | `method` 只能是只读方法 `getblockhash`、`getblock`、`getblockheader`、`gettx`、`getutxos`、`getaddresstxs`、`getorder`、`getordersof`、`getaccount`、`getreceipts`、`validateaddress`；`params` 为对象或数组，原样转给节点 |
| `"code"` | `repo`、`commit`、`paths`，可选 `diff_from` | `repo` 为 `https://` 开头的 URL，长度 ≤ 512，只含 `0x21..=0x7e`。`commit`/`diff_from` 为 40 或 64 位小写十六进制。`paths` 有 1–32 项，每项 1–512 个 `0x20..=0x7e` 字符，不含 `\`，不以 `/` 开头，没有空段、`.` 或 `..` 段 |

**取数与钉住。**

- `chain`：先 `getinfo` 取 `(height, tip)`，再依次调用 `calls`，然后再次 `getinfo`。两次 `tip` 不同就整组重取；连首次在内最多尝试 3 次，每次都遇到链尖变化则上传失败。节点报错时上传失败，错误不写进数据。依赖当前状态或交易池的结果，钉住的是“在该链尖看到的结果”；哪些结果日后可以重取见下文“复查”。
- `code`：在隔离的临时仓库里执行 `git fetch --depth=1 <repo> <commit>`，只允许 https 协议，不读用户或系统 git 配置，不弹交互提示，单次 120 秒超时。取回后核对对象 ID 等于 `commit`。不带 `diff_from` 时，逐个路径执行 `git show <commit>:<path>`。带 `diff_from` 时，再取 `diff_from`，执行 `git diff --no-color --no-ext-diff <diff_from> <commit> -- <paths…>`。内容必须是 UTF-8。

**渲染（规范格式，逐字节确定）。**每个工具对象渲染成一个块：

```text
[tool: chain @ height <H> block <tip 十六进制>]\n<J>     J = {"calls":[{"method":…,"params":…,"result":…},…]}
[tool: code @ <repo> <commit>]\n<J>                      J = {"files":[{"content":…,"path":…},…]}（按 paths 顺序）
[tool: code @ <repo> <diff_from>..<commit>]\n<J>         J = {"diff":"<git diff 输出>"}
```

`J` 是规范 JSON：UTF-8；对象键按字节序升序；没有空白；字符串只转义 `"`、`\` 与 0x00–0x1f（`\b \f \n \r \t` 用短形式，其余用 `\u00xx` 小写），其余字符原样输出；数只允许整数，结果里出现非整数数值时上传失败。

各块按数组顺序，以 `"\n\n"` 接到**最后一条 `role = "user"` 消息**的 `content` 后面，然后删除 `bombyx_tools`。没有 user 消息则失败。展开后的整行重新序列化为规范 JSON（同上），并按 §4.1 重新检查（单行上限针对展开后的字节）。不带 `bombyx_tools` 的行逐字节不变。

**复查。**任何一方拿到钉住值，都可以重取可复现的数据、按上面的规则重渲染，再与签名过的输入逐字节比对。`code` 数据凭 repo 与 commit 即可复现。`chain` 数据在钉住的链尖仍位于最佳链上时：`getblockhash`、`getblock`、`getblockheader`、`getreceipts`、`gettx`、`getaddresstxs` 在之后任何链尖都可复现，只需排除钉住高度以上的内容，并按该高度计算 `confirmations`；`validateaddress` 与链尖无关。`getaccount` 只返回当前状态，仅当节点链尖就是钉住的链尖时可复现。`getutxos`、`getorder`、`getordersof` 还取决于节点的交易池，即使在该链尖也未必能复现。规范向量为 `chain/crates/bombyx-client/tests/vectors/tools.json`（输入行 + 取回的原始结果 → 展开行）。

### 4.1c 选行汇总

模型数多行、求和不可靠。用 `bombyx_select` 时，模型只列出钉住数组中匹配的行，算术由桥完成。

**请求扩展。**带 `bombyx_tools` 的行可以再带 `bombyx_select`：对象，键恰为 `tool`、`call`、`path`，可选 `sum`、`pick`：

| 键 | 约束 |
|---|---|
| `tool` | `bombyx_tools` 中某个 `chain` 工具的下标 |
| `call` | 该工具内某个调用的下标 |
| `path` | 0–8 个字符串：从该调用的 `result` 走到数组 `A` 的对象键，`A` 含 0–1024 个对象 |
| `sum` | 1–8 个互不相同的字符串。每个键在 `A` 的每个元素中都是无符号整数，或无前导零的十进制数字串（RPC 结果中的金额是字符串），全体 `A` 的合计 ≤ 2⁶⁴−1 |
| `pick` | 1–8 个互不相同的字符串。每个键在 `A` 的每个元素中都存在 |

该行不得自带 `response_format`。以上检查针对取回的数据，不通过则上传失败。

**展开。**桥在工具块之后，向同一条 user 消息追加 `"\n\n"` 与下面一行，`<T>`、`<C>`、`<P>` 分别为 `tool`、`call` 与 `path` 的规范 JSON：

```text
[select: tool <T> call <C> path <P>] Answer {"rows":[...]} with the zero-based positions of the matching entries.
```

并设 `response_format` 为 `{"json_schema":{"name":"bombyx_select","schema":S,"strict":true},"type":"json_schema"}`，其中 `n = |A|`：

```text
S = {"additionalProperties":false,"properties":{"rows":{"items":{"maximum":max(n−1,0),"minimum":0,"type":"integer"},"maxItems":n,"type":"array"}},"required":["rows"],"type":"object"}
```

然后删除 `bombyx_select`。桥在本地保存 `sum`、`pick` 与 `A` 中这些字段。规范向量为 `chain/crates/bombyx-client/tests/vectors/select.json`。

**结果。**批次输出文件中，带选择的成功行增加顶层键 `bombyx_select`，值为 `{"count":k,"pick":{键:[值…]},"rows":R,"sum":{键:合计}}`，合计均为整数。`R` 为升序的所选下标，`pick` 按 `R` 的顺序列值。内容不是 `{"rows":[…]}`、或下标重复、或不小于 `n` 时，值为 `{"error":说明}`。计量、验收与 `/v1/batches/{id}/review/content` 使用交付的原字节。

### 4.2 建批

1. `endpoint` 必须为 `/v1/chat/completions`，`completion_window` 必须为 `24h`；`metadata` 为对象（值任意，`max_price` 为 BOMX 字符串时作本批上限，须 ≤ `--max-batch-price`；`plain_shares` 若给出须为 `"allow"` 或 `"forbid"`，否则 400。`"forbid"` 时本批每个微批上传都带 `plain_shares:"forbid"`，要求供应商挖矿时不把中奖 tile 的明文见证发给矿池（供应商自律执行）。缺省为允许）。
2. 按模型名找网关 manifest（按哈希核对字节）。按 `min(manifest.max_lines, 网关 max_lines)` 行与网关 `max_input_bytes` 字节贪心拆成微批，逐批报价；总报价 > 上限 → 400，**不签任何东西**。
3. 成功 → `status:"validating"`，由驱动线程接手。
4. **幂等键**防止重复建批与重复开单扣款。请求头 `Idempotency-Key` 为 1..=255 个可见 ASCII 字符，否则 400。键在本桥内永久有效（存于 `client.redb` 的 `idempotency` 表）。
   - 首次使用：查键、写批次、写键在同一写事务内完成，并发的同键请求只有一个建批。
   - 再次使用且参数相同（`input_file_id`、`endpoint`、`completion_window`、`metadata` 按 JSON 值比较，与键序无关；缺省 metadata 视为 `{}`）：返回**原批次的当前状态**，响应头 `Idempotent-Replayed: true`，不重新报价、不建批、不开单。
   - 再次使用但参数不同 → 409，不建批。
   - 不带该头的请求行为不变（每次建新批）。

### 4.3 Batch 对象

OpenAI 字段全部给出：`id, object:"batch", endpoint, errors, input_file_id, completion_window, status, output_file_id, error_file_id, created_at, in_progress_at, expires_at(= created_at + 86400), finalizing_at, completed_at, failed_at, expired_at(null), cancelling_at, cancelled_at, request_counts{total, completed, failed}, metadata`。扩展字段 `bombyx`：

| 字段 | 含义 |
|---|---|
| `phase` | 驱动阶段（§5） |
| `order` | 当前占用的订单（终态为 null） |
| `model`, `manifest` | 模型名与 manifest 哈希 |
| `max_price`, `quote`, `metered` | 上限、总报价、已签收的按量费用合计（atom） |
| `micro_batches` | `[{lines:[start,end), seq, quote, metered}]` |
| `last_error` | 最近一次可重试错误 |

`status` 只取 OpenAI 的值：`validating`（等订单）→ `in_progress` → `completed` / `failed` / `cancelling` → `cancelled`。争议不另设状态：`status:"failed"`，`errors.data[0].code = "disputed"`。其他失败码：`order_not_accepted`、`order_rejected`（供应商改了条款）、`order_not_opened`、`submit_failed`、`provider_timeout`。

`request_counts.completed`/`failed` 只数已签收的微批（与输出/错误文件一致）；待复核或被拒签的微批不计入。

输出：终态时把已完成微批的结果按顺序拼接，`error` 为 null 的行进 `output_file_id`，其余进 `error_file_id`（无行则为 null）；两者 `purpose:"batch_output"`。失败与取消的批次同样给出已完成部分。

## 5. 驱动状态机

驱动线程每 `--poll-ms`（默认 1000）推进每个未完结批次一步；状态持久化在库里，重启后续跑。

| 阶段 | 动作 | 下一阶段 |
|---|---|---|
| `pending` | 在桥开过、未退役、未被其他批次占用的订单中找一个：条款的供应商/仲裁方符合模板、网关可接下一批、`budget − 基数 ≥ 剩余报价`。找不到且没有别的批次在开单 → 按模板生成开单草案（`propose`） | `ready` / `proposed` |
| `proposed` | 网关上没有该提案则递交；供应商接受后，**托管输出（订单号、条款、金额）须与原草案完全相同**，再 `finish_open`（核对客户恰好付出预算）签名并广播。超 `--accept-timeout` 撤回 → failed | `opening` |
| `opening` | 托管出现在链上 → 可用；不在交易池则重交；超时 → 订单退役、failed | `ready` |
| `ready` | 按此顺序判断：全部微批完成 → completed（即使已请求取消）；有取消请求 → cancelled；否则继续 | `submitting` |
| `submitting` | 若网关的未了结批次正是本微批（与本地 `.input` 逐字节相同）则沿用其序号（上传后中断的恢复）；否则 `submit_batch`（价格必须等于建批时的报价）。连续失败超 600 秒 → failed | `submitted` |
| `submitted` | 网关有结果 → 取结果、核对 avail 签名与结果承诺、计量成功/失败行数；链尖越过 `deliver_by` 仍无结果 → 订单退役、failed（`provider_timeout`） | `review` |
| `review` | 自动模式立即按量签收；手动模式等 `accept`（签收）或 `dispute`（订单退役、登记争议监视、failed） | `ready` |

约束：每个订单同一时间只被一个批次占用；同一时间只有一个批次处于开单（`proposed`/`opening`），避免两份草案花同一笔币。

**争议监视**：被拒签的微批，若供应商在宽限期后凭 avail 交付上链（链上 `pending.seq` = 该序号且未争议），桥用本密钥签 `dispute` 授权、付押金，发起链上争议；链上已争议、订单关闭、或链尖越过 `deliver_by` 仍未交付时结束监视。

## 6. 已知限制（v1）

- 退役的订单（超时、争议）不会自动关闭；`POST /v1/orders/{order}/close` 按最新回执发起关闭，挑战期满后自动 finalize，期间 `closing` 为 true。超时退役后过期预授权不再计入 `authorized_unsettled`，未结算时 `refundable` = 整个预算，关闭后预算全数退回（订单动作无字节手续费，矿工只分新结算额的 2%）。
- 只复用桥自己开过的订单。
- 网关若返回签名不符的结果，该微批停在 `submitted` 并反复记 `last_error`（不签任何东西）；需要人工处理。
- `completion_window` 只表达 OpenAI 语义，链上截止由 `--deliver-in` 决定。

## 7. 账单

```json
{"object":"billing","unit":"atom","wallet":"…","settled":"…","authorized_unsettled":"…","refundable":"…",
 "orders":[{"order","open":true,"retired","budget","settled","authorized_unsettled","refundable","disputing","closing"}
          | {"order","open":false,"budget","settled","refunded","penalty_received","closed_height","closing_txid"}],
 "batches":[{"batch","status","quote","metered"}]}
```

每个订单：`settled` = 链上已结算；`committed` = 本密钥仍可能被结算的最高累计额 = max(已签收据累计额, 仍有效的预授权累计额（未签收，且链尖 ≤ `deliver_by` 或已上链未决）, settled)；`authorized_unsettled = committed − settled`；`refundable = budget − committed`。`wallet` = 客户地址的可花费余额。

已关闭的订单：节点只索引未花费输出，关单后链上查不到托管状态，最终金额取自浏览器索引（`bombyx-client serve --explorer <IP:PORT>`，明文 HTTP，只许回环或内网地址）的 `/api/order/{id}`。桥核对订单号一致、状态为 `closed`、客户为本桥地址后给出：`settled` = 最终结算额，`refunded = budget − settled`（关单时退回客户），`penalty_received` = 裁决从保证金扣给客户的累计额，`closed_height`/`closing_txid` = 关单交易。未配置 `--explorer` 时只有 `{order, open:false}`；浏览器不可达、尚未索引到关单或核对不符时另有 `history_error`，其余字段缺省。顶层合计只含未关闭订单。
