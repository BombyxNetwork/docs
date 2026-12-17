# TypeScript SDK

Read a block by height and display a BOMX amount with `@bombyx/sdk`. The public explorer accepts read-only queries without a wallet or an API key.

## Install from source

Open an empty directory with Git, Node.js 20.19 or later and npm available. Build the [TypeScript package](https://github.com/BombyxNetwork/sdk/tree/main/ts) before installing it in a separate application directory.

```bash
git clone https://github.com/BombyxNetwork/sdk.git
(cd sdk/ts && npm ci && npm run build)
mkdir reader && cd reader
npm install ../sdk/ts
```

## Read the latest indexed block

Save the following ES module as `reader/latest.mjs`. The first request gets the indexer’s height. The second fetches the block at that height. To use a local indexer, set `EXPLORER_URL` to its base URL without `/api`.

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

Run the module from `reader/`.

```bash
node latest.mjs
```

The first line shows the ledger height and block ID. The second prints `1.5`. Pass amounts in atoms as `bigint` values. One BOMX equals 100,000,000 atoms.

## Handle missing data

An empty index has a `null` height. If the block lookup returns `null`, refresh the height before looking up the block again. In a browser, supply the public URL directly and keep node and wallet credentials on the server.

See the [TypeScript reference](../reference/sdk-typescript.md) for method signatures and the [SDK guide](../guides/sdk.md) for payments and contract calls.
