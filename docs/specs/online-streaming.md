# Bombyx Online Streaming Inference & Scoped Session Keys (v1)

> Status: P2 Specification (2026-12-29). Zero consensus changes; builds directly on `OrderEscrow` micro-batch settlement ([docs/specs/gateway-api.md](gateway-api.md) and [docs/specs/client-bridge.md](client-bridge.md)).

## 1. Design Principles

1. **Zero Consensus Changes (Whole-Turn Settlement)**: Each online chat turn executes as a single-line micro-batch `(order_id, seq)` inside an active `OrderEscrow` order. Incremental tokens streamed to the customer are an ephemeral preview; metering, hash-commitment checks, and `OrderReceipt` signing happen over the canonical final `PUT /result` payload—preserving identical dispute & arbitration semantics.
2. **Sub-Second Follow-Up Turns via Order Reuse**: `bombyx-client` automatically reuses any non-retired, unleased active `OrderEscrow` with sufficient remaining budget (`Bridge::assign_order`), eliminating on-chain `OrderOpen` block waits after the initial order opens.
3. **Graceful Degradation**: Non-streaming providers (older workers, `dev-echo`, mobile providers) require zero changes; when `PUT /result` lands, the gateway marks the stream done and `bombyx-client` emits the final text cleanly in OpenAI SSE format.

---

## 2. Gateway Live Chunk Relay (`bombyx-gateway`)

The gateway holds an in-memory bounded `StreamHub` (not persisted to `redb`):
- Capacity: at most **1,024** active `(order_id, seq)` streams (oldest completed/expired entries evicted on insert).
- Per-stream bounds: at most **256 KiB** cumulative buffered delta bytes and **4,096** chunks; TTL **600 s** after last activity.
- Per-chunk limit: `delta` UTF-8 string **≤ 16 KiB**.

### 2.1 `POST /v1/orders/{oid}/batches/{seq}/chunks` (Provider Push)
- **Auth**: Existing ML-DSA signed request over `bombyx-channel`; caller MUST equal `order.terms.provider` (else `403`).
- **Preconditions**: Batch `(oid, seq)` must exist and must not yet have a `result_commitment` (`409` if already finalized, `404` if unknown).
- **Request JSON**:
  ```json
  { "delta": "Hello", "custom_id": "chat-1", "done": false }
  ```
  `custom_id` (optional, ≤ 128 B) and `done` (optional bool, default `false`).
- **Response (`200 OK`)**:
  ```json
  { "ok": true, "idx": 0 }
  ```
- Pushing a chunk immediately wakes all waiting `GET .../chunks` long-pollers via `tokio::sync::Notify`.

### 2.2 `GET /v1/orders/{oid}/batches/{seq}/chunks?after=<u64>&wait_ms=<u64>` (Customer Long-Poll)
- **Auth**: Caller MUST equal `order.terms.customer` (else `403`).
- **Query**:
  - `after` (default `0`): return chunks with `idx >= after`.
  - `wait_ms` (default `5000`, clamped to `0..=15000`): maximum wait before returning an empty poll if no new chunk arrives and stream is not closed.
- **Immediate Wakeup**: Returns immediately when (a) at least one chunk with `idx >= after` exists, (b) `done == true`, or (c) `PUT /result` has finalized the batch (`result_ready == true`).
- **Response (`200 OK`)**:
  ```json
  {
    "chunks": [
      { "idx": 0, "delta": "Hello", "custom_id": "chat-1" }
    ],
    "next": 1,
    "done": false,
    "result_ready": false
  }
  ```

### 2.3 Automatic Finalization
When `PUT /v1/orders/{oid}/batches/{seq}/result` succeeds, the gateway calls `streams.mark_result_ready(oid, seq)`, immediately waking any waiting customer with `result_ready: true, done: true`.

---

## 3. Provider Worker Streaming Protocol (`bombyx-gw provider work` + `bombyx-worker`)

- `bombyx-gw provider work` creates a per-task temporary stream file and exports its path in `BOMBYX_STREAM_FILE` when spawning `--cmd`.
- A lightweight background tailer thread reads newline-delimited JSON objects `{"custom_id":"...","delta":"..."}\n` appended by the worker, coalesces bursts every `~40 ms` (or at 1 KiB), and pushes them to `POST /v1/orders/{oid}/batches/{seq}/chunks` (best-effort: transient chunk-push errors never abort canonical inference or `PUT /result`).
- `bombyx-worker` (`decode.py` / `cli.py`):
  - Passes an `on_delta(req_idx, text)` callback into `generate()`.
  - Buffers trailing Unicode replacement characters (`\ufffd`) and potential partial `stop` sequence prefixes before flushing deltas, guaranteeing valid UTF-8 and zero leaked stop tokens.
  - Only emits deltas when `BOMBYX_STREAM_FILE` is set; stdout remains strictly the canonical OpenAI Batch JSONL output.

---

## 4. Client Bridge OpenAI Chat Completions (`POST /v1/chat/completions`)

Served on `bombyx-client` alongside existing Batch APIs with the same loopback/origin/Bearer-key protections.

### 4.1 Request
Standard OpenAI Chat Completions JSON body:
```json
{
  "model": "qwen3.5-2b",
  "messages": [{ "role": "user", "content": "Hello" }],
  "max_tokens": 256,
  "temperature": 0,
  "top_p": 1,
  "seed": 1,
  "stop": [],
  "stream": true,
  "bombyx": {
    "plain_shares": "allow",
    "max_price": "0.05",
    "timeout_secs": 180
  }
}
```
- `max_completion_tokens` is accepted as an alias for `max_tokens`.
- `bombyx.timeout_secs` defaults to `180` (clamped `5..=600`).
- `bombyx.plain_shares` (`"allow"` | `"forbid"`) is forwarded into batch metadata and enforced end-to-end.

### 4.2 Non-Streaming (`stream: false`, default)
Returns `200 OK` `application/json` in standard OpenAI `chat.completion` shape:
```json
{
  "id": "chatcmpl-<batch_id>",
  "object": "chat.completion",
  "created": 1735450000,
  "model": "qwen3.5-2b",
  "choices": [
    {
      "index": 0,
      "message": { "role": "assistant", "content": "..." },
      "finish_reason": "stop"
    }
  ],
  "usage": { "prompt_tokens": 12, "completion_tokens": 24, "total_tokens": 36 },
  "bombyx": { "batch_id": "batch_...", "order": "<hex>", "seq": 1, "metered_atoms": "12345" }
}
```

### 4.3 Streaming (`stream: true`)
Returns `200 OK` `text/event-stream` (`Cache-Control: no-cache`, `X-Accel-Buffering: no`):
1. Immediately emits an initial role chunk (`delta: {"role":"assistant","content":""}`).
2. Drives the underlying batch (`tick()`) until `Phase::Submitted { order, seq }`, then polls gateway `GET /v1/orders/{oid}/batches/{seq}/chunks?after=<idx>&wait_ms=2000`, emitting each live delta as:
   ```text
   data: {"id":"chatcmpl-...","object":"chat.completion.chunk","created":...,"model":"...","choices":[{"index":0,"delta":{"content":"Hello"},"finish_reason":null}]}

   ```
3. Once `result_ready` is observed (or batch reaches `completed`), completes receipt verification & signing (`tick()`), emits any unsent suffix of the canonical text (handling non-streaming workers seamlessly), emits the final chunk with `finish_reason`, `usage`, and `bombyx` metadata, and terminates with:
   ```text
   data: [DONE]

   ```

---

## 5. Scoped Session Keys (`bombyx-client keys`)

To let frontends (`chat.devnet.bombyx.network`), IDE extensions, or AI agents spend user BOMX safely without exposing an unlimited bridge key:

- `bombyx-client keys create <label> [--expires-in <secs>] [--max-spend <BOMX>] [--model <name>...]`
- Stored backward-compatibly in `<data>/api-keys` (permissions `0600`, SHA-256 hashed tokens only; existing 3-column lines remain unrestricted master keys).
- Enforcement on every request:
  - **Expiry**: rejected with `401` once `now >= expires_at`.
  - **Model allowlist**: if non-empty, `POST /v1/chat/completions` and `POST /v1/batches` for unlisted models return `403`.
  - **Cumulative spend cap (`max_spend`)**: tracked atomically in `<data>/api-key-spend.json` (keyed by key hash); before accepting a batch or chat completion with quoted cost `Q`, the bridge checks `spent + Q <= max_spend` (else `403`), and records the reserved/metered spend.
