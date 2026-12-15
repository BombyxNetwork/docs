# Explorer API

Read blocks, transactions, addresses, orders, providers, contracts, and tokens over plain HTTP and JSON. Use it to build wallets, dashboards, block explorers, and monitoring. The API is served by `bombyx-explorer`, which indexes the chain from a Bombyx node.

## Connect

### Public indexer

Use `https://explorer-api.devnet.bombyx.network` without authentication. The responses below illustrate the format. Use IDs from your own queries for individual records.

```bash
curl -fsS https://explorer-api.devnet.bombyx.network/api/health
```

### Self-hosted indexer

Start a node with [JSON-RPC enabled](../guides/node-operations.md#json-rpc), then start the indexer:

```bash
bombyx-explorer serve --rpc 127.0.0.1:18911 --rpc-cookie node.cookie --db explorer.redb
```

| Option | Default | Description |
|---|---|---|
| `--rpc <ip:port>` | Required | Node JSON-RPC address |
| `--rpc-cookie <file>` | – | Node cookie file. Use either this or `--rpc-user` with `--rpc-password-file` |
| `--rpc-user <name>` | – | RPC user name; requires `--rpc-password-file` |
| `--rpc-password-file <file>` | – | File whose first line is the RPC password; requires `--rpc-user` |
| `--db <file>` | Required | Index database file |
| `--listen <ip:port>` | `127.0.0.1:8094` | HTTP address. Only loopback and private addresses are accepted: private IPv4 ranges and IPv6 `fc00::/7`. To serve the public, use a reverse proxy |
| `--network <name>` | `devnet` | `devnet` or `testnet`. The indexer refuses to start if the node is on another network |
| `--poll-ms <ms>` | `1000` | How often to poll the node, in milliseconds. Minimum 50 |
| `--idl-dir <directory>` | – | Directory of contract IDLs named `<program ID>.json`, used for programs that publish no IDL on chain |
| `--undo-keep <blocks>` | `720` | Number of recent blocks the index can roll back in a chain reorganization. Minimum 1. Set it at least as high as the node's `--undo-keep`. Raising it later does not restore records already deleted |

The base URL is `http://127.0.0.1:8094` by default. No authentication is needed:

```bash
curl http://127.0.0.1:8094/api/health
```

The API is read-only and accepts only `GET`. Every `GET` response carries `Access-Control-Allow-Origin: *`, so web pages on any origin can call it. Responses are JSON, except the event stream at [`/api/stream`](#get-apistream).

## Conventions

### Addresses and IDs

- **Addresses** are returned as Bech32m text: `dbx1…` on devnet, `tbx1…` on testnet, `bx1…` on the main network. Parameters accept Bech32m or 64 hex characters. An address for another network returns 400.
- **IDs** of blocks, transactions, and orders are 96 lowercase hex characters. IDs of programs and contract accounts are 64. Account state, orders, and blocks reflect the best chain only.
- Examples show complete addresses and IDs from a local chain. Use values from your own chain when querying another node.

### Blocks and heights

The chain has two kinds of block. Miners produce **mining blocks**. A **ledger block** is produced every 2 seconds; it includes the next mining blocks and the transactions, and it is the block this API lists. Ledger blocks become **final** by vote, and a final block is never reversed.

- `height` is always a ledger height. `mining_height` counts mining blocks.
- Block rewards, the reward schedule, and order deadlines count mining blocks.
- The reward and fees of a mining block, called its **seat**, are paid 500 mining blocks after the block is included, or burned if its vote key did not take part in voting. Until then they are **pending** and cannot be spent. See [Proof of useful work](../concepts/proof-of-useful-work.md).

### Amounts

Every amount appears twice:

| Form | Example | Description |
|---|---|---|
| `<name>_atoms` | `"1000000000"` | Integer number of atoms, as a decimal string. 1 BOMX is 100,000,000 atoms |
| `<name>_bomx` | `"10.00000000"` | The same amount in BOMX, with exactly 8 decimal places and no rounding |

The tables below list only the `_atoms` field. Each one has a `_bomx` twin. Use `_atoms` for arithmetic.

### Pagination

Lists that page by height take two query parameters:

| Name | Type | Default | Description |
|---|---|---|---|
| `before` | number | None | Return only entries at heights below this one |
| `limit` | number | `20` | Target number of entries. Values above 100 are treated as 100; 0 is an error |

Entries are ordered newest first. Pages never split a height: once `limit` is reached, the remaining entries at that height are still included, so a page can be longer than `limit`. To get the next page, set `before` to the height of the last entry. You get no gaps and no duplicates.

Some lists return their next cursor instead: [`GET /api/orders`](#get-apiorders) returns `next_before`, [`GET /api/transactions`](#get-apitransactions) and the [token lists](#tokens) return `next_cursor`, and [`GET /api/programs`](#get-apiprograms) and [`GET /api/program/{id}/accounts`](#get-apiprogramidaccounts) page by ID with `next_after`.

### Errors

Errors return a JSON object with one field, `error`:

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/blocks?limit=0'
```

```json
{
  "error": "limit must be at least 1"
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid parameter |
| 404 | Not found, or no such endpoint |
| 405 | Method other than `GET` |
| 500 | Internal index error |
| 502 | The node is unreachable, is on a different network from the index, or sent a response that cannot be decoded |
| 503 | Not available: the service is unhealthy ([`/api/health`](#get-apihealth)), nothing is indexed yet ([`/api/issuance`](#get-apiissuance)), or there are too many event streams ([`/api/stream`](#get-apistream)) |

Each request reads the index from one consistent snapshot.

## Status

### GET /api/health

Reports whether the index is up to date. Returns 200 when healthy and 503 otherwise, with the same body, so it can be used directly as a health check.

**Parameters**: none.

**Result**

| Field | Type | Description |
|---|---|---|
| `ok` | boolean | `true` when indexing is not halted, there is no error, and `lag` is at most 2 |
| `indexed_height` | number or null | Height of the latest indexed block; null before the first block |
| `node_height` | number or null | Node height at the last successful poll; null if none has succeeded |
| `lag` | number or null | Blocks the index is behind the node, never below 0; null if either height is null, which also makes `ok` false |
| `halted` | boolean | `true` if indexing has stopped on a data error. It stays stopped until the service is restarted |
| `error` | string or null | Latest error. Connection errors clear after the next successful poll |

If the index itself cannot be read, the response is 503 with only `ok` (`false`) and `error`.

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/health
```

```json
{
  "error": null,
  "halted": false,
  "indexed_height": 1207,
  "lag": 0,
  "node_height": 1207,
  "ok": true
}
```

### GET /api/stats

Returns a summary of the chain and the index.

**Parameters**: none.

**Result**

| Field | Type | Description |
|---|---|---|
| `network` | string | Network name |
| `height` | number or null | Height of the latest indexed block; null before the first block |
| `tip` | string (hex) or null | ID of that block |
| `indexed_height` | number or null | Same as `height` |
| `mining_height` | number or null | Mining height reached by the latest indexed block |
| `node_height` | number or null | Node height at the last successful poll |
| `final_height` | number or null | Height of the node's latest final block at the last successful poll |
| `supply_atoms` | string (atoms) | Coins in circulation: all unspent outputs plus contract account balances. Pending rewards and fees are not included |
| `in_contracts_atoms` | string (atoms) | Part of the supply held in contract accounts |
| `block_reward_atoms` | string (atoms) | Scheduled reward of the next mining block |
| `mempool_txs` | number or null | Transactions in the node's mempool at the last successful poll |
| `avg_block_secs_last_100` | number or null | Average time between the last 100 ledger blocks (fewer on a shorter chain), in whole seconds, rounded down. Null at height 0 and before the first block |
| `error` | string | Latest indexing error. Present only when there is one |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/stats
```

```json
{
  "avg_block_secs_last_100": 2,
  "block_reward_atoms": "1000000000",
  "block_reward_bomx": "10.00000000",
  "final_height": 1117,
  "height": 1207,
  "in_contracts_atoms": "18543000",
  "in_contracts_bomx": "0.18543000",
  "indexed_height": 1207,
  "mempool_txs": 0,
  "mining_height": 2650,
  "network": "bombyx-devnet",
  "node_height": 1207,
  "supply_atoms": "1750000000000",
  "supply_bomx": "17500.00000000",
  "tip": "0ab998b9e79840dbcfbcd1a9337352c135a281b97deedeb95643ae98336d6111cb94ff2aabebbf797d791df717c9f79e"
}
```

## Blocks

### GET /api/blocks

Lists ledger blocks, newest first.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `before` | number | No | Return only blocks below this height |
| `limit` | number | No, default `20` | Number of blocks, at most 100 |

**Result**: an array of blocks.

| Field | Type | Description |
|---|---|---|
| `height` | number | Block height |
| `id` | string (hex) | Block ID |
| `slot` | number | Time slot the block was produced in |
| `timestamp` | number | Block time, in Unix seconds |
| `mining_height` | number | Height of the last mining block included so far |
| `final` | boolean | `true` if the block is final |
| `txs` | number | Number of entries in `txids`: the coinbases of the included mining blocks, then the transactions |
| `mined_blocks` | number | Number of mining blocks included |
| `size` | number | Size of the encoded block, in bytes |
| `fees_atoms` | string (atoms) | Total fees of the block's transactions, including `order_fees_atoms` |
| `order_fees_atoms` | string (atoms) | Part of the fees that comes from order settlements |
| `settled_atoms` | string (atoms) | Rewards and fees paid out by seats that settle in this block |
| `burned_atoms` | string (atoms) | Rewards and fees burned by seats that settle in this block |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/blocks?before=902&limit=2'
```

```json
[
  {
    "burned_atoms": "0",
    "burned_bomx": "0.00000000",
    "fees_atoms": "0",
    "fees_bomx": "0.00000000",
    "final": true,
    "height": 901,
    "id": "0d61dddf033fc4f12a97b1c00a8336c392ee00e40a38a6681bc93b81ae43a639af5e2e0a9dd682937119093959b3a171",
    "mined_blocks": 1,
    "mining_height": 901,
    "order_fees_atoms": "0",
    "order_fees_bomx": "0.00000000",
    "settled_atoms": "1000000000",
    "settled_bomx": "10.00000000",
    "size": 4550,
    "slot": 54055,
    "timestamp": 1796680910,
    "txs": 1
  },
  {
    "burned_atoms": "1000000000",
    "burned_bomx": "10.00000000",
    "fees_atoms": "0",
    "fees_bomx": "0.00000000",
    "final": true,
    "height": 900,
    "id": "80fa8360d5c7c065c7ec358055eba3a75762d43792913676b47b9287ba5042e3ca5d160804024e16eda80c2075d58685",
    "mined_blocks": 1,
    "mining_height": 900,
    "order_fees_atoms": "0",
    "order_fees_bomx": "0.00000000",
    "settled_atoms": "0",
    "settled_bomx": "0.00000000",
    "size": 4550,
    "slot": 53995,
    "timestamp": 1796680790,
    "txs": 1
  }
]
```

### GET /api/block/{height|id}

Returns one ledger block on the best chain.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `height` or `id` | number or string (hex) | Yes | Path. A value made only of digits is read as a height; otherwise it must be a block ID |

**Result**: every field of [`GET /api/blocks`](#get-apiblocks), plus:

| Field | Type | Description |
|---|---|---|
| `parent` | string (hex) | ID of the previous ledger block |
| `leader_key` | string (hex) | Vote key that produced the block |
| `final_epochs` | number | Number of voting epochs final as of this block |
| `tx_root` | string (hex) | Transaction root from the block header |
| `mined` | array of string (hex) | IDs of the included mining blocks, in order. Their coinbases are the first entries of `txids` |
| `txids` | array of string (hex) | Coinbases of the included mining blocks, then the block's transactions, in order |
| `settled_txids` | array of string (hex) | [Settlement entries](#settlement-entries) created in this block. Their positions follow those of `txids` |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/block/901
```

```json
{
  "burned_atoms": "0",
  "burned_bomx": "0.00000000",
  "fees_atoms": "0",
  "fees_bomx": "0.00000000",
  "final": true,
  "final_epochs": 18,
  "height": 901,
  "id": "0d61dddf033fc4f12a97b1c00a8336c392ee00e40a38a6681bc93b81ae43a639af5e2e0a9dd682937119093959b3a171",
  "leader_key": "b3109414d62ff29f99e35dab824d050b55827db617792cf64d5df2450b1b348d9fc1266e3f35617bad5d071f1437bee2",
  "mined": [
    "4f09f3b1f2cc98eb88de5e955994b8494e1c584a4e62e0b6bf0a4a4b673dde7af0b4df9c39a69f3fb56f78a32e2cadab"
  ],
  "mined_blocks": 1,
  "mining_height": 901,
  "order_fees_atoms": "0",
  "order_fees_bomx": "0.00000000",
  "parent": "80fa8360d5c7c065c7ec358055eba3a75762d43792913676b47b9287ba5042e3ca5d160804024e16eda80c2075d58685",
  "settled_atoms": "1000000000",
  "settled_bomx": "10.00000000",
  "settled_txids": [
    "5781b03699021b1b306f970d56c3c2854c30e906f59ccf52790439c8074c9569aa8cc919251df727f2e7b9cf8343e726"
  ],
  "size": 4550,
  "slot": 54055,
  "timestamp": 1796680910,
  "tx_root": "54e63da75a2faa38120a8e361cc7be96ca33df8f75d180bbfe2bd5c10566f39a5b05e4bd8fa79aba069f84f770b7a6a4",
  "txids": [
    "d96a53fc42ed4b62ece89d1825154b037f1f1aa53d3da36668871b390abb3ad3df5c5d11dd559717dd721d7f09eaf669"
  ],
  "txs": 1
}
```

**Errors**

| Status | When |
|---|---|
| 400 | The value is neither a height nor a 96-character block ID |
| 404 | No such block on the best chain |

```bash
curl https://explorer-api.devnet.bombyx.network/api/block/999999999
```

```json
{
  "error": "block not found"
}
```

## Transactions

### GET /api/tx/{txid}

Returns a transaction or a settlement entry. Indexed transactions are looked up first, then the node's mempool.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `txid` | string (hex) | Yes | Path. Transaction ID |

**Result**

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |
| `height` | number or null | Height of the block that contains it; null in the mempool |
| `block_id` | string (hex) or null | ID of that block; null in the mempool |
| `index` | number or null | Position in the block; null in the mempool |
| `timestamp` | number or null | Block time, in Unix seconds; null in the mempool |
| `final` | boolean | `true` if the block is final; `false` in the mempool |
| `kind` | string | `coinbase`, `transfer`, `order`, `deploy`, `call`, or `settlement` |
| `seat` | object | Coinbase and settlement entries only. See [Seats](#seats) |
| `order_action` | string | What the transaction does to an order. See [Order transactions](#order-transactions) |
| `order_id` | string (hex) | Order it opens or acts on |
| `contract` | object | Deploy and call only. See [Contract transactions](#contract-transactions) |
| `contract_in_atoms` | string (atoms) | Deploy and call only. Funds moved into contract accounts: the storage deposit of a deployment, or the deposit of a call |
| `receipt` | object | Indexed deploy and call only. Result of the execution. See [Contract transactions](#contract-transactions) |
| `inputs` | array | Outputs this transaction spends |
| `outputs` | array | Outputs this transaction creates |
| `fee_atoms` | string (atoms) or null | Inputs minus declared outputs minus `contract_in_atoms`. Zero for a coinbase; null if an input amount is unknown |
| `size` | number | Size of the encoded transaction, in bytes |

Each entry of `inputs`:

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction that created the spent output |
| `index` | number | Position of the output in that transaction |
| `value_atoms` | string (atoms) or null | Amount. Null if a mempool transaction spends an output that is not in a block yet; the lock fields are then absent |
| `lock`, … | | Lock fields, below |

Each entry of `outputs`:

| Field | Type | Description |
|---|---|---|
| `index` | number | Output position |
| `appended` | boolean | `false` for outputs declared in the transaction. `true` for outputs added by contract execution, such as withdrawals and refunds of failed calls; these come last and do not affect the fee |
| `value_atoms` | string (atoms) | Amount |
| `lock`, … | | Lock fields, below |
| `spent_by` | string (hex) | ID of the indexed transaction that spent it. Absent while unspent |

The `lock` field says who can spend the output, and decides which other fields sit next to it:

| `lock` | Meaning | Fields |
|---|---|---|
| `pay` | Ordinary payment | `address`: owner, string (address) |
| `bond` | Provider's bond | `provider`: string (address). `order`: the order it is tied to, string (hex); absent if none |
| `escrow` | Customer's order funds | `order_id`: string (hex) |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff
```

```json
{
  "block_id": "566e3f4d2388b2ad88a7ba8d6fcf12b08ed79246422d297ed98e0318d5990b67f48130f96042b5869b7995123b0218bc",
  "fee_atoms": "14734",
  "fee_bomx": "0.00014734",
  "final": true,
  "height": 1023,
  "index": 9,
  "inputs": [
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "index": 0,
      "lock": "pay",
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
      "value_atoms": "1995734605",
      "value_bomx": "19.95734605"
    }
  ],
  "kind": "transfer",
  "outputs": [
    {
      "address": "dbx1qxc4mta5dfsqg3489cp86ssyn7yp7nthjp9ayq73zjk0ktrupzncqvvpf5u",
      "appended": false,
      "index": 0,
      "lock": "pay",
      "value_atoms": "250000000",
      "value_bomx": "2.50000000"
    },
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "appended": false,
      "index": 1,
      "lock": "pay",
      "value_atoms": "1745719871",
      "value_bomx": "17.45719871"
    }
  ],
  "size": 7367,
  "timestamp": 1797135568,
  "txid": "3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff"
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `txid` is not 96 hex characters |
| 404 | Neither indexed nor in the mempool |
| 502 | Not indexed, and the node could not be asked about its mempool |

#### Seats

Each mining block's coinbase pays its reward. The reward and the fees the mining block earned are its seat, which settles 500 mining blocks after inclusion. Fields of `seat`:

| Field | Type | Description |
|---|---|---|
| `mblock_id` | string (hex) | Mining block ID |
| `mining_height` | number | Its mining height |
| `included_height` | number | Height of the ledger block that included it |
| `coinbase` | string (hex) | ID of its coinbase |
| `status` | string | `pending` until the seat settles, then `paid` or `burned` |
| `settled_height` | number | Height of the ledger block in which it settled. Absent while pending |
| `fees_atoms` | string (atoms) | Fees the seat earned. Absent while pending |

A coinbase lists no outputs until its seat is `paid`; a burned seat's coinbase never has any.

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/6e59a8fd77620096983c3950ffeba613125454a982c7a79711f5795c151d1a14e4e31122c899e5dc0869790d9df180f6
```

```json
{
  "block_id": "0ab998b9e79840dbcfbcd1a9337352c135a281b97deedeb95643ae98336d6111cb94ff2aabebbf797d791df717c9f79e",
  "fee_atoms": "0",
  "fee_bomx": "0.00000000",
  "final": false,
  "height": 1207,
  "index": 0,
  "inputs": [],
  "kind": "coinbase",
  "outputs": [],
  "seat": {
    "coinbase": "6e59a8fd77620096983c3950ffeba613125454a982c7a79711f5795c151d1a14e4e31122c899e5dc0869790d9df180f6",
    "included_height": 1207,
    "mblock_id": "2c86def8d73c7bf72cf311ec17bad6bb76da7e6ac3a54a6a7be740294524fbe6d3888532a33ced5333a21618b8c53398",
    "mining_height": 2643,
    "status": "pending"
  },
  "size": 53,
  "timestamp": 1797135936,
  "txid": "6e59a8fd77620096983c3950ffeba613125454a982c7a79711f5795c151d1a14e4e31122c899e5dc0869790d9df180f6"
}
```

#### Settlement entries

When a seat is paid, the ledger block it settles in creates its outputs as settlement entries, listed in the block's `settled_txids`:

- The reward entry uses the coinbase ID. Its outputs are the coinbase's outputs.
- If the seat earned fees, a separate seat-fee entry pays them to the coinbase's first `pay` address, under its own ID.

Querying a seat-fee entry's ID returns:

| Field | Type | Description |
|---|---|---|
| `txid`, `height`, `block_id`, `index`, `timestamp`, `final` | | As for a transaction. `height` and `block_id` are the settling block; `index` follows that block's transactions |
| `kind` | string | `settlement` |
| `entry` | string | `reward` or `seat_fees` |
| `seat` | object | The [seat](#seats) being settled |
| `inputs` | array | Always empty |
| `outputs` | array | Outputs created |
| `value_atoms` | string (atoms) | Total of `outputs` |
| `fee_atoms` | string (atoms) | Always `"0"` |

Querying a coinbase ID returns the coinbase itself, at its inclusion position. Reward entries appear with `kind: "settlement"` in [`GET /api/transactions`](#get-apitransactions).

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/b9f7caba12da15e8c50480e4b0884e9958c7c8479fe78cd2852161389a058031eb2b67c3f798ea5b090cd7d1721c2cb4
```

```json
{
  "block_id": "5be6cf3c741dbd68114df888c07e2be75466c395e1ad1554c27de9fd57783d5bf14b3dc466212f5e88f23d242cd6b906",
  "entry": "seat_fees",
  "fee_atoms": "0",
  "fee_bomx": "0.00000000",
  "final": true,
  "height": 1077,
  "index": 10,
  "inputs": [],
  "kind": "settlement",
  "outputs": [
    {
      "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
      "appended": false,
      "index": 0,
      "lock": "pay",
      "value_atoms": "44716",
      "value_bomx": "0.00044716"
    }
  ],
  "seat": {
    "coinbase": "5c93e4e9a18bf09e81380ace038cdb4c7a1d13c4a93fc9c378da60ed03531fca3c0c0d6b9f7c08e13195919538828018",
    "fees_atoms": "44716",
    "fees_bomx": "0.00044716",
    "included_height": 1014,
    "mblock_id": "c5c63874d531d34c208ea75a595b3d0608b77f91967a5bec76427d96e3b708dd842f6b8d58d3d64c1c71e595673bfffd",
    "mining_height": 1104,
    "settled_height": 1077,
    "status": "paid"
  },
  "timestamp": 1797135676,
  "txid": "b9f7caba12da15e8c50480e4b0884e9958c7c8479fe78cd2852161389a058031eb2b67c3f798ea5b090cd7d1721c2cb4",
  "value_atoms": "44716",
  "value_bomx": "0.00044716"
}
```

#### Order transactions

`order_id` is present when the transaction spends or creates an order's escrow output. `order_action` is one of:

| `order_action` | Meaning |
|---|---|
| `open` | A transfer that opens the order |
| `checkpoint` | Settles the latest receipt; the order stays open |
| `coop_close` | Closes the order by agreement |
| `start_close` | Starts closing |
| `challenge` | Replaces the closing amount with a later receipt |
| `finalize` | Closes the order after the challenge window |
| `deliver` | Provider delivers a micro-batch on chain |
| `dispute` | Customer disputes the delivery |
| `ruling` | Arbitrator rules on the dispute |
| `expire` | Ends a delivery or dispute whose window has passed |

See [AI service orders](../concepts/ai-orders.md) for the full life of an order.

#### Contract transactions

Fields of `contract`. They describe what the transaction asks for, not whether it succeeded:

| Field | Type | Description |
|---|---|---|
| `program_id` | string (hex) | Program called, or created by the deployment |
| `accounts` | array | Accounts the call declares, each with `id` (string, hex) and `writable` (boolean). Empty for a deployment |
| `code_bytes` | number | Deploy only. Size of the program code, in bytes |

Fields of `receipt`:

| Field | Type | Description |
|---|---|---|
| `ok` | boolean | Whether execution succeeded |
| `fuel_used` | number | Fuel consumed |
| `exit_code` | number | Exit code of the program |
| `error` | string or null | Error message; null on success |
| `return_data` | string (hex) | Data returned by the program |
| `logs` | array of string (hex) | Log entries written during execution |
| `log_programs` | array of string (hex) | Program that wrote each entry of `logs`, in the same order. With cross-program calls this can differ from the called program |
| `events` | array | Call only. Decoded form of each entry of `logs`, in the same order. Present when the called program, or any program that wrote a log, has a valid IDL |
| `idl_source` | string | Call only. Where the called program's IDL comes from: `registry`, `chain`, or `operator`. Absent if it has no valid IDL |
| `error_name` | string or null | Failed call only. Name the IDL gives to `exit_code`; null if it gives none. Absent if the called program has no valid IDL |

Each entry of `events` is null if the log cannot be decoded with the IDL of the program that wrote it. Otherwise:

| Field | Type | Description |
|---|---|---|
| `program` | string (hex) | Program that wrote the log |
| `name` | string | Event name |
| `fields` | object | Event fields by name. Values are always strings: decimal integers, `true` or `false`, or hex |

[`GET /api/program/{id}`](#get-apiprogramid) explains where IDLs come from.

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/tx/57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114
```

```json
{
  "block_id": "55a99c31593dbe766a86955b64f58d8523d1f8e5c0a129a40697bd79630a90b4c4f4a0650a6403970861cde41f81aa1c",
  "contract": {
    "accounts": [
      {
        "id": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
        "writable": true
      },
      {
        "id": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc",
        "writable": true
      }
    ],
    "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
  },
  "contract_in_atoms": "0",
  "contract_in_bomx": "0.00000000",
  "fee_atoms": "1228491",
  "fee_bomx": "0.01228491",
  "final": true,
  "height": 1011,
  "index": 8,
  "inputs": [
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "index": 0,
      "lock": "pay",
      "txid": "1f8d65d618ee720c61553b120fc20bc5a03139755315ae4910510ae0a28dde15ad4ce4f3647ad8e5761a69e5a1eaf1d4",
      "value_atoms": "1996963096",
      "value_bomx": "19.96963096"
    }
  ],
  "kind": "call",
  "outputs": [
    {
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "appended": false,
      "index": 0,
      "lock": "pay",
      "spent_by": "3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff",
      "value_atoms": "1995734605",
      "value_bomx": "19.95734605"
    }
  ],
  "receipt": {
    "error": null,
    "events": [
      {
        "fields": {
          "amount": "40000000000",
          "from": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
          "to": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc"
        },
        "name": "transfer",
        "program": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
      }
    ],
    "exit_code": 0,
    "fuel_used": 802386,
    "idl_source": "chain",
    "log_programs": [
      "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
    ],
    "logs": [
      "4556547472616e736665721a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99cf83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc00902f5009000000"
    ],
    "ok": true,
    "return_data": ""
  },
  "size": 7456,
  "timestamp": 1797135544,
  "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114"
}
```

### GET /api/transactions

Lists indexed transactions across the chain or for one address, newest first. Mempool transactions are not included.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `address` | string (address) | No | Only transactions that change this address's `pay` outputs |
| `kind` | string | No | `coinbase`, `transfer`, `order`, `deploy`, `call`, or `settlement` |
| `status` | string | No | `failed` for failed contract executions; `success` for successful ones and all other transactions |
| `from` | number | No | Earliest block time, in Unix seconds, inclusive |
| `to` | number | No | Latest block time, in Unix seconds, inclusive |
| `direction` | string | No | Requires `address`. `in` for a positive balance change, `out` for a negative one |
| `min` | number | No | Requires `address`. Smallest absolute balance change, in atoms, inclusive |
| `max` | number | No | Requires `address`. Largest absolute balance change, in atoms, inclusive |
| `cursor` | string | No | `next_cursor` from the previous page |
| `limit` | number | No, default `20` | Number of transactions, at most 100 |

**Result**

| Field | Type | Description |
|---|---|---|
| `address` | string (address) or null | The `address` filter, normalized; null without one |
| `transactions` | array | Transactions with the fields of [`GET /api/tx/{txid}`](#get-apitxtxid), without decoded `events`, `idl_source`, or `error_name`. [Settlement entries](#settlement-entries) follow the transactions of their block |
| `next_cursor` | string or null | Pass as `cursor`, with the same filters, to get the next page. Null when there are no more |

With `address`, each entry also has `delta_atoms`: the signed change in the address's `pay` outputs.

Each request examines a bounded amount of the chain, so a page can be short, or even empty, while `next_cursor` is not null. Keep requesting until `next_cursor` is null. A cursor has the form `<height>-<index>` and can stop in the middle of a block.

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/transactions?address=dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g&limit=1'
```

```json
{
  "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
  "next_cursor": "1023-9",
  "transactions": [
    {
      "block_id": "566e3f4d2388b2ad88a7ba8d6fcf12b08ed79246422d297ed98e0318d5990b67f48130f96042b5869b7995123b0218bc",
      "delta_atoms": "-250014734",
      "delta_bomx": "-2.50014734",
      "fee_atoms": "14734",
      "fee_bomx": "0.00014734",
      "final": true,
      "height": 1023,
      "index": 9,
      "inputs": [
        {
          "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
          "index": 0,
          "lock": "pay",
          "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
          "value_atoms": "1995734605",
          "value_bomx": "19.95734605"
        }
      ],
      "kind": "transfer",
      "outputs": [
        {
          "address": "dbx1qxc4mta5dfsqg3489cp86ssyn7yp7nthjp9ayq73zjk0ktrupzncqvvpf5u",
          "appended": false,
          "index": 0,
          "lock": "pay",
          "value_atoms": "250000000",
          "value_bomx": "2.50000000"
        },
        {
          "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
          "appended": false,
          "index": 1,
          "lock": "pay",
          "value_atoms": "1745719871",
          "value_bomx": "17.45719871"
        }
      ],
      "size": 7367,
      "timestamp": 1797135568,
      "txid": "3aebc18ef60a6e731af9791d3de3f0101778835a207a5f6f3dd2a5bdd6bfde26dfa5561ec6d50bb793e22d963bd50bff"
    }
  ]
}
```

**Errors**

| Status | When |
|---|---|
| 400 | An unknown `kind`, `status`, or `direction`; a malformed `cursor`; `direction`, `min`, or `max` without `address`; or `min` above `max`, or `from` after `to` |

## Addresses

### GET /api/address/{addr}

Returns an address's balance and transactions. A valid address with no history returns zeros, not 404.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `addr` | string (address) | Yes | Path. Address |
| `before` | number | No | Return only transactions below this height |
| `limit` | number | No, default `20` | See [Pagination](#pagination) |

**Result**

| Field | Type | Description |
|---|---|---|
| `address` | string (address) | Address |
| `balance_atoms` | string (atoms) | Unspent ordinary (`pay`) outputs. All of it can be spent |
| `pending_atoms` | string (atoms) | Mining rewards and fees of [seats](#seats) still pending. Not part of the balance |
| `bonded_atoms` | string (atoms) | Unspent bonds this address holds as a provider. Not part of the balance |
| `mined_atoms` | string (atoms) | All mining rewards and seat fees ever paid to this address, including spent ones |
| `mined_blocks` | number | Number of paid seats whose coinbase paid this address |
| `tx_count` | number | Total number of transactions and settlement entries that involve this address |
| `txs` | array | Transactions and settlement entries, newest first |

Each entry of `txs`:

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |
| `height` | number | Block height |
| `delta_atoms` | string (atoms) | Change in the address's balance; negative when it paid more than it received. Bonds are not counted |

**Example**

A miner's address, with `txs` cut to two of the eight entries returned. A page never splits a height, so all eight settlement entries at height 1207 are returned despite `limit=2`.

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/address/dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca?limit=2'
```

```json
{
  "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
  "balance_atoms": "1742010595701",
  "balance_bomx": "17420.10595701",
  "bonded_atoms": "0",
  "bonded_bomx": "0.00000000",
  "mined_atoms": "1750010771101",
  "mined_blocks": 1750,
  "mined_bomx": "17500.10771101",
  "pending_atoms": "500000000000",
  "pending_bomx": "5000.00000000",
  "tx_count": 1769,
  "txs": [
    {
      "delta_atoms": "1000000000",
      "delta_bomx": "10.00000000",
      "height": 1207,
      "txid": "f60a599e6f0c21d6b664520a46df3e983d1cfcf30267beb769a5a58afc785fab788bc7492b7bb861df4eae462ace581d"
    },
    {
      "delta_atoms": "1000000000",
      "delta_bomx": "10.00000000",
      "height": 1207,
      "txid": "b906aa56b29f0383a246db66695f95cee8b305db684efb03e24a7b970f6b986a9eee65a2c163dbe5a3a7f6ca1668f0ae"
    }
  ]
}
```

### GET /api/accounts

Lists the addresses with the largest balances.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `limit` | number | No, default `20` | Number of addresses, at most 100 |

**Result**

| Field | Type | Description |
|---|---|---|
| `accounts` | array | Addresses, largest `balance_atoms` first. Each has `address`, `balance_atoms`, and `tx_count`, as in [`GET /api/address/{addr}`](#get-apiaddressaddr). Pending rewards are not counted |
| `truncated` | boolean | `true` if the network has more than 10,000 addresses. Only the first 10,000, by address, are then ranked |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/accounts?limit=3'
```

```json
{
  "accounts": [
    {
      "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
      "balance_atoms": "1742010595701",
      "balance_bomx": "17420.10595701",
      "tx_count": 1769
    },
    {
      "address": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "balance_atoms": "1995440036",
      "balance_bomx": "19.95440036",
      "tx_count": 5
    },
    {
      "address": "dbx1q8fh24m29sd73z6kxyvevf98yelgy64r2kka5qvtmjxzskm7ucpms43ts9q",
      "balance_atoms": "1978201392",
      "balance_bomx": "19.78201392",
      "tx_count": 5
    }
  ],
  "truncated": false
}
```

## Mempool

### GET /api/mempool

Lists transactions waiting in the node's mempool, in the node's order.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `limit` | number | No, default `20` | Number of transactions, at most 100. There is no `before` cursor |

**Result**: an array, which can hold fewer than `limit` entries if transactions leave the mempool during the request.

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |
| `size` | number | Size of the encoded transaction, in bytes |
| `fee_atoms` | string (atoms) | Fee. Absent if the transaction spends an output that is not in a block yet |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/mempool?limit=5'
```

```json
[
  {
    "fee_atoms": "14734",
    "fee_bomx": "0.00014734",
    "size": 7367,
    "txid": "7554a957a372d21a7597a5ca385b16e48d82bb3ef64ac77a123109b217091c07787a68791ed6d74bdabfd62200e8ca10"
  }
]
```

**Errors**

| Status | When |
|---|---|
| 502 | The node cannot be reached |

## Issuance

### GET /api/supply

Returns the block reward schedule over a range of mining heights, as segments with a constant reward.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `from` | number | No, default `0` | First mining height |
| `to` | number | No, default the latest indexed mining height | Last mining height, inclusive. Can be in the future. Defaults to 0 before the first block |

**Result**: an array of segments.

| Field | Type | Description |
|---|---|---|
| `height_from` | number | First mining height of the segment |
| `height_to` | number | Last mining height of the segment, inclusive |
| `reward_atoms` | string (atoms) | Scheduled reward of each mining block |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/supply
```

```json
[
  {
    "height_from": 0,
    "height_to": 0,
    "reward_atoms": "0",
    "reward_bomx": "0.00000000"
  },
  {
    "height_from": 1,
    "height_to": 2650,
    "reward_atoms": "1000000000",
    "reward_bomx": "10.00000000"
  }
]
```

**Errors**

| Status | When |
|---|---|
| 400 | `from` is greater than `to` |

### GET /api/issuance

Compares scheduled issuance with the coins actually in circulation. Only settled seats are counted.

**Parameters**: none.

**Result**

| Field | Type | Description |
|---|---|---|
| `height` | number | Latest indexed height |
| `mining_height` | number | Mining height of that block |
| `settled_mining_height` | number | Seats up to this mining height have settled: `mining_height` minus 500, and at least 0 |
| `scheduled_atoms` | string (atoms) | Sum of scheduled rewards from mining height 0 to `settled_mining_height` |
| `supply_atoms` | string (atoms) | Coins in circulation: all unspent outputs plus contract account balances |
| `burned_atoms` | string (atoms) | Rewards and fees of all burned seats |
| `in_contracts_atoms` | string (atoms) | Part of the supply held in contract accounts |
| `schedule` | array | Reward segments from mining height 0 to `settled_mining_height`, as in [`GET /api/supply`](#get-apisupply) |

Transaction fees move coins from the supply to seats, so `scheduled_atoms` equals `supply_atoms` plus `burned_atoms` plus the fees of seats that are still pending.

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/issuance
```

```json
{
  "burned_atoms": "400000000000",
  "burned_bomx": "4000.00000000",
  "height": 1207,
  "in_contracts_atoms": "18543000",
  "in_contracts_bomx": "0.18543000",
  "mining_height": 2650,
  "schedule": [
    {
      "height_from": 0,
      "height_to": 0,
      "reward_atoms": "0",
      "reward_bomx": "0.00000000"
    },
    {
      "height_from": 1,
      "height_to": 2150,
      "reward_atoms": "1000000000",
      "reward_bomx": "10.00000000"
    }
  ],
  "scheduled_atoms": "2150000000000",
  "scheduled_bomx": "21500.00000000",
  "settled_mining_height": 2150,
  "supply_atoms": "1750000000000",
  "supply_bomx": "17500.00000000"
}
```

**Errors**

| Status | When |
|---|---|
| 503 | Nothing is indexed yet |

### GET /api/miners

Shows how the mining blocks included in recent ledger blocks are distributed among miners.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `window` | number | No, default `1000` | Number of latest ledger blocks to look at. Values above 10000 are treated as 10000; 0 is an error |

**Result**

| Field | Type | Description |
|---|---|---|
| `from_height` | number or null | First ledger height in the window; null before the first block |
| `to_height` | number or null | Last ledger height in the window; null before the first block |
| `blocks` | number | Mining blocks included in the window |
| `miners` | array | Miners, most blocks first |

Each mining block is credited to the first `pay` address of its coinbase. Each entry of `miners`:

| Field | Type | Description |
|---|---|---|
| `address` | string (address) | Miner address |
| `blocks` | number | Mining blocks in the window |
| `share_bps` | number | Share of `blocks` in basis points, rounded down: `10000` is 100% |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/miners?window=100'
```

```json
{
  "blocks": 800,
  "from_height": 1108,
  "miners": [
    {
      "address": "dbx1qlga3lsshvw6ec4z8awgs3p8w0473lmkwrrwk3h0zvl27c57dh3uq64zdca",
      "blocks": 800,
      "share_bps": 10000
    }
  ],
  "to_height": 1207
}
```

## Search

### GET /api/search

Works out what a search term refers to.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `q` | string | Yes | A height, an address, or the 96-character ID of a block, transaction, or order |

The term is matched as follows:

- **Digits only**: a block height.
- **96 hex characters**: the first match among blocks, transactions (including the mempool), and orders. If the node cannot be reached, the mempool is skipped.
- **64 hex characters**: an address, only if it has history. Programs and contract accounts are not searched.
- **Anything else**: an address in Bech32m. Any valid address matches, even one with no history.

**Result**

| Field | Type | Description |
|---|---|---|
| `kind` | string | `block`, `tx`, `address`, or `order` |
| `key` | string | Block ID, transaction ID, address, or order ID |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/search?q=901'
```

```json
{
  "key": "0d61dddf033fc4f12a97b1c00a8336c392ee00e40a38a6681bc93b81ae43a639af5e2e0a9dd682937119093959b3a171",
  "kind": "block"
}
```

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/search?q=dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g'
```

```json
{
  "key": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
  "kind": "address"
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `q` is missing or empty, or is not a height, an address on this network, or 96 hex characters |
| 404 | Nothing matches |

## Orders

### GET /api/order/{id}

Returns one AI service order and its history.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Path. Order ID |

**Result**

| Field | Type | Description |
|---|---|---|
| `order_id` | string (hex) | Order ID |
| `status` | string | `open`, `closing`, `pending_delivery`, `disputed`, or `closed`. See below |
| `customer` | string (address) | Customer |
| `provider` | string (address) | Provider |
| `budget_atoms` | string (atoms) | Budget locked by the customer |
| `settled_atoms` | string (atoms) | Total settled so far, before fees; the final amount once closed |
| `seq` | number | Sequence number of the last receipt settled, or micro-batch resolved, on chain before closing started; `0` if none |
| `penalty_atoms` | string (atoms) | Total that rulings take from the provider's bond for the customer, paid when the order closes |
| `deadlines` | object | Time windows and deadlines |
| `events` | array | On-chain history, oldest first |

| `status` | Meaning |
|---|---|
| `open` | Open, with nothing pending |
| `closing` | In the challenge window before closing |
| `pending_delivery` | A delivery is waiting for the customer's review |
| `disputed` | A delivery is waiting for the arbitrator |
| `closed` | Closed |

If several apply, `closed` wins, then `disputed`, `pending_delivery`, and `closing`.

Fields of `deadlines`:

| Field | Type | Description |
|---|---|---|
| `challenge_blocks` | number | Length of the challenge window, in mining blocks |
| `review_blocks` | number | Length of the review window, in mining blocks |
| `arb_blocks` | number | Length of the arbitration window, in mining blocks |
| `close_deadline` | number | Mining height at which the challenge window ends. Present once closing has started |
| `review_deadline` | number | Mining height at which the review window ends. Present while a delivery is pending |
| `arb_deadline` | number | Mining height at which the arbitration window ends. Present while a dispute is pending |

Each entry of `events`:

| Field | Type | Description |
|---|---|---|
| `height` | number | Block height |
| `txid` | string (hex) | Transaction ID |
| `action` | string | One of the [order actions](#order-transactions) |
| `settled_atoms` | string (atoms) | Total settled after this event |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/order/f1ffb828c8ce35b06a771db51b4dee1a6f6adf117ac84f88506733d22a0bdb3e2f7ef240779974d5cb53a1be1f3012d6
```

```json
{
  "budget_atoms": "500000000",
  "budget_bomx": "5.00000000",
  "customer": "dbx1qjc3sfnuwa3msxe9svymkhu0jhqq7xesu32w8lqk3u4lh4ppjyezs3ee726",
  "deadlines": {
    "arb_blocks": 5,
    "challenge_blocks": 5,
    "close_deadline": 1157,
    "review_blocks": 5
  },
  "events": [
    {
      "action": "open",
      "height": 1012,
      "settled_atoms": "0",
      "settled_bomx": "0.00000000",
      "txid": "0d5324f30d8faaa6d35612d977fad1f3ea2be43c8b5ba78586dc79aa3fc86c7d04602db841facec73bfd738aeb2e456f"
    },
    {
      "action": "checkpoint",
      "height": 1013,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "3f48a3fce76e31eab472a4899537f43fb9bdb10c214830104b758873c3b3f7e70e0001f44cbc6bf34413e680aaa691ab"
    },
    {
      "action": "deliver",
      "height": 1014,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "0044f8fe51a980df99d3c409fdb63e02143b79199b1157bc8342501e4f9a8983d92f77fc24d1f333e3147f4da353b6f3"
    },
    {
      "action": "dispute",
      "height": 1015,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "7781af76114412938b4878fdced576e2c3e2054b0fb3986dd74fbf2dd5dbc4c3e10c717ed0d0813f83c8f08c34e00c99"
    },
    {
      "action": "ruling",
      "height": 1016,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "b89fb37a0e583121e58fd55ca12fc14eb8e375890aed8ff13c0358a7477a3e5098bf03d19d5c2bfbc9d9ad53cd764648"
    },
    {
      "action": "start_close",
      "height": 1017,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "42538e7024160e2315933dee0cd1e076b3347bf05673e95f2e8ea22f9c7c030827e7fb78529354bad7c9b357d5473269"
    },
    {
      "action": "challenge",
      "height": 1018,
      "settled_atoms": "100000000",
      "settled_bomx": "1.00000000",
      "txid": "d417d40b6dab2a8b49f58ec906f177b4a7e5e0f81d3bbce7a8c7eddb66131bcb5c7706d8a1dd57f82fd261125a8901de"
    },
    {
      "action": "finalize",
      "height": 1022,
      "settled_atoms": "150000000",
      "settled_bomx": "1.50000000",
      "txid": "ecbfc3c823b4a141620a9a163220959b6883b970988f0d9ed4cdf6dd65bb8815d267c6554f4b364ff2dd1478416d78ed"
    }
  ],
  "order_id": "f1ffb828c8ce35b06a771db51b4dee1a6f6adf117ac84f88506733d22a0bdb3e2f7ef240779974d5cb53a1be1f3012d6",
  "penalty_atoms": "50000000",
  "penalty_bomx": "0.50000000",
  "provider": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
  "seq": 2,
  "settled_atoms": "150000000",
  "settled_bomx": "1.50000000",
  "status": "closed"
}
```

**Errors**

| Status | When |
|---|---|
| 404 | No such order |

### GET /api/orders

Lists orders, most recently opened first.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `party` | string (address) | No | Only orders in which this address takes part |
| `status` | string | No | Only orders with this [status](#get-apiorderid). Any other value returns 400 |
| `before` | number | No | Return only orders opened below this height |
| `limit` | number | No, default `20` | See [Pagination](#pagination) |

**Result**

| Field | Type | Description |
|---|---|---|
| `orders` | array | Orders |
| `next_before` | number or null | Pass as `before` to get the next page; null if there are no more orders |
| `truncated` | boolean | `true` exactly when `next_before` is not null |

Each entry of `orders`:

| Field | Type | Description |
|---|---|---|
| `order_id` | string (hex) | Order ID |
| `status` | string | Order status |
| `opened_height` | number | Height at which the order was opened |
| `roles` | array of string | Roles of `party` in the order: `customer`, `provider`, `gateway`, `arbitrator`. Present only when `party` is given |
| `customer` | string (address) | Customer |
| `provider` | string (address) | Provider |
| `budget_atoms` | string (atoms) | Budget |
| `settled_atoms` | string (atoms) | Total settled so far; the final amount once closed |

With `status`, the server checks orders in batches of 100 and returns every match in the batches it read, so a page can be well over `limit`. It stops after about 10,000 orders, so a page can also be short or empty while more orders remain. Keep requesting pages until `next_before` is null.

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/orders?party=dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044&limit=2'
```

```json
{
  "next_before": null,
  "orders": [
    {
      "budget_atoms": "300000000",
      "budget_bomx": "3.00000000",
      "customer": "dbx1qjc3sfnuwa3msxe9svymkhu0jhqq7xesu32w8lqk3u4lh4ppjyezs3ee726",
      "opened_height": 1023,
      "order_id": "8991e67eb8ab895f3f2d54288ef677647c1123b13bbff4e6ed758fe6e9b49258d86ddce38a968dc1f16d0af0082bf52c",
      "provider": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "roles": [
        "provider"
      ],
      "settled_atoms": "0",
      "settled_bomx": "0.00000000",
      "status": "open"
    },
    {
      "budget_atoms": "500000000",
      "budget_bomx": "5.00000000",
      "customer": "dbx1qjc3sfnuwa3msxe9svymkhu0jhqq7xesu32w8lqk3u4lh4ppjyezs3ee726",
      "opened_height": 1012,
      "order_id": "f1ffb828c8ce35b06a771db51b4dee1a6f6adf117ac84f88506733d22a0bdb3e2f7ef240779974d5cb53a1be1f3012d6",
      "provider": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "roles": [
        "provider"
      ],
      "settled_atoms": "150000000",
      "settled_bomx": "1.50000000",
      "status": "closed"
    }
  ],
  "truncated": false
}
```

### GET /api/order-stats

Returns totals for all orders on the network.

**Parameters**: none.

**Result**

| Field | Type | Description |
|---|---|---|
| `orders` | number | Orders opened |
| `closed` | number | Orders closed |
| `disputes` | number | Disputes raised |
| `settled_atoms` | string (atoms) | Total settled: the sum of the next three amounts |
| `provider_atoms` | string (atoms) | Share paid to providers |
| `dev_fund_atoms` | string (atoms) | Share paid to the development fund |
| `miner_atoms` | string (atoms) | Share left to miners as fees |
| `penalties_atoms` | string (atoms) | Total that rulings awarded to customers out of providers' bonds |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/order-stats
```

```json
{
  "closed": 1,
  "dev_fund_atoms": "1500000",
  "dev_fund_bomx": "0.01500000",
  "disputes": 1,
  "miner_atoms": "3000000",
  "miner_bomx": "0.03000000",
  "orders": 2,
  "penalties_atoms": "50000000",
  "penalties_bomx": "0.50000000",
  "provider_atoms": "145500000",
  "provider_bomx": "1.45500000",
  "settled_atoms": "150000000",
  "settled_bomx": "1.50000000"
}
```

### GET /api/providers

Lists providers by total settled, largest first.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `limit` | number | No, default `20` | Number of providers, at most 100. There is no cursor |

**Result**

| Field | Type | Description |
|---|---|---|
| `providers` | array | Providers, with the fields of [`GET /api/provider/{addr}`](#get-apiprovideraddr) |
| `truncated` | boolean | `true` if the network has more than 10,000 providers. Only the first 10,000, by address, are then ranked |

`truncated` does not tell you whether `limit` cut the list.

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/providers?limit=2'
```

```json
{
  "providers": [
    {
      "address": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
      "closed": 1,
      "disputes": 1,
      "earned_atoms": "145500000",
      "earned_bomx": "1.45500000",
      "orders": 2,
      "penalties_atoms": "50000000",
      "penalties_bomx": "0.50000000",
      "rulings_against": 1,
      "rulings_for": 0,
      "settled_atoms": "150000000",
      "settled_bomx": "1.50000000"
    }
  ],
  "truncated": false
}
```

### GET /api/provider/{addr}

Returns one provider's track record.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `addr` | string (address) | Yes | Path. Provider address |

**Result**

| Field | Type | Description |
|---|---|---|
| `address` | string (address) | Provider address |
| `orders` | number | Orders opened with this provider |
| `closed` | number | How many of them are closed |
| `disputes` | number | Disputes raised by customers |
| `rulings_for` | number | Rulings in the provider's favor |
| `rulings_against` | number | Rulings in the customer's favor |
| `settled_atoms` | string (atoms) | Total settled, before fees |
| `earned_atoms` | string (atoms) | Provider's share of it, after fees |
| `penalties_atoms` | string (atoms) | Total penalties imposed by rulings |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/provider/dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044
```

```json
{
  "address": "dbx1q4gwn5wca8vxqu5hn7ccf6s9x7zg7slvrl2v0yq3vczs3wlsmtgss4u8044",
  "closed": 1,
  "disputes": 1,
  "earned_atoms": "145500000",
  "earned_bomx": "1.45500000",
  "orders": 2,
  "penalties_atoms": "50000000",
  "penalties_bomx": "0.50000000",
  "rulings_against": 1,
  "rulings_for": 0,
  "settled_atoms": "150000000",
  "settled_bomx": "1.50000000"
}
```

**Errors**

| Status | When |
|---|---|
| 404 | No order was ever opened with this provider |

## Contracts

### GET /api/program/{id}

Returns a deployed program, its IDL, and the transactions that involve it.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Path. Program ID |
| `before` | number | No | Return only transactions below this height |
| `limit` | number | No, default `20` | See [Pagination](#pagination) |

**Result**

| Field | Type | Description |
|---|---|---|
| `program_id` | string (hex) | Program ID |
| `deploy_txid` | string (hex) | Transaction that deployed it |
| `height` | number | Height at which it was deployed |
| `code_bytes` | number | Size of the code, in bytes |
| `code_sha256` | string (hex) | SHA-256 of the deployed code. A match with a local build shows the bytes are identical; it does not identify the source |
| `deposit_atoms` | string (atoms) | Storage deposit locked at deployment in the program and its metadata account |
| `idl` | object or null | [IDL](../specs/contract-idl.md#3-json-format); null if there is none or it is invalid |
| `authority` | string (address) or null | Address that can change the registered IDL; null if it has been given up. Absent if the node cannot be reached |
| `idl_source` | string | `registry` if the IDL is [registered on chain](../specs/contract-idl.md#8-on-chain-registration), `chain` if the IDL is embedded in the deployed code, `operator` if it comes from the explorer operator's `--idl-dir`. Present only with a valid IDL |
| `idl_error` | string | Why the IDL is invalid. Present only with an invalid IDL |
| `txs` | array | Contract transactions, newest first |

A registered IDL takes precedence, then one embedded in the code. An operator's IDL file can be at most 16 KiB.

Each entry of `txs`:

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |
| `height` | number | Block height |
| `ok` | boolean | Whether the call succeeded; always `true` for a deployment |
| `writable` | boolean | Whether the call declared this ID as a writable account |
| `program` | boolean | Whether this ID is the program called |
| `deploy` | boolean | Whether the transaction deployed this program |

**Example**

The IDL's `events` and `instructions` are cut to one entry each.

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/program/d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657?limit=2'
```

```json
{
  "authority": "dbx1q8fh24m29sd73z6kxyvevf98yelgy64r2kka5qvtmjxzskm7ucpms43ts9q",
  "code_bytes": 15612,
  "code_sha256": "5f66eb65cd2c4665fac1ca4951c30bafcf32869602b4d29ac449e172dd5d8aec",
  "deploy_txid": "510bd5f50621c3a4c9779975204454a769bb40243422232d391f4e393f39c92487d8b4d27781d2b6e022cbad14ec4f58",
  "deposit_atoms": "16445000",
  "deposit_bomx": "0.16445000",
  "height": 1005,
  "idl": {
    "bombyx_idl": 1,
    "errors": [
      {
        "code": 100,
        "name": "RENOUNCED"
      },
      {
        "code": 101,
        "name": "ALLOWANCE_CHANGED"
      },
      {
        "code": 102,
        "name": "NOT_EMPTY"
      }
    ],
    "events": [
      {
        "fields": [
          {
            "name": "from",
            "type": "id"
          },
          {
            "name": "to",
            "type": "id"
          },
          {
            "name": "amount",
            "type": "u64"
          }
        ],
        "name": "transfer",
        "topic": "7472616e73666572"
      }
    ],
    "instructions": [
      {
        "accounts": [
          {
            "name": "from",
            "signer": false,
            "writable": true
          },
          {
            "name": "to",
            "signer": false,
            "writable": true
          }
        ],
        "args": [
          {
            "name": "amount",
            "type": "u64"
          }
        ],
        "name": "transfer",
        "tag": 3
      }
    ],
    "name": "bombyx-std-brc1",
    "version": "0.1.0"
  },
  "idl_source": "chain",
  "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
  "txs": [
    {
      "deploy": false,
      "height": 1011,
      "ok": true,
      "program": true,
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
      "writable": false
    },
    {
      "deploy": false,
      "height": 1010,
      "ok": true,
      "program": true,
      "txid": "0bb7eeac35df763e1bbf5e570a810dba951cf334b578c144745cb7610d3d77d9f4a8789ffbd9d4e5d59b7c1fb0bad4fe",
      "writable": false
    }
  ]
}
```

**Errors**

| Status | When |
|---|---|
| 404 | No such program has been deployed |

### GET /api/programs

Lists deployed programs in ascending order of ID.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `after` | string (hex) | No | Return only programs after this ID |
| `limit` | number | No, default `20` | Number of programs, at most 100 |
| `hash` | string | No | `1` adds `code_sha256` to each entry. A page then holds at most 10 programs |

**Result**

| Field | Type | Description |
|---|---|---|
| `programs` | array | Programs, each with `program_id`, `deploy_txid`, `height`, `code_bytes`, and `deposit_atoms`, as in [`GET /api/program/{id}`](#get-apiprogramid) |
| `next_after` | string (hex) or null | Pass as `after` to get the next page. Null when there are no more |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/programs?limit=2'
```

```json
{
  "next_after": null,
  "programs": [
    {
      "code_bytes": 15612,
      "deploy_txid": "510bd5f50621c3a4c9779975204454a769bb40243422232d391f4e393f39c92487d8b4d27781d2b6e022cbad14ec4f58",
      "deposit_atoms": "16445000",
      "deposit_bomx": "0.16445000",
      "height": 1005,
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
    }
  ]
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `after` is not 64 hex characters |

### GET /api/program/{id}/accounts

Lists the accounts a program works with: every account declared writable in a successful call to it, except the program itself.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Path. Program ID |
| `after` | string (hex) | No | Return only accounts after this ID |
| `limit` | number | No, default `20` | Number of accounts, at most 100 |

**Result**

| Field | Type | Description |
|---|---|---|
| `accounts` | array | Accounts in ascending order of ID |
| `next_after` | string (hex) or null | Pass as `after` to get the next page. Null when the page has fewer than `limit` entries |

Each entry of `accounts`:

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Account ID |
| `first_height` | number | Height of the first such call |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/program/d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657/accounts
```

```json
{
  "accounts": [
    {
      "first_height": 1008,
      "id": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c"
    },
    {
      "first_height": 1007,
      "id": "3feb0c54f81d36fc2cdfe39ae7e28b79b70ca5b6c2aca4897c4e05723bef559b"
    },
    {
      "first_height": 1006,
      "id": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd"
    },
    {
      "first_height": 1009,
      "id": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc"
    }
  ],
  "next_after": null
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `id` or `after` is not 64 hex characters |
| 404 | No such program has been deployed |

### GET /api/account/{id}

Returns a contract account's current state and the transactions that involve it.

The state is read live from the node, so it can be newer than the index; compare `node_height` with `indexed_height`. `txs` comes from the index.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Path. Account ID |
| `before` | number | No | Return only transactions below this height |
| `limit` | number | No, default `20` | See [Pagination](#pagination) |

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Account ID |
| `network` | string | Network name |
| `source` | string | Always `node` |
| `indexed_height` | number or null | Latest indexed height |
| `node_height` | number | Node height, fetched for this request |
| `state` | string | `latest` if the account exists on the node. `absent` if it does not but the index has transactions for it |
| `txs` | array | Contract transactions, newest first, with the same fields as in [`GET /api/program/{id}`](#get-apiprogramid) |

These fields are present only when `state` is `latest`:

| Field | Type | Description |
|---|---|---|
| `owner` | string (hex) | ID of the program that owns the account. This is not a payment address |
| `owner_kind` | string | `program`; `loader` for the built-in program loader; `unowned` if no program owns it |
| `executable` | boolean | `true` if the account is a program. Its data is then WASM code |
| `balance_atoms` | string (atoms) | Balance |
| `data_len` | number | Full length of the data, in bytes |
| `data_hex` | string (hex) | Data, at most the first 256 bytes |
| `data_truncated` | boolean | `true` if the data is longer than 256 bytes |
| `value_hash` | string (hex) | Hash of the full encoded account. It is not a proof of state |

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/account/1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c?limit=2'
```

```json
{
  "balance_atoms": "473000",
  "balance_bomx": "0.00473000",
  "data_hex": "417ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd8f7e72e041b32af5690c7ce2c9bfc31c2af9e0a294070ce81b1f3f41a6c08273005847f80d000000",
  "data_len": 73,
  "data_truncated": false,
  "executable": false,
  "id": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
  "indexed_height": 1207,
  "network": "bombyx-devnet",
  "node_height": 1207,
  "owner": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
  "owner_kind": "program",
  "source": "node",
  "state": "latest",
  "txs": [
    {
      "deploy": false,
      "height": 1011,
      "ok": true,
      "program": false,
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114",
      "writable": true
    },
    {
      "deploy": false,
      "height": 1010,
      "ok": true,
      "program": false,
      "txid": "0bb7eeac35df763e1bbf5e570a810dba951cf334b578c144745cb7610d3d77d9f4a8789ffbd9d4e5d59b7c1fb0bad4fe",
      "writable": true
    }
  ],
  "value_hash": "9535f6cc5f3e1a891f83b80210c2bcb3714b9d74a3ce65831b204cf343ecff7b8c0357843034f6d97172b22d1f7e6449"
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `id` is not 64 hex characters |
| 404 | The node has no such account and the index has no transactions for it |
| 502 | The node is unreachable, is on another network, or sent an unreadable response, even if the index has transactions |

## Tokens

The explorer recognizes tokens that follow the BRC-1 standard by their account layouts and events. A match does not prove which program issued a token or that its metadata is accurate. Mint and holding state is read live from the node, so it can be newer than the index; each response carries the node's `node_height`.

Token amounts are decimal strings in the token's base units. Divide by 10^`decimals` (0 to 18) to display them; this is unrelated to BOMX's 8 decimal places.

The token lists scan a bounded part of the index per request, so a page can be short, or even empty, while `next_cursor` is not null. Pass `next_cursor` back unchanged as `cursor`, with the same filters, until it is null.

### GET /api/token/{mint}

Returns a mint's current state.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `mint` | string (hex) | Yes | Path. Mint account ID |

**Result**

| Field | Type | Description |
|---|---|---|
| `mint` | string (hex) | Mint account ID |
| `program_id` | string (hex) | Program that owns the mint |
| `authority` | string (hex) or null | ID allowed to mint more; null if minting has been given up |
| `supply` | string | Total supply, in base units |
| `decimals` | number | Decimal places |
| `metadata` | object or null | `name` and `symbol`; null if the mint has no metadata |
| `node_height` | number | Node height when the state was read |

**Example**

```bash
curl https://explorer-api.devnet.bombyx.network/api/token/7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd
```

```json
{
  "authority": "3a6eaaed45837d116ac62332c494e4cfd04d546ab5bb40317b91850b6fdcc077",
  "decimals": 8,
  "metadata": {
    "name": "Silk",
    "symbol": "SILK"
  },
  "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
  "node_height": 1207,
  "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
  "supply": "100000000000"
}
```

**Errors**

| Status | When |
|---|---|
| 400 | `mint` is not 64 hex characters |
| 404 | No such mint, or its program is not indexed |
| 502 | The node is unreachable, is on another network, or sent an unreadable response |

### GET /api/tokens

Lists mints, or token holdings when filtered by owner or mint.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `owner` | string (address) | No | Only holdings of this address |
| `mint` | string (hex) | No | Only holdings of this mint |
| `cursor` | string | No | `next_cursor` from the previous page |
| `limit` | number | No, default `20` | Number of items, at most 100 |

**Result**

| Field | Type | Description |
|---|---|---|
| `items` | array | Mints, or holdings if `owner` or `mint` is given |
| `node_height` | number | Node height when the state was read |
| `scanned` | number | Accounts examined for this page |
| `next_cursor` | string or null | Pass as `cursor` to continue. Null when there are no more |

Without filters, each item has the fields of [`GET /api/token/{mint}`](#get-apitokenmint) except `node_height`. With a filter, each item is a nonzero holding:

| Field | Type | Description |
|---|---|---|
| `mint` | string (hex) | Mint account ID |
| `program_id` | string (hex) | Token program |
| `account` | string (hex) | Holding account ID |
| `owner` | string (hex) | Owner's 32-byte ID |
| `address` | string (address) | The same owner as an address |
| `amount` | string | Amount held, in base units |
| `decimals` | number | Decimal places |

Only accounts that a successful call declared writable are discovered.

**Example**

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/tokens?owner=dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g'
```

```json
{
  "items": [
    {
      "account": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
      "address": "dbx1q3al89czpkv4026gv0n3vn07rrs40nc9zjsrse6qmrul5rfkqsfesdhc57g",
      "amount": "60000000000",
      "decimals": 8,
      "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
      "owner": "8f7e72e041b32af5690c7ce2c9bfc31c2af9e0a294070ce81b1f3f41a6c08273",
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657"
    }
  ],
  "next_cursor": null,
  "node_height": 1207,
  "scanned": 4
}
```

**Errors**

| Status | When |
|---|---|
| 400 | An invalid `owner`, `mint`, or `cursor` |
| 404 | `mint` is given and no such mint exists |
| 502 | The node is unreachable, is on another network, or sent an unreadable response |

### GET /api/token-transfers

Lists token mints, transfers, and burns, newest first.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `mint` | string (hex) | No | Only events of this mint |
| `kind` | string | No | `mint`, `transfer`, or `burn` |
| `cursor` | string | No | `next_cursor` from the previous page |
| `limit` | number | No, default `20` | Number of events, at most 100 |

**Result**

| Field | Type | Description |
|---|---|---|
| `items` | array | Events |
| `node_height` | number | Node height when the state was read |
| `scanned` | number | Transactions examined for this page |
| `unresolved` | number | Events skipped because their mint could not be resolved, for example after an account was closed |
| `next_cursor` | string or null | Pass as `cursor` to continue. Null when there are no more |

Each entry of `items`:

| Field | Type | Description |
|---|---|---|
| `mint` | string (hex) | Mint account ID |
| `program_id` | string (hex) | Token program |
| `kind` | string | `mint`, `transfer`, or `burn` |
| `from` | string (hex) or null | Holding account debited; null for a mint |
| `to` | string (hex) or null | Holding account credited; null for a burn |
| `amount` | string | Amount, in base units |
| `decimals` | number | Decimal places |
| `txid` | string (hex) | Transaction that emitted the event |
| `height` | number | Block height |
| `timestamp` | number | Block time, in Unix seconds |
| `log_index` | number | Position of the event in the transaction's logs |

**Example**

A request continuing from an earlier page. The pages before it held no token events.

```bash
curl 'https://explorer-api.devnet.bombyx.network/api/token-transfers?limit=2&cursor=1016-5-0'
```

```json
{
  "items": [
    {
      "amount": "40000000000",
      "decimals": 8,
      "from": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
      "height": 1011,
      "kind": "transfer",
      "log_index": 0,
      "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
      "timestamp": 1797135544,
      "to": "f83f51466a959b950ccbd6a599453847a586b9dbb37f6d3fb63e72633aeadcdc",
      "txid": "57751ea6279e64bd53d174520bf7ed0b2f1a9af0a5f07e1ba2c9b274274a94f49331b91a27d06db16e618bc58842e114"
    },
    {
      "amount": "100000000000",
      "decimals": 8,
      "from": null,
      "height": 1010,
      "kind": "mint",
      "log_index": 0,
      "mint": "7ecf1b976a685be4f9720b6cf25968a7cbc255036e73c5e5c8003caf84ae66fd",
      "program_id": "d24d3abf967fd840a30b41e248f95deeaaaba275b984bd40d3e8ee3c7881a657",
      "timestamp": 1797135542,
      "to": "1a8f0d04b073ed07d1bbae1a61447754eddfb636e10c2c77062887652fe8d99c",
      "txid": "0bb7eeac35df763e1bbf5e570a810dba951cf334b578c144745cb7610d3d77d9f4a8789ffbd9d4e5d59b7c1fb0bad4fe"
    }
  ],
  "next_cursor": "879-0-0",
  "node_height": 1207,
  "scanned": 256,
  "unresolved": 0
}
```

**Errors**

| Status | When |
|---|---|
| 400 | An invalid `mint`, `kind`, or `cursor` |
| 502 | The node is unreachable, is on another network, or sent an unreadable response |

## Live updates

### GET /api/stream

Streams new blocks and transactions as [server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events). In a browser, use `EventSource`.

**Parameters**: none.

**Events**

| Event | Data | Sent when |
|---|---|---|
| `block` | `{height, id, txs}` | A ledger block is indexed. `txs` is its `txs` count, as in [`GET /api/blocks`](#get-apiblocks) |
| `rollback` | `{height, id}` | A block is removed in a chain reorganization. Sent once per removed block, from the top down, before the blocks that replace them |
| `tx` | `{txid}` | A transaction appears in the node's mempool. At most 1000 are sent per poll; the rest are not announced |

**Example**

```bash
curl -N https://explorer-api.devnet.bombyx.network/api/stream
```

```text
event: block
data: {"height":1208,"id":"cf9e1bbf37051a8b8218314fe37fab986b690159475f9059e264912d3798c310d133d387ebdb551eb305dbc66c9d18a4","txs":8}

event: block
data: {"height":1209,"id":"26d1fb45fdafad87d36c6be12359e519270901b1e32c855ab53ce2a4cf7e5c22c2a5d4d64a68df8412efa449dce08e54","txs":8}

event: tx
data: {"txid":"7554a957a372d21a7597a5ca385b16e48d82bb3ef64ac77a123109b217091c07787a68791ed6d74bdabfd62200e8ca10"}
```

**Staying in sync**

- Events are not replayed. After connecting, fetch the current state from the other endpoints.
- A client that falls more than 256 events behind is disconnected. Connections also close when the service stops. Reconnect, then fetch what you missed.
- A keep-alive comment is sent every 15 seconds.

**Errors**

| Status | When |
|---|---|
| 503 | 256 streams are already open. The body is `{"error": "too many streams"}` |

## See also

- [Explorer indexer and HTTP API specification](../specs/explorer-api.md): normative details
- [Node RPC](node-rpc.md): submit transactions and query a node directly
- [Contract IDL](../specs/contract-idl.md): how events and errors are described
- [AI service orders](../concepts/ai-orders.md): how orders work
- [SDK guide](../guides/sdk.md): client libraries for this API
