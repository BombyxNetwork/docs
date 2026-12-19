# Wallet

Create a wallet, receive and send BOMX, back it up, and use it from your browser.

## Wallet extension

Open [Bombyx Wallet](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip) in the Chrome Web Store and select **Add to Chrome**. The setup page opens after installation.

- Select **Create a new wallet** to generate 24 recovery words. Write them down in order and keep them offline. Enter the requested words to check your backup.
- Select **Import a wallet** to restore an existing wallet. Enter your 24 recovery words in order on the setup page.

Set a password to unlock the wallet on this device. You’ll need the recovery words to restore it on another device.

### Accounts and transfers

You can add and name several accounts from the same recovery words. Select an account to see its BOMX balance and BRC-1 tokens.

- To receive funds, select **Receive** and share the account’s address or QR code with the sender.
- To send funds, select **Send**, choose BOMX or a token, then enter the recipient’s address and amount. Check the full address, amount and network fee before confirming. If the recipient needs an account for that token, the wallet creates it first.
- Open **Activity** to check recent transfers and contract calls. You can also look up a transaction by ID in the [explorer](https://explorer.devnet.bombyx.network).

### Site access and security

When a site such as the [faucet](https://faucet.devnet.bombyx.network) asks to connect, choose one account. The site sees only that account’s address. You approve each signature, payment and contract call separately. Before you approve a contract call, review the simulated changes to your token balances. The wallet blocks calls that fail in simulation.

In **Settings**, open **Connected sites** to review or disconnect a site. Use **Auto-lock** to set how long the wallet stays unlocked without activity. To change your password, select **Change password** and enter your current and new passwords.

Before you select **Reset wallet**, make sure you have all 24 recovery words. A reset removes the encrypted wallet, accounts and site connections from this browser. Your funds stay on the blockchain. Import the wallet with your recovery words to regain access.

## Local command line

The examples assume a running node, as in the [Quickstart](quickstart.md), and these connection options:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

The `bombyxd` built from the [bombyx repository](https://github.com/BombyxNetwork/bombyx) signs transactions only for the local network. To send on the public devnet, use `bombyxd-pouw` from the PoUW node image as shown in [Send from the command line](public-devnet.md#send-from-the-command-line).

## How the wallet works

- A wallet is one file, such as `wallet.json`. It holds a 24-word recovery phrase, encrypted with your password.
- Every address comes from the recovery phrase. Addresses are numbered 0, 1, 2, …, and the same words and BIP39 passphrase (if set) always produce the same addresses.
- Keys are decrypted only inside the `bombyxd` process. The node receives only address queries and signed transactions.
- Signatures use ML-DSA, a post-quantum signature scheme.
- The wallet file records the network class. Both the local network and the public devnet use the `dev` class, but the signing binary must match the target chain.

## Create a wallet

```bash
bombyxd wallet create --file wallet.json
```

Choose a password. The wallet prints 24 words once. Write them down in order and keep them offline. It then asks for two of the words to check your backup, and prints address 0:

```
keystore written to wallet.json (net dev)
address dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2
```

| Option | What it does |
|---|---|
| `--bip39-passphrase` | If you set a BIP39 passphrase, you need both the 24 words and that passphrase to recover your funds. If you forget it, the words alone cannot restore access. |
| `--kdf-mem-mib <MiB>` | Memory used to protect the password (64–4096, default 256). Higher is slower to unlock and harder to attack |

## Receive

```bash
bombyxd wallet address --file wallet.json
bombyxd wallet address --file wallet.json --next
bombyxd wallet list --file wallet.json
```

`wallet address` shows address 0 by default. With `--next` it returns the address at `next_index`, then increments the index. A new wallet starts at 0, so the first `--next` can still show address 0 if you have not scanned for payments. Use `wallet list` to see the allocated addresses.

`wallet address --next` prompts for your wallet password and rewrites `wallet.json` to save the updated index. In a script, set `BOMBYX_WALLET_PASSWORD` before capturing the address with command substitution (`$(…)`). Without a terminal for the password prompt, the script can get an empty string.

## Check your balance

```bash
bombyxd wallet balance --file wallet.json "${RPC[@]}"
```

```
   0 dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2 2.00000000 BOMX (1 coins)
total 2.00000000 BOMX
next_index 1
```

The command lists addresses that hold coins. It also finds payments to addresses you created on another device.

## Send

```bash
read -r -p "Recipient address: " RECIPIENT
bombyxd wallet send --file wallet.json "${RPC[@]}" --to "$RECIPIENT" --amount 0.5
```

```
txid b6ebd255066df97de9e1079b7ad1fa00730e8549fe205af69a072bd2fc5b3a84bbdb5999394b5af13e03d9a998bcfb82
fee 0.00014734 BOMX size 7367 change_index 1
```

The wallet pays from any of its addresses and sends the change to a new address of yours (`change_index`). The fee defaults to 2 atoms per byte; set `--fee <atoms>` to change it. 1 BOMX = 100,000,000 atoms.

## Back up and restore

Show the recovery phrase again, or change the password:

```bash
bombyxd wallet show-mnemonic --file wallet.json
bombyxd wallet passwd --file wallet.json
```

Restore a wallet from its recovery phrase into a new file:

```bash
bombyxd wallet restore --file restored.json "${RPC[@]}"
```

If you created the wallet with `--bip39-passphrase`, add that option to `restore` and enter the original passphrase. The wallet also asks for the 24 words and a new password. With the connection options, it scans the chain to find every address you used, then prints the balance.

## Browser wallet

### Connect a website to the extension

The extension provides `window.bombyx` on HTTPS pages, `http://localhost` and `http://127.0.0.1`. Each method returns a promise. Wait for one request to finish before starting another on the same page. Approval requests expire after five minutes.

| Method | What it does |
|---|---|
| `connect()` | Asks the user to choose an account the first time the site connects and returns its address. |
| `getAddress()` | Returns the connected address or rejects the request if the site is disconnected. |
| `getNetwork()` | Returns the wallet’s network name. |
| `disconnect()` | Disconnects the site and returns `true` if it was connected. |
| `signMessage(text)` | Asks the user to sign a message and returns a proof that includes the site origin, network and address. |
| `signTransaction({to, amountAtoms, network?})` | Returns the signed payment without submitting it. |
| `sendTransaction({to, amountAtoms, network?})` | Signs and submits the payment, then returns the network, address and `txid`. |
| `signContractCall(call)` | Returns the signed contract call without submitting it. |
| `sendContractCall(call)` | Signs and submits the call, then returns the network, address and `txid`. |
| `on("disconnect", fn)`, `off("disconnect", fn)` | Register or remove a listener for site disconnection, wallet reset or removal of the connected account. |

Each signing or submission request requires approval. Pass `amountAtoms` as a positive decimal string in atoms. For example, `"100000000"` means 1 BOMX. If you supply `network`, it must match the wallet’s network.

For a contract call, pass `{program, accounts: [{id, writable}], data, deposit?, fuelLimit?, network?}`. Use 64 lowercase hex digits for the program and each account ID, and lowercase hex for the instruction data. In `deposit: {account, amountAtoms}`, `account` is an index into `accounts`. Supply `fuelLimit` as a decimal string or omit it to let the wallet estimate it.

### Open a local wallet in a browser

If you use the command-line wallet, start its local web interface with this command.

```bash
bombyxd wallet serve --file wallet.json "${RPC[@]}"
```

```
http://127.0.0.1:8091/#token=7b31cfa7…
```

Open the printed link in a browser on the same computer and enter your password. From the browser you can send BOMX, view history, call contracts, and sign AI service orders.

- The link contains a session token. Anyone with the link can use the unlocked wallet, so do not share it.
- The wallet listens only on `127.0.0.1` and locks itself after 15 minutes without activity. Change this with `--idle-lock-mins <minutes>`; `0` never locks.
- To show transaction history from the block explorer, add `--explorer <ip:port>`. Without it, history comes from the node and shows up to 50 transactions.

### Watch-only wallet

To view balances on a computer that should never hold your keys, export your addresses:

```bash
bombyxd wallet export-addresses --file wallet.json --count 20 > watch.json
bombyxd wallet serve --watch watch.json "${RPC[@]}"
```

The watch file contains addresses only and cannot sign.

Applications can access the local wallet through its HTTP API. See the [wallet API reference](../specs/wallet-api.md) and the [TypeScript](../developers/typescript.md) and [Python](../developers/python.md) SDKs.

## Multisig addresses

A multisig address needs m signatures out of n keys to spend, for example 2 of 3. It can hold and send BOMX; AI service orders need a single-key address.

The parties first exchange commitments and only then reveal their public keys. This stops a party from choosing its key after seeing the others. Use a key that has never been used. None of these files contains a secret.

Each party creates a commitment and sends it to all the others:

```bash
bombyxd wallet multisig commit --key wallet.json:0 > alice.commit
```

When all commitments have arrived, each party reveals its public key. The command refuses if your own commitment is missing from the list:

```bash
COMMITMENTS=(--commitment alice.commit --commitment bob.commit --commitment carol.commit)
bombyxd wallet multisig reveal --key wallet.json:0 "${COMMITMENTS[@]}" > alice.pub
```

Every party then creates the address, using the same commitment files it used for `reveal`:

```bash
bombyxd wallet multisig create -m 2 "${COMMITMENTS[@]}" --key alice.pub --key bob.pub --key carol.pub --out policy.json
```

The command checks each public key against the commitments, prints the address and writes `policy.json`. Compare the address with the other parties before sending coins to it. The order of the commitments and keys does not change the address.

To spend, one party writes an unsigned draft. Each signer checks the amount and recipient before signing. When m signatures are collected, anyone combines and broadcasts:

```bash
bombyxd wallet multisig balance --policy policy.json "${RPC[@]}"
read -r -p "Recipient address: " RECIPIENT
bombyxd wallet multisig spend --policy policy.json "${RPC[@]}" --to "$RECIPIENT" --amount 2 --out draft.json
bombyxd wallet multisig sign --key wallet.json:0 --draft draft.json --out signed-alice.json
bombyxd wallet multisig sign --key bob.json:0 --draft draft.json --out signed-bob.json
bombyxd wallet multisig combine --draft signed-alice.json --draft signed-bob.json "${RPC[@]}"
```

If more than n − m parties lose their keys, the coins can never be spent.

## Using the wallet in scripts

Commands normally ask for the password in the terminal. Scripts can set these environment variables instead:

| Variable | Used for |
|---|---|
| `BOMBYX_WALLET_PASSWORD` or `BOMBYX_WALLET_PASSWORD_FILE` | Password |
| `BOMBYX_WALLET_MNEMONIC` | Recovery phrase for `restore` |
| `BOMBYX_WALLET_BIP39_PASSPHRASE` | Extra passphrase set with `--bip39-passphrase` |
| `BOMBYX_WALLET_NEW_PASSWORD` | New password for `passwd` |

Add `--yes` to `wallet create` to skip the backup check. Other commands accept `--key wallet.json:<index>` to sign with a wallet address.

## Troubleshooting

| Message | Fix |
|---|---|
| `<file> already exists; refusing to overwrite` | Choose another file name |
| `keystore is for the … network class, this node is …` | The wallet belongs to another network |
| `node is on network bombyx-devnet-pouw (chain_id 43ba…), but this binary signs for bombyx-devnet (chain_id e578…); use the bombyxd build for bombyx-devnet-pouw` | Sign public devnet transfers with `bombyxd-pouw` in the PoUW image as shown in [Send from the command line](public-devnet.md#send-from-the-command-line) |
| `backup check failed; keystore not written` | Run `create` again. It shows a new recovery phrase |
| Browser shows 401 | The session token changed after a restart. Open the new link |
| Browser shows 423 | The wallet locked itself. Enter your password |
