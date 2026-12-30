# Bombyx Retrieval Services: Batch & Online Embeddings and Rerank (v1)

> Status: P2 Specification (2026-12-29). Zero consensus changes; reuses `OrderEscrow` micro-batch settlement ([docs/specs/service-pricing.md](service-pricing.md)).

## 1. Motivation

Pure-prefill workloads (`Embedding` and `Rerank`) avoid single-token decode loops, keeping **96%–98%** of backbone matrix multiplications in PoUW-minable shapes (`m ≥ 74`, `n ≥ 74`, `k ∈ [1024, 65536]`, `k % 64 == 0`). They settle identically to chat batches via `OrderEscrow`, `input_commitment`, `result_commitment`, and integer-metered cumulative receipts.

---

## 2. Canonical Manifests

Both manifests follow the same canonical JSON rule as chat manifests: alphabetically sorted keys, no whitespace, no trailing newline.

### 2.1 Embedding Manifest (`kind: "embedding"`)

Keys (15, sorted):
- `dimensions`: integer `1..=16384`
- `encoding_format`: `"float"` or `"int8"`
- `eval_suite_hash`: `algorithm:hex`
- `kernel_profile`: printable ASCII `1..=128`
- `kind`: `"embedding"`
- `max_input_tokens`: integer `1..=1048576` (per input text)
- `max_lines`: integer `1..=1048576`
- `model_weights_hash`: `algorithm:hex`
- `name`: `[a-z0-9._-]{1,64}`
- `normalize`: boolean (when `true` and `encoding_format == "float"`, unit L2 norm `||v||_2^2 ∈ [0.96, 1.04]`)
- `pooling`: `"mean"`, `"cls"`, or `"last"`
- `price_in_per_1k`: integer `1..=9007199254740991` (atoms per 1,000 input tokens)
- `quantization`: printable ASCII `1..=128`
- `runtime`: printable ASCII `1..=128`
- `tokenizer_sha256`: 64 lowercase hex digits

### 2.2 Rerank Manifest (`kind: "rerank"`)

Keys (13, sorted):
- `eval_suite_hash`: `algorithm:hex`
- `kernel_profile`: printable ASCII `1..=128`
- `kind`: `"rerank"`
- `max_documents`: integer `1..=1024`
- `max_input_tokens`: integer `1..=1048576` (per `(query, document)` pair)
- `max_lines`: integer `1..=1048576`
- `model_weights_hash`: `algorithm:hex`
- `name`: `[a-z0-9._-]{1,64}`
- `price_in_per_1k`: integer `1..=9007199254740991` (atoms per 1,000 input tokens across all candidate pairs)
- `quantization`: printable ASCII `1..=128`
- `runtime`: printable ASCII `1..=128`
- `scoring`: `"logits"` or `"sigmoid"`
- `tokenizer_sha256`: 64 lowercase hex digits

Community providers may register `embedding` and `rerank` manifests via `POST /v1/provider/manifests` under the same anti-spoofing rules as chat models: reusing an official model `name` requires identical weights, tokenizer, quantization, kernel profile, evaluation suite, and output parameters (`dimensions`/`pooling`/`normalize`/`encoding_format` or `scoring`), allowing only price and batch limit customization.

---

## 3. Input, Output, Metering & Verification

### 3.1 Embeddings (`POST /v1/embeddings`)

Batch JSONL input line:
```json
{"custom_id":"e1","method":"POST","url":"/v1/embeddings","body":{"model":"bmx-embed-1","input":["first text","second text"]}}
```
- `body.input` may be a single string or an array of `1..=128` strings.
- Optional `body.encoding_format` must match `manifest.encoding_format` if provided.
- **Integer metering**: each input text `s` counts `max(1, tokenizer_len(s))` tokens (checked `<= manifest.max_input_tokens`). Line cost is `ceil(sum(input_tokens_of_succeeded_lines) * price_in_per_1k / 1000)` in atoms. Failed lines cost `0`.

Batch JSONL output line:
```json
{"id":"batch_req_e1","custom_id":"e1","response":{"status_code":200,"body":{"object":"list","model":"bmx-embed-1","data":[{"object":"embedding","index":0,"embedding":[0.6,0.8]},{"object":"embedding","index":1,"embedding":[1.0,0.0]}],"usage":{"prompt_tokens":4,"total_tokens":4}}},"error":null}
```
- **Gateway verification**:
  - `body.data` length equals the number of inputs on that line; each `data[j].index == j`.
  - Each `data[j].embedding` array has exact length `manifest.dimensions`.
  - For `encoding_format == "float"`: every element is a finite number; if `manifest.normalize == true`, `sum(x^2)` lies in `[0.96, 1.04]`.
  - For `encoding_format == "int8"`: every element is an integer in `-127..=127`.

### 3.2 Rerank (`POST /v1/rerank`)

Batch JSONL input line:
```json
{"custom_id":"r1","method":"POST","url":"/v1/rerank","body":{"model":"bmx-rerank-1","query":"post-quantum pow","documents":["doc 0","doc 1"],"top_n":2}}
```
- `body.query` is a string; `body.documents` is a non-empty array of `1..=manifest.max_documents` strings.
- Optional `body.top_n` is an integer in `1..=documents.len()` (defaults to `documents.len()`).
- **Integer metering**: every candidate pair `(query, doc_j)` counts `tokens(query) + tokens(doc_j) + 5` (checked `<= manifest.max_input_tokens`), summed over all `documents` (not only `top_n`). Line cost is `ceil(sum(input_tokens_of_succeeded_lines) * price_in_per_1k / 1000)` in atoms. Failed lines cost `0`.

Batch JSONL output line:
```json
{"id":"batch_req_r1","custom_id":"r1","response":{"status_code":200,"body":{"object":"list","model":"bmx-rerank-1","results":[{"index":1,"relevance_score":0.92},{"index":0,"relevance_score":0.14}],"usage":{"total_tokens":18}}},"error":null}
```
- **Gateway verification**:
  - `body.results` length equals `top_n` (or `documents.len()` if omitted).
  - Every `index` is unique and in `0..documents.len()`.
  - Every `relevance_score` is finite (and in `[0.0, 1.0]` when `scoring == "sigmoid"`).
  - Results are sorted by `relevance_score` descending, with ties broken by `index` ascending.

---

## 4. Direct Online Endpoints (`bombyx-client`)

In addition to `POST /v1/batches` with `endpoint: "/v1/embeddings"` or `"/v1/rerank"`, `bombyx-client` exposes synchronous OpenAI-compatible `POST /v1/embeddings` and `POST /v1/rerank`. Each call wraps the request as a single-line micro-batch on a reused active `OrderEscrow` order (supporting `bombyx: { plain_shares, max_price, timeout_secs }`) and enforces scoped session key model allowlists and cumulative spend caps.
