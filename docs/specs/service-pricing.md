# AI 服务 manifest 与计价 v1

不进共识，但客户、供应商、网关、仲裁方必须逐字节、逐 atom 一致；规范向量见 §6。

## 1. 设计依据

- 链上预授权只有一个固定 `price`。v0 的做法：**预授权 = 报价**（输出全按上限计），**收据 = 按实际用量计**（≤ 报价）。客户签按量收据后，该批序号被消耗，供应商不能再按全额上链交付；下一批的基数 = 本批基数 + `metered`，而不是本批基数 + `price`；链上 Checkpoint 与“交付附带收据”的规则不变。
- 价格写在 manifest 里。manifest 哈希已进输入承诺、由客户签名，所以“按什么价算”对仲裁方可证。改价 = 发布新 manifest。
- 防抢跑：供应商若在客户签收前就拿 avail 上链交付，可按全额结算。网关在宽限期内不向供应商发 avail：`avail_after = h_r + min(30, (deliver_by − h_r) ⊖ 2K)`，客户签收后则永不发。

## 2. manifest

manifest 是一个 JSON 对象，**字节必须是规范形式**：键按字节序升序、无空白、末尾无换行；字符串只含 `0x20..=0x7e` 且不含 `"` 与 `\`；整数为不带符号、无前导零的十进制。解析后重新序列化必须与原字节完全相同，否则拒绝。键集合必须恰好如下：

| 键 | 类型 | 约束 |
|---|---|---|
| `decoding` | 字符串 | 1–128 字符，解码配置说明 |
| `eval_suite_hash` | 哈希串 | 质量评测集哈希 |
| `kernel_profile` | 字符串 | 1–128 字符 |
| `max_input_tokens` | 整数 | 单行输入 token 上限，1..=1 048 576 |
| `max_lines` | 整数 | 单批行数上限，1..=1 048 576（网关另有硬上限，取较小者） |
| `max_output_tokens` | 整数 | 单行输出 token 上限，1..=1 048 576 |
| `model_weights_hash` | 哈希串 | 权重哈希 |
| `name` | 字符串 | `[a-z0-9._-]{1,64}`；即请求行 `body.model` |
| `price_in_per_1k` | 整数 | 每 1000 输入 token 的价格（atom），0..=2^53−1 |
| `price_out_per_1k` | 整数 | 每 1000 输出 token 的价格（atom），0..=2^53−1 |
| `quantization` | 字符串 | 1–128 字符 |
| `runtime` | 字符串 | 1–128 字符，运行时与版本 |
| `tokenizer_sha256` | 字符串 | 64 位小写十六进制，`tokenizer.json` 文件字节的 SHA-256 |

哈希串 = `算法:十六进制`，算法 `[a-z0-9]{1,16}`，十六进制 32–128 位小写。`price_in_per_1k` 与 `price_out_per_1k` 不能同时为 0。

`manifest_hash = H(MODEL_MANIFEST, manifest 字节)`（不变）。

## 3. 输入行（OpenAI Batch 格式子集）

输入为 JSONL（非空、以 `\n` 结尾、每行一个 JSON 对象；网关字节与行数上限另计）。每行：

```json
{"custom_id":"r1","method":"POST","url":"/v1/chat/completions","body":{"model":"<name>","messages":[{"role":"user","content":"..."}],"max_tokens":256}}
```

- 顶层键恰为 `custom_id`、`method`、`url`、`body`。`custom_id`：1–64 字符、`0x20..=0x7e`，批内唯一。`method` = `"POST"`，`url` = `"/v1/chat/completions"`。
- 工具调用不在这里体现：客户桥在上传时把 `bombyx_tools` 展开进消息并删去该键（`client-api.md` §4.1b），这里看到的、计价与输入承诺针对的都是展开后的行。
- `body` 允许的键：`model`（必填，= manifest `name`）、`messages`（必填）、`max_tokens` 或 `max_completion_tokens`（二选一，可缺省）、`temperature`（0..=2）、`top_p`（(0, 1]）、`seed`（整数）、`stop`（字符串或 ≤ 4 个字符串的数组）、`response_format`。其他键一律拒绝。
- `response_format` 为 `{"type":"text"}`、`{"type":"json_object"}` 或 `{"type":"json_schema","json_schema":S}`。`S` 含 `name`（1–64 个 `[A-Za-z0-9_-]` 字符）与 `schema`（对象），可选 `description`（字符串）与 `strict`（布尔），不得有其他键。`schema` 去空白序列化后 ≤ 8192 字节。供应商约束解码：`json_object` 输出一个 JSON 对象，`json_schema` 输出满足 `schema` 的 JSON 值。供应商运行时无法编译的 schema 只让该行失败，错误码 `invalid_response_format`。计价不受影响。
- `messages`：1–256 个对象，键恰为 `role`、`content`；`role` ∈ `system`/`user`/`assistant`；`content` 为字符串。
- 行的输出上限 `max_out` = `max_tokens`（或 `max_completion_tokens`），缺省取 manifest `max_output_tokens`；须在 1..=`max_output_tokens`。
- 行的输入 token 数 `in` 须 ≤ `max_input_tokens`。

## 4. 结果行

结果为 JSONL，行数与输入相同，第 i 行的 `custom_id` 必须等于输入第 i 行。每行顶层键恰为 `id`（字符串）、`custom_id`、`response`、`error`，且 `response` 与 `error` 恰有一个为 `null`：

- 成功：`response` = `{"status_code":200,"body":{...}}`（可另有 `request_id` 字符串）；`body.choices` 是恰含 1 个元素的数组，元素的 `message.content` 为字符串。`body` 与 `choices[0]` 的其他键不检查（如 `usage`、`finish_reason`）。
- 失败，两种形式之一：`response` 为 `null` 且 `error` = `{"code":字符串,"message":字符串}`；或 `error` 为 `null` 且 `response.status_code` 为 200 以外的整数。后一种形式中 `body` 可省略，也不检查。

## 5. 计量

token 数 = 用 manifest 指定的 `tokenizer.json` 对字符串编码（不加特殊 token）后的长度，记 `tok(s)`。

```text
in(行)   = Σ_消息 (tok(content) + 5) + 3          # 近似对话模板开销：计费定义，不是模型实际提示长度
out(行)  = min(tok(结果 content), max_out(行))     # 仅成功行
报价     max_price = ceil( Σ_全部行 (in·p_in + max_out·p_out) / 1000 )
结算     metered   = ceil( Σ_成功行 (in·p_in + out·p_out)    / 1000 )
```

- 运算为无符号整数，中间量 u128，结果不得超过金额上限 10¹⁷ atom（1,000,000,000 BOMX），否则计算失败；不允许浮点。失败行（`error` 非空或状态码 ≠ 200）不计费。
- 恒有 `metered ≤ max_price`。`metered` 可为 0（全部失败）。
- 预授权的 `price` 必须恰等于 `max_price`；客户收据的累计额必须恰等于 `该批基数 + metered`，其中该批基数 = `cumulative − price`。

## 6. 规范向量

`chain/crates/bombyx-gateway/tests/vectors/pricing.json`：manifest 字节与哈希、若干输入/结果对的逐行 `in`/`out`、`max_price`、`metered`。tokenizer 为 Qwen3 `tokenizer.json`（SHA-256 `aeb13307…dae4`）。

## 7. 第三方供应商目录与自报价（P2）

网关目录分两层，均不改变 manifest 规范与计量公式：

- `official`：网关启动时经 `--manifest` / `--tokenizer` 载入的模型。
- `community`：网关启用 `--allow-provider-manifests` 后，供应商经加密签名接口 `POST /v1/provider/manifests` 注册的对话模型 manifest（不支持注册工具模型）。

请求体为 JSON：`{"manifest":"<规范 JSON 字符串>","tokenizer":"<可选 tokenizer.json 文本>"}`。准入规则：

1. `manifest` 须通过 §2 全部规范检查；`tokenizer` 省略时，网关须已有相同 `tokenizer_sha256` 的已注册分词器，否则拒绝。上传的 `tokenizer` 不得超过 16 MiB，且 SHA-256 与可解析性须匹配。
2. 防冒名：若 `name` 与网关任一 `official` 对话模型重名，则 `model_weights_hash`、`tokenizer_sha256`、`quantization`、`kernel_profile`、`decoding`、`eval_suite_hash` 必须与该官方模型逐字一致（允许自定义 `price_in_per_1k`、`price_out_per_1k` 及行数/token 上限）。自定义模型须使用未与官方重名的 `name`。
3. 防 DoS 限额：单网关最多收录 256 个 `community` manifest，单个供应商地址最多注册 8 个；同一供应商重复提交同一 manifest 幂等返回成功。注册记录持久化于网关本地数据库。
4. 发现与选择：`GET /v1/info` 的 `models[]` 每项增加 `tier`（`"official"` 或 `"community"`），`community` 项附带注册者地址 `owner`；同时附带实时在线统计 `online_providers`（在线服务该 manifest 的供应商数量）、`supports_forbid_plain`（是否存在支持 `plain_shares=forbid` 的在线供应商）与 `min_median_latency_secs`（在线供应商中最小交付中位延迟秒数，无样本时为 `null`）。客户桥（`bombyx-client`）在为请求中的 `body.model` 选定 manifest 时，若配置的供应商在线并声明服务该名称对应的某个 manifest，优先选用该供应商的 manifest，使自报价与自定义模型对 OpenAI Batch 客户端完全透明。
5. 供应商隐私能力与历史表现：`POST /v1/provider/heartbeat` 支持可选布尔字段 `supports_forbid_plain`（默认 `true`）；当在线供应商上报 `false` 时，网关拒绝发往该供应商的 `plain_shares="forbid"` 批次。`GET /v1/providers` 为每位在线供应商返回 `supports_forbid_plain` 与整数化历史指标 `metrics`（`batches_accepted`、`batches_delivered`、`batches_receipted`、`batches_disputed`、`success_rate_bps` 万分比、`median_latency_secs`、`p95_latency_secs`，无浮点和无样本时为 `null`）。
