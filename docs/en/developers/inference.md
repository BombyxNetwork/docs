# AI inference

Use `BatchClient` to discover models, estimate a batch price and collect results through a local customer bridge.

## List models

Follow the [customer guide](../guides/ai-service-customer.md) to start the bridge and create an API key. Set `BOMBYX_API_KEY` in the local process. Keep the key out of browser code. The SDK adds `/v1` to the bridge URL.

For [TypeScript](typescript.md), run the following ES module in Node.js.

```ts
import { BatchClient } from "@bombyx/sdk";

const apiKey = process.env.BOMBYX_API_KEY;
if (!apiKey) throw new Error("Set BOMBYX_API_KEY");
const client = new BatchClient({ url: "http://127.0.0.1:8090", apiKey });
console.log(await client.models());
```

For [Python](python.md), use the same base URL and key.

```python
import os
from bombyx import BatchClient

client = BatchClient(
    "http://127.0.0.1:8090",
    api_key=os.environ["BOMBYX_API_KEY"],
)
print(client.models())
```

Choose a model ID from `data`. Prepare a JSONL file with one request per line and a unique `custom_id` for each request. Use that ID to match results to the original lines.

## Process a batch

| Step | TypeScript | Python | What to check |
|---|---|---|---|
| Upload | `uploadFile` | `upload_file` | Pass file content in TypeScript. Python also accepts a file path. Save the returned file ID. |
| Estimate | `quote` | `quote` | Pass the file ID and check the model, line count and `max_price` in atoms. |
| Submit | `createBatch` | `create_batch` | Set an integer spending cap with `maxPrice` or `max_price_atoms` and save the batch ID. |
| Wait | `waitBatch` | `wait_batch` | Poll by batch ID and check the terminal status. |
| Collect | `results` | `results` | Pass the finished batch and inspect both output and error files. |

Choose a fresh `idempotencyKey` or `idempotency_key` for each batch. Reuse it only to retry the same request. Reusing a key with different parameters returns HTTP 409.

## Review before signing

With `--manual-accept`, handle each `review` phase before waiting for the batch to finish. Inspect the result and charge, then pass the exact preview to `acceptBatch` or `disputeBatch` in TypeScript, or `accept_batch` or `dispute_batch` in Python. If the preview changed, fetch it again and review the new values before deciding.

See the [client API](../specs/client-api.md) for request fields and [service pricing](../specs/service-pricing.md) for billing. To serve a model, follow the [provider guide](../guides/ai-service-provider.md).
