# Official models

The public network serves two official models. Providers run them with int7 weights, so the matrix multiplications of every prompt are also mining work.

| Model | Weights | Price per 1,000 tokens (in / out) |
|---|---|---|
| `qwen3.5-2b` | [Qwen/Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B) at `15852e8c` | 0.01 / 0.04 BOMX |
| `qwen3.5-4b` | [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B) at `851bf6e8` | 0.025 / 0.10 BOMX |

The [gateway catalog](https://gateway.devnet.bombyx.network/v1/info) lists each model's manifest with the exact revision and prices.

## Quality

Scores are percentages. "Served" is the int7 model the network runs; "bf16" is the original weights.

| Task | 2B bf16 | 2B served | 4B bf16 | 4B served |
|---|---:|---:|---:|---:|
| General knowledge, [MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0) (500 questions) | 57.0 | 55.2 | 75.6 | 71.8 |
| Grade-school math, [GSM8K](https://huggingface.co/datasets/openai/gsm8k) (300 questions) | 74.0 | 72.3 | 92.0 | 88.0 |
| Bombyx tasks, average (800 requests) | 41.2 | 33.7 | 38.5 | 35.5 |
| · Node query answers | 12.2 | 9.4 | 21.7 | 17.8 |
| · Transaction history totals | 0.6 | 1.1 | 3.9 | 14.4 |
| · Field extraction (F1) | 79.1 | 61.5 | 65.6 | 56.3 |
| · Code location | 72.8 | 62.8 | 62.8 | 53.3 |
| Valid JSON when asked for JSON | 95.0 | 91.3 | 83.8 | 83.5 |

Bombyx tasks are requests of the kinds customers send through the network: answering questions from node RPC output, totalling transaction history, extracting fields from text, and locating functions in source code. All runs use greedy decoding.

For counts and totals, add `bombyx_select` to the request: the model only picks rows and the bridge computes the totals. See [Get structured answers](ai-service-customer.md#get-structured-answers).

## Evaluation suite

Each manifest records the suite in `eval_suite_hash`:

```
sha256:6c1851d70334029f9e40d9f7283bfcf6251a2fd1f61f8618fc0b0f3c1e1346b7
```

It is the SHA-256 of the SHA-256 hex digests of the four suite files, concatenated in this order: the Bombyx task answers, the Bombyx task inputs, the GSM8K subset and the MMLU-Redux subset.
