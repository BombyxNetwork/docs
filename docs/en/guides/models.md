# Official models

The public network defines three official models. Providers run them with int7 weights, so the matrix multiplications of every prompt are also mining work.

| Model | Weights | Role | Price per 1,000 tokens (in / out) |
|---|---|---|---|
| `qwen3.5-0.8b` | [Qwen/Qwen3.5-0.8B](https://huggingface.co/Qwen/Qwen3.5-0.8B) at `2fc06364` | Phone tier: low-cost scoped tools (lookup, translation, extraction) | 0.001 / 0.004 BOMX |
| `qwen3.5-2b` | [Qwen/Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B) at `15852e8c` | Default tier: general requests | 0.01 / 0.04 BOMX |
| `qwen3.5-4b` | [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) at `851bf6e8` | High-memory tier: harder questions | 0.025 / 0.10 BOMX |

The [gateway catalog](https://gateway.devnet.bombyx.network/v1/info) lists each model's manifest with the exact revision and prices.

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
