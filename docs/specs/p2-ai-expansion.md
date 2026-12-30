# P2 AI 业务扩展、专属 int7 模型与社区生态实施计划

> 状态：2026-12-30 定向规划（衔接 Bombyx P2 公开测试网 AI 扩展阶段）。

## 1. 核心定位与合规边界（官方层 vs 社区层）

Bombyx 协议坚持**中立路由网络**定位（Q8），将模型生态明确分为两层：

| 层级 | 负责方 | 模型策略 | 合规与运营边界 |
|---|---|---|---|
| **`official` 官方层** | Bombyx Labs | **Bombyx-int7 QAT 原生高精模型**（`0.8B / 2B / 4B / 7B–14B`）+ 高可挖专用检索模型（Embedding / Rerank），强调客观中立、低误拒（Low-False-Refusal）与可复现基准 | 全部权重公开发布于 `huggingface.co/BombyxNetwork`，完整披露评测集哈希与 int7 掉分，满足开源与机构合规 |
| **`community` 社区层** | 独立第三方供应商 | 经 `POST /v1/provider/manifests` 自注册任意合规开源或垂类微调权重（创意写作、角色扮演、安全分析、行业专精等）并自报价 | 协议仅负责加密路由（ML-KEM-768）、防冒名校验、计量与链上订单结算，不替单一供应商背内容责任 |

**隐私卖点强制联动**：对隐私敏感的客户（企业数据、安全分析、私人对话）可在订单条款开启 **`plain_shares=forbid`**，强制供应商在本地完成 ZK 证明、禁止向矿池泄露任何明文矩阵份额（iOS / Android / GPU worker 均已实现协议遵守）。

---

## 2. 工作线一：Bombyx-int7 QAT 专属高精模型流水线

### 为什么需要 SmoothQuant + QAT（基于 M1 800 条实测与 2B QAT 消融）

**三档 SmoothQuant 离线校准全量 800 条（`dev` + `500 MCQ` + `300 Math`）实测结论**：

| 模型 | BF16 Macro | 朴素 int7 | SmoothQuant int7 | 回血幅度 | 关键发现 |
|---|---:|---:|---:|---|---|
| `Qwen3.5-0.8B` | `0.0552` | `0.0663` | **`0.0732`**（`0.30/0.50`） | `+0.69 pp` | `json_valid 0.9800`（+2.75 pp）、`extract_f1 0.1095`（+3.33 pp），可直发 HF v2 |
| `Qwen3.5-2B` | `0.4116` | `0.3370` | `0.3444`（`0.85/0.50`） | `+0.74 pp` | `mcq 0.574` / `math 0.753` 均回血，但 `alpha=0.85` 伤及 `json_valid`（`0.9125 → 0.7675`） |
| `Qwen3.5-4B` | `0.3847` | `0.3546` | **`0.3790`**（`0.00/0.50`） | **`+2.44 pp`（追回 81.1% 掉分！）** | 仅平滑 `mlp.down_proj` 无 JSON 退化（`0.8525`），`code_loc 0.5333 → 0.6611`，距 BF16 仅 `-0.57 pp`，**可直发 HF v2** |

**`Qwen3.5-2B` Bombyx-int7 QAT-LoRA 本机 M4 Max 概念验证（同 200 条留出 `dev` 消融，零泄露）**：
- `bench/model/qat_int7.py` 在 13 分钟内完成 224 条均衡样本（~80K token，15.73M 可训练参数）QAT-LoRA + RMSNorm 蒸馏：
  - 留出 `dev` 前向 KL：**`0.0907 → 0.0292`（较朴素 int7 降 67.85%）**；
  - 端到端 200 条：`macro 0.3509 → 0.3672`（`+1.63 pp`），`code_loc 0.6087 → 0.6957`（`+8.70 pp`，追回 67% 掉分），**同时将 SmoothQuant 受损的 `json_valid` 从 `0.7664` 修复回 `0.9252`**；
  - 合并回标准 `nn.Linear` 零推理开销，与 `bench/model/quant.Int7` / `bombyx-worker` / Metal / CUDA / 移动端 `.bxm` 100% 兼容。
- **下一步规模化（单卡 RTX 4090 / A100，2–4 小时）**：本机仅 80K token 已触及小数据上限（第 2 epoch loss 出现回弹）；上单卡 GPU 扩至 **10M–50M token** 通用语料 + 代码/结构化数据（`rank=64` 或全参 QAT），可将 `2B` 与后续 `7B–14B` 的 int7 掉分彻底压至 `≤ 1 pp`。

### 技术方案（`bench/model/qat_int7.py`）
1. **无推理开销**：在 PoUW 可挖线性层（`LINEAR_RE`，`n ≥ 74`, `k ∈ [1024, 65536]`, `k % 64 == 0`）上施加 `W_eff = W + (alpha/r) * B @ A`，对激活与 `W_eff` 同时执行 Bombyx 精确逐行对称 int7 `[-63, 63]` + Straight-Through Estimator（STE），协同微调各层 RMSNorm（训练期自动升 fp32 避免 bf16 步长截断）。
2. **零泄露蒸馏**：仅在 `train.jsonl`（按任务分层、优先完整未截断序列）+ `retention.jsonl` 上用冻结 BF16 教师模型的精确 `(K+1)`-bin（Top-K + 尾概率）前向 KL 散度蒸馏，绝不触碰 `dev.jsonl` / `test.jsonl`。
3. **标准权重合并**：训练后支持紧凑 delta（`.safetensors`，约 60 MB）保存与内存合并，或直接导出标准 HuggingFace safetensors 与移动端 `.bxm`，推理端零改动运行。

### 里程碑
- **M-Q1（✅ 已完成并发布全系 3 档 HF v2 & 切入 Devnet）**：完成 `0.8B / 2B / 4B` SmoothQuant 800 条全量验收与 `Qwen3.5-2B` QAT-LoRA 管线实测；已正式发布 `BombyxNetwork/Qwen3.5-4B-bombyx@v2`（commit `aac4e0c9`，`model.safetensors` `sha256: 782077f3…`，M1 `0.3790` / `+2.44 pp`）、`BombyxNetwork/Qwen3.5-0.8B-bombyx@v2`（commit `214cd25f`，`model.safetensors` `sha256: 8075f500…` + 移动端 `qwen3.5-0.8b-sq-v2.bxm` `sha256: c6c1cb44…`，保留 v1 `qwen3.5-0.8b.bxm` 兼容旧版 App）与 `BombyxNetwork/Qwen3.5-2B-bombyx@v2`（A100 80GB 3M-token QAT-LoRA rank 64，commit `7236eaa3`，`sha256: 482a37af…`，KL `-45.46%`），公网 Devnet 三档官方模型与手机端均已切至 v2 权重包。
- **M-Q2（✅ 单卡 A100 80GB 四大跨家族旗舰模型全部 QAT 校准并发布上 HuggingFace，不限于 Qwen 系列）**：
  - 全面扩展 `worker/bombyx_worker/linear.py`、`bench/model/smoothquant_int7.py` 与 `bench/model/qat_int7.py`（CUDA BF16 Tensor Core、等长 `--micro-batch`、`--argmax-weight 0.25`、合并前自动释放优化器显存防 14B OOM、自动识别零中心 `1+w` 与标准 `w` RMSNorm 及融合 `qkv_proj`/`gate_up_proj`）；
  - 已在单卡 A100 80GB 完成 3M-token QAT-LoRA（rank 64）校准并正式发布 4 个跨家族旗舰仓（均附 `SHA256SUMS.txt`、校准/QAT 报告与 Model Card，已录入中英文档页 `docs/guides/models.md`）：
    - **`BombyxNetwork/Mistral-7B-v0.3-bombyx@v1`**（`ad3024d1`，Apache-2.0，13.50 GiB，224 层 100% 可挖）：KL `0.1290 → 0.0317`（**`-75.40%`**），Top-1 `45.6% → 68.2%`（+22.7 pp）；
    - **`BombyxNetwork/DeepSeek-R1-Llama-8B-bombyx@v1`**（`d5a6f996`，MIT，14.96 GiB，224 层 100% 可挖）：KL `0.1705 → 0.0701`（**`-58.86%`**），Top-1 `67.2% → 78.4%`（+11.3 pp）；
    - **`BombyxNetwork/DeepSeek-R1-Qwen-14B-bombyx@v1`**（`fa787343`，MIT，27.51 GiB，336 层 100% 可挖）：SmoothQuant KL `0.0792 → 0.0296`（**`-62.61%`**，Top-1 `63.8% → 71.2%`）+ 3M QAT 合并；
    - **`BombyxNetwork/Phi-4-14B-bombyx@v1`**（`0f6a5179`，MIT，27.31 GiB，160 融合层 100% 可挖）：KL `0.0984 → 0.0265`（**`-73.08%`**），Top-1 `59.4% → 68.3%`（+8.9 pp）；
  - `bench/model/model_catalog.py` 与 `bench/model/cloud_qat_launch.sh` 亦同步覆盖 gated 模型（`Llama-3.1-8B`、`Gemma-3-12B`）、`Mistral-Nemo-12B` 与高可挖专用检索模型（**BGE-M3**、**BGE-Reranker-v2-M3**、**Qwen3-Embedding-4B**）。
- **M-Q3（✅ 导出发布脚手架就绪）**：`bench/model/export_hf_v2.py` 与 `bench/model/cloud_qat_launch.sh` 覆盖 SmoothQuant 校准 → QAT 蒸馏 → 回载验证 → `manifest.v2.json` + `SHA256SUMS.txt` → HuggingFace 自动发布与打标。

---

## 3. 工作线二：实时在线流式推理 + 会话密钥（重开 Q2，v1 已全链路落地）

> 协议规范见 [docs/specs/online-streaming.md](online-streaming.md)。

面向普通用户（`chat.devnet.bombyx.network`）、第三方应用与 AI Agent，补齐低延迟在线体验。

### 协议与架构拆分
1. **网关、供应商、SDK 与 AI Chat 在线流式通道（`POST /v1/chat/completions` `stream: true`）— ✅ v1 全链路已实现**
   - `bombyx-gateway` 新增内存有界实时分块中继（`POST/GET /v1/orders/{oid}/batches/{seq}/chunks`，支持 15s 长轮询与 `PUT /result` 瞬时唤醒）；`bombyx-worker` + `bombyx-gw provider work` 通过 `BOMBYX_STREAM_FILE` 逐 token 增量上报，非流式供应商零改动平滑回退。
   - **整轮交付结算（不改共识）**：复用现有 `OrderEscrow` 在途订单与微批累计收据（续轮自动复用已开订单零等块）；`bombyx-client` 输出标准 OpenAI SSE（`text/event-stream`）并在最终结果核验后自动签收整轮收据；TS SDK（`chatCompletion` / `chatCompletionStream`）、Python SDK（`chat_completion` / `chat_completion_stream`）与 `bombyx-ai-chat`（实时 NDJSON/SSE 逐字吐出 + 旧桥 `404` 自动降级）均已打通。
   - **高并发 Decode 合批（`B ≥ 74`）— ✅ v1 已在 `bombyx-worker serve` 落地**：`ByoRuntime` 新增动态微批调度（`--batch-window-ms`、`--max-batch-size`，默认最大 128），并发 `/v1/chat/completions`（含 JSON 与 SSE 流式逐请求 `delta` 扇出）自动合批推理，高并发下 `B ≥ 74` 直接达到 PoUW 可挖形状并在 `/v1/mining/stats` 实时暴露 `dynamic_batching` 指标。
2. **受限会话密钥（Scoped Session Key）— ✅ v1 桥侧已实现**
   - `bombyx-client keys create --expires-in <秒> --max-spend <BOMX> --model <模型>` 签发限时、限累计消费额、限模型白名单的受限会话密钥，供前端、IDE 或 Agent 在额度内自动调用与结算，无需暴露无上限主密钥（下一步接入钱包扩展直签会话授权，彻底取代官桥补贴）。

---

## 4. 工作线三：高可挖比批量检索（Embedding + Rerank，✅ v1 已落地源码）

> 协议规范见 [docs/specs/retrieval-services.md](retrieval-services.md)。

PoUW 对纯 Prefill 负载天然拥有 **96%–98% 可挖率**，是矿工单位算力利润最高的业务：
1. **批量与在线 Embedding（`POST /v1/embeddings`）— ✅ v1 已实现**：`EmbeddingManifest`（`kind: "embedding"`）锁定 `dimensions`/`pooling`/`normalize`/`encoding_format`（`float` 或 `int8`），按成功输入 token 整数计价；网关无浮点 Q30/Q60 精确校核 L2 单位范数与维度边界；支持官方与社区自注册、批量与同步在线端点。
2. **批量与在线 Rerank（`POST /v1/rerank`）— ✅ v1 已实现**：`RerankManifest`（`kind: "rerank"`）绑定 `scoring`（`logits`/`sigmoid`）与 `max_documents`，按全部 `(query, document)` 候选对输入 token 整数计价，网关强校结果去重、得分范围与降序/同分按索引升序排序；`bombyx-worker` 纯 Prefill 批量执行（支持长度排序合批）且 TS/Python SDK 均已补齐。

---

## 5. 工作线四：社区供应商生态与 BYO Workload（✅ v1 已落地源码）

> 协议与插件规范见 [docs/specs/service-pricing.md](service-pricing.md) §7 与 [docs/specs/byo-workload.md](byo-workload.md)。

1. **第三方社区模型上架与发现 — ✅ v1 已实现**：
   - 网关 `POST /v1/provider/heartbeat` 支持 `supports_forbid_plain` 隐私能力声明（`bombyx-gw provider work --no-forbid-plain` 可关闭），`Store` 持久化供应商交付统计（`PROVIDER_METRICS` 表、零浮点整数万分比成功率与 64 样本中位/P95 延迟，支持旧库自动回填）；`GET /v1/providers` 与 `GET /v1/info` 披露 `official`/`community`、`online_providers`、`supports_forbid_plain` 与历史延迟/成功率；`upload_batch` 与 `bombyx-client` 对不支持 `plain_shares=forbid` 的供应商前置拒绝。
   - 控制台（`console/`）与 AI Chat（`bombyx-ai-chat/`）上线官方/社区分层、任务类型（Chat/Embedding/Rerank）、价格/延迟排序筛选与 `plain_shares=forbid`（Local ZK 隐私模式）开关。
2. **BYO Workload（自有推理算力挖矿） — ✅ v1 已实现**：
   - 新增 `bombyx_worker.byo`（`BombyxMiner`、`enable_pouw_mining`、`patch_vllm_model` 兼容 PyTorch/HuggingFace 与 vLLM 并行线性层）与 `bombyx-worker serve` 私有 OpenAI 兼容推理挖矿服务（支持 `/v1/chat/completions` JSON+SSE、`/v1/embeddings`、`/v1/rerank`、`/v1/mining/stats` 与 Bearer 鉴权，默认本地 ZK 证明 `plain_shares=False` 保障企业数据不出内网）。
