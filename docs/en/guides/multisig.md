# Multisig

A multisig address needs m signatures out of n keys to spend, for example 2 of 3. It can hold and send BOMX; AI service orders need a single-key address.

The commands use [command-line wallet](cli-wallet.md) keys and these connection options:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

## Create the address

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

## Spend

One party writes an unsigned draft. Each signer checks the amount and recipient before signing. When m signatures are collected, anyone combines and broadcasts:

```bash
bombyxd wallet multisig balance --policy policy.json "${RPC[@]}"
read -r -p "Recipient address: " RECIPIENT
bombyxd wallet multisig spend --policy policy.json "${RPC[@]}" --to "$RECIPIENT" --amount 2 --out draft.json
bombyxd wallet multisig sign --key wallet.json:0 --draft draft.json --out signed-alice.json
bombyxd wallet multisig sign --key bob.json:0 --draft draft.json --out signed-bob.json
bombyxd wallet multisig combine --draft signed-alice.json --draft signed-bob.json "${RPC[@]}"
```

If more than n − m parties lose their keys, the coins can never be spent.
