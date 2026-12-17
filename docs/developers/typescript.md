# TypeScript SDK

使用 `@bombyx/sdk` 按高度读取区块，并显示 BOMX 金额。查询公共区块浏览器无需钱包或 API 密钥。

## 从源码安装

准备好 Git、Node.js 20.19 或更高版本和 npm，在空目录中先构建 [TypeScript 包](https://github.com/BombyxNetwork/sdk/tree/main/ts)，再将它安装到独立的应用目录。

```bash
git clone https://github.com/BombyxNetwork/sdk.git
(cd sdk/ts && npm ci && npm run build)
mkdir reader && cd reader
npm install ../sdk/ts
```

## 读取最新已索引区块

将下面的 ES 模块保存为 `reader/latest.mjs`。第一次请求读取索引器高度，第二次请求按该高度取回区块。如需连接本地索引器，请把 `EXPLORER_URL` 设为不带 `/api` 的服务根地址。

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

在 `reader/` 目录运行模块。

```bash
node latest.mjs
```

首行显示账本高度和区块 ID，第二行输出 `1.5`。请以 `bigint` 类型传入按原子计的金额。1 BOMX 等于 100,000,000 个原子。

## 处理缺失数据

索引为空时，高度为 `null`。若区块查询返回 `null`，请刷新高度再查询。在浏览器中直接传入公共服务地址，节点和钱包凭据应保存在服务端。

方法签名见 [TypeScript 参考](../reference/sdk-typescript.md)。支付和合约调用示例见 [SDK 指南](../guides/sdk.md)。
