# Wallet

Create a wallet, receive and send BOMX, back it up, and use it from your browser.

The examples assume a running node, as in the [Quickstart](quickstart.md), and these connection options:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

## How the wallet works

- A wallet is one file, such as `wallet.json`. It holds a 24-word recovery phrase, encrypted with your passphrase.
- Every address comes from the recovery phrase. Addresses are numbered 0, 1, 2, …, and the same phrase always produces the same addresses.
- Keys are decrypted only inside the `bombyxd` process. The node receives only address queries and signed transactions.
- Signatures use ML-DSA, a post-quantum signature scheme.
- A wallet belongs to one network. A devnet wallet refuses to work with a node on another network.

## Create a wallet

```bash
bombyxd wallet create --file wallet.json
```

Choose a passphrase. The wallet prints 24 words once. Write them down in order and keep them offline. It then asks for two of the words to check your backup, and prints address 0:

```
keystore written to wallet.json (net dev)
address dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2
```

| Option | What it does |
|---|---|
| `--bip39-passphrase` | Add an extra passphrase to the recovery phrase. Without it, the 24 words cannot recover your funds |
| `--kdf-mem-mib <MiB>` | Memory used to protect the passphrase (64–4096, default 256). Higher is slower to unlock and harder to attack |

## Receive

```bash
bombyxd wallet address --file wallet.json             # address 0
bombyxd wallet address --file wallet.json --next      # a new address
bombyxd wallet list --file wallet.json                # all addresses you have created
```

Use a new address for each payer if you want to keep payments apart.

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

Show the recovery phrase again, or change the passphrase:

```bash
bombyxd wallet show-mnemonic --file wallet.json
bombyxd wallet passwd --file wallet.json
```

Restore a wallet from its recovery phrase into a new file:

```bash
bombyxd wallet restore --file restored.json "${RPC[@]}"
```

The wallet asks for the 24 words and a new passphrase. With the connection options, it scans the chain to find every address you used, then prints the balance.

## Browser wallet

```bash
bombyxd wallet serve --file wallet.json "${RPC[@]}"
```

```
http://127.0.0.1:8091/#token=7b31cfa7…
```

Open the printed link in a browser on the same computer and enter your passphrase. From the browser you can send BOMX, view history, call contracts, and sign AI service orders.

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

Applications can drive the browser wallet through its HTTP API. See the [wallet API reference](../specs/wallet-api.md) and the [SDK guide](sdk.md).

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

Commands normally ask for the passphrase in the terminal. Scripts can set these environment variables instead:

| Variable | Used for |
|---|---|
| `BOMBYX_WALLET_PASSWORD` or `BOMBYX_WALLET_PASSWORD_FILE` | Passphrase |
| `BOMBYX_WALLET_MNEMONIC` | Recovery phrase for `restore` |
| `BOMBYX_WALLET_BIP39_PASSPHRASE` | Extra passphrase set with `--bip39-passphrase` |
| `BOMBYX_WALLET_NEW_PASSWORD` | New passphrase for `passwd` |

Add `--yes` to `wallet create` to skip the backup check. Other commands accept `--key wallet.json:<index>` to sign with a wallet address.

## Troubleshooting

| Message | Fix |
|---|---|
| `<file> already exists; refusing to overwrite` | Choose another file name |
| `keystore is for the … network class, this node is …` | The wallet belongs to another network |
| `backup check failed; keystore not written` | Run `create` again. It shows a new recovery phrase |
| Browser shows 401 | The session token changed after a restart. Open the new link |
| Browser shows 423 | The wallet locked itself. Enter your passphrase |
