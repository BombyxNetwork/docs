# Events, IDL and generated clients

Generate a TypeScript client from the token's IDL, send 25 token base units through a local wallet and decode the confirmed transfer event.

## Prerequisites

- Complete [token creation](01-token.md) and [sandbox testing](02-testing.md) in the same Bash session. Keep the Reel node running and reuse the mint and Bob's holder account.
- Install Node.js 20.19 or later and npm. You’ll install the [TypeScript SDK](../developers/typescript.md) in a temporary client project.

## 1. Export IDL and compile the generated client

The declarations in the [BRC-1 contract](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs) define how to encode instructions, decode events and name custom errors.

```rust
    events {
        mint(mint: id, to: id, amount: u64);
        transfer(from: id, to: id, amount: u64);
        burn(mint: id, from: id, amount: u64);
        approve(account: id, spender: id, amount: u64);
        set_auth(target: id, new_authority: id);
        metadata(mint: id);
        close(account: id);
    }
    errors {
        RENOUNCED = 0;
        ALLOWANCE_CHANGED = 1;
        NOT_EMPTY = 2;
    }
}
```

`instructions!` embeds JSON in the Wasm custom section `bombyx.idl`.
The macro also generates dispatch code and the `events` helpers used by handlers.
For a token transfer, the helper emits `EVT`, an eight-byte topic, and the declared fields.
Each receipt log also carries its source program ID outside those event bytes.

From the token project, export the Wasm module’s IDL and list the event names. Save the generated TypeScript module in a separate directory for the client.

```bash
cd "$D/token"
bombyxd contract idl --wasm "$TW" > "$D/token.idl.json"
jq -c '[.events[].name]' "$D/token.idl.json"
mkdir "$D/client"
reel gen --idl "$D/token.idl.json" --lang ts --out "$D/client/token.ts" --json | jq -r '.client'
```

```text
["mint","transfer","burn","approve","set_auth","metadata","close"]
…/client/token.ts
```

Copy the [JavaScript runner](code/03-events-and-clients/client.mjs) from the docs checkout into the client project. Install the SDK and TypeScript there. The local compiler writes `generated/token.js`, and `package.json` tells Node.js to load it as an ES module. The parentheses return you to the token project.

```bash
(
  cd "$D/client"
  cp "$D/docs/docs/en/tutorials/code/03-events-and-clients/client.mjs" .
  printf '{"private":true,"type":"module"}\n' > package.json
  npm install @bombyx/sdk@0.1.0 typescript
  ./node_modules/.bin/tsc token.ts --target ES2022 --module ES2022 --skipLibCheck --outDir generated
)
```

The generation command emits `encodeTransfer`, `TRANSFER_ACCOUNTS`, `decodeEvent`, and `errorName`.
It does not sign or send transactions. The SDK's `Wallet` supplies that part.
`u64` fields use `bigint`, while ID fields use `Uint8Array` in the generated module.

## 2. Fund a wallet and its token holder

Choose a password for this temporary wallet. The command skips the backup check and keeps only the first address from the output, so use this wallet only for the local exercise. Transfer 10 BOMX from `dev:0` to cover the wallet's transaction fee.

```bash
read -rs -p "Temporary wallet password: " TUTORIAL_PASSWORD
printf '\n'
WA=$(BOMBYX_WALLET_PASSWORD="$TUTORIAL_PASSWORD" bombyxd wallet create \
  --file "$D/wallet.json" --kdf-mem-mib 64 --yes | awk '/^address /{print $2}')
reel --key dev:0 send "$WA" 10 >/dev/null
HW=$(acct "$WA")
reel --key "$D/alice" call "$TP" init_account "owner=$WA" \
  --account "mint=$MINT" --account "account=$HW" --deposit account:min:73 >/dev/null
reel --key dev:0 call "$TP" mint_to amount=25 \
  --account "mint=$MINT" --account "to=$HW" >/dev/null
check 'wallet holder funded' "$(amt "$HW")" 25
```

```text
  ok  wallet holder funded = 25
```

The wallet's index 0 owns 25 token base units before the client runs.
Alice pays for the holder account's storage, and the mint authority signs `mint_to`.
Those CLI transactions do not spend the wallet's funding output, so index 0 remains the signer for the client call.

## 3. Start the wallet bridge

Bind the wallet service to loopback and pass its session token to the client through the environment. Keep the token private. The node RPC uses its own authentication cookie.

```bash
WL=127.0.0.1:$((P+30))
BOMBYX_WALLET_PASSWORD="$TUTORIAL_PASSWORD" bombyxd wallet serve \
  --file "$D/wallet.json" "${RA[@]}" --listen "$WL" --idle-lock-mins 0 \
  >"$D/wallet-serve" 2>"$D/wallet.log" &
PIDS+=("$!")
unset TUTORIAL_PASSWORD
wait_for 'wallet listening' 20 grep -q '#token=' "$D/wallet-serve"
check 'wallet ready' "$(grep -c '#token=' "$D/wallet-serve")" 1
export TUTORIAL_WALLET_URL="http://$WL"
export TUTORIAL_WALLET_TOKEN="$(sed -n 's/.*#token=//p' "$D/wallet-serve")"
export TUTORIAL_RPC_URL="http://$R" TUTORIAL_RPC_COOKIE="$CK"
export TUTORIAL_PROGRAM="$TP" TUTORIAL_FROM="$HW" TUTORIAL_TO="$HB"
```

```text
  ok  wallet ready = 1
```

`wallet serve` prepares a signed transaction using the encrypted wallet.
The SDK checks that transaction before asking the wallet to confirm it.
The token comes from the service’s startup output in the temporary directory.

## 4. Send, confirm, and decode the event

Inspect the transfer in `client.mjs`. The SDK’s Node.js entry point reads the RPC cookie. The generated module provides the account list, encoder and event decoder.

```javascript
import assert from "node:assert/strict";
import { Wallet, fromHex, toHex } from "@bombyx/sdk";
import { rpcFromCookie } from "@bombyx/sdk/node";
import { encodeTransfer, TRANSFER_ACCOUNTS, decodeEvent } from "./generated/token.js";

const rpc = rpcFromCookie(process.env.TUTORIAL_RPC_URL, process.env.TUTORIAL_RPC_COOKIE);
const wallet = new Wallet({ url: process.env.TUTORIAL_WALLET_URL, token: process.env.TUTORIAL_WALLET_TOKEN });
const program = process.env.TUTORIAL_PROGRAM;
const from = process.env.TUTORIAL_FROM;
const to = process.env.TUTORIAL_TO;
const ids = { from, to };
const accounts = TRANSFER_ACCOUNTS.map(({ name, writable }) => ({ id: ids[name], writable }));
const result = await wallet.callContract({
  program,
  accounts,
  data: toHex(encodeTransfer({ amount: 25n })),
  fromIndex: 0,
}, { maxFee: 50_000_000n });
assert.equal(result.prepared.simulation.ok, true);
```

`TRANSFER_ACCOUNTS` preserves the IDL's account order and writable flags.
The instruction amount is `25n`; it never passes through a floating-point conversion.
`fromIndex: 0` makes the funded holder's owner the funding signer.
`maxFee` caps the checked transaction fee in atom units.

Wait for inclusion before reading the receipt, then filter each log by its source program.

```javascript
let tx;
for (let i = 0; i < 300; i++) {
  tx = await rpc.getTx(result.txid);
  if (tx?.block) break;
  await new Promise(resolve => setTimeout(resolve, 200));
}
assert.ok(tx?.block, "transaction confirmation timed out");
const receipt = (await rpc.getReceipts(tx.block)).find(r => r.tx === tx.index);
assert.equal(receipt.ok, true);
const decoded = receipt.logs_hex.flatMap((hex, i) => {
  if (receipt.log_programs[i] !== program) return [];
  const event = decodeEvent(fromHex(hex));
  return event ? [event] : [];
});
assert.equal(decoded.length, 1);
assert.equal(decoded[0].name, "transfer");
assert.equal(decoded[0].fields.amount, 25n);
assert.equal(toHex(decoded[0].fields.from), from);
assert.equal(toHex(decoded[0].fields.to), to);
const account = await rpc.getAccount(to);
const bytes = fromHex(account.data_hex);
assert.equal(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getBigUint64(65, true), 425n);
console.log(`generated transfer amount=${decoded[0].fields.amount}`);
console.log(`receipt fuel=${receipt.fuel_used}`);
console.log("generated event source and accounts verified");
```

The generated `decodeEvent` returns an object with named fields.
A raw ID field needs `toHex` before comparison with the CLI's program and account IDs.
`logs_hex[i]` and `log_programs[i]` refer to the same log entry.
This source check matters when a receipt includes CPI logs from another contract.

Run the client and compare balances on the node.

```bash
node "$D/client/client.mjs"
unset TUTORIAL_WALLET_TOKEN
check 'wallet/bob/supply' "$(amt "$HW")/$(amt "$HB")/$(u64_at "$MINT" 33)" 0/425/1025
```

```text
generated transfer amount=25
receipt fuel=696366
generated event source and accounts verified
  ok  wallet/bob/supply = 0/425/1025
```

Bob now holds 425 base units; the wallet's holder holds zero.
The supply is 1,025 because this tutorial minted 25 additional units before transferring them.
The client checks the confirmed receipt, decoded amount and IDs, and Bob's stored balance.

## Next steps

- [Cross-program calls](04-cross-program-calls.md)
- [Contract IDL reference](../specs/contract-idl.md)
- [TS SDK guide](../guides/sdk.md)
