# TypeScript SDK

[`@bombyx/sdk`](https://www.npmjs.com/package/@bombyx/sdk) 可在 Node.js 20.19+ 和浏览器中运行。密钥留在钱包里：SDK 请[钱包服务](../reference/wallet-api.md)签名，再核对签好的交易。

## 安装

```bash
npm install @bombyx/sdk
```

## 读取链上数据

公共区块浏览器无需凭据。

```ts
import { Explorer, formatBomx } from "@bombyx/sdk";

const explorer = new Explorer({
  url: process.env.EXPLORER_URL ?? "https://explorer-api.devnet.bombyx.network"
});
const { height } = await explorer.stats();
if (height === null) throw new Error("No indexed blocks yet");
const block = await explorer.block(height);
if (block === null) throw new Error("Block not found");
console.log(height, block.id);
console.log(formatBomx(150_000_000n));
```

金额以 atom 为单位，类型为 `bigint`。1 BOMX = 100,000,000 atom。

## 连接节点

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18911/", "node.cookie");
console.log((await rpc.getInfo()).height);
const ws = await rpc.socket();
for await (const tip of await ws.subscribeTips()) console.log(tip.height);
```

`@bombyx/sdk/node` 负责读取 cookie 文件。浏览器应用请经由自己的服务器访问节点。

## 发送 BOMX

`WALLET_URL` 是[本地钱包](../reference/wallet-api.md#连接)打印的会话链接。

```ts
import { Wallet } from "@bombyx/sdk";

const wallet = Wallet.fromUrl(process.env.WALLET_URL!);
const { txid } = await wallet.send(
  { to: process.env.RECIPIENT!, amount: 150_000_000n },
  { maxFee: 100_000n },
);
console.log(txid);
```

SDK 会解码签好的交易；收款方、金额、找零或手续费与请求不符时抛出 `BombyxError`。

## 调用合约

先用 `reel gen --lang ts --out counter.ts` 生成编码器：

```ts
import { Wallet, toHex } from "@bombyx/sdk";
import { BUMP_ACCOUNTS, encodeBump } from "./counter.ts";

const wallet = Wallet.fromUrl(process.env.WALLET_URL!);
const ids = { counter: process.env.COUNTER! };
const { txid } = await wallet.callContract(
  {
    program: process.env.PROGRAM!,
    accounts: BUMP_ACCOUNTS.map(a => ({ id: ids[a.name], writable: a.writable })),
    data: toHex(encodeBump({ by: 5n })),
  },
  { maxFee: 50_000_000n },
);
```

`fromIndex` 指定用钱包中的某个地址签名。`wallet.deploy(codeHex)` 部署模块。

## 读取事件

交易进块后：

```ts
import { fromHex } from "@bombyx/sdk";
import { decodeEvent } from "./counter.ts";

const tx = await rpc.getTx(txid);
const receipt = (await rpc.getReceipts(tx!.block))!.find(r => r.tx === tx!.index)!;
const events = receipt.logs_hex
  .filter((_, i) => receipt.log_programs[i] === process.env.PROGRAM)
  .map(hex => decodeEvent(fromHex(hex)));
```

按程序过滤：任何合约都能发出同名事件。完整流程见[教程 3](../tutorials/03-events-and-clients.md)。

## 下一步

- 用 `BatchClient` 调用 [AI 推理](inference.md)
- [TypeScript SDK 参考](../reference/sdk-typescript.md)
