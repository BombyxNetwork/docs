# Models

Every model on Bombyx runs its linear-layer matrix multiplications in per-row symmetric **int7** (`[-63, 63]`), so every inference forward pass doubles as Proof-of-Useful-Work (PoUW) mining.

All official and multi-family calibrated weights are published as standard BF16 Hugging Face `safetensors` under [huggingface.co/BombyxNetwork](https://huggingface.co/BombyxNetwork), with SmoothQuant and QAT-LoRA deltas merged directly into standard `nn.Linear` and `RMSNorm` parameters (**zero runtime overhead**; drop-in compatible with `bombyx-worker`, `bombyx-cuda`, `bombyx-metal`, `vLLM`, and `transformers`).

## Official gateway models (live on Devnet)

The public Devnet gateway serves five official models (three chat tiers plus two 100%-minable retrieval models), all calibrated for Bombyx int7:

| Model | Calibrated weights (Hugging Face) | Base model | Role | Price per 1,000 tokens (in / out) |
|---|---|---|---|---|
| `qwen3.5-0.8b` | [BombyxNetwork/Qwen3.5-0.8B-bombyx](https://huggingface.co/BombyxNetwork/Qwen3.5-0.8B-bombyx) (`v2` · `214cd25f`, incl. mobile `.bxm`) | `Qwen/Qwen3.5-0.8B` | Phone tier: low-cost scoped tools (lookup, translation, extraction, offline mobile) | 0.001 / 0.004 BOMX |
| `qwen3.5-2b` | [BombyxNetwork/Qwen3.5-2B-bombyx](https://huggingface.co/BombyxNetwork/Qwen3.5-2B-bombyx) (`v2` · `7236eaa3`, 3M QAT KL `-45.46%`) | `Qwen/Qwen3.5-2B` | Default tier: general requests | 0.01 / 0.04 BOMX |
| `qwen3.5-4b` | [BombyxNetwork/Qwen3.5-4B-bombyx](https://huggingface.co/BombyxNetwork/Qwen3.5-4B-bombyx) (`v2` · `aac4e0c9`, SmoothQuant `+2.44 pp`) | `Qwen/Qwen3.5-4B` | High-memory tier: harder questions | 0.025 / 0.10 BOMX |
| `bge-m3` | [BombyxNetwork/BGE-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-M3-bombyx) (`v1` · `f1e67f32`, Cosine `0.9817`) | `BAAI/bge-m3` | Dense embedding (`/v1/embeddings`, 1024-dim normalized CLS, 144 minable layers) | 0.0005 BOMX / — |
| `bge-reranker-v2-m3` | [BombyxNetwork/BGE-Reranker-v2-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-Reranker-v2-M3-bombyx) (`v1` · `580a8224`, Pearson `0.9920`) | `BAAI/bge-reranker-v2-m3` | Cross-encoder reranking (`/v1/rerank`, sigmoid scores, 144 minable layers) | 0.0008 BOMX / — |

The [gateway catalog](https://gateway.devnet.bombyx.network/v1/info) lists each model's manifest with the exact revision, online providers, and prices.

## Multi-family Bombyx-int7 catalog (community providers & BYO mining)

Beyond Qwen3.5, Bombyx publishes SmoothQuant + 3M-token QAT-LoRA (rank 64) calibrated weights across **Mistral, Llama (DeepSeek-R1), Qwen2 (DeepSeek-R1 14B), and Microsoft Phi-4**. Community providers can advertise any of these models on the Devnet gateway, or run them privately with `bombyx-worker serve` to mine while serving their own workloads:

| Model (Hugging Face) | Family / License | Params / Size | PoUW-minable layers | Recommended VRAM | int7 calibration gain (vs. uncalibrated int7) |
|---|---|---:|---:|---:|---|
| [BombyxNetwork/Mistral-7B-v0.3-bombyx](https://huggingface.co/BombyxNetwork/Mistral-7B-v0.3-bombyx) (`v1` · `ad3024d1`) | Mistral / Apache-2.0 | 7.2B / 13.50 GiB | 224 (100%) | ≥ 24 GB | KL **`-75.40%`** (`0.1290 → 0.0317`), Top-1 `45.6% → 68.2%` |
| [BombyxNetwork/DeepSeek-R1-Llama-8B-bombyx](https://huggingface.co/BombyxNetwork/DeepSeek-R1-Llama-8B-bombyx) (`v1` · `d5a6f996`) | Llama 3 / MIT | 8.0B / 14.96 GiB | 224 (100%) | ≥ 24 GB | KL **`-58.86%`** (`0.1705 → 0.0701`), Top-1 `67.2% → 78.4%` |
| [BombyxNetwork/DeepSeek-R1-Qwen-14B-bombyx](https://huggingface.co/BombyxNetwork/DeepSeek-R1-Qwen-14B-bombyx) (`v1` · `fa787343`) | Qwen2 / MIT | 14.8B / 27.51 GiB | 336 (100%) | 48–80 GB | SmoothQuant KL **`-62.61%`** (`0.0792 → 0.0296`, Top-1 `71.2%`) + 3M QAT merged |
| [BombyxNetwork/Phi-4-14B-bombyx](https://huggingface.co/BombyxNetwork/Phi-4-14B-bombyx) (`v1` · `0f6a5179`) | Phi-4 / MIT | 14.7B / 27.31 GiB | 160 fused (100%) | 48–80 GB | KL **`-73.08%`** (`0.0984 → 0.0265`), Top-1 `59.4% → 68.3%` |

Every repository includes `SHA256SUMS.txt`, `smoothquant.scales.safetensors`, `smoothquant_report.json`, and `qat_report.json` for independent verification.

## Retrieval & reranking models (Embedding & Rerank — 144 PoUW-minable layers)

Embedding and reranking workloads run naturally in large prefill / batch shapes (`m ≥ 74`), producing valid PoUW shares immediately without waiting for decode batching. Both multilingual XLM-RoBERTa-large models (24 layers; all 144 encoder linear projections satisfy `k ∈ [1024, 65536]`, `k % 64 == 0`, `n ≥ 74`) are calibrated via rank-32 Bombyx int7 QAT-LoRA and merged back into standard BF16 `safetensors`:

| Model (Hugging Face) | Task / License | Params / Size | PoUW-minable layers | Recommended hardware | int7 calibration gain (reloaded held-out eval) |
|---|---|---:|---:|---:|---|
| [BombyxNetwork/BGE-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-M3-bombyx) (`v1` · `f1e67f32`) | Multilingual Embedding / MIT | 568M / 1.07 GiB | 144 (100% encoder) | CPU / any 4 GB+ GPU | Mean Cosine `0.9577 →` **`0.9817`**, MSE **`-56.8%`**, Top-1 retrieval match `85.4% → 91.7%` |
| [BombyxNetwork/BGE-Reranker-v2-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-Reranker-v2-M3-bombyx) (`v1` · `580a8224`) | Multilingual Reranker / MIT | 568M / 1.07 GiB | 144 (100% encoder) | CPU / any 4 GB+ GPU | Logit MAE `0.6712 →` **`0.4180`** (**`-37.7%`**), Pearson **`0.9920`**, Spearman **`0.9700`** |

Both repositories ship with `qat_report.json` and `SHA256SUMS.txt` (`BGE-M3-bombyx` also preserves upstream `colbert_linear.pt` and `sparse_linear.pt`) and work out-of-the-box with `bombyx-worker`, `vLLM`, `FlagEmbedding`, and `transformers`.

### Serving & BYO quickstart

- **Serve on the public gateway**: download any calibrated model directory and start `bombyx-gw provider work` as described in the [provider guide](ai-service-provider.md). Because the Devnet gateway runs with `--allow-provider-manifests`, community models automatically appear in the [Console](https://console.devnet.bombyx.network) and [AI Chat](https://chat.devnet.bombyx.network) with live latency and privacy badges.
- **Run a private OpenAI-compatible BYO mining server**:

```bash
huggingface-cli download BombyxNetwork/Mistral-7B-v0.3-bombyx --local-dir ./models/mistral-7b-v0.3
bombyx-worker serve --model ./models/mistral-7b-v0.3 \
  --pool pool.devnet.bombyx.network:18460 \
  --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d \
  --key ./miner.key
```

## Quality

Scores are percentages. "Served" is the int7 model the network runs; "bf16" is the original weights.

| Task | 0.8B bf16 | 0.8B served | 2B bf16 | 2B served | 4B bf16 | 4B served |
|---|---:|---:|---:|---:|---:|---:|
| General knowledge, [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0) (500 questions) | 40.8 | 43.2 | 57.0 | 55.2 | 75.6 | 71.8 |
| Grade-school math, [GSM8K](https://huggingface.co/datasets/openai/gsm8k) (300 questions) | 52.3 | 49.0 | 74.0 | 72.3 | 92.0 | 88.0 |
| Bombyx tasks, average (800 requests) | 5.5 | 6.6 | 41.2 | 33.7 | 38.5 | 35.5 |
| · Node query answers | 1.1 | 0.0 | 12.2 | 9.4 | 21.7 | 17.8 |
| · Transaction history totals | 0.0 | 0.0 | 0.6 | 1.1 | 3.9 | 14.4 |
| · Field extraction (F1) | 1.0 | 7.6 | 79.1 | 61.5 | 65.6 | 56.3 |
| · Code location | 20.0 | 18.9 | 72.8 | 62.8 | 62.8 | 53.3 |
| Valid JSON when asked for JSON | 97.5 | 95.3 | 95.0 | 91.3 | 83.8 | 83.5 |

`qwen3.5-0.8b` is intended for narrow, low-cost tool tasks such as lookup and translation rather than open-ended QA; on the broad Bombyx task prompts it frequently refuses with `unknown` (44–54% of items) while keeping high JSON validity.

Bombyx tasks are requests of the kinds customers send through the network: answering questions from node RPC output, totalling transaction history, extracting fields from text, and locating functions in source code. All runs use greedy decoding.

For counts and totals, add `bombyx_select` to the request: the model only picks rows and the bridge computes the totals. See [Get structured answers](ai-service-customer.md#get-structured-answers).

## Evaluation suite

Each manifest records the suite in `eval_suite_hash`:

```
sha256:6c1851d70334029f9e40d9f7283bfcf6251a2fd1f61f8618fc0b0f3c1e1346b7
```

It is the SHA-256 of the SHA-256 hex digests of the four suite files, concatenated in this order: the Bombyx task answers, the Bombyx task inputs, the GSM8K subset and the MMLU-Redux subset.
