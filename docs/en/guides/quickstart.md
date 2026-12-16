# Quickstart

Join the public devnet with a wallet or build a local node, mine test coins and send a transfer.

## Join the public devnet

Install the [wallet](https://wallet.devnet.bombyx.network), copy your receiving address and request BOMX from the [faucet](https://faucet.devnet.bombyx.network). Search for the address in the [explorer](https://explorer.devnet.bombyx.network). See [Public devnet](public-devnet.md) for network settings and endpoints.

## Run a local network

The local node and the public devnet node both use host port `18911`. If the public devnet node is running, [stop it](public-devnet.md#connect-a-node) before starting the local node.

The `bombyxd` built from the bombyx repository below runs only a local network. To follow the public devnet, [run the PoUW node in Docker](public-devnet.md#connect-a-node).

Build a Bombyx node, create a wallet, mine test coins on a local network, and send your first transaction. This takes about 10 minutes, most of it compiling.

### 1. Install the prerequisites

- Git
- Rust 1.85 or later, installed with [rustup](https://rustup.rs)

### 2. Build the node

```bash
git clone https://github.com/BombyxNetwork/bombyx.git
cd bombyx/chain
cargo build --release -p bombyxd
export PATH="$PWD/target/release:$PATH"
```

Check that it works:

```bash
bombyxd --help
```

### 3. Create a wallet

```bash
bombyxd wallet create --file wallet.json
```

Choose a password when asked. The wallet then prints 24 words. Write them down in order: they are the only way to recover the wallet. To confirm your backup, it asks you to type two of the words back.

You will see your first address:

```
keystore written to wallet.json (net dev)
address dbx1qsqe9uwq56hawthxv7qwlvkprdp0h7c9smh5lcaangcdhrc7kxk2q3qvnk7
```

Addresses on the development network start with `dbx1`.

### 4. Create a vote key

A node that produces blocks signs them with a vote key. Derive one from your wallet:

```bash
bombyxd wallet vote-key --file wallet.json --out vote.json
```

Enter the wallet password, then choose a password for `vote.json`. The command prints the vote key:

```
vote keystore written to vote.json
0bc795b49686b142c5e3963fa24edf4db0a0c37ecc9379287fb23c8f28d33a35ccf23850b376cc6e9fe49bc966b13eed
```

To use a key that is not tied to your wallet, run `bombyxd wallet vote-key --random --out vote.json` instead.

### 5. Mine the first blocks

Block rewards become spendable when they settle, 500 mining blocks after the block that earned them. Mine the first 1,000 blocks offline so you start with coins to spend:

```bash
bombyxd --data node.redb mine --key wallet.json:0 --blocks 1000 --vote-keystore vote.json
```

Enter the wallet password and the vote key password. This takes under a minute and prints a line per block, ending with:

```
mining_height 1000 mined 892118626732f799ae40d4246c1406322c0eb18e85d19a4903ffb5bde9d251d708659afd80c21f5f0cd785c7e5991ec1 height 1000 id 4ad399b3e399359c13e424d114cde166df1aa6c5f9a1ee70bb873ec8954d1ef6629218fd80b238d809cb0afd2e27d4da
```

To avoid the password prompt, put the vote key password on the first line of a file and add `--vote-password-file <file>`.

### 6. Start the node

```bash
bombyxd --data node.redb run --max-outbound 0 --json-rpc 127.0.0.1:18911 \
  --vote-keystore vote.json --mine-key wallet.json:0 --mine-interval-ms 100
```

This starts a single-node development network that keeps mining, paying each block reward to address 0 of your wallet. Enter both passwords again. The node keeps running in this terminal and prints a line for every mining block:

```
[node] json-rpc on 127.0.0.1:18911
[miner] height 1001 id 6daea874416c694abc9060b83604f62c6258a4a3c62f323c13233893c823feecd2b2e6c9b2389b0195cd934e462e2e5d seal 0.004s -> Accepted
```

The chain has two kinds of blocks. Miners produce mining blocks, which earn the rewards. Every two seconds, the node that holds the slot's vote key adds a ledger block, which includes the newest mining blocks and the waiting transactions. `height` in the node's replies counts ledger blocks and `mining_height` counts mining blocks. Once a ledger block is final, it can no longer be reversed.

### 7. Check your balance

Open a second terminal in the same `bombyx/chain` directory and run:

```bash
export PATH="$PWD/target/release:$PATH"
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyxd wallet balance --file wallet.json "${RPC[@]}"
```

```
   0 dbx1qsqe9uwq56hawthxv7qwlvkprdp0h7c9smh5lcaangcdhrc7kxk2q3qvnk7 1240.00000000 BOMX (124 coins)
total 1240.00000000 BOMX
next_index 1
```

`node.cookie` holds the password the node created for local connections. Each mining block pays 10 BOMX. The rewards of the first 400 blocks of a new network are not paid out, so your balance starts with the blocks after those that have already settled, and grows as the node keeps mining.

### 8. Send a transaction

Create a second address and send 1.5 BOMX to it. Enter your wallet password when prompted, then paste just the address starting with `dbx1` at the `Recipient address:` prompt. Omit the leading index.

```bash
bombyxd wallet address --file wallet.json --next
read -r -p "Recipient address: " RECIPIENT &&
bombyxd wallet send --file wallet.json "${RPC[@]}" --to "$RECIPIENT" --amount 1.5
```

```
txid e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620
fee 0.00014734 BOMX size 7367 change_index 2
```

Your balance usually updates within seconds. Run `wallet balance` again. Address 1 holds 1.5 BOMX, and the change from the payment went to a new address:

```
   1 dbx1q8nwspmjnkjdduw7pyadwdsmlnjptceqp0as3nt28v23xqwxxy4nsx5zyss 1.50000000 BOMX (1 coins)
   2 dbx1qxgl58x2nm6hfrs84z20plnamuqrcn0eu6uxyj7uyxq9460lkvftqap7m8v 8.49985266 BOMX (1 coins)
```

Once the payment is in a block, `txstatus` can show `"status":"confirmed"` with `"final":false`. On a new single-node network, finality can take several minutes. Replace `<txid>` with the transaction ID from the previous step and repeat the query until you see `"final":true` as in the example below.

```bash
bombyxd rpc "${RPC[@]}" txstatus '["<txid>"]'
```

```
{"block":"5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068","final":true,"height":1051,"status":"confirmed"}
```

To stop the node, press Ctrl-C in its terminal.

## Next steps

- [Wallet](wallet.md): backups, the browser wallet, and multisig addresses
- [Node operations](node-operations.md): connect nodes and use the JSON-RPC interface
- [Contract quickstart](contract-quickstart.md): write and deploy a smart contract
- [Mining](mining.md): join a mining pool
- [AI service customers](ai-service-customer.md): pay for AI inference with BOMX
