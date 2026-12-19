# TypeScript 与 Python SDK

构建能够发送付款、调用合约和购买 AI 推理服务的应用。所有类和函数见 [TypeScript SDK 参考](../reference/sdk-typescript.md) 和 [Python SDK 参考](../reference/sdk-python.md)。

## SDK 覆盖的功能

| | TypeScript（`@bombyx/sdk`） | Python（`bombyx`） |
|---|---|---|
| 运行环境 | Node.js 20.19 或更高版本，或浏览器 | Python 3.10 或更高版本，仅依赖标准库 |
| 节点查询与实时更新 | `NodeRpc` | `NodeRpc` |
| 区块浏览器 | `Explorer` | `Explorer` |
| 通过钱包付款和调用合约 | `Wallet` | `Wallet` |
| AI 批次 | `BatchClient` | `BatchClient`、`openai_client` |
| 地址、交易、合约编码 | `address`、`tx`、`contract`、`codec`、`auth`、`verify` | `address`、`tx`、`contract`、`auth`、`verify` |

网页应用可用 [Explorer](../reference/explorer-api.md) 读取已索引的区块、地址、订单和合约。需要直接查询或订阅节点时用 [NodeRpc](../reference/node-rpc.md)，查询余额和请求签名时用 [Wallet](../reference/wallet-api.md)，列出模型和收集推理结果时用 [BatchClient](../developers/inference.md)。需要凭据的客户端应在本地脚本或可信服务器上运行。

金额始终是以 atom 为单位的整数（TypeScript 中为 `bigint`，Python 中为 `int`），绝不使用浮点数。1 BOMX = 100,000,000 atom。`formatBomx` 和 `format_bomx` 可将 atom 转换为 BOMX 文本。

### 你的密钥留在钱包中

`Wallet` 客户端向[本地钱包服务](wallet.md#在浏览器中打开本地钱包)请求签名。浏览器扩展在内部使用独立的 `@bombyx/sdk/signing` 入口。确认付款前，SDK 解码已签名的交易并核对收款方、金额、找零和手续费。只要有一项不匹配，就会抛出 `BombyxError`。用 TypeScript 的 `maxFee` 或 Python 的 `max_fee` 限制手续费。

## 安装

按 [TypeScript](../developers/typescript.md) 或 [Python](../developers/python.md) 指南从 npm 或 PyPI 安装，读取第一个区块。需要用自己的密钥签名的 Rust 应用请使用 [Rust SDK](../developers/rust.md)。读取节点 RPC cookie 等文件的 Node.js 辅助函数位于 `@bombyx/sdk/node`。

如果要在 Python 中集成 OpenAI 客户端，请在虚拟环境中安装 `openai` 扩展。

```bash
python -m pip install 'bombyx[openai]'
```

## 发送付款

[连接钱包](../reference/wallet-api.md#连接)并解锁。将完整的会话链接保存在本地私有环境变量 `WALLET_URL` 中，收款地址保存在 `RECIPIENT` 中。任选一个示例，每次运行会发送 1.5 BOMX，手续费上限为 100,000 atom。

```ts
import { Wallet } from "@bombyx/sdk";

const { WALLET_URL, RECIPIENT } = process.env;
if (!WALLET_URL || !RECIPIENT) throw new Error("Set WALLET_URL and RECIPIENT");
const w = Wallet.fromUrl(WALLET_URL);
const { txid } = await w.send({ to: RECIPIENT, amount: 150_000_000n }, { maxFee: 100_000n });
console.log(txid);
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

启动[客户桥接程序](ai-service-customer.md)，将[批次输入](ai-service-customer.md#运行批次)保存为 `requests.jsonl`。在环境中设置 `BOMBYX_API_KEY`。每个示例都会提交一个支出上限为 5 BOMX 的批次。任选一种语言，每个任务使用独立的幂等键。

```ts
import { readFile } from "node:fs/promises";
import { BatchClient } from "@bombyx/sdk";

const apiKey = process.env.BOMBYX_API_KEY;
if (!apiKey) throw new Error("Set BOMBYX_API_KEY");
const c = new BatchClient({ url: "http://127.0.0.1:8090", apiKey });
const file = await c.uploadFile(await readFile("requests.jsonl"));
const created = await c.createBatch({
  inputFileId: file.id, maxPrice: 500_000_000n, idempotencyKey: "run-42"
});
const batch = await c.waitBatch(created.id);
const { output, errors } = await c.results(batch);
console.log(output, errors);
```

```python
import os
import bombyx as b

c = b.BatchClient("http://127.0.0.1:8090", api_key=os.environ["BOMBYX_API_KEY"])
f = c.upload_file("requests.jsonl")
created = c.create_batch(f["id"], max_price_atoms=500_000_000, idempotency_key="run-42")
batch = c.wait_batch(created["id"])
output, errors = c.results(batch)
print(output, errors)
```

- 桥接地址不带 `/v1`。
- 重试创建请求时，请复用相同的文件 ID、设置和幂等键。重新上传文件会改变请求。
- 使用 `--manual-accept` 时，先审核结果，再等待批次完成。将核对过的响应交给 `acceptBatch(id, seen)` 或 `disputeBatch(id, seen)`。Python 对应的方法是 `accept_batch(id, seen)` 和 `dispute_batch(id, seen)`。两种客户端都用 `review(id)` 获取 `seen`。
- `b.openai_client(url, api_key=…)` 返回已配置好的 `openai.OpenAI` 客户端。

## 查询节点

启动[本地节点](../reference/node-rpc.md#启动自建节点)，在包含 `node.cookie` 的目录中运行以下示例。订阅会等待新区块，按 Ctrl-C 停止。

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18911/", "node.cookie");
console.log((await rpc.getInfo()).height);
const ws = await rpc.socket();
for await (const tip of await ws.subscribeTips()) console.log(tip.height);
```

```python
import bombyx as b

rpc = b.NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
print(rpc.getinfo()["height"])
for ev in rpc.subscribe("newtip"):
    print(ev["height"])
```

使用能设置认证头的 WebSocket 实现。如果运行环境没有合适的全局 `WebSocket`，用 `rpc.socket({ connect })` 传入连接工厂。不要在网页上暴露节点凭据，浏览器客户端可通过同源代理访问。

## 示例

[客户端示例](../developers/examples.md)提供代币应用、批量标注和 SDK 脚本的链接。代币与标注示例中的 `run-devnet.sh` 会启动本地网络，运行示例，然后停止服务。

## 故障排查

| 问题 | 解决方法 |
|---|---|
| `BombyxError` 中含有 `mismatch` 或 `fee` | 钱包给出的摘要与已签名交易不一致，或手续费超过了你设置的上限。没有发送任何交易 |
| 钱包返回 401 或 423 | 重启后会话令牌已变化，或钱包已锁定 |
| 桥接返回 409 | 你用同一个幂等键发送了不同的请求，或某个结果在你接受之前发生了变化 |
| 找不到 `@bombyx/sdk` | 在应用目录中运行 `npm install @bombyx/sdk` |
