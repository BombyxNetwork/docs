# Node operations

Run a Bombyx node, connect it to other nodes, and query it over JSON-RPC.

## Connect to the public devnet

Build the PoUW node in Docker from the [mining repository](https://github.com/BombyxNetwork/mining). Run the commands below in the same Bash session.

Building the PoUW node image needs about 6 GiB of memory at its peak. Make sure Docker has at least 8 GiB available, and stop other containers if needed.

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
scripts/build-images.sh pouw
source scripts/image-tag.sh
IMAGE="bombyx-pouw-node:$POUW_TAG"
```

The build prints the image name on the `built:` line. The tag script sets `POUW_TAG` to the matching tag. Start a node with a separate data directory. Docker publishes JSON-RPC only on the host’s loopback address. The node allows the Docker bridge gateway to forward host requests.

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
DATA="$HOME/.bombyx/devnet-pouw"
mkdir -p "$DATA"
GATEWAY=$(docker network inspect bridge --format '{{(index .IPAM.Config 0).Gateway}}')
docker run -d --init --name bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$DATA:/data" -p 127.0.0.1:18911:18911 \
  --entrypoint "$NODE" "$IMAGE" --network devnet --data /data/node.redb run \
  --connect seed.devnet.bombyx.network:18444 \
  --json-rpc 0.0.0.0:18911 --rpc-allow "$GATEWAY/32"
```

Once the node starts, query it with the CLI in the container.

```bash
docker exec bombyx-devnet "$NODE" rpc --rpc 127.0.0.1:18911 \
  --rpc-cookie /data/node.cookie getinfo
```

Check that `network` is `bombyx-devnet-pouw` and `chain_id` is `43badec6b724a0d0cf936e777471f1e8bbabbababbb7a2877d20e27da512d6495a9f5a2e511945b9529de1563bfb3e7e`. Run the command again to check that `height` is increasing. Compare it with the [explorer height](https://explorer-api.devnet.bombyx.network/api/stats).

On the host, the node writes `node.redb` and `node.cookie` under `$HOME/.bombyx/devnet-pouw`. Test the mapped port and cookie with curl. Use the same address and cookie file for [bombyx-client](ai-service-customer.md).

```bash
printf 'user = "%s"\n' "$(cat "$DATA/node.cookie")" | curl -fsS -K - \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo","params":[]}' http://127.0.0.1:18911/
```

Use `docker stop bombyx-devnet` to stop the node and `docker start bombyx-devnet` to resume syncing.

## Start an isolated network

The `bombyxd` you build from the bombyx repository runs a local devnet. Build it with Git and Rust 1.85 or later:

```bash
git clone https://github.com/BombyxNetwork/bombyx.git
cd bombyx/chain
cargo build --release -p bombyxd
export PATH="$PWD/target/release:$PATH"
```

The local node and the public devnet node both use host port `18911`. Stop `bombyx-devnet` before starting a local node.

```bash
bombyxd --data node.redb run --listen 127.0.0.1:18901 --json-rpc 127.0.0.1:18911
```

The node stores the whole chain in `node.redb` and prints a log line for every block it accepts:

```
[node] bombyx-devnet listening on 127.0.0.1:18901
[node] json-rpc on 127.0.0.1:18911
```

It runs until you press Ctrl-C or send the `stop` RPC call.

### Options

| Option | Default | What it does |
|---|---|---|
| `--data <file>` | `bombyx-devnet.redb` | Chain data file |
| `--listen <ip:port>` | Off | Accept connections from other nodes |
| `--connect <host:port>` | — | Always stay connected to this node. Repeatable |
| `--seed <host:port>` | — | Ask this node for the addresses of other nodes. Repeatable |
| `--max-outbound <n>` | `8` | Number of nodes to connect to automatically |
| `--allow-private` | Off | Accept loopback and private addresses from other nodes. Use only on private networks |
| `--json-rpc <ip:port>` | Off | Enable the JSON-RPC interface |
| `--rpc-allow <CIDR>` | — | Allow JSON-RPC clients from this network. Required for a non-loopback `--json-rpc` address |
| `--mine-key <key>` | Off | Mine blocks and pay the rewards to this key. Requires `--vote-keystore` |
| `--mine-interval-ms <ms>` | `0` | Wait between mining attempts |
| `--vote-keystore <file>` | Off | Vote key for producing ledger blocks, voting, and serving mining templates. Repeatable |
| `--vote-password-file <file>` | — | File whose first line is the password of every vote keystore. Without it the node asks on the terminal |
| `--vote-guard <file>` | `<data file>.vote-guard.redb` | Record that stops a vote key from signing two conflicting blocks. Keep it with the vote keystores |

`--data` and `--network` apply to every command and can go before or after the subcommand. Run `bombyxd run --help` for the full list.

All connections between nodes are encrypted with ML-KEM, a post-quantum key exchange.

## Connect several nodes

Start a second node and point it at the first:

```bash
bombyxd --data node2.redb run --listen 127.0.0.1:18902 --json-rpc 127.0.0.1:18912 \
  --connect 127.0.0.1:18901
```

The second node downloads the chain from the first and then follows new blocks. A node that only follows the chain needs no vote key.

## Produce blocks

The chain has two kinds of blocks. Miners produce **mining blocks**, which earn the block rewards. Every two seconds a **ledger block** follows; it is signed by the vote key that leads that slot and includes the newest mining blocks and the waiting transactions. Ledger heights and mining heights are counted separately: `height` in RPC results is the ledger height, and `mining_height` is the mining height.

A node that produces blocks needs a vote key. Create one from a wallet, or a random one:

```bash
bombyxd wallet vote-key --file wallet.json --out vote.json
bombyxd wallet vote-key --random --out vote.json
```

Then start the node with the vote key and a mining key:

```bash
bombyxd --data node.redb run --listen 127.0.0.1:18901 --json-rpc 127.0.0.1:18911 \
  --vote-keystore vote.json --mine-key wallet.json:0
```

`--mine-key` takes a wallet address, such as `wallet.json:0` for address 0 of a wallet, or a single key created with `bombyxd keygen --out <file>`. External miners and pools also need the node to have a vote key loaded, because templates come from it, but the node itself does not need `--mine-key`.

### Rewards and finality

Each mining block earns 10 BOMX. The reward settles **500 mining blocks** after the block that earned it and becomes spendable then. Until it settles, [`getseat`](../reference/node-rpc.md#getseat) shows it as `pending`; after that, `paid` or `burned`. On a new network the rewards of the first 400 mining blocks are burned.

A ledger block becomes **final** once enough vote keys confirm it, or at the latest 720 mining blocks later. Final blocks are never reversed. Wallets and services treat a payment as complete when its block is final; `txstatus` and `gettx` report `final`.

To start a new devnet with coins to spend, mine the first blocks offline before starting the node:

```bash
bombyxd --data node.redb mine --key wallet.json:0 --blocks 1000 --vote-keystore vote.json
```

## JSON-RPC

The node answers JSON-RPC 2.0 requests over HTTP (`POST /`) and WebSocket. The full method list is in the [Node RPC reference](../specs/node-rpc.md).

### Authentication

Every request needs HTTP Basic authentication. By default the node writes a random password to a cookie file next to the data file, such as `node.cookie`, and replaces it at every start. The file contains one line, `__cookie__:<password>`, which is the user name and password.

To use a fixed password instead, start the node with `--rpc-user <name> --rpc-password-file <file>`. The node reads the first line of the file.

The node accepts connections only from loopback and the networks listed in `--rpc-allow`. Do not expose JSON-RPC to the internet: anyone with the password can control the node.

### Call a method

Every `bombyxd` client command takes the same connection options. Store them in a shell array:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyxd rpc "${RPC[@]}" getinfo
```

```
{"chain_id":"e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078","final_height":1099,"height":1189,"mempool":{"bytes":0,"txs":0},"mining_height":2504,"network":"bombyx-devnet","orphans":0,"peers":0,"state_root":"534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b","tip":"89c89b7acefc811b2b2248c6228be42b71cfbf59264c01703c8ef3c58712812f876902516602aa9e053765a9610419e0","version":"0.1.0"}
```

`bombyxd rpc <method> [params]` takes parameters as a JSON array or object. String results print as they are; other results print as one line of JSON. Errors print to stderr and exit with code 1:

```
error: rpc -32601: method not found: nosuch
```

With curl:

```bash
curl -s --user "$(cat node.cookie)" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getblockhash","params":[0]}' http://127.0.0.1:18911/
```

```
{"id":1,"jsonrpc":"2.0","result":"1149fea1c1b979c1cd15bd6b61ab13f56638842291253b09a3050b9e893f5d18c2defead7bd63425cc2d10dcae5877e7"}
```

### Common methods

| Task | Command |
|---|---|
| Chain heights and tip | `bombyxd node-info "${RPC[@]}"` |
| Connected nodes | `bombyxd node-peers "${RPC[@]}"` |
| Block ID at a height | `bombyxd rpc "${RPC[@]}" getblockhash '[1]'` |
| Block | `bombyxd rpc "${RPC[@]}" getblock '[1, 1]'` |
| Transaction | `bombyxd rpc "${RPC[@]}" gettx '["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]'` |
| Transaction status | `bombyxd rpc "${RPC[@]}" txstatus '["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]'` |
| Coins at an address | `bombyxd rpc "${RPC[@]}" getutxos '["dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2"]'` |
| Transactions of an address | `bombyxd rpc "${RPC[@]}" getaddresstxs '["dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2"]'` |
| Reward of a mining block | `bombyxd rpc "${RPC[@]}" getseat '[1400]'` |
| Fee estimate | `bombyxd rpc "${RPC[@]}" estimatefee` |
| Ban an IP address for an hour | `bombyxd rpc "${RPC[@]}" ban '["<ip>", 3600]'` |
| Stop the node | `bombyxd rpc "${RPC[@]}" stop` |

Amounts in RPC results are decimal strings in atoms. 1 BOMX = 100,000,000 atoms.

## Send a transfer with a single key

The [command-line wallet](cli-wallet.md) guide covers payments from a wallet. To pay from a single key file:

```bash
read -r -p "Recipient address: " RECIPIENT
bombyxd node-send "${RPC[@]}" --key miner --to "$RECIPIENT" --amount 1.5
```

```
txid 2bf49635bccf3ac0a25fc63437e3598f4ae0485a2780e07215ba9a7399cf99791cbcba43efd5685a147901fc928b1892
fee 0.00014734 BOMX size 7367
```

`--amount` is in BOMX with up to 8 decimal places. The fee defaults to 2 atoms per transaction byte; set `--fee <atoms>` to change it.

## Troubleshooting

| Message | Fix |
|---|---|
| `HTTP 401` | Wrong cookie file, or the node restarted and wrote a new cookie |
| `unexpected argument '--rpc 127.0.0.1:18911 --rpc-cookie node.cookie' found` | zsh does not split string variables into words. Define `RPC` as an array: `RPC=(…)` |
| `insufficient spendable funds` | Block rewards have not settled yet (500 mining blocks), or a pending transaction already spends the coins |
| `--mine-key needs --vote-keystore` | A mining node needs a vote key. Create one with `bombyxd wallet vote-key` |
| `address is for the … network, this node runs …` | The address belongs to another network |
| `testnet requires real PoUW certificates …` | The `bombyxd` built from the bombyx repository runs a local devnet only. Remove `--network testnet` |
| The node refuses to start with a non-loopback `--json-rpc` address | Add `--rpc-allow <CIDR>` |
