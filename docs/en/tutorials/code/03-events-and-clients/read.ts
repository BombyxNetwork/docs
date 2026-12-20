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
