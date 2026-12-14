# 事件、IDL 和生成的客户端

根据代币 IDL 生成 TypeScript 指令编码器，并与本地 TS SDK 配合使用。
通过 `wallet serve` 发送 25 个代币基本单位，再解码已确认的转账事件。

## 准备工作

- 在同一 Bash 会话中完成[创建代币](01-token.md)和[沙箱测试](02-testing.md)。
- 按照 [SDK 指南](../guides/sdk.md)安装 Node.js 20 或更高版本及 `sdk/ts` 的现有依赖。
- 保留前两节的开发网、铸币账户和 Bob 的持币账户。

## 1. 导出 IDL 并编译生成的客户端

从合约声明获取指令编码、事件解码和自定义错误名。

源码位于 `chain/contracts/standards/brc1/src/lib.rs`。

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

`instructions!` 将 JSON 嵌入 Wasm 的 `bombyx.idl` 自定义段。
该宏还生成分派代码和处理函数使用的 `events` 辅助函数。
代币转账时，辅助函数依次输出 `EVT`、八字节主题和声明的字段。
每条回执日志还在事件字节之外单独记录来源程序 ID。

重新导出 IDL 并检查其事件名称，再生成独立的 TypeScript 模块。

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

SDK 构建产物写入 `$D/sdk-dist`，生成的客户端写入 `$D/generated`。
符号链接用于解析仓库中已安装的依赖，无需发布包。
临时 `package.json` 指定以 ES 模块方式加载编译出的 JavaScript 文件。

生成命令会输出 `encodeTransfer`、`TRANSFER_ACCOUNTS`、`decodeEvent` 和 `errorName`。
签名和发送交易由 SDK 的 `Wallet` 完成。
生成的模块用 `bigint` 表示 `u64`，用 `Uint8Array` 表示 ID 字段。

## 2. 给钱包和持币账户转入资金

创建一个地址有资金的钱包，再通过 CLI 创建该地址的持币账户并向其中铸造代币。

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

客户端运行前，钱包索引 0 的地址持有 25 个代币基本单位。
Alice 支付持币账户的存储押金，铸币权限人签署 `mint_to`。
这些 CLI 交易没有花费钱包收到的资金，因此客户端仍可使用索引 0 的地址签名。

## 3. 启动钱包桥接服务

在本地端口启动钱包服务，通过环境变量传递会话令牌。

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

`wallet serve` 使用加密钱包准备已签名的交易。
SDK 检查该交易后才请求钱包确认。
会话令牌从本地输出文件读取，教程不会打印它。
节点的 RPC cookie 与钱包令牌相互独立。

## 4. 发送、确认并解码事件

打开 [client.mjs](../en/tutorials/code/03-events-and-clients/client.mjs) 查看转账调用。
这个 JavaScript 脚本导入编译后的 TypeScript 生成模块和本地 TS SDK。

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

`TRANSFER_ACCOUNTS` 保留 IDL 中的账户顺序和可写标志。
指令金额是 `25n`，全程使用整数运算。
`fromIndex: 0` 指定由持币账户的所有者出资签名。
`maxFee` 按 atom 设置交易手续费上限。

等待交易入块后读取回执，再按来源程序筛选日志。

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

生成的 `decodeEvent` 返回包含具名字段的对象。
原始 ID 字段需要先用 `toHex` 转换，再与 CLI 返回的程序和账户 ID 比较。
`logs_hex[i]` 与 `log_programs[i]` 指向同一条日志。
当回执包含其他合约通过跨程序调用（CPI）发出的日志时，来源检查尤为重要。

运行客户端并核对节点上的余额。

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

Bob 现在持有 425 个基本单位，钱包持币账户的余额为零。
供应量为 1,025，因为转账前额外铸造了 25 个单位。
客户端检查已确认的回执、解码后的数量与 ID，以及 Bob 账户记录中的余额。

## 下一步

- [跨程序调用](04-cross-program-calls.md)
- [合约 IDL 参考](../specs/contract-idl.md)
- [TS SDK 指南](../guides/sdk.md)
