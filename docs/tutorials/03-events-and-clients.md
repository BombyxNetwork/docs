# 事件、IDL 和生成的客户端

为代币生成 TypeScript 客户端，然后从链上读取它的 `transfer` 事件和持有账户。

## 准备工作

- [编写代币合约](01-token.md)中的 `token` 项目，已部署到运行中的本地链：

  ```sh
  reel node
  ```

- Node.js 20.19 或更高版本。

## 1. 生成客户端

```bash
cd token
reel gen --lang ts --out token.ts
```

```text
  "client": "…/token/token.ts"
```

`reel build` 把合约的 IDL 嵌入 Wasm，`reel deploy` 把它注册到链上。IDL 列出指令及其账户、`#[state]` 布局、事件和错误。`token.ts` 把它转成带类型的代码：

| 导出 | 用途 |
| --- | --- |
| `encodeTransfer`、`TRANSFER_ACCOUNTS`、… | 指令数据和账户顺序 |
| `decodeEvent` | 把 `TransferEvent` 日志解码为 `{ name: "transfer", fields }` |
| `decodeAccount` | 按标签字节识别并解码 `Mint` 或 `Holder` 数据 |
| `errorName` | 把 `100` 转为 `INSUFFICIENT_FUNDS` |

不超过 `u32` 的整数解码为 `number`，`u64` 解码为 `bigint`，ID 解码为 `Uint8Array`。

## 2. 编写脚本

添加 `package.json`：

```json
{
  "private": true,
  "type": "module",
  "scripts": {
    "start": "tsc --module nodenext --target es2022 --outDir dist read.ts && node dist/read.js"
  },
  "dependencies": {
    "@bombyx/sdk": "^0.3.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "typescript": "^5.6.0"
  }
}
```

添加 `read.ts`：

```typescript
import { decodeTx, fromHex, toHex } from "@bombyx/sdk";
import { rpcFromCookie } from "@bombyx/sdk/node";
import { homedir } from "node:os";
import { join } from "node:path";
import { decodeAccount, decodeEvent, TRANSFER_ACCOUNTS } from "./token.js";

const cache = process.env.XDG_CACHE_HOME ?? join(homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache");
const rpc = rpcFromCookie("http://127.0.0.1:18545", join(cache, "bombyx/reel/rpc-18545.cookie"));

async function latestTransfer() {
  const { height } = await rpc.getInfo();
  for (let h = height; h > 0; h--) {
    const block = await rpc.getBlock(h, 2);
    const receipts = await rpc.getReceipts(block.id);
    for (const receipt of receipts.reverse()) {
      const tx = decodeTx(block.txs[receipt.tx].hex);
      for (const log of receipt.logs_hex) {
        const event = decodeEvent(fromHex(log));
        if (event?.name === "transfer" && tx.kind === "call") return { height: h, event, call: tx.call };
      }
    }
  }
  throw new Error("No transfer found");
}

const { height, event, call } = await latestTransfer();
console.log(`transfer in block ${height}`);
console.log(`  from   ${toHex(event.fields.from as Uint8Array)}`);
console.log(`  to     ${toHex(event.fields.to as Uint8Array)}`);
console.log(`  amount ${event.fields.amount}`);

const to = call.accounts[TRANSFER_ACCOUNTS.findIndex(a => a.name === "to")].id;
const account = await rpc.getAccount(to);
const holder = decodeAccount(fromHex(account.data_hex));
console.log(`${holder.name} ${to}`);
console.log(`  amount ${holder.fields.amount}`);
```

- `reel node` 把 RPC 密码写入缓存目录中的 cookie 文件，`rpcFromCookie` 读取它。
- 脚本从链顶向回查找。区块的回执中包含其中合约调用的事件日志。
- `block.txs[receipt.tx]` 是回执对应的交易，`decodeTx` 返回它的程序、账户和数据。
- `TRANSFER_ACCOUNTS` 给出 `to` 账户的位置，`decodeAccount` 解码该位置的持有账户。

安装依赖：

```bash
npm install
```

## 3. 发送转账并读取

```bash
reel --key dev:1 call token transfer amount=100 --account from=alice --account to=bob
npm start
```

```text
transfer in block …
  amount 100
Holder …
  amount 500
```

事件中的 `from` 和 `to` 是持有人 Alice 和 Bob。Bob 的持有账户现在有 500：第一篇教程转入 400，本篇转入 100。

## 后续步骤

- [跨程序调用](04-cross-program-calls.md)
- [TypeScript SDK](../developers/typescript.md)
- [合约 IDL](../developers/idl.md)
