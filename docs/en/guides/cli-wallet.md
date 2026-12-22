# Command-line wallet

Create a wallet file, receive and send BOMX, and back it up with `bombyxd wallet`. [Install](install.md) the tools first; `bombyx-wallet` is a shortcut to `bombyxd wallet`.

The examples use a node on this computer, such as one from [Node operations](node-operations.md), and these connection options:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

## How the wallet works

- A wallet is one file, such as `wallet.json`. It holds a 24-word recovery phrase, encrypted with your password.
- Every address comes from the recovery phrase. Addresses are numbered 0, 1, 2, …, and the same words and BIP39 passphrase (if set) always produce the same addresses.
- Keys are decrypted only inside the `bombyxd` process. The node receives only address queries and signed transactions.
- Signatures use ML-DSA, a post-quantum signature scheme.
- The wallet file records the network class. Both the local network and the public devnet use the `dev` class, but the signing binary must match the target chain. The `bombyxd` built from the [bombyx repository](https://github.com/BombyxNetwork/bombyx) signs only for the local network. On the public devnet, send with `reel --network devnet send`; see [Send on the public devnet](#send-on-the-public-devnet).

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

## Send on the public devnet

Inside a [Reel](reel.md) project, Reel signs and sends through the public RPC without a node of your own:

```bash
reel --network devnet send <address> 0.1
```

Without Reel, public devnet transfers are signed with `bombyxd-pouw` from the PoUW node image. Once your [public devnet node](node-operations.md#connect-to-the-public-devnet) has synced, run this from the directory containing `wallet.json`. `wallet send` rewrites the wallet file, so mount the whole directory with write access.

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
IMAGE=$(docker inspect --format '{{.Config.Image}}' bombyx-devnet)
read -r -p "Recipient address: " RECIPIENT &&
docker run --rm -it --network container:bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$PWD:/w" -v "$HOME/.bombyx/devnet-pouw:/data" \
  --entrypoint "$NODE" "$IMAGE" wallet send --file /w/wallet.json \
  --rpc 127.0.0.1:18911 --rpc-cookie /data/node.cookie \
  --to "$RECIPIENT" --amount 0.1
```

Look up the returned `txid` in the [explorer](https://explorer.devnet.bombyx.network).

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

## Local web wallet

Open the wallet file in a browser on the same computer:

```bash
bombyxd wallet serve --file wallet.json "${RPC[@]}"
```

```
http://127.0.0.1:8091/#token=7b31cfa7…
```

Open the printed link and enter your password. From the browser you can send BOMX, view history, call contracts, and sign AI service orders.

- The link contains a session token. Anyone with the link can use the unlocked wallet, so do not share it.
- The wallet listens only on `127.0.0.1` and locks itself after 15 minutes without activity. Change this with `--idle-lock-mins <minutes>`; `0` never locks.
- To show transaction history from the block explorer, add `--explorer <ip:port>`. Without it, history comes from the node and shows up to 50 transactions.

To view balances on a computer that should never hold your keys, serve a watch-only file. It contains addresses only and cannot sign.

```bash
bombyxd wallet export-addresses --file wallet.json --count 20 > watch.json
bombyxd wallet serve --watch watch.json "${RPC[@]}"
```

Applications can use the local web wallet through its HTTP API. See the [wallet API reference](../specs/wallet-api.md) and the [TypeScript](../developers/typescript.md) and [Python](../developers/python.md) SDKs.

## Scripts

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
| `node is on network bombyx-devnet-pouw (chain_id 43ba…), but this binary signs for bombyx-devnet (chain_id e578…); use the bombyxd build for bombyx-devnet-pouw` | [Send with `bombyxd-pouw`](#send-on-the-public-devnet) |
| `backup check failed; keystore not written` | Run `create` again. It shows a new recovery phrase |
| Browser shows 401 | The session token changed after a restart. Open the new link |
| Browser shows 423 | The wallet locked itself. Enter your password |
