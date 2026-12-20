# Wallet integration

Connect a web app to [Bombyx Wallet](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip) through `window.bombyx`.

```js
const address = await window.bombyx.connect();
const { txid } = await window.bombyx.sendTransaction({ to: "dbx1…", amountAtoms: "125000000" });
window.bombyx.on("disconnect", () => location.reload());
```

The extension provides `window.bombyx` on HTTPS pages, `http://localhost` and `http://127.0.0.1`. Each method returns a promise. Wait for one request to finish before starting another on the same page. Approval requests expire after five minutes.

## Methods

| Method | Approval | Result |
|---|---|---|
| `connect()` | First time per site | Address of the account the user chose for this site |
| `getAddress()` | No | Connected address; rejects if the site is disconnected |
| `getNetwork()` | No | Network name, for example `bombyx-devnet-pouw` |
| `disconnect()` | No | `true` if the site was connected |
| `signMessage(text)` | Yes | `{network, origin, address, policy, signature}` |
| `signTransaction({to, amountAtoms, network?})` | Yes | `{network, address, tx_hex, txid, spent_hex}`, not submitted |
| `sendTransaction({to, amountAtoms, network?})` | Yes | `{network, address, txid}` after the wallet submits it |
| `signContractCall(call)` | Yes | `{network, address, tx_hex, txid, spent_hex}`, not submitted |
| `sendContractCall(call)` | Yes | `{network, address, txid}` after the wallet submits it |
| `on("disconnect", fn)`, `off("disconnect", fn)` | — | Called when the user disconnects the site, resets the wallet or removes the connected account |

Pass `amountAtoms` as a positive decimal string in atoms. For example, `"100000000"` means 1 BOMX. If you supply `network`, it must match the wallet’s network.

## Contract calls

```js
const { txid } = await window.bombyx.sendContractCall({
  program: "<64 hex digits>",
  accounts: [{ id: "<64 hex digits>", writable: true }],
  data: "<instruction hex>",
});
```

The full form is `{program, accounts: [{id, writable}], data, deposit?, fuelLimit?, network?}`. Use 64 lowercase hex digits for the program and each account ID, and lowercase hex for the instruction data. In `deposit: {account, amountAtoms}`, `account` is an index into `accounts`. Supply `fuelLimit` as a decimal string or omit it to let the wallet estimate it.

The user sees the program, the instruction decoded from the program’s [IDL](idl.md), the simulation result and the change in their token balances. Calls that fail in simulation cannot be approved.
