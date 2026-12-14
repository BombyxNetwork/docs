# Events, IDL and generated clients

Generate a TypeScript instruction encoder from your token's IDL and use it with the local TS SDK.
Send 25 token base units through `wallet serve`, then decode the confirmed transfer event.

## Prerequisites

- Complete [token creation](01-token.md) and [sandbox testing](02-testing.md) in the same Bash session.
- Install Node.js 20 or later and the existing dependencies of `sdk/ts` as described in the [SDK guide](../guides/sdk.md).
- Keep the devnet, mint, and Bob's holder from those tutorials.

## 1. Export IDL and compile the generated client

Use the contract's declarations as the source for instruction encoding, event decoding, and custom error names.

Source: `chain/contracts/standards/brc1/src/lib.rs`.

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

Export the IDL again and inspect its declared event names before generating a standalone TypeScript module.

```bash
"$BIN" contract idl --wasm "$TW" > "$D/token.idl.json"
jq -c '[.events[].name]' "$D/token.idl.json"
```

```bash
"$BIN" contract gen --idl "$D/token.idl.json" --lang ts --out "$D/token.ts"
"$ROOT/sdk/ts/node_modules/.bin/tsc" -p "$ROOT/sdk/ts" --outDir "$D/sdk-dist"
ln -s "$ROOT/sdk/ts/node_modules" "$D/node_modules"
printf '{"type":"module"}\n' > "$D/package.json"
"$ROOT/sdk/ts/node_modules/.bin/tsc" "$D/token.ts" --target ES2022 --module ES2022 --skipLibCheck --outDir "$D/generated"
```

```text
["mint","transfer","burn","approve","set_auth","metadata","close"]
wrote …/token.ts
```

The SDK build goes into `$D/sdk-dist`, and the generated client goes into `$D/generated`.
The symlink resolves the checkout's installed dependencies; no published package is required.
The temporary `package.json` selects ES modules for these compiled JavaScript files.

The generation command emits `encodeTransfer`, `TRANSFER_ACCOUNTS`, `decodeEvent`, and `errorName`.
It does not sign or send transactions. The SDK's `Wallet` supplies that part.
`u64` fields use `bigint`, while ID fields use `Uint8Array` in the generated module.

## 2. Fund a wallet and its token holder

Create a wallet with one funded address, then have the CLI create and mint into that address's token holder.

```bash
read -rs -p "Temporary wallet password: " BOMBYX_WALLET_PASSWORD
export BOMBYX_WALLET_PASSWORD
"$BIN" wallet create --file "$D/wallet.json" --kdf-mem-mib 64 --yes >"$D/wallet-create" 2>"$D/wallet-create.log"
WA=$(awk '/^address/{print $2}' "$D/wallet-create")
"$BIN" node-send "${RA[@]}" --key "$D/miner" --to "$WA" --amount 10 >/dev/null
settle
HW=$(acct "$WA")
call "$TP" alice --account "$MINT" --account "$HW:w" \
  --ix "$(enc token init_account "owner=$WA")" --deposit 1:min:73 >/dev/null
call "$TP" auth --account "$MINT:w" --account "$HW:w" --ix "$(enc token mint_to amount=25)" >/dev/null
check 'wallet holder funded' "$(amt "$HW")" 25
```

```text
  ok  wallet holder funded = 25
```

The wallet's index 0 owns 25 token base units before the client runs.
Alice pays for the holder account's storage, and the mint authority signs `mint_to`.
Those CLI transactions do not spend the wallet's funding output, so index 0 remains the signer for the client call.

## 3. Start the wallet bridge

Expose the wallet on a local port and pass its session token through the environment.

```bash
WL=127.0.0.1:$((P+30))
"$BIN" wallet serve --file "$D/wallet.json" "${RA[@]}" --listen "$WL" --idle-lock-mins 0 >"$D/wallet-serve" 2>"$D/wallet.log" &
PIDS+=("$!")
wait_for 'wallet listening' 20 grep -q '#token=' "$D/wallet-serve"
check 'wallet ready' "$(grep -c '#token=' "$D/wallet-serve")" 1
export TUTORIAL_WALLET_URL="http://$WL" TUTORIAL_WALLET_TOKEN="$(sed -n 's/.*#token=//p' "$D/wallet-serve")"
export TUTORIAL_RPC_URL="http://$R" TUTORIAL_RPC_COOKIE="$CK" TUTORIAL_DIR="$D"
export TUTORIAL_PROGRAM="$TP" TUTORIAL_FROM="$HW" TUTORIAL_TO="$HB"
```

```text
  ok  wallet ready = 1
```

`wallet serve` prepares a signed transaction using the encrypted wallet.
The SDK checks that transaction before asking the wallet to confirm it.
Its token is read from the local output file. The tutorial does not print that token.
The node's RPC cookie is separate from the wallet token.

## 4. Send, confirm, and decode the event

Open [client.mjs](code/03-events-and-clients/client.mjs) and inspect the transfer call.
This JavaScript runner imports the generated TypeScript module after compilation and the checkout's TS SDK after compilation.

```javascript
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const dir = process.env.TUTORIAL_DIR;
const { Wallet, fromHex, toHex } = await import(pathToFileURL(`${dir}/sdk-dist/src/index.js`));
const { rpcFromCookie } = await import(pathToFileURL(`${dir}/sdk-dist/src/node.js`));
const { encodeTransfer, TRANSFER_ACCOUNTS, decodeEvent } = await import(pathToFileURL(`${dir}/generated/token.js`));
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
node "$ROOT/docs/en/tutorials/code/03-events-and-clients/client.mjs" | tee "$D/client.log"
check 'wallet/bob/supply' "$(amt "$HW")/$(amt "$HB")/$(u64_at "$MINT" 33)" 0/425/1025
```

```text
generated transfer amount=25
receipt fuel=802358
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
