# 官方模型

公共网络提供两个官方模型。服务商以 int7 权重运行它们，因此每个提示的矩阵乘法同时也是挖矿工作。

| 模型 | 权重 | 每 1,000 token 价格（输入 / 输出） |
|---|---|---|
| `qwen3.5-2b` | [Qwen/Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B)，修订 `15852e8c` | 0.01 / 0.04 BOMX |
| `qwen3.5-4b` | [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B)，修订 `851bf6e8` | 0.025 / 0.10 BOMX |

[网关目录](https://gateway.devnet.bombyx.network/v1/info)列出每个模型的 manifest，含确切修订和价格。

## 质量

分数为百分比。“网络版”是网络实际运行的 int7 模型；“bf16”是原始权重。

| 任务 | 2B bf16 | 2B 网络版 | 4B bf16 | 4B 网络版 |
|---|---:|---:|---:|---:|
| 通用知识，[MMLU-Redux 2.0](https://huggingface.co/datasets/edinburgh-dawg/mmlu-redux-2.0)（500 题） | 57.0 | 55.2 | 75.6 | 71.8 |
| 小学数学，[GSM8K](https://huggingface.co/datasets/openai/gsm8k)（300 题） | 74.0 | 72.3 | 92.0 | 88.0 |
| Bombyx 任务平均（800 条请求） | 41.2 | 33.7 | 38.5 | 35.5 |
| · 根据节点查询结果作答 | 12.2 | 9.4 | 21.7 | 17.8 |
| · 交易历史合计 | 0.6 | 1.1 | 3.9 | 14.4 |
| · 字段抽取（F1） | 79.1 | 61.5 | 65.6 | 56.3 |
| · 代码定位 | 72.8 | 62.8 | 62.8 | 53.3 |
| 要求 JSON 时输出合法 JSON | 95.0 | 91.3 | 83.8 | 83.5 |

Bombyx 任务是客户经网络发送的几类请求：根据节点 RPC 输出回答问题、合计交易历史、从文本中抽取字段、在源代码中定位函数。所有运行均使用贪心解码。

需要计数或合计时，在请求中加 `bombyx_select`：模型只挑选行，由桥接计算合计。见[获取结构化答案](ai-service-customer.md#获取结构化答案)。

## 评测集

每个 manifest 在 `eval_suite_hash` 中记录评测集：

```
sha256:6c1851d70334029f9e40d9f7283bfcf6251a2fd1f61f8618fc0b0f3c1e1346b7
```

它是四个评测文件 SHA-256 十六进制摘要依次拼接后的 SHA-256，顺序为：Bombyx 任务答案、Bombyx 任务输入、GSM8K 子集、MMLU-Redux 子集。
