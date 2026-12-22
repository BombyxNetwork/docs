# AI 服务客户

通过你自己电脑上的 OpenAI 兼容 API，用 BOMX 购买批量 AI 推理服务。

## 工作方式

你运行 `bombyx-client`，这是一个本地桥接。你的代码与它交互的方式和与 OpenAI Batch API 完全相同：上传 JSONL 文件、创建批次、下载结果。在后台，桥接会：

1. 与服务商开立订单。你的预算被锁定在链上托管中，服务商则锁定一笔保证金。
2. 将你的批次拆分为微批次，通过服务商的网关发送。
3. 检查每个结果：结果必须由订单中指定的网关签名，并且桥接会根据它收到的输入和输出重新计算费用。
4. 只为每个已接受的微批次支付实测费用。订单关闭时，未用完的预算退还给你。

桥接从不依赖网关报告的价格或 token 数量。如果服务商交付了你没有接受的内容，你可以发起争议，由订单中指定的仲裁人裁决。

## 准备工作

- 已同步[公共开发网的 PoUW 节点](node-operations.md#连接公共开发网)。使用映射到宿主机的端口 `--rpc 127.0.0.1:18911` 和挂载目录中的 cookie 文件 `--rpc-cookie "$HOME/.bombyx/devnet-pouw/node.cookie"`。
- [公共网关](public-devnet.md)位于 `gateway.devnet.bombyx.network:18470`。
- 一个有足够 BOMX 支付订单预算的地址。桥接只动用 `--key wallet.json:<index>` 指定地址的余额。`wallet send` 会把找零转到新地址，0 号地址可能已没有余额。

启动桥接前，在存放 `wallet.json` 的目录中使用[已安装](install.md)的 `bombyxd` 运行 `wallet balance`，查看各地址的余额。选择余额足够的地址，把下文 `wallet.json:0` 中的 `0` 换成对应序号，或者先向指定地址转入足够的 BOMX。

```bash
bombyxd wallet balance --file wallet.json --rpc 127.0.0.1:18911 \
  --rpc-cookie "$HOME/.bombyx/devnet-pouw/node.cookie"
```

在宿主机上用 Cargo 从 [bombyx 仓库](https://github.com/BombyxNetwork/bombyx)构建 `bombyx-client`。该客户端可用 `--network bombyx-devnet-pouw` 直接连接 Docker 中的节点。若已克隆 bombyx，请进入该仓库的 `chain/` 目录并跳过前两条命令。

```bash
git clone https://github.com/BombyxNetwork/bombyx.git
cd bombyx/chain
cargo build --release -p bombyx-client
export PATH="$PWD/target/release:$PATH"
```

## 创建 API 密钥

你的代码使用本地 API 密钥向桥接进行身份验证：

```bash
bombyx-client keys create --data client.d --label console
```

```
bx-…
```

密钥只显示一次；桥接只保存它的哈希。使用 `keys list` 和 `keys revoke --label <label>` 列出或吊销密钥。这些更改在桥接运行期间即时生效。

## 启动桥接

在存放 `wallet.json` 的目录运行以下命令，确保 `client.d` 与创建 API 密钥时指向同一目录。启动前请核对钱包文件、服务商、仲裁人和消费上限。

```bash
bombyx-client serve --network bombyx-devnet-pouw --data client.d --key wallet.json:0 \
  --rpc 127.0.0.1:18911 --rpc-cookie "$HOME/.bombyx/devnet-pouw/node.cookie" \
  --gateway gateway.devnet.bombyx.network:18470 \
  --provider dbx1qun6sft3npfpl4gd0zxdslm7qd53y4k7dc0dvwq2nlv6vng039wvs9pv7j4 \
  --arbitrator dbx1qmnpdw9cn945a20uwx02jaard73kqx3t8auyg4wxtmxshxd3szaysqjqm9d \
  --bond 2 --deposit 1 --max-penalty 1 --min-budget 8 --max-batch-price 6
```

```
[client] gateway a65f7bb4fc299ae76f8d4c492b1f4d49b6d9bd019958f1f1345b1076afac134d models ["qwen3-1.7b"]
[client] listening on http://127.0.0.1:8090/v1
```

这些金额以 BOMX 为单位，并成为每个新订单的条款：

| 选项 | 含义 |
|---|---|
| `--bond` | 服务商必须锁定的保证金。如果仲裁人裁定服务商败诉，保证金可以支付给你 |
| `--max-penalty` | 仲裁人最多可从保证金中判给你的金额。不超过 `--bond` |
| `--deposit` | 你发起争议时缴纳的押金。如果仲裁人裁定服务商胜诉，你将失去这笔押金 |
| `--min-budget` | 新订单的最低预算。未花完的预算会结转给同一订单上的后续批次 |
| `--max-batch-price` | 单个批次的最高费用。报价高于此值的批次会在任何签名之前被拒绝 |

其他选项：

| 选项 | 默认值 | 含义 |
|---|---|---|
| `--key wallet.json:<index>` | — | 桥接只从这个地址付款。`wallet send` 会把找零转到新地址，0 号地址可能已空。用 `wallet balance` 选择余额足够的序号，或先给指定地址转账 |
| `--listen <address>` | `127.0.0.1:8090` | 桥接的监听地址。仅限回环地址 |
| `--wallet <ip:port>` 和 `--wallet-token-file <file>` | — | 使用[本地网页钱包](cli-wallet.md#本地网页钱包)而不是 `--key` 签名。你的密钥从不进入桥接，超出你所设限额的签名会在钱包中等待你批准 |
| `--manual-accept` | 关闭 | 付款前审核每个结果。参见[付款前审核结果](#付款前审核结果) |
| `--deliver-in <blocks>` | `120` | 每个微批次的截止时间，以从当前起算的区块数计。请保持在 90 以上 |
| `--challenge-blocks`、`--review-blocks`、`--arb-blocks` | `720`、`360`、`720` | 关闭、审核和仲裁的时间窗口 |
| `--explorer <ip:port>` | — | 区块浏览器索引，用于显示已关闭订单的最终金额 |

请保留 `client.d/evidence/` 目录。其中保存着你日后对结果发起争议时所需的签名记录。

## 连接控制台

打开 [AI 控制台](https://console.devnet.bombyx.network)，将桥接地址设为 `http://127.0.0.1:8090`，输入本机的 `bx-` API 密钥。如有提示，允许访问本地网络。上传下方的 JSONL 文件，核对报价后创建批次。控制台在当前标签页的会话中保存设置。桥接程序默认只接受公网控制台的浏览器请求；使用其他控制台时，启动时加 `--allow-origin <源地址>`。

### 自建网关

将网关地址、服务商和仲裁人换成自建网关的对应值。让 `--network` 与节点一致，模型应选用该网关列出的名称。

## 运行批次

输入文件的每一行是一个请求：

```json
{"custom_id":"q1","method":"POST","url":"/v1/chat/completions","body":{"model":"qwen3-1.7b","messages":[{"role":"user","content":"hello"}],"max_tokens":4}}
```

`custom_id` 必须唯一，并且所有行必须使用同一个模型。[定价参考](../specs/service-pricing.md)列出了可接受的字段。

### 使用 OpenAI Python 包

```python
import time
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:8090/v1", api_key="bx-…")

with open("in.jsonl", "rb") as f:
    upload = client.files.create(file=f, purpose="batch")
batch = client.batches.create(input_file_id=upload.id, endpoint="/v1/chat/completions", completion_window="24h")
while batch.status not in ("completed", "failed", "cancelled", "expired"):
    time.sleep(1)
    batch = client.batches.retrieve(batch.id)
print(client.files.content(batch.output_file_id).text if batch.status == "completed" else batch.errors)
```

### 使用 curl

```bash
BR=http://127.0.0.1:8090; AUTH="Authorization: Bearer bx-…"
FID=$(curl -sf -H "$AUTH" -F purpose=batch -F "file=@in.jsonl" $BR/v1/files | jq -r .id)
curl -sf -H "$AUTH" -H 'content-type: application/json' -d "{\"input_file_id\":\"$FID\"}" $BR/v1/quotes
BID=$(curl -sf -H "$AUTH" -H 'content-type: application/json' \
  -d "{\"input_file_id\":\"$FID\",\"endpoint\":\"/v1/chat/completions\",\"completion_window\":\"24h\"}" \
  $BR/v1/batches | jq -r .id)
curl -sf -H "$AUTH" $BR/v1/batches/$BID | jq '{status, request_counts, last_error: .bombyx.last_error}'
```

`/v1/quotes` 会在你确认之前显示最高价格。批次变为 `completed` 后，从 `/v1/files/<id>/content` 下载 `output_file_id`。

批次会经历常见的 OpenAI 状态：订单开立期间为 `validating`，然后是 `in_progress`，最后是 `completed` 或 `failed`。重试期间，可在 `GET /v1/batches/{id}` 返回的 `bombyx.last_error` 中查看桥接最近一次遇到的错误。如果批次失败，`errors.data[0].code` 会说明原因，例如 `provider_timeout` 或 `disputed`。失败之前已完成的结果仍会返回。

[TypeScript](../developers/typescript.md) 和 [Python](../developers/python.md) SDK 提供相同的工作流程。

### 安全重试

要重试批次请求而不创建重复批次，请以相同的请求体发送相同的 `Idempotency-Key` 请求头。桥接会返回原来的批次。

### 单批次选项

创建批次时添加一个 `metadata` 对象：

- `max_price`：为该批次设置更低的支出上限，以 BOMX 为单位
- `plain_shares`：`"forbid"` 要求服务商不要把由你的批次产生的明文份额发给矿池，这样矿池看不到你请求数据的任何部分。默认值为 `"allow"`。

### 附加链上数据或源代码

请求可以在其 `body` 中通过 `bombyx_tools` 要求桥接获取链上数据或 Git 仓库中的文件，并附加到提示词中。数据在上传时获取一次，因此服务商看到的内容与你获得报价的内容完全一致。参见[客户端 API 参考](../specs/client-api.md)。

### 获取结构化答案

把 `response_format` 设为 `{"type":"json_object"}`，或 `{"type":"json_schema","json_schema":{"name":…,"schema":{…}}}`，服务商会约束解码，答案一定能解析。

要对取回的行计数或求和，在 `bombyx_tools` 旁加 `bombyx_select`。模型只挑出匹配的行，桥在每个输出行里补上数量、合计与所选字段：

```json
"bombyx_select": {"tool": 0, "call": 0, "path": ["txs"], "sum": ["index"], "pick": ["height"]}
```

## 查看费用

```bash
curl -sf -H "$AUTH" $BR/v1/billing
```

对于每个订单，你会看到：

| 字段 | 含义 |
|---|---|
| `budget` | 锁定在托管中的金额 |
| `settled` | 已在链上支付给服务商的金额 |
| `authorized_unsettled` | 你已批准但尚未结算的金额 |
| `refundable` | 订单关闭时退还给你的金额 |

所有金额均以 atom 为单位；1 BOMX = 100,000,000 atom。支付给服务商的每笔款项都会被拆分：2% 给矿工，1% 给开发基金，其余归服务商。

<a id="review-results-before-paying"></a>
## 付款前审核结果

使用 `--manual-accept` 启动桥接，即可亲自批准每个微批次。结果就绪后，批次会等待你处理：

```bash
curl -sf -H "$AUTH" $BR/v1/batches/$BID/review > review.json
curl -sf -H "$AUTH" $BR/v1/batches/$BID/review/content
```

第一个调用显示费用和 token 数量；第二个调用显示结果。要接受，将审核内容发回：

```bash
curl -sf -H "$AUTH" -H 'content-type: application/json' -d @review.json $BR/v1/batches/$BID/accept
```

要拒绝，则改为发送到 `/dispute`。发回你所看到的内容，可以确保你支付的恰好是这个金额：如果在此期间有任何变化，桥接会返回 409，你需要重新审核。

拒绝之后，桥接将停止使用该订单。如果服务商随后在链上交付被拒绝的结果，桥接会发起争议并缴纳你的押金。由仲裁人裁决；参见[仲裁人](arbitrator.md)。

<a id="close-an-order-after-success-or-failure"></a>
## 批次成功或失败后关闭订单

批次正常完成后，订单仍然开放，桥接会为后续批次复用该订单的剩余预算。如果服务商错过截止时间或你对结果发起争议，桥接会停止使用该订单，但不会自动关单。

不再使用该订单时，两种情况都先执行 `start-close`，等挑战期结束后再执行 `finalize`。从 `/v1/billing` 中找到对应的 `order`，用开单时的地址签名。把下方 `/wallet.json:0` 中的 `0` 换成开单所用的序号。

```bash
read -r -p "Order ID: " ORDER
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie /data/node.cookie)
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
IMAGE=$(docker inspect --format '{{.Config.Image}}' bombyx-devnet)
docker run --rm -it --network none --user "$(id -u):$(id -g)" \
  -v "$PWD/wallet.json:/wallet.json:ro" -v "$HOME/.bombyx/devnet-pouw:/data" \
  --entrypoint "$NODE" "$IMAGE" order sign --key /wallet.json:0 \
  --order "$ORDER" --out /data/start.auth start --party customer &&
  docker exec bombyx-devnet "$NODE" order act "${RPC[@]}" --order "$ORDER" --wait start-close --auth /data/start.auth
```

等 `start-close` 确认后，查看 `closing` 行的 `deadline`。

```bash
docker exec bombyx-devnet "$NODE" order show "${RPC[@]}" --order "$ORDER"
```

再次运行 `order show`。当 `mining height` 超过该高度，挑战期（`--challenge-blocks`）已结束，即可执行 `finalize`。默认 720 个块在公共开发网上约需 4 小时。

```bash
docker exec bombyx-devnet "$NODE" order act "${RPC[@]}" --order "$ORDER" --wait finalize
```

`finalize` 确认后，未用完的预算会退回开单地址。再次运行 `wallet balance` 核对到账金额。

## 故障排查

| 问题 | 解决方法 |
|---|---|
| 401 | API 密钥缺失或已被吊销 |
| 创建批次时返回与价格相关的 400 | 报价高于 `--max-batch-price` 或 `metadata.max_price` |
| 批次一直停留在 `validating` | 先查看 `GET /v1/batches/{id}` 返回的 `bombyx.last_error`。`insufficient spendable funds` 表示 `--key` 指定地址的可用余额不足以支付预算。先给该地址转入足够的 BOMX，再检查服务商是否在线并接受你的条款 |
| `accept` 返回 409 `review changed` | 重新获取审核内容并再次发送 |
| 批次因 `provider_timeout` 失败 | 服务商错过了截止时间。[关闭订单并取回剩余预算](#批次成功或失败后关闭订单) |
| 警告 `--deliver-in … leaves the provider no grace period` | 将 `--deliver-in` 提高到 90 以上 |
| `node is on network …, but --network is …` | 桥接与节点处于不同的网络 |
