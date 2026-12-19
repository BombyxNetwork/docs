# 事件、IDL 和生成的客户端

根据代币的 IDL 生成 TypeScript 客户端，通过本地钱包发送 25 个代币基本单位，再解码已确认的转账事件。

## 准备工作

- 在同一 Bash 会话中完成[创建代币](01-token.md)和[沙箱测试](02-testing.md)，并保持节点运行。
- Node.js 20.19 或更高版本及 npm。[TypeScript SDK](../developers/typescript.md) 会安装在临时客户端项目中。

## 1. 导出 IDL 并编译生成的客户端

[BRC-1 合约](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/brc1/src/lib.rs)在其 `#[program]` 模块中声明 `#[event]` 结构体和一个 `#[error_code]` 枚举。它们作为 JSON IDL 嵌入 Wasm 的 `bombyx.idl` 段。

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

事件以结构体名去掉 `Event` 后缀命名，所以 `TransferEvent` 即 `transfer`。错误在 IDL 中为 `RENOUNCED`、`ALLOWANCE_CHANGED` 和 `NOT_EMPTY`。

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

把 [JavaScript 脚本](../en/tutorials/code/03-events-and-clients/client.mjs)复制到客户端项目，安装 SDK 并编译生成的模块。

```bash
(
  cd "$D/client"
  cp "$D/docs/docs/en/tutorials/code/03-events-and-clients/client.mjs" .
  printf '{"private":true,"type":"module"}\n' > package.json
  npm install @bombyx/sdk@0.1.0 typescript
  ./node_modules/.bin/tsc token.ts --target ES2022 --module ES2022 --skipLibCheck --outDir generated
)
```

模块导出 `encodeTransfer`、`TRANSFER_ACCOUNTS`、`decodeEvent` 和 `errorName`，`u64` 用 `bigint`，ID 用 `Uint8Array`。签名和发送由 SDK 的 `Wallet` 完成。

## 2. 给钱包和持币账户转入资金

创建临时钱包，转入 10 BOMX 作手续费，并向其持币账户铸造 25 个代币。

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

## 3. 启动钱包桥接服务

钱包服务只监听本机回环地址，会话令牌通过环境变量传给客户端。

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

## 4. 发送、确认并解码事件

`client.mjs` 用生成的编码器和账户列表发送转账：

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

`fromIndex: 0` 由持币账户的所有者签名；`maxFee` 按 atom 限定手续费上限。

等待入块后，只解码代币程序发出的日志：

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

`logs_hex[i]` 与 `log_programs[i]` 对应同一条日志；回执含其他合约的 CPI 日志时，来源检查尤为重要。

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

Bob 现持有 425；第 2 步额外铸造了 25，供应量为 1,025。

## 下一步

- [跨程序调用](04-cross-program-calls.md)
- [合约 IDL 参考](../specs/contract-idl.md)
- [TypeScript SDK](../developers/typescript.md)
