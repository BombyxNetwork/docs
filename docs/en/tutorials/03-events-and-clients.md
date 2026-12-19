# Events, IDL and generated clients

Generate a TypeScript client from the token's IDL, send 25 token base units through a local wallet and decode the confirmed transfer event.

## Prerequisites

- Complete [token creation](01-token.md) and [sandbox testing](02-testing.md) in the same Bash session, with the node running.
- Node.js 20.19 or later and npm. The [TypeScript SDK](../developers/typescript.md) is installed in a temporary client project.

## 1. Export IDL and compile the generated client

The [BRC-1 contract](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) declares `#[event]` structs and a `#[error_code]` enum in its `#[program]` module. They are embedded as JSON IDL in the Wasm section `bombyx.idl`.

```rust
#[event]
pub struct TransferEvent {
    pub from: Id,
    pub to: Id,
    pub amount: u64,
}

#[error_code]
pub enum Brc1Error {
    Renounced,
    AllowanceChanged,
    NotEmpty,
}
```

An event is named after its struct without the `Event` suffix, so `TransferEvent` is `transfer`. Errors are `RENOUNCED`, `ALLOWANCE_CHANGED` and `NOT_EMPTY` in the IDL.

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

Copy the [JavaScript runner](code/03-events-and-clients/client.mjs) into the client project, install the SDK and compile the generated module.

```bash
(
  cd "$D/client"
  cp "$D/docs/docs/en/tutorials/code/03-events-and-clients/client.mjs" .
  printf '{"private":true,"type":"module"}\n' > package.json
  npm install @bombyx/sdk@0.1.0 typescript
  ./node_modules/.bin/tsc token.ts --target ES2022 --module ES2022 --skipLibCheck --outDir generated
)
```

The module exports `encodeTransfer`, `TRANSFER_ACCOUNTS`, `decodeEvent` and `errorName`, with `bigint` for `u64` and `Uint8Array` for IDs. The SDK's `Wallet` signs and sends.

## 2. Fund a wallet and its token holder

Create a temporary wallet, send it 10 BOMX for fees, and mint 25 tokens to its holder.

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

## 3. Start the wallet bridge

Serve the wallet on loopback and pass its session token to the client through the environment.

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

## 4. Send, confirm, and decode the event

`client.mjs` sends the transfer with the generated encoder and account list:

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

`fromIndex: 0` signs with the holder's owner; `maxFee` caps the fee in atoms.

Wait for inclusion, then decode only logs emitted by the token program:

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

`logs_hex[i]` and `log_programs[i]` describe the same log; the source check matters when a receipt includes CPI logs from other contracts.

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

Bob now holds 425; supply is 1,025 after the extra 25 minted in step 2.

## Next steps

- [Cross-program calls](04-cross-program-calls.md)
- [Contract IDL reference](../specs/contract-idl.md)
- [TypeScript SDK](../developers/typescript.md)
