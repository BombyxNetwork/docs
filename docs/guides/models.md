# 模型目录

Bombyx 网络上的所有模型均以逐行对称 **int7**（`[-63, 63]`）执行线性层矩阵乘法，因此每一次推理前向计算同时也是有用工作量证明（PoUW）挖矿工作。

所有官方与多家族校准权重均以标准 BF16 HuggingFace `safetensors` 发布于 [huggingface.co/BombyxNetwork](https://huggingface.co/BombyxNetwork)，SmoothQuant 与 QAT-LoRA 权重已直接合并回标准 `nn.Linear` 与 `RMSNorm` 参数（**零运行时额外开销**，开箱兼容 `bombyx-worker`、`bombyx-cuda`、`bombyx-metal`、`vLLM` 与 `transformers`）。

## 官方网关模型（Devnet 默认上线）

公共开发网网关默认提供五个官方模型（3 档对话模型 + 2 款 100% 编码器可挖检索模型），均已完成 SmoothQuant / QAT int7 校准：

| 模型 | 校准权重（HuggingFace） | 上游基座 | 定位 | 每 1,000 token 价格（输入 / 输出） |
|---|---|---|---|---|
| `qwen3.5-0.8b` | [BombyxNetwork/Qwen3.5-0.8B-bombyx](https://huggingface.co/BombyxNetwork/Qwen3.5-0.8B-bombyx)（`v2` · `214cd25f`，含手机端 `.bxm`） | `Qwen/Qwen3.5-0.8B` | 手机档：低价特定场景工具（查询、翻译、抽取、端侧离线） | 0.001 / 0.004 BOMX |
| `qwen3.5-2b` | [BombyxNetwork/Qwen3.5-2B-bombyx](https://huggingface.co/BombyxNetwork/Qwen3.5-2B-bombyx)（`v2` · `7236eaa3`，3M QAT KL `-45.46%`） | `Qwen/Qwen3.5-2B` | 默认档：常规请求 | 0.01 / 0.04 BOMX |
| `qwen3.5-4b` | [BombyxNetwork/Qwen3.5-4B-bombyx](https://huggingface.co/BombyxNetwork/Qwen3.5-4B-bombyx)（`v2` · `aac4e0c9`，SmoothQuant `+2.44 pp`） | `Qwen/Qwen3.5-4B` | 高配档：更难的问题 | 0.025 / 0.10 BOMX |
| `bge-m3` | [BombyxNetwork/BGE-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-M3-bombyx)（`v1` · `f1e67f32`，Cosine `0.9817`） | `BAAI/bge-m3` | 向量检索（`/v1/embeddings`，1024 维 CLS 归一化，144 层全可挖） | 0.0005 BOMX / — |
| `bge-reranker-v2-m3` | [BombyxNetwork/BGE-Reranker-v2-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-Reranker-v2-M3-bombyx)（`v1` · `580a8224`，Pearson `0.9920`） | `BAAI/bge-reranker-v2-m3` | 交叉精排（`/v1/rerank`，Sigmoid 相关性打分，144 层全可挖） | 0.0008 BOMX / — |

[网关目录](https://gateway.devnet.bombyx.network/v1/info)列出每个模型的 manifest，含确切修订、在线供应商数与价格。

## 多家族 Bombyx-int7 校准模型库（社区供应商与 BYO 推理挖矿）

除 Qwen3.5 系列外，Bombyx 已在单卡 A100 80GB 上完成 **Mistral、Llama（DeepSeek-R1）、Qwen2（DeepSeek-R1 14B）与微软 Phi-4** 四大主流开源家族的 SmoothQuant + 3M-token QAT-LoRA（rank 64）校准并公开发布。社区供应商可通过网关自主挂载服务，企业与个人也可通过 `bombyx-worker serve` 私有部署边推理边挖矿：

| 模型（HuggingFace） | 家族 / 协议 | 参数量 / 权重体积 | 可挖线性层 | 推荐显存 | int7 校准成效（对比未校准 int7） |
|---|---|---:|---:|---:|---|
| [BombyxNetwork/Mistral-7B-v0.3-bombyx](https://huggingface.co/BombyxNetwork/Mistral-7B-v0.3-bombyx)（`v1` · `ad3024d1`） | Mistral / Apache-2.0 | 7.2B / 13.50 GiB | 224 层（100%） | ≥ 24 GB | KL **`-75.40%`**（`0.1290 → 0.0317`），Top-1 `45.6% → 68.2%` |
| [BombyxNetwork/DeepSeek-R1-Llama-8B-bombyx](https://huggingface.co/BombyxNetwork/DeepSeek-R1-Llama-8B-bombyx)（`v1` · `d5a6f996`） | Llama 3 / MIT | 8.0B / 14.96 GiB | 224 层（100%） | ≥ 24 GB | KL **`-58.86%`**（`0.1705 → 0.0701`），Top-1 `67.2% → 78.4%` |
| [BombyxNetwork/DeepSeek-R1-Qwen-14B-bombyx](https://huggingface.co/BombyxNetwork/DeepSeek-R1-Qwen-14B-bombyx)（`v1` · `fa787343`） | Qwen2 / MIT | 14.8B / 27.51 GiB | 336 层（100%） | 48–80 GB | SmoothQuant KL **`-62.61%`**（`0.0792 → 0.0296`，Top-1 `71.2%`）+ 3M QAT 合并 |
| [BombyxNetwork/Phi-4-14B-bombyx](https://huggingface.co/BombyxNetwork/Phi-4-14B-bombyx)（`v1` · `0f6a5179`） | Phi-4 / MIT | 14.7B / 27.31 GiB | 160 融合层（100%） | 48–80 GB | KL **`-73.08%`**（`0.0984 → 0.0265`），Top-1 `59.4% → 68.3%` |

每个仓库均附带完整的 `SHA256SUMS.txt`、`smoothquant.scales.safetensors`、`smoothquant_report.json` 与 `qat_report.json`，所有校准结果可独立复现验证。

## 检索与重排模型（Embedding & Rerank — 全 144 层 PoUW 可挖）

Embedding 与 Rerank 请求天然处于大批量 / 长上下文（`m ≥ 74`）状态，无需等待 Decode 合批即可直接触发 PoUW 算力证明。以下两款基于 XLM-RoBERTa-large（24 层、144 个编码器线性层全部满足 `k ∈ [1024, 65536]`、`k % 64 == 0`、`n ≥ 74`）的多语言检索模型已完成 Bombyx int7 QAT-LoRA（rank 32）校准并合入标准 BF16 `safetensors`：

| 模型（HuggingFace） | 任务 / 协议 | 参数量 / 权重体积 | 可挖线性层 | 推荐硬件 | int7 校准成效（独立留出集回载实测） |
|---|---|---:|---:|---:|---|
| [BombyxNetwork/BGE-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-M3-bombyx)（`v1` · `f1e67f32`） | 多语言向量 / MIT | 568M / 1.07 GiB | 144 层（100% 编码器） | CPU / 任意 4 GB+ GPU | Mean Cosine `0.9577 →` **`0.9817`**，MSE **`-56.8%`**，Top-1 检索一致率 `85.4% → 91.7%` |
| [BombyxNetwork/BGE-Reranker-v2-M3-bombyx](https://huggingface.co/BombyxNetwork/BGE-Reranker-v2-M3-bombyx)（`v1` · `580a8224`） | 多语言精排 / MIT | 568M / 1.07 GiB | 144 层（100% 编码器） | CPU / 任意 4 GB+ GPU | Logit MAE `0.6712 →` **`0.4180`**（**`-37.7%`**），Pearson **`0.9920`**，Spearman **`0.9700`** |

两款模型均附带 `qat_report.json` 与 `SHA256SUMS.txt`（`BGE-M3-bombyx` 同时保留上游 `colbert_linear.pt` 与 `sparse_linear.pt`），可直接配合 `bombyx-worker`、`vLLM`、`FlagEmbedding` 与 `transformers` 部署。

### 快速加载与接入

- **社区供应商接入公网网关**：下载任意模型目录后按[供应商指南](ai-service-provider.md)启动 `bombyx-gw provider work`，网关开启 `--allow-provider-manifests` 后会自动在 [Console](https://console.devnet.bombyx.network) 与 [AI Chat](https://chat.devnet.bombyx.network) 展示你的模型、实时延迟与隐私能力。
- **自有业务（BYO）私有 OpenAI 兼容服务边推理边挖矿**：

```bash
huggingface-cli download BombyxNetwork/Mistral-7B-v0.3-bombyx --local-dir ./models/mistral-7b-v0.3
bombyx-worker serve --model ./models/mistral-7b-v0.3 \
  --pool pool.devnet.bombyx.network:18460 \
  --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d \
  --key ./miner.key
```

## 质量

分数为百分比。“网络版”是网络实际运行的 int7 模型；“bf16”是原始权重。

| 任务 | 0.8B bf16 | 0.8B 网络版 | 2B bf16 | 2B 网络版 | 4B bf16 | 4B 网络版 |
|---|---:|---:|---:|---:|---:|---:|
| 通用知识，[MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0)（500 题） | 40.8 | 43.2 | 57.0 | 55.2 | 75.6 | 71.8 |
| 小学数学，[GSM8K](https://huggingface.co/datasets/openai/gsm8k)（300 题） | 52.3 | 49.0 | 74.0 | 72.3 | 92.0 | 88.0 |
| Bombyx 任务平均（800 条请求） | 5.5 | 6.6 | 41.2 | 33.7 | 38.5 | 35.5 |
| · 根据节点查询结果作答 | 1.1 | 0.0 | 12.2 | 9.4 | 21.7 | 17.8 |
| · 交易历史合计 | 0.0 | 0.0 | 0.6 | 1.1 | 3.9 | 14.4 |
| · 字段抽取（F1） | 1.0 | 7.6 | 79.1 | 61.5 | 65.6 | 56.3 |
| · 代码定位 | 20.0 | 18.9 | 72.8 | 62.8 | 62.8 | 53.3 |
| 要求 JSON 时输出合法 JSON | 97.5 | 95.3 | 95.0 | 91.3 | 83.8 | 83.5 |

`qwen3.5-0.8b` 定位为低价特定场景工具（如查询、翻译、抽取），不以开放问答为主；在通用 Bombyx 业务题上它倾向保守拒答（44%–54% 输出 `unknown`），同时保持高 JSON 合法率。

Bombyx 任务是客户经网络发送的几类请求：根据节点 RPC 输出回答问题、合计交易历史、从文本中抽取字段、在源代码中定位函数。所有运行均使用贪心解码。

需要计数或合计时，在请求中加 `bombyx_select`：模型只挑选行，由桥接计算合计。见[获取结构化答案](ai-service-customer.md#获取结构化答案)。

## 评测集

每个 manifest 在 `eval_suite_hash` 中记录评测集：

```
sha256:6c1851d70334029f9e40d9f7283bfcf6251a2fd1f61f8618fc0b0f3c1e1346b7
```

它是四个评测文件 SHA-256 十六进制摘要依次拼接后的 SHA-256，顺序为：Bombyx 任务答案、Bombyx 任务输入、GSM8K 子集、MMLU-Redux 子集。
