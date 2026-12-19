# 事件、IDL 和生成的客户端

根据代币的 IDL 生成 TypeScript 客户端，通过本地钱包发送 25 个代币基本单位，再解码已确认的转账事件。

## 准备工作

- 在同一 Bash 会话中完成[创建代币](01-token.md)和[沙箱测试](02-testing.md)。保持 Reel 节点运行，沿用铸币账户和 Bob 的持币账户。
- 安装 Node.js 20.19 或更高版本及 npm。下文会在临时客户端项目中安装 [TypeScript SDK](../developers/typescript.md)。

## 1. 导出 IDL 并编译生成的客户端

[BRC-1 合约源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.0/chain/contracts/standards/brc1/src/lib.rs)中的声明决定了指令编码、事件解码和自定义错误名。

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

在代币项目中导出 Wasm 模块的 IDL，列出事件名称。把生成的 TypeScript 模块保存到单独的客户端目录。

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

从已下载的文档仓库把 [JavaScript 脚本](../en/tutorials/code/03-events-and-clients/client.mjs)复制到客户端项目，并在其中安装 SDK 和 TypeScript。本地编译器输出 `generated/token.js`，`package.json` 指示 Node.js 按 ES 模块加载它。括号内的命令执行完毕后，当前目录仍是代币项目。

```bash
(
  cd "$D/client"
  cp "$D/docs/docs/en/tutorials/code/03-events-and-clients/client.mjs" .
  printf '{"private":true,"type":"module"}\n' > package.json
  npm install @bombyx/sdk@0.1.0 typescript
  ./node_modules/.bin/tsc token.ts --target ES2022 --module ES2022 --skipLibCheck --outDir generated
)
```

生成命令会输出 `encodeTransfer`、`TRANSFER_ACCOUNTS`、`decodeEvent` 和 `errorName`。
签名和发送交易由 SDK 的 `Wallet` 完成。
生成的模块用 `bigint` 表示 `u64`，用 `Uint8Array` 表示 ID 字段。

## 2. 给钱包和持币账户转入资金

为临时钱包设置密码。下面的命令跳过备份检查，只从输出中保留首个地址，因此这个钱包只用于本地练习。从 `dev:0` 转入 10 BOMX，用于支付钱包交易的手续费。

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

客户端运行前，钱包索引 0 的地址持有 25 个代币基本单位。
Alice 支付持币账户的存储押金，铸币权限人签署 `mint_to`。
这些 CLI 交易没有花费钱包收到的资金，因此客户端仍可使用索引 0 的地址签名。

## 3. 启动钱包桥接服务

让钱包服务只监听本机回环地址，通过环境变量把会话令牌传给客户端。请勿分享令牌。节点 RPC 使用单独的身份验证 cookie。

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

`wallet serve` 使用加密钱包准备已签名的交易。
SDK 检查该交易后才请求钱包确认。
会话令牌取自临时目录中的服务启动输出。

## 4. 发送、确认并解码事件

查看 `client.mjs` 中的转账调用。SDK 的 Node.js 入口负责读取 RPC cookie，生成的模块提供账户列表、指令编码器和事件解码器。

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

Bob 现在持有 425 个基本单位，钱包持币账户的余额为零。
供应量为 1,025，因为转账前额外铸造了 25 个单位。
客户端检查已确认的回执、解码后的数量与 ID，以及 Bob 账户记录中的余额。

## 下一步

- [跨程序调用](04-cross-program-calls.md)
- [合约 IDL 参考](../specs/contract-idl.md)
- [TS SDK 指南](../guides/sdk.md)
