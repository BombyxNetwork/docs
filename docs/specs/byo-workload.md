# BYO Workload Specification (`bombyx-worker` Plugin & Self-Hosted Server)

> Status: Implemented (P2 Workstream 4). Zero consensus changes; reuses standard PoUW block/share submission (`bombyx_native.Miner`).

## 1. Purpose

BYO Workload (Bring Your Own Workload) lets enterprises, AI apps, and GPU clusters mine Bombyx PoUW blocks or pool shares **using their own private inference traffic**, without joining the public gateway order market.

- **No gateway, no on-chain escrow**: requests never leave the operator's network.
- **Privacy by default**: `plain_shares` defaults to `False` (local ZK proof generation), so activations and prompts never leave the host. Operators running on non-sensitive traffic may opt into `--plain-shares` for pool-delegated proving.
- **Zero model weight format changes**: wraps standard HuggingFace/PyTorch `nn.Linear` and vLLM parallel linear layers (`QKVParallelLinear`, `MergedColumnParallelLinear`, `ColumnParallelLinear`, `RowParallelLinear`) in-place with Bombyx symmetric row-wise int7 (`[-63, 63]`).

## 2. Python Embedding API (`bombyx_worker.byo`)

```python
from bombyx_worker.byo import BombyxMiner, enable_pouw_mining

with BombyxMiner(pool="pool.example:18460", key="miner.key", worker="gpu-0") as miner:
    miner.patch(model, layout="auto")
    # Run your own PyTorch / HuggingFace / vLLM inference traffic
    print(miner.stats())
```

### Key Interfaces

1. **`BombyxMiner`**:
   - Accepts `backend="mining" | "plain" | "reference"`, solo (`rpc`, `payee`, `rpc_cookie` / `rpc_user` / `rpc_password_file`) or pool (`pool`, `pool_id`, `key`, `worker`, `plain_shares=False`), `refresh_ms`, `prove_threads`, `proof_wait_s`.
   - `patch(model, layout="auto", vllm=False) -> list[str]`: replaces eligible linear layers in-place and logs every int7 GEMM into a shared thread-safe `GemmLog`.
   - `phase(name)` context manager: tags GEMMs as `"prefill"` or `"decode"` for economy telemetry.
   - `stats() -> dict`: returns live `patched_layers`, `int7_gemms`, `minable_gemms`, `int7_macs`, `minable_macs`, `minable_mac_ratio`, `prefill_macs`, `decode_macs`, `prefill_minable_ratio`, `decode_minable_ratio`, and (when `backend="mining"`) `bombyx_native.Miner.stats()`.
   - `drain(timeout_s=None) -> bool` / `close()`: drains pending proof jobs cleanly on shutdown.
2. **`enable_pouw_mining(model, **kwargs) -> BombyxMiner`**: one-line helper that constructs a `BombyxMiner`, patches `model`, and returns the active miner handle.
3. **`patch_vllm_model(model, backend, layout="auto", log=None) -> list[str]`**:
   - Detects both standard `nn.Linear` layers matching `LINEAR_RE` and vLLM-style parallel linear modules exposing `weight` (2D `[out, in]`) and optional `bias` / `quant_method` (unquantized TP=1 weights, e.g., `QKVParallelLinear`, `MergedColumnParallelLinear`, `ColumnParallelLinear`, `RowParallelLinear`).
   - Preserves vLLM's `(output, bias)` tuple return convention when a wrapped module returns a 2-tuple.

## 3. Self-Hosted OpenAI-Compatible Server (`bombyx-worker serve`)

```bash
bombyx-worker serve \
  --model /models/qwen3.5-2b \
  --kind chat \
  --pool pool.devnet.bombyx.network:18460 \
  --key ./miner.key \
  --worker byo-node-1 \
  --host 127.0.0.1 --port 8000 \
  --api-key-file ./internal.key
```

### Endpoints

| Method & Path | Purpose |
|---|---|
| `GET /health` | Liveness check (`{"status":"ok","kind":...,"model":...}`) |
| `GET /v1/models` | OpenAI model list containing the loaded model |
| `GET /v1/mining/stats` | Live PoUW mining & GEMM economy metrics (`BombyxMiner.stats()`) |
| `POST /v1/chat/completions` | Standard OpenAI chat completions (`stream: false` JSON and `stream: true` SSE `text/event-stream`) |
| `POST /v1/embeddings` | Standard OpenAI embeddings (`float` / `int8`, `mean` / `cls` / `last` pooling, optional `dimensions` and L2 normalization; 96%–98% minable) |
| `POST /v1/rerank` | Standard rerank (`query`, `documents`, `top_n`, `return_documents`, `logits` / `sigmoid`; 96%–98% minable) |

### Dynamic Decode Batching (`B ≥ 74`) & Security Limits

- `--batch-window-ms` (default `20`) and `--max-batch-size` (default `128`): concurrent `/v1/chat/completions` calls (both JSON and SSE streaming with per-request delta fan-out) are coalesced into a single padded decode batch; at `B >= 74`, decode GEMMs reach the PoUW minable threshold (`minable_decode_batches` reported on `GET /v1/mining/stats`).
- Optional `--api-key` or `--api-key-file`: when set, every `/v1/*` endpoint requires `Authorization: Bearer <key>` (constant-time compare); `/health` remains open for probes.
- Default bind is loopback (`127.0.0.1:8000`). Request body is capped (`--max-body-bytes`, default `16 MiB`).
- `--plain-shares` is **off** by default; enabling it without `--pool` is rejected at startup.
- Supported model families: Qwen 2.5 / Qwen 3.5, Llama 3 / 3.1 / 3.3, Mistral / Ministral / Nemo, Gemma 2 / 3 (`language_model.layers`), DeepSeek-R1-Distill, Phi-3 / Phi-4 (fused `qkv_proj` / `gate_up_proj`), and BGE / Qwen3 retrieval models.
