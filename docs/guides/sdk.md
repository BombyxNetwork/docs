# TypeScript 与 Python SDK

构建能够发送付款、调用合约和购买 AI 推理服务的应用。所有类和函数见 [TypeScript SDK 参考](../reference/sdk-typescript.md) 和 [Python SDK 参考](../reference/sdk-python.md)。

## SDK 覆盖的功能

| | TypeScript（`@bombyx/sdk`） | Python（`bombyx`） |
|---|---|---|
| 运行环境 | Node 20 或更高版本，或浏览器 | Python 3.10 或更高版本，仅依赖标准库 |
| 节点查询与实时更新 | `NodeRpc` | `NodeRpc` |
| 区块浏览器 | `Explorer` | `Explorer` |
| 通过钱包付款和调用合约 | `Wallet` | `Wallet` |
| AI 批次 | `BatchClient` | `BatchClient`、`openai_client` |
| 地址、交易、合约编码 | `address`、`tx`、`contract`、`codec`、`auth`、`verify` | `address`、`tx`、`contract`、`auth`、`verify` |

金额始终是以 atom 为单位的整数（TypeScript 中为 `bigint`，Python 中为 `int`），绝不使用浮点数。1 BOMX = 100,000,000 atom。`formatBomx` 和 `format_bomx` 可将 atom 转换为 BOMX 文本。

### 你的密钥留在钱包中

常规客户端模块将私钥留在钱包中。浏览器插件仅在钱包内部调用独立的 `@bombyx/sdk/signing` 入口。常规客户端请求[浏览器钱包](wallet.md#浏览器钱包)进行签名。在批准之前，SDK 会自行解码已签名的交易，并将收款方、金额、找零和手续费与钱包报告的内容进行核对。只要有任何不一致，它就会拒绝并抛出 `BombyxError`。在自动化代码中，可设置 `maxFee` / `max_fee` 来限制手续费上限。

## 安装

SDK 从仓库安装。

TypeScript：

```bash
cd sdk/ts && npm ci && npm run build
```

然后将其添加到你项目的 `package.json` 中：

```json
{ "dependencies": { "@bombyx/sdk": "file:<path to bombyx>/sdk/ts" } }
```

读取文件（例如节点 cookie）的辅助函数位于 `@bombyx/sdk/node`。

Python：

```bash
pip install -e sdk/python
pip install -e 'sdk/python[openai]'     # also installs the openai package
```

## 发送付款

用 `bombyxd wallet serve` 启动钱包。将链接保存到环境变量 `WALLET_URL`，并将收款地址保存到 `RECIPIENT`。本地运行中生成的地址示例为 `dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2`。

```ts
import { Wallet } from "@bombyx/sdk";

const { WALLET_URL, RECIPIENT } = process.env;
if (!WALLET_URL || !RECIPIENT) throw new Error("Set WALLET_URL and RECIPIENT");
const w = Wallet.fromUrl(WALLET_URL);
const { txid } = await w.send({ to: RECIPIENT, amount: 150_000_000n }, { maxFee: 100_000n });
```

```python
import os
import bombyx as b

w = b.Wallet.from_url(os.environ["WALLET_URL"])
r = w.send(os.environ["RECIPIENT"], 150_000_000, max_fee=100_000)
print(r.txid)
```

### 合约

`callContract` 和 `deploy`（Python 中为 `call_contract` 和 `deploy`）的用法相同。传入 `fromIndex` / `from_index` 可从钱包的某一个地址签名，并将找零留在该地址。当合约认定某个固定地址时（例如代币的铸币权限地址），请使用此方式。

如需为合约生成带类型的辅助代码，运行 `bombyxd contract gen`；参见[合约快速上手](contract-quickstart.md#生成客户端代码)。

## 运行 AI 批次

按照 [AI 服务客户](ai-service-customer.md)中的说明启动客户桥接并创建 API 密钥。

```ts
import { BatchClient } from "@bombyx/sdk";

const c = new BatchClient({ url: "http://127.0.0.1:8090", apiKey: "bx-…" });
const file = await c.uploadFile(jsonl);
const created = await c.createBatch({ inputFileId: file.id, idempotencyKey: "run-42" });
const batch = await c.waitBatch(created.id);
const { output, errors } = await c.results(batch);
```

```python
c = b.BatchClient("http://127.0.0.1:8090", api_key="bx-…")
f = c.upload_file("requests.jsonl")
batch = c.wait_batch(c.create_batch(f["id"], max_price_atoms=500_000_000, idempotency_key="run-42")["id"])
output, errors = c.results(batch)
```

- 使用不带 `/v1` 的桥接地址。
- `idempotencyKey` 使重试变得安全：以相同的键发送相同的请求，会返回原来的批次。
- 如果桥接以 `--manual-accept` 运行，请用 `c.acceptBatch(id, await c.review(id))` 审核并接受每个结果，或使用 `disputeBatch`。Python 中为 `c.accept_batch(id, c.review(id))`。
- `b.openai_client(url, api_key=…)` 返回一个已配置好的 `openai.OpenAI` 客户端。

## 查询节点

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18911/", "node.cookie");
console.log((await rpc.getInfo()).height);
const ws = await rpc.socket();
for await (const tip of await ws.subscribeTips()) console.log(tip.height);
```

```python
rpc = b.NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
print(rpc.getinfo()["height"])
for ev in rpc.subscribe("newtip"):
    print(ev["height"])
```

切勿将节点 RPC 暴露给网页：任何能够带着密码访问它的人都能控制该节点。浏览器无法在 WebSocket 上发送认证头，因此请在前面放置一个同源代理，并通过 `rpc.socket({ connect })` 传入你自己的连接。

## 示例

| 示例 | 演示内容 |
|---|---|
| `sdk/examples/token-dapp` | 在两个钱包之间部署代币、铸币、转账和授权（TypeScript） |
| `sdk/examples/label-batch` | 用 AI 批次为 CSV 文件标注情感，然后核对结果和账单（Python） |
| `sdk/ts/examples/devnet-e2e.mjs`、`sdk/python/examples/devnet_e2e.py` | 通过钱包签名的付款、代币和 AI 批次 |

`token-dapp` 和 `label-batch` 各自包含一个 `run-devnet.sh`，它会启动本地网络、运行示例，然后停止所有进程。

## 故障排查

| 问题 | 解决方法 |
|---|---|
| `BombyxError` 中含有 `mismatch` 或 `fee` | 钱包给出的摘要与已签名交易不一致，或手续费超过了你设置的上限。没有发送任何交易 |
| 钱包返回 401 或 423 | 重启后会话令牌已变化，或钱包已锁定 |
| 桥接返回 409 | 你用同一个幂等键发送了不同的请求，或某个结果在你接受之前发生了变化 |
| 找不到 `@bombyx/sdk` | 在 `sdk/ts` 中运行 `npm run build` |
