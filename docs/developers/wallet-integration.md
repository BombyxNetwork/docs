# 钱包接入

通过 `window.bombyx` 将网页应用连接到 [Bombyx Wallet](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip)。

```js
const address = await window.bombyx.connect();
const { txid } = await window.bombyx.sendTransaction({ to: "dbx1…", amountAtoms: "125000000" });
window.bombyx.on("disconnect", () => location.reload());
```

钱包扩展在 HTTPS 页面、`http://localhost` 和 `http://127.0.0.1` 上提供 `window.bombyx`。每个方法都返回一个 Promise。同一页面请等待当前请求结束后再发起下一次请求。等待用户批准的请求会在 5 分钟后过期。

## 方法

| 方法 | 需要批准 | 结果 |
|---|---|---|
| `connect()` | 每个网站首次连接时 | 用户为该网站选择的账户地址 |
| `getAddress()` | 否 | 已连接的地址；网站未连接时拒绝请求 |
| `getNetwork()` | 否 | 网络名称，例如 `bombyx-devnet-pouw` |
| `disconnect()` | 否 | 网站此前已连接时返回 `true` |
| `signMessage(text)` | 是 | `{network, origin, address, policy, signature}` |
| `signTransaction({to, amountAtoms, network?})` | 是 | `{network, address, tx_hex, txid, spent_hex}`，不提交 |
| `sendTransaction({to, amountAtoms, network?})` | 是 | 钱包提交后返回 `{network, address, txid}` |
| `signContractCall(call)` | 是 | `{network, address, tx_hex, txid, spent_hex}`，不提交 |
| `sendContractCall(call)` | 是 | 钱包提交后返回 `{network, address, txid}` |
| `on("disconnect", fn)`、`off("disconnect", fn)` | — | 用户断开网站连接、重置钱包或移除已连接的账户时触发 |

`amountAtoms` 是以 atom 为单位的正整数，用十进制字符串表示。例如，`"100000000"` 表示 1 BOMX。如果传入 `network`，其值必须与钱包当前的网络一致。

## 合约调用

```js
const { txid } = await window.bombyx.sendContractCall({
  program: "<64 hex digits>",
  accounts: [{ id: "<64 hex digits>", writable: true }],
  data: "<instruction hex>",
});
```

完整参数为 `{program, accounts: [{id, writable}], data, deposit?, fuelLimit?, network?}`。程序 ID 和每个账户 ID 均为 64 位小写十六进制字符串，指令数据也用小写十六进制表示。`deposit: {account, amountAtoms}` 中的 `account` 是 `accounts` 数组的下标。`fuelLimit` 使用十进制字符串，省略时由钱包自动估算。

用户会看到程序、按程序 [IDL](idl.md) 解码的指令、模拟结果以及自己代币余额的变化。模拟失败的调用无法批准。
