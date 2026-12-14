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
