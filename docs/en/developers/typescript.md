# TypeScript SDK

[`@bombyx/sdk`](https://www.npmjs.com/package/@bombyx/sdk) runs in Node.js 20.19+ and browsers. Keys stay in the wallet: the SDK asks the [wallet service](../reference/wallet-api.md) to sign, then checks what it signed.

## Install

```bash
npm install @bombyx/sdk
```

## Read the chain

The public explorer needs no credentials.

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

Amounts are `bigint` atoms. 1 BOMX = 100,000,000 atoms.

## Connect to a node

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18911/", "node.cookie");
console.log((await rpc.getInfo()).height);
const ws = await rpc.socket();
for await (const tip of await ws.subscribeTips()) console.log(tip.height);
```

`@bombyx/sdk/node` reads the cookie file. In a browser, call the node through your own server.

## Send BOMX

`WALLET_URL` is the session link printed by the [local wallet](../reference/wallet-api.md#connect).

```ts
import { Wallet } from "@bombyx/sdk";

const wallet = Wallet.fromUrl(process.env.WALLET_URL!);
const { txid } = await wallet.send(
  { to: process.env.RECIPIENT!, amount: 150_000_000n },
  { maxFee: 100_000n },
);
console.log(txid);
```

The SDK decodes the signed transaction and throws `BombyxError` if the recipient, amount, change or fee differ from the request.

## Call a contract

Generate encoders with `reel gen --lang ts --out counter.ts`, then:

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

`fromIndex` signs from one wallet address. `wallet.deploy(codeHex)` deploys a module.

## Read events

After the transaction is in a block:

```ts
import { fromHex } from "@bombyx/sdk";
import { decodeEvent } from "./counter.ts";

const tx = await rpc.getTx(txid);
const receipt = (await rpc.getReceipts(tx!.block))!.find(r => r.tx === tx!.index)!;
const events = receipt.logs_hex
  .filter((_, i) => receipt.log_programs[i] === process.env.PROGRAM)
  .map(hex => decodeEvent(fromHex(hex)));
```

Filter by program: any contract can emit an event with the same name. [Tutorial 3](../tutorials/03-events-and-clients.md) runs the full flow.

## Next steps

- [AI inference](inference.md) with `BatchClient`
- [TypeScript SDK reference](../reference/sdk-typescript.md)
