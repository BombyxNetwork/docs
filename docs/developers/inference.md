# AI 推理

使用 `BatchClient` 连接本地客户桥接服务，查看模型、估算批次价格并收取结果。

## 列出模型

按[客户指南](../guides/ai-service-customer.md)启动桥接服务并创建 API 密钥。在本地进程中设置 `BOMBYX_API_KEY`，避免将密钥放入浏览器代码。SDK 会自动给桥接服务地址加上 `/v1`。

使用 [TypeScript SDK](typescript.md) 时，在 Node.js 中运行以下 ES 模块。

```ts
import { BatchClient } from "@bombyx/sdk";

const apiKey = process.env.BOMBYX_API_KEY;
if (!apiKey) throw new Error("Set BOMBYX_API_KEY");
const client = new BatchClient({ url: "http://127.0.0.1:8090", apiKey });
console.log(await client.models());
```

使用 [Python SDK](python.md) 时，传入相同的服务根地址和密钥。

```python
import os
from bombyx import BatchClient

client = BatchClient(
    "http://127.0.0.1:8090",
    api_key=os.environ["BOMBYX_API_KEY"],
)
print(client.models())
```

从 `data` 中选择模型 ID。准备一个 JSONL 文件，每行一个请求，为每个请求设置唯一的 `custom_id`。用这个 ID 将结果与原始请求逐一对应。

## 处理批次

| 步骤 | TypeScript | Python | 核对要点 |
|---|---|---|---|
| 上传 | `uploadFile` | `upload_file` | TypeScript 传入文件内容。Python 还支持文件路径。保存返回的文件 ID。 |
| 估价 | `quote` | `quote` | 传入文件 ID，核对模型、行数和以原子计的 `max_price`。 |
| 提交 | `createBatch` | `create_batch` | 通过 `maxPrice` 或 `max_price_atoms` 设置整数金额上限，并保存批次 ID。 |
| 等待 | `waitBatch` | `wait_batch` | 按批次 ID 轮询，检查最终状态。 |
| 收取 | `results` | `results` | 传入已结束的批次，同时检查输出和错误文件。 |

每个批次使用新的 `idempotencyKey` 或 `idempotency_key`。只在重试相同请求时复用它。使用原键提交不同参数会返回 HTTP 409。

## 签名前核对

启用 `--manual-accept` 后，需要先处理每一次 `review` 阶段，批次才能完成。检查结果和费用，把核对过的原始预览传给 TypeScript 的 `acceptBatch` 或 `disputeBatch`，或者 Python 的 `accept_batch` 或 `dispute_batch`。如果预览已变化，请重新获取并核对新值后再决定。

请求字段见[客户端 API](../specs/client-api.md)，计费方法见[服务定价](../specs/service-pricing.md)。要提供模型服务，请阅读[供应商指南](../guides/ai-service-provider.md)。
