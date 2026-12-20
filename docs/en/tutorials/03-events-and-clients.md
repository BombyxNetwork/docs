# Events, IDL and generated clients

Generate a TypeScript client for the token, then read its `transfer` events and holder accounts from the chain.

## Prerequisites

- The `token` project from [Write a token contract](01-token.md), deployed to a running local chain:

  ```sh
  reel node
  ```

- Node.js 20.19 or later.

## 1. Generate the client

```bash
cd token
reel gen --lang ts --out token.ts
```

```text
  "client": "…/token/token.ts"
```

`reel build` embeds the contract's IDL in the Wasm, and `reel deploy` registers it on chain. The IDL lists the instructions, their accounts, the `#[state]` layouts, events and errors. `token.ts` turns it into typed code:

| Export | Use |
| --- | --- |
| `encodeTransfer`, `TRANSFER_ACCOUNTS`, … | Instruction data and account order |
| `decodeEvent` | A `TransferEvent` log as `{ name: "transfer", fields }` |
| `decodeAccount` | `Mint` or `Holder` data, picked by the tag byte |
| `errorName` | `100` as `INSUFFICIENT_FUNDS` |

Integers up to `u32` decode to `number`, `u64` to `bigint`, IDs to `Uint8Array`.

## 2. Write the script

Add `package.json`:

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

Add `read.ts`:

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

- `reel node` writes its RPC password to a cookie file in your cache directory; `rpcFromCookie` reads it.
- The script walks back from the chain tip. A block's receipts hold the event logs of its contract calls.
- `block.txs[receipt.tx]` is the transaction behind a receipt. `decodeTx` returns its program, accounts and data.
- `TRANSFER_ACCOUNTS` gives the position of the `to` account, and `decodeAccount` decodes the holder stored there.

Install the dependencies:

```bash
npm install
```

## 3. Send a transfer and read it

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

The event's `from` and `to` are the owners, Alice and Bob. Bob's holder now has 500: 400 from the first tutorial and 100 from this one.

## Next steps

- [Cross-program calls](04-cross-program-calls.md)
- [TypeScript SDK](../developers/typescript.md)
- [Contract IDL](../developers/idl.md)
