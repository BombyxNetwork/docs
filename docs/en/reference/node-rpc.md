# Node RPC reference

The node RPC lets wallets, miners, explorers, and other services read the chain, submit transactions, and receive live notifications from a Bombyx node. It is a JSON-RPC 2.0 API over HTTP and WebSocket.

Use this guide to make requests and interpret results. See the [Node RPC specification](../specs/node-rpc.md) for transport, limits and method contracts.

## Connect

### Public RPC

Send one JSON-RPC request per HTTPS POST to `https://rpc.devnet.bombyx.network/`. No credentials are needed. Check [public RPC limits](../guides/public-devnet.md#public-rpc-limits) for supported methods and rates. Use your own node for batches, subscriptions and administration.

```bash
curl -fsS -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo","params":[]}' https://rpc.devnet.bombyx.network/
```

Match the response `id` to your request and check for `error` even on HTTP 200. For `-32601`, check the method name. For `-32602`, check the parameter types and lengths. The public endpoint returns HTTP 403 for unavailable methods. On HTTP 429, wait before retrying.

In [`getinfo`](#getinfo), `height` and `tip` identify the latest ledger block. `final_height` marks the last final ledger block. Rewards and deadlines use `mining_height`.

- Pass a ledger height to [`getblockhash`](#getblockhash), then pass the resulting block ID to [`getreceipts`](#getreceipts) to check contract execution.
- Pass a 96-digit hexadecimal transaction ID to [`txstatus`](#txstatus) to check inclusion.
- Pass a 64-digit hexadecimal account ID to [`getaccount`](#getaccount) to inspect contract state.

### Start your own node

JSON-RPC is off by default. Turn it on with `--json-rpc`:

```bash
bombyxd --data node.redb run --listen 127.0.0.1:18901 --json-rpc 127.0.0.1:18911
```

| Option | Description |
|---|---|
| `--json-rpc <ip:port>` | Address to listen on |
| `--rpc-allow <CIDR>` | Also accept clients from this network. Repeatable. Required when `--json-rpc` is not a loopback address; otherwise the node does not start |
| `--rpc-user <name>` | Use a fixed user name instead of a cookie. Requires `--rpc-password-file` |
| `--rpc-password-file <file>` | File whose first line is the password. Requires `--rpc-user` |

Loopback clients are always accepted. A connection from any other address outside the `--rpc-allow` networks is closed without a response.

### Authenticate

On a self-hosted node, every HTTP request and every WebSocket upgrade needs HTTP Basic authentication. There are two ways to set the credentials:

- **Cookie (default).** At each start, the node writes `__cookie__:<64 hex characters>` to a file that only its owner can read. The file sits next to the data file and has the extension `.cookie`: for `node.redb` it is `node.cookie`. Its contents are the user name and password. Each start creates a new password, and the `stop` method deletes the file.
- **User name and password.** Start the node with `--rpc-user <name> --rpc-password-file <file>`. No cookie file is written. The user name cannot contain `:`, and passwords cannot be given on the command line.

Anyone with these credentials can control the node, including stopping it.

### Send a request

Send `POST /` with a JSON-RPC body:

```bash
curl -s --user "$(cat node.cookie)" -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"getinfo"}' http://127.0.0.1:18911/
```

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
    "final_height": 1099,
    "height": 1189,
    "mempool": {
      "bytes": 0,
      "txs": 0
    },
    "mining_height": 2504,
    "network": "bombyx-devnet",
    "orphans": 0,
    "peers": 0,
    "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
    "tip": "89c89b7acefc811b2b2248c6228be42b71cfbf59264c01703c8ef3c58712812f876902516602aa9e053765a9610419e0",
    "version": "0.6.0"
  }
}
```

`bombyxd rpc` makes the same call from the command line:

```bash
bombyxd rpc --rpc 127.0.0.1:18911 --rpc-cookie node.cookie getinfo
```

Pass parameters as a JSON array or object after the method name:

```bash
bombyxd rpc --rpc 127.0.0.1:18911 --rpc-cookie node.cookie getblockhash '[183]'
```

With password authentication, replace `--rpc-cookie` with `--rpc-user` and `--rpc-password-file`. The command prints only the result: strings as they are, everything else as one line of JSON. On failure it prints `error: rpc <code>: <message>` to stderr, followed by the error data if there is any, and exits with code 1.

### Parameters

`params` can be an array in the order of the method's parameter table, or an object with the parameter names. These two are equivalent:

```json
{"jsonrpc":"2.0","id":1,"method":"getblock","params":[183,0]}
```

```json
{"jsonrpc":"2.0","id":1,"method":"getblock","params":{"block":183,"verbosity":0}}
```

Omit an optional parameter or pass `null` to use its default. Extra array entries and unknown names are errors.

### Batches

Send an array of 1 to 50 requests to run them in one round trip. The response is an array in the same order.

```json
[
  {"jsonrpc":"2.0","id":1,"method":"getinfo"},
  {"jsonrpc":"2.0","id":2,"method":"getmempool"}
]
```

A request without an `id` is a notification: the node runs it but does not reply. If a whole HTTP request consists of notifications, the response is HTTP 204 with no body.

### WebSocket

Open a WebSocket to `ws://<ip:port>/` with the same Basic authentication. Each text frame holds one request or one batch, and replies arrive as text frames. All methods work over WebSocket. [Subscriptions](#subscriptions) work only there.

## Conventions

### Encodings

| Value | Encoding |
|---|---|
| Amounts | Decimal string in atoms, such as `"150000000"`. 1 BOMX = 100,000,000 atoms |
| Block IDs, transaction IDs, order IDs | 96 lowercase hex characters |
| Program IDs, account IDs | 64 lowercase hex characters |
| Binary data, such as transactions and blocks | Lowercase hex, without `0x` |
| Heights, counts, sizes, gas | JSON number, below 2^53 |
| Times | JSON number, Unix seconds |
| Address parameters | Bech32m text for the node's network, such as `dbx1…`, or 64 hex characters |

### Heights and finality

The chain has two kinds of blocks. Miners produce **mining blocks**, which carry the block reward. Every two seconds a **ledger block** follows; it includes the newest mining blocks and orders the transactions. `height` is always a ledger height. `mining_height` counts mining blocks; order deadlines and reward settlement use it.

A block is **final** once enough vote keys confirm it, or at the latest when it is 720 mining blocks deep. Final blocks are never reversed. Treat a payment as complete when its block is final.

Most lookups return `null` when nothing matches. The examples use a local chain. Addresses and IDs are complete. An ellipsis (`…`) marks omitted binary data.

### Limits

| Item | Limit | When exceeded |
|---|---|---|
| Connections, including WebSocket | 64 | HTTP 503, and the connection closes |
| Request body or WebSocket message | 8 MiB | HTTP 413; a WebSocket closes |
| Requests in a batch | 50 | One `-32600` error for the whole batch |
| Time to send the request headers | 10 s | The connection closes |
| Time to send the request body | 10 s | HTTP 408 |
| `newtip` and `newtx` subscriptions per connection | 16 together | Error `-32005` |
| `addr:` subscriptions per connection | 64 | Error `-32005` |
| Unread notifications per connection | 256 | The WebSocket closes with code 1008 |

### Errors

A request that reaches the JSON-RPC layer gets HTTP 200, even if it fails. The response then has an `error` object with a `code`, a `message`, and sometimes `data`:

```json
{
  "error": {
    "code": -32601,
    "message": "method not found: nosuchmethod"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

| Code | Meaning |
|---|---|
| `-32700` | The request is not valid JSON |
| `-32600` | Invalid request object, empty batch, or batch of more than 50 |
| `-32601` | Method not found |
| `-32602` | Wrong number, type, or format of parameters. Includes hex of the wrong length and addresses for another network |
| `-32603` | Internal node error, such as a storage failure |
| `-32001` | Transaction rejected. `data` is the reason |
| `-32002` | Block rejected. `data` is the reason |
| `-32003` | Unknown or expired mining template |
| `-32004` | The method is available only over WebSocket |
| `-32005` | Too many subscriptions on this connection |
| `-32006` | Another `simulatecall` is running |

Failures before the JSON-RPC layer use an HTTP status:

| Status | Meaning |
|---|---|
| 400 | The request body could not be read |
| 401 | Missing or wrong credentials. Includes the header `WWW-Authenticate: Basic realm="bombyxd"` |
| 405 | Not a `POST` and not a WebSocket upgrade |
| 408 | The request body took longer than 10 seconds |
| 413 | The request body is larger than 8 MiB |
| 503 | 64 connections are already open |

## Chain

### getinfo

Returns the state of the node and its best chain.

**Parameters**

None.

**Result**

| Field | Type | Description |
|---|---|---|
| `network` | string | Network name |
| `chain_id` | string (hex) | Chain ID |
| `height` | number | Ledger height of the best chain |
| `mining_height` | number | Mining height of the best chain |
| `final_height` | number | Ledger height of the newest final block |
| `tip` | string (hex) | ID of the newest ledger block on the best chain |
| `state_root` | string (hex) | Root hash of all contract accounts after the tip block |
| `peers` | number | Number of connected nodes |
| `mempool.txs` | number | Transactions in the mempool |
| `mempool.bytes` | number | Total size of those transactions, in bytes |
| `orphans` | number | Blocks held while the node waits for their parent block |
| `version` | string | Node software version |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getinfo"}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
    "final_height": 1099,
    "height": 1189,
    "mempool": {
      "bytes": 0,
      "txs": 0
    },
    "mining_height": 2504,
    "network": "bombyx-devnet",
    "orphans": 0,
    "peers": 0,
    "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
    "tip": "89c89b7acefc811b2b2248c6228be42b71cfbf59264c01703c8ef3c58712812f876902516602aa9e053765a9610419e0",
    "version": "0.6.0"
  }
}
```

### getblockhash

Returns the ID of the ledger block at a height on the best chain.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `height` | number | Yes | Ledger height |

**Result**

string (hex): the block ID, or `null` if the height is above the tip.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblockhash", "params": [1051]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068"
}
```

A height above the tip:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblockhash", "params": [1000000000]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": null
}
```

### getblock

Returns a ledger block by height or ID.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `block` | number or string | Yes | Ledger height on the best chain, or a block ID. An ID can also name a block on a side chain |
| `verbosity` | number | No, default `1` | `0` returns the encoded block as hex, `1` an object with transaction IDs, `2` an object with full transactions |

**Result**

`null` if the block does not exist. With `verbosity` `0`, string (hex): the encoded block. Otherwise an object:

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Block ID |
| `height` | number | Ledger height |
| `mining_height` | number | Mining height after this block: the height of the newest mining block it or its ancestors include |
| `active` | boolean | `true` if the block is on the best chain, `false` if it is on a side chain |
| `final` | boolean | `true` if the block is final |
| `size` | number | Size of the encoded block, in bytes |
| `header` | object | The header fields listed under [`getblockheader`](#getblockheader), from `version` to `hex` |
| `mined[].id` | string (hex) | ID of a mining block this block includes |
| `mined[].height` | number | Its mining height |
| `mined[].coinbase` | string (hex) | ID of its block reward transaction |
| `aux.votes` | number | Votes the block carries |
| `aux.evidence` | number | Evidence of double signing the block carries |
| `aux.final_proof` | boolean | `true` if the block carries a proof that makes earlier blocks final |
| `txids` | array of strings (hex) | Transaction IDs in block order: the reward transactions of `mined` first, then the other transactions. Only with `verbosity` `1` |
| `txs` | array of objects | Transactions in the same order. Only with `verbosity` `2` |
| `txs[].txid` | string (hex) | Transaction ID |
| `txs[].hex` | string (hex) | Encoded transaction |

**Example**

The block below includes eight mining blocks; the response shows the first, and the first and last transaction IDs.

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblock", "params": ["5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068", 1]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "active": true,
    "aux": {
      "evidence": 0,
      "final_proof": false,
      "votes": 1
    },
    "final": true,
    "header": {
      "aux_root": "0b5f268be566f23323d1a5fc50e4b17191b49d8df0287e4a457be63b38045ad19d3aa4fcbab5832a4bd6f4998226ea10",
      "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
      "final_epochs": 68,
      "hex": "01000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…",
      "leader_key": "0bc795b49686b142c5e3963fa24edf4db0a0c37ecc9379287fb23c8f28d33a35ccf23850b376cc6e9fe49bc966b13eed",
      "mined_root": "2a3fa76039c9d99be07d8f017f0158ec3753e343e4b2a667a50871d37878a174e6e1b12b4277e74857f534ef8247023d",
      "parent": "362f12bd5bb808db3bd7412a1dc1098c836a13f660b0d5545e2f5f6ae6c451ff2aca59ae8c234a42b78593583ad33f29",
      "slot": 280541,
      "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
      "time": 1797133882,
      "tx_root": "cfb1ab64ae43cafd925f9b56910abc571bca1fbf1656ac5f881296ea81639dcb033d08b7c2aeaa1f48926fa50db2b92d",
      "version": 1
    },
    "height": 1051,
    "id": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "mined": [
      {
        "coinbase": "fb6fac44bf4cf03628fbdc733d2e55015d85cdfb7219720395e608e7569c3be1216dd25b15575566370b053fedff7e92",
        "height": 1393,
        "id": "c3cdc1aebdbf7b91582d064479be52ed716ddbdc9324bdaae375ae7b23d61a713ecc7e97123d79c280b38ab72b42bbf7"
      }
    ],
    "mining_height": 1400,
    "size": 26852,
    "txids": [
      "fb6fac44bf4cf03628fbdc733d2e55015d85cdfb7219720395e608e7569c3be1216dd25b15575566370b053fedff7e92",
      "e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"
    ]
  }
}
```

With `verbosity` `0`:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblock", "params": [1051, 0]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "01000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…"
}
```

**Errors**

`-32602` if `block` is neither a height nor a block ID, or `verbosity` is above 2:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblock", "params": ["xyz"]}
```

Response:

```json
{
  "error": {
    "code": -32602,
    "message": "block must be a height or a 96-hex block id"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

### getblockheader

Returns a ledger block header by height or ID.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `block` | number or string | Yes | Ledger height on the best chain, or a block ID. An ID can also name a block on a side chain |

**Result**

`null` if the block does not exist. Otherwise an object:

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Block ID |
| `height` | number | Ledger height |
| `mining_height` | number | Mining height after this block: the height of the newest mining block it or its ancestors include |
| `active` | boolean | `true` if the block is on the best chain, `false` if it is on a side chain |
| `final` | boolean | `true` if the block is final |
| `version` | number | Block format version |
| `chain_id` | string (hex) | Chain ID |
| `slot` | number | Slot the block was produced in. Slots are 2 seconds long |
| `time` | number | Slot start time, in Unix seconds |
| `parent` | string (hex) | ID of the previous ledger block |
| `mined_root` | string (hex) | Root hash of the mining blocks the block includes |
| `tx_root` | string (hex) | Root hash of the block's transactions |
| `state_root` | string (hex) | Root hash of all contract accounts after this block |
| `leader_key` | string (hex) | Vote key that signed the block |
| `final_epochs` | number | Number of voting epochs final as of this block |
| `aux_root` | string (hex) | Root hash of the votes and evidence the block carries |
| `hex` | string (hex) | Encoded header, 364 bytes |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getblockheader", "params": [1051]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "active": true,
    "aux_root": "0b5f268be566f23323d1a5fc50e4b17191b49d8df0287e4a457be63b38045ad19d3aa4fcbab5832a4bd6f4998226ea10",
    "chain_id": "e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915daa8cc426725314437b8829684aa0ef072aa82078",
    "final": true,
    "final_epochs": 68,
    "height": 1051,
    "hex": "01000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…",
    "id": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "leader_key": "0bc795b49686b142c5e3963fa24edf4db0a0c37ecc9379287fb23c8f28d33a35ccf23850b376cc6e9fe49bc966b13eed",
    "mined_root": "2a3fa76039c9d99be07d8f017f0158ec3753e343e4b2a667a50871d37878a174e6e1b12b4277e74857f534ef8247023d",
    "mining_height": 1400,
    "parent": "362f12bd5bb808db3bd7412a1dc1098c836a13f660b0d5545e2f5f6ae6c451ff2aca59ae8c234a42b78593583ad33f29",
    "slot": 280541,
    "state_root": "534a82a8c81be27781c28b4218c1a8600b4e10cd35148aea7d7eaed04d6a517420d52b9245de46d123e2630d45f8949b",
    "time": 1797133882,
    "tx_root": "cfb1ab64ae43cafd925f9b56910abc571bca1fbf1656ac5f881296ea81639dcb033d08b7c2aeaa1f48926fa50db2b92d",
    "version": 1
  }
}
```

### getseat

Returns the reward state of a mining block. Each mining block's reward, together with the fees it earned as a ledger leader, settles 500 mining blocks after it: it is either paid to the block's payout address or burned, if the block's vote key did not take part in voting.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `mining_height` | number | Yes | Mining height on the best chain |

**Result**

`null` if the best chain has no mining block at that height. Otherwise an object:

| Field | Type | Description |
|---|---|---|
| `mblock_id` | string (hex) | ID of the mining block |
| `mining_height` | number | Its mining height |
| `status` | string | `pending` until the reward settles, then `paid` or `burned` |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getseat", "params": [900]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "mblock_id": "373b5aaf0098e9f2108dfc7c34a11f748d341c30208170298eca8b1f2d4e032f55aabfaf59eb06950a2700bb7f2cfd61",
    "mining_height": 900,
    "status": "paid"
  }
}
```

### getsettlement

Returns the rewards a ledger block settled. Each mining height that the block advances past settles the mining block 500 heights below it.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `block` | number or string | Yes | Ledger height on the best chain, or a block ID |

**Result**

`null` if the block is not on the best chain. Otherwise an array in ascending mining height:

| Field | Type | Description |
|---|---|---|
| `mining_height` | number | Mining height of the settled block |
| `mblock_id` | string (hex) | ID of the settled block |
| `status` | string | `paid` or `burned` |
| `reward` | string (atoms) | The settled block's block reward |
| `fees` | string (atoms) | Fees the settled block earned as a ledger leader |
| `outputs` | array of objects | Outputs this settlement creates. Empty when burned |
| `outputs[].txid` | string (hex) | The block reward transaction, or for the fee output, a separate ID derived from the mining block |
| `outputs[].index` | number | Position of the output |
| `outputs[].amount` | string (atoms) | Amount |
| `outputs[].txout_hex` | string (hex) | Encoded output |

**Example**

The response shows the first of eight entries.

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getsettlement", "params": [1051]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "fees": "0",
      "mblock_id": "2476e202a331b6a18ff92b6f69f0cb6ca39ca0a7121b64afc9f517b37f74ed42a57fe998d71b90b89ace4e028e178948",
      "mining_height": 893,
      "outputs": [
        {
          "amount": "1000000000",
          "index": 0,
          "txid": "02554cca9fded4055bcdc314994e02fe535b7410a5c8f6df9d8897e4d260e8ecbece35c110452bbc12e727d6efa9c107",
          "txout_hex": "00ca9a3b000000000080325e3814d5fae5dcccf01df65823685f7f60b0dde9fc…"
        }
      ],
      "reward": "1000000000",
      "status": "paid"
    }
  ]
}
```

On a new network, the rewards of the first 400 mining blocks are burned:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getsettlement", "params": [600]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "fees": "0",
      "mblock_id": "7f93c77971ef784d67151fb8ef6f083324678155c2819d39e927d8106102ff750a860d284d78855428fd8bc5c0e1b155",
      "mining_height": 100,
      "outputs": [],
      "reward": "1000000000",
      "status": "burned"
    }
  ]
}
```

## Transactions

### gettx

Returns a transaction in a block on the best chain. For a transaction that is still waiting, use [`getmempooltx`](#getmempooltx).

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `txid` | string (hex) | Yes | Transaction ID |

**Result**

`null` if the transaction is not on the best chain. Otherwise an object:

| Field | Type | Description |
|---|---|---|
| `hex` | string (hex) | Encoded transaction |
| `height` | number | Ledger height of the block that contains it |
| `mining_height` | number | Mining height of that block |
| `block` | string (hex) | ID of that block |
| `index` | number | Position in the block, from 0, counting the reward transactions of its mining blocks first |
| `final` | boolean | `true` if the block is final |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "gettx", "params": ["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "block": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "final": true,
    "height": 1051,
    "hex": "0101010000657d2c1b55e719c458883806f7c270520080f22e7ed25a785ad0cc…",
    "index": 8,
    "mining_height": 1400
  }
}
```

### txstatus

Returns whether a transaction is waiting, confirmed, or can no longer be confirmed as it stands.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `txid` | string (hex) | Yes | Transaction ID |
| `hex` | string (hex) | No | The encoded transaction. Lets the node check the inputs of a transaction it does not have |

**Result**

| Field | Type | Description |
|---|---|---|
| `status` | string | One of the values below |
| `height` | number | Ledger height of the block. Only when `confirmed` |
| `final` | boolean | `true` if the block is final. Only when `confirmed` |
| `block` | string (hex) | ID of the block. Only when `confirmed` |

| Status | Returned | Meaning |
|---|---|---|
| `mempool` | Always possible | Waiting in the mempool |
| `confirmed` | Always possible | In a block on the best chain. Complete once `final` is `true` |
| `unknown` | Only without `hex` | Neither in the mempool nor on the best chain |
| `missing` | Only with `hex` | Neither, but all its inputs are unspent on the best chain |
| `conflicted` | Only with `hex` | Neither, and at least one input is spent or does not exist on the best chain |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "txstatus", "params": ["e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "block": "5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068",
    "final": true,
    "height": 1051,
    "status": "confirmed"
  }
}
```

A transaction the node does not know:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "txstatus", "params": ["000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "status": "unknown"
  }
}
```

**Errors**

`-32602` if `hex` is not a valid transaction or does not match `txid`.

### sendrawtx

Submits a signed transaction. The node checks it, adds it to the mempool, and relays it to other nodes.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `hex` | string (hex) | Yes | The encoded signed transaction |

**Result**

string (hex): the transaction ID. Compare it with the ID you computed locally.

**Example**

Submitting a transaction that is already in the chain is rejected:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "sendrawtx", "params": ["01010100801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d3…"]}
```

Response:

```json
{
  "error": {
    "code": -32001,
    "data": "input OutPoint { txid: Hash48(801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2), index: 0 } not found in confirmed UTXO set",
    "message": "transaction rejected"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

**Errors**

| Code | Cause |
|---|---|
| `-32001` | The transaction was rejected. `data` is the reason |
| `-32602` | `hex` is not a valid transaction encoding |

### testtx

Checks whether the node would accept a transaction, without adding it to the mempool or relaying it.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `hex` | string (hex) | Yes | The encoded signed transaction |

**Result**

| Field | Type | Description |
|---|---|---|
| `ok` | boolean | `true` if the transaction would be accepted |
| `txid` | string (hex) | Transaction ID |
| `fee` | string (atoms) | Transaction fee, not counting any contract deposit. Only when `ok` is `true` |
| `size` | number | Transaction size, in bytes. Only when `ok` is `true` |
| `error` | string | Why it would be rejected. Only when `ok` is `false` |

A transaction that would be rejected is a normal result, not a JSON-RPC error.

**Example**

A transaction that is already in the chain:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "testtx", "params": ["01010100801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d3…"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "error": "input OutPoint { txid: Hash48(801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2), index: 0 } not found in confirmed UTXO set",
    "ok": false,
    "txid": "afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"
  }
}
```

**Errors**

`-32602` if `hex` is not a valid transaction encoding.

### estimatefee

Estimates the fee rate needed for a transaction to confirm within a number of blocks.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `target_blocks` | number | No, default `6` | How many blocks you are willing to wait. At least 1 |

**Result**

| Field | Type | Description |
|---|---|---|
| `atoms_per_byte` | number | Estimated fee rate, in atoms per byte of transaction |
| `blocks` | number | How many recent blocks the estimate had data for, at most 50 |

**How the estimate is computed**

The node collects the fee rates of transactions in the last 50 blocks and picks a percentile:

| `target_blocks` | Percentile |
|---|---|
| 1–2 | 75th |
| 3–6 | 50th |
| 7 or more | 25th |

- Each transaction's rate is its byte fee divided by its size, rounded down. The byte fee leaves out what is paid for gas: for a contract call, the gas limit times the gas price; for a deployment, the deployment gas at the minimum price. Contract deposits are not fees and do not count.
- Order transactions and block rewards are left out because they do not pay by the byte.
- With fewer than 20 transactions to go by, the result is the minimum relay rate of 1 atom per byte. The result is never lower than that.
- With the rates sorted in ascending order, the node takes the entry at index ⌊(n − 1) × percentile / 100⌋.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "estimatefee", "params": [2]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "atoms_per_byte": 1,
    "blocks": 50
  }
}
```

### getmempool

Returns the IDs of all transactions in the mempool.

**Parameters**

None.

**Result**

Array of strings (hex): transaction IDs, in no particular order.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getmempool"}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": []
}
```

### getmempooltx

Returns a transaction from the mempool.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `txid` | string (hex) | Yes | Transaction ID |

**Result**

string (hex): the encoded transaction, or `null` if it is not in the mempool.

**Example**

A transaction that is not in the mempool:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getmempooltx", "params": ["afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": null
}
```

## Addresses

These methods cover ordinary payment outputs. Funds locked in orders are available through [Orders](#orders), and contract balances through [Contracts](#contracts).

### getutxos

Returns the unspent outputs of an address, leaving out those already spent by a transaction in the mempool. Outputs of mempool transactions are not included.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `address` | string (address) | Yes | Address to look up |
| `timed` | boolean | No | Also return Timed outputs that can be spent now. Default `false` |

**Result**

Array of objects:

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction that created the output |
| `index` | number | Position of the output in that transaction |
| `amount` | string (atoms) | Amount |
| `mining_height` | number | Mining height of the block that created the output. For a settled reward, the mining height of the block that earned it |
| `coinbase` | boolean | `true` if the output is a block reward or fees paid at settlement |
| `unlock` | number | Only on Timed outputs: the mining height they unlock at. Sign the input with the output's lock `Timed(address, unlock)` |

Every listed output can be spent. Block rewards appear here only once they settle; use [`getseat`](#getseat) for rewards that have not settled yet.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getutxos", "params": ["dbx1q8nwspmjnkjdduw7pyadwdsmlnjptceqp0as3nt28v23xqwxxy4nsx5zyss"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "amount": "150000000",
      "coinbase": false,
      "index": 0,
      "mining_height": 1400,
      "txid": "e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620"
    }
  ]
}
```

### getpolicy

Returns the spend policy an address registered on the best chain. An address registers its policy with its first signed spend; later spends reference it instead of repeating the public key, which makes them about 1.9 KB smaller. Wallets use this to size fees.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `address` | string (address) | Yes | Address to look up |

**Result**

`null` if the address has not registered a policy, otherwise:

| Field | Type | Description |
|---|---|---|
| `policy` | string (hex) | Encoded spend policy |
| `height` | number | Ledger height of the block that registered it |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getpolicy", "params": ["dbx1q8nwspmjnkjdduw7pyadwdsmlnjptceqp0as3nt28v23xqwxxy4nsx5zyss"]}
```

Response (`policy` shortened):

```json
{"id": 1, "jsonrpc": "2.0", "result": {"height": 1402, "policy": "0103a4f1…"}}
```

### getaddresstxs

Returns the confirmed transactions that paid to or spent from an address, newest first. Payments made by contracts are included; the genesis block and the mempool are not.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `address` | string (address) | Yes | Address to look up |
| `before` | string | No | Cursor from the previous page's `next`, in the form `<height>:<index>`. Returns only older transactions |
| `limit` | number | No, default `50` | Transactions per page, 1 to 100 |

**Result**

| Field | Type | Description |
|---|---|---|
| `txs[].txid` | string (hex) | Transaction ID |
| `txs[].height` | number | Ledger height of the block that contains it |
| `txs[].index` | number | Position in the block, from 0 |
| `next` | string or null | Cursor for the next page, or `null` if this page has fewer than `limit` transactions |

**Pagination**

Start without `before`, then pass each page's `next` as `before` until `next` is `null`. If the history ends exactly at a page boundary, the last page is empty.

**Example**

First page:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaddresstxs", "params": {"address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek", "limit": 2}}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "next": "171:1",
    "txs": [
      {
        "height": 183,
        "index": 1,
        "txid": "afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"
      },
      {
        "height": 171,
        "index": 1,
        "txid": "801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2"
      }
    ]
  }
}
```

Next page:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaddresstxs", "params": {"address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek", "before": "183:0", "limit": 2}}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "next": "168:1",
    "txs": [
      {
        "height": 171,
        "index": 1,
        "txid": "801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2"
      },
      {
        "height": 168,
        "index": 1,
        "txid": "520dd2ae344766c030ef8caa7e63ae141a28498cc215fb0ce0ef41b4ba357441e4459c5f224facc1c31b44e68a012432"
      }
    ]
  }
}
```

**Errors**

`-32602` if `limit` is out of range or `before` is not a valid cursor.

### addressesused

Returns whether each address has ever paid or been paid on the best chain. Wallets use it to find their addresses when restoring from a recovery phrase.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `addresses` | array of strings (address) | Yes | 1 to 256 addresses |

**Result**

Array of booleans, in the order of `addresses`. An address stays `true` after all its funds are spent.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "addressesused", "params": [["dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek", "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh"]]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    true,
    true
  ]
}
```

### validateaddress

Checks whether a string is an address this node accepts.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `str` | string | Yes | Text to check |

**Result**

| Field | Type | Description |
|---|---|---|
| `valid` | boolean | `true` if the node accepts the address |
| `network` | string | Network of a Bech32m address: `main`, `test`, or `dev`. Absent for hex input and for text that cannot be parsed |
| `hex` | string (hex) | The address as 64 hex characters. Only when `valid` is `true` |
| `error` | string | Why the address is not valid. Only when `valid` is `false` |

An address for another network has `valid` `false` and the `network` it belongs to.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "validateaddress", "params": ["dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "hex": "979d7eb15bc4f1659d6a73e29dc54d49f4d3ed0d18e19e0084a018578e51a097",
    "network": "dev",
    "valid": true
  }
}
```

An invalid address:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "validateaddress", "params": ["tbx1qqqq"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "error": "address text has an empty prefix or short checksum",
    "valid": false
  }
}
```

## Orders

See [AI service orders](../concepts/ai-orders.md) for how orders work. `txout_hex` is an encoded output that contains the full order terms.

### getorder

Returns the on-chain state of an order.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `order_id` | string (hex) | Yes | Order ID |

**Result**

| Field | Type | Description |
|---|---|---|
| `mining_height` | number | Mining height of the best chain at the time of the lookup. Order deadlines count mining height |
| `escrow` | object or null | The order's unspent escrow output |
| `escrow.txid` | string (hex) | Transaction that created the output |
| `escrow.index` | number | Position of the output in that transaction |
| `escrow.amount` | string (atoms) | Amount in escrow |
| `escrow.txout_hex` | string (hex) | Encoded output |
| `bond` | object or null | The provider's bond for this order, with the same fields as `escrow` |
| `escrow_spent_in_mempool` | boolean | `true` if a transaction in the mempool spends the escrow |

An order that is closed or never existed is not `null`: the result has `escrow` and `bond` set to `null`.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getorder", "params": ["3e9726fc0f1fd76754ef67deac551ca3349a72cfb1270554d507097aa6d2d6a7ea75ffa651a85398df224ea3d06940d7"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "bond": null,
    "escrow": null,
    "escrow_spent_in_mempool": false,
    "mining_height": 4935
  }
}
```

### getordersof

Returns the open orders in which an address takes part. Closed orders are not included.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `address` | string (address) | Yes | Address of a customer, provider, gateway, or arbitrator |

**Result**

| Field | Type | Description |
|---|---|---|
| `mining_height` | number | Mining height of the best chain at the time of the lookup. Order deadlines count mining height |
| `orders[].order_id` | string (hex) | Order ID |
| `orders[].roles` | array of strings | The address's roles in the order: any of `customer`, `provider`, `gateway`, `arbitrator`, in that order |
| `orders[].escrow.txid` | string (hex) | Transaction that created the escrow output |
| `orders[].escrow.index` | number | Position of the output in that transaction |
| `orders[].escrow.amount` | string (atoms) | Amount in escrow |
| `orders[].escrow.txout_hex` | string (hex) | Encoded output |
| `orders[].escrow_spent_in_mempool` | boolean | `true` if a transaction in the mempool spends the escrow |

Orders are sorted by the transaction ID and index of their escrow output. For past orders, use the [Explorer API](explorer-api.md).

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getordersof", "params": ["dbx1q6gr7unq9rkjxxavmvyklym4mvwqnlp2225rsr0lmzf8079u89gssq28gyw"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "mining_height": 4935,
    "orders": [
      {
        "escrow": {
          "amount": "500000000",
          "index": 0,
          "txid": "5257d023c918b47910f095f1e6e04a37489fe605a0034f7ed39554aa10c5a1c8f6ca87c98e326faaff2e97cb970a725a",
          "txout_hex": "0065cd1d00000000025b554b48d6e692d522f83fb38d90841517acf99d095b82…"
        },
        "escrow_spent_in_mempool": false,
        "order_id": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725",
        "roles": [
          "provider"
        ]
      }
    ]
  }
}
```

## Contracts

See [Contracts](../concepts/contracts.md) for how accounts, calls, and gas work.

### getaccount

Returns a contract account.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Account ID, 64 hex characters |

**Result**

`null` if the account does not exist. Otherwise an object:

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Account ID |
| `owner` | string (hex) | ID of the program that controls the account |
| `balance` | string (atoms) | BOMX held by the account |
| `executable` | boolean | `true` if the account is a program |
| `data_hex` | string (hex) | Account data. For a program, its WebAssembly code |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaccount", "params": ["0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "balance": "456000",
    "data_hex": "efa600280c458e954f8a7d547b4873d5e96ebd1ea4dca9854853797fd44fcdf10500000000000000",
    "executable": false,
    "id": "0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e",
    "owner": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
  }
}
```

A program account:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getaccount", "params": ["f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "balance": "4687000",
    "data_hex": "0061736d01000000012d086000017f60017f0060047f7f7f7f0060017f017f60…",
    "executable": true,
    "id": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022",
    "owner": "78f104f28948dcb76612f60d898631ea395977e0b8e041f72e5d8122d9f7434c"
  }
}
```

### getreceipts

Returns the results of the contract transactions in a block.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `block_id` | string (hex) | Yes | Block ID. Heights are not accepted |

**Result**

`null` if the block is not on the best chain. Otherwise an array with one object per contract call or deployment; it is empty if the block has none.

| Field | Type | Description |
|---|---|---|
| `tx` | number | Position of the transaction in the block, from 0 |
| `ok` | boolean | `true` if it succeeded |
| `gas_used` | number | Gas used by the call. `0` for a deployment |
| `exit_code` | number | Code the program exited or aborted with. `0` on success and for other kinds of failure |
| `error` | string or null | Why it failed, or `null` on success |
| `return_hex` | string (hex) | Data returned by the program |
| `appended` | array of objects | Outputs the call added to the transaction: withdrawals on success, or the deposit refund on failure |
| `appended[].index` | number | Position of the output in the transaction. Counting continues after the transaction's own outputs |
| `appended[].amount` | string (atoms) | Amount |
| `appended[].txout_hex` | string (hex) | Encoded output |
| `logs_hex` | array of strings (hex) | Logs written by the call |
| `log_programs` | array of strings (hex) | ID of the program that wrote each log, in the same order as `logs_hex`. For a log written during a cross-program call, this is the called program |

`error` is one of the following, some followed by `: ` and details: `exit`, `abort`, `out_of_gas`, `trap`, `access`, `limit`, `below_min_balance`, `reentrancy`, `bad_call`, `bad_module`, `internal`.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getreceipts", "params": ["2086ab7781b35943ee6ef95e30ce1eb04b56531a4d1c6e9b709be9509ca1f641d2cdaad38a1a9f6a487dd9f3f0060639"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": [
    {
      "appended": [],
      "error": null,
      "exit_code": 0,
      "gas_used": 347829,
      "log_programs": [
        "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
      ],
      "logs_hex": [
        "45565462756d70656400000b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e0500000000000000"
      ],
      "ok": true,
      "return_hex": "",
      "tx": 1
    }
  ]
}
```

### simulatecall

Runs a contract call without sending a transaction or changing any state. Use it to read values from a contract or to find out how much gas a call needs.

The call runs on the state at the tip of the best chain, with the height set to the tip height plus one and the time set to the tip's time. It ignores the mempool and does not check signatures.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `program` | string (hex) | Yes | Program ID |
| `accounts` | array of objects | Yes | Accounts the call may use, at most 31. Each is `{"id": string (hex), "writable": boolean}`. No duplicates, and the program itself must not be listed |
| `data_hex` | string (hex) | Yes | Instruction data, at most 16 KiB |
| `gas` | number | Yes | Gas limit. At least 10,000 + 4,000 × (number of accounts + 1), at most the block limit of 1,000,000,000 |
| `deposit` | object | No | BOMX to deposit: `{"account": number, "amount": string (atoms)}`. `account` is a position in `accounts`, from 0, and that account must be writable. `amount` must be above zero |
| `signers` | array of strings (address) | No | Addresses to treat as having signed, at most 31. Required with a deposit; the first one receives the refund if the call fails |

**Result**

| Field | Type | Description |
|---|---|---|
| `tip` | string (hex) | ID of the block whose state was used |
| `height` | number | Height the call saw: the tip height plus one |
| `ok` | boolean | `true` if the call succeeded |
| `gas_used` | number | Gas used |
| `exit_code` | number | Code the program exited or aborted with. `0` on success and for other kinds of failure |
| `error` | string or null | Why it failed, with the same values as in [`getreceipts`](#getreceipts), or `null` on success |
| `return_hex` | string (hex) | Data returned by the program |
| `logs_hex` | array of strings (hex) | Logs written by the call |
| `log_programs` | array of strings (hex) | ID of the program that wrote each log, in the same order as `logs_hex` |
| `appended` | array of objects | Outputs the call would add: withdrawals on success, or the deposit refund on failure |
| `appended[].amount` | string (atoms) | Amount |
| `appended[].txout_hex` | string (hex) | Encoded output |
| `changed_accounts` | array of objects | Accounts the call would change. Empty if the call fails |
| `changed_accounts[].id` | string (hex) | Account ID |
| `changed_accounts[].account` | object or null | The account after the call, or `null` if the call deletes it |
| `changed_accounts[].account.owner` | string (hex) | ID of the program that controls the account |
| `changed_accounts[].account.balance` | string (atoms) | BOMX held by the account |
| `changed_accounts[].account.executable` | boolean | `true` if the account is a program |
| `changed_accounts[].account.data_hex` | string (hex) | Account data |

A call that fails inside the contract is a normal result with `ok` `false`, not a JSON-RPC error.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "simulatecall", "params": {"program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022", "accounts": [{"id": "0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e", "writable": true}], "data_hex": "010500000000000000", "gas": 2000000, "signers": ["efa600280c458e954f8a7d547b4873d5e96ebd1ea4dca9854853797fd44fcdf1"]}}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "appended": [],
    "changed_accounts": [
      {
        "account": {
          "balance": "456000",
          "data_hex": "efa600280c458e954f8a7d547b4873d5e96ebd1ea4dca9854853797fd44fcdf10a00000000000000",
          "executable": false,
          "owner": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
        },
        "id": "0b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e"
      }
    ],
    "error": null,
    "exit_code": 0,
    "gas_used": 347829,
    "height": 869,
    "log_programs": [
      "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
    ],
    "logs_hex": [
      "45565462756d70656400000b508e59bc90d9e6bdad35e598efcbd4f62f65648bb1820b3ec6297048637d8e0a00000000000000"
    ],
    "ok": true,
    "return_hex": "",
    "tip": "5a67c3e66dc515b9cebe25172ba5d887ca25449e955303ac9a3cfa7a03f1fffa1945edeef3984c790670a2adc895ac8e"
  }
}
```

**Errors**

| Code | Cause |
|---|---|
| `-32602` | The call is malformed or exceeds a limit |
| `-32006` | Another simulation is running. The node runs one at a time; try again |

## Mining

Most miners use the `bombyx-miner` image described in the [Mining](../guides/mining.md) guide. These methods are for custom mining software.

### gettemplate

Returns a mined block to work on. A mined block carries only the block reward; transactions go into ledger blocks, which include mined blocks. The node must have a vote key loaded, because the new block's seat votes with it.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `payee` | string (address) | Yes | Address that receives the block reward |

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Template ID: the challenge that the proof of work is computed from |
| `height` | number | Mining height of the new block |
| `header_hex` | string (hex) | Encoded block header, 392 bytes |
| `reward` | string (atoms) | Block reward |
| `anchor` | string (hex) | Ledger block the new block builds on: the ledger tip when the template was made |
| `vote_key` | string (hex) | Vote key of the new block's seat |

The node remembers the last 32 templates it handed out. When the ledger tip changes, request a new template.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "gettemplate", "params": ["dbx1qtyg93rdpz3fzrgd3a0nwlhsglh49yfkzmt4lglxhczwv2yr7f8aq8hy9e3"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "anchor": "00d266789c743a3e94c15ee6ef8727a1059eaa300efc27cc5c26a785b31e845427423f04d84e81ccafa1675f25abe843",
    "header_hex": "03000000e578fc623f6e6bcdcf187c84d62d257ba0ab77fd948ac0702815915d…",
    "height": 510,
    "id": "192626ed3af6124e5ef994d096f684feed7347a6fc229368a7e36a277bbb39fc54338ddfeae30e5218a8c86005dffe46",
    "reward": "1000000000",
    "vote_key": "6c49f7d96ac9455220807790d326b4d240b15bd4d7e203a6079d0633269c3de5e1e305cbc89a121e6c2ade874f8d1028"
  }
}
```

### submitwork

Submits a solved template. The node assembles the mined block from the template it remembers, checks it, and relays it. A ledger leader then includes it in a ledger block.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `header_hex` | string (hex) | Yes | The template's `header_hex` with `statement_commitment` (the last 48 bytes) filled in. All other bytes must be unchanged |
| `cert_version` | number | Yes | Certificate format version, 0 to 65535 |
| `cert_hex` | string (hex) | Yes | The certificate's proof, at most 232 KiB before hex encoding |

**Result**

| Field | Type | Description |
|---|---|---|
| `block_id` | string (hex) | ID of the new mined block. Compare it with the ID you computed locally |
| `result` | string | `accepted` if the node stored the block, `already_known` if the node already had it |

An older template can still be submitted. Its block is valid but may not be included in a ledger block if a heavier mined branch is chosen.

**Example**

A template the node does not know:

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "submitwork", "params": ["000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000", 5, "00"]}
```

Response:

```json
{
  "error": {
    "code": -32003,
    "message": "unknown or expired template"
  },
  "id": 1,
  "jsonrpc": "2.0"
}
```

**Errors**

| Code | Cause |
|---|---|
| `-32002` | The block was rejected. `data` is the reason |
| `-32003` | The template is unknown or has expired, or a header field other than `statement_commitment` was changed |
| `-32602` | The header or certificate is malformed or has the wrong size |

## Network

### getpeers

Returns the node's connections to other nodes.

**Parameters**

None.

**Result**

| Field | Type | Description |
|---|---|---|
| `book.new` | number | Known node addresses that this node has not connected to yet |
| `book.tried` | number | Known node addresses that this node has connected to |
| `auto_outbound` | number | Automatic outbound connections, including those still being made |
| `peers[].id` | number | Connection ID |
| `peers[].addr` | string | IP address and port |
| `peers[].kind` | string | `in` for an inbound connection, `out` for an automatic outbound one, `static` for one set with `--connect` |
| `peers[].best_height` | number | Highest block height known for this peer: the height it reported when it connected, raised by any higher block it sends |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "getpeers"}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": {
    "auto_outbound": 0,
    "book": {
      "new": 0,
      "tried": 0
    },
    "peers": [
      {
        "addr": "127.0.0.1:64195",
        "best_height": 867,
        "id": 1,
        "kind": "in"
      },
      {
        "addr": "127.0.0.1:64197",
        "best_height": 0,
        "id": 2,
        "kind": "in"
      }
    ]
  }
}
```

### ban

Bans an IP address and closes its connections.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `ip` | string | Yes | IPv4 or IPv6 address |
| `seconds` | number | No, default `86400` | Length of the ban, 1 to 315,360,000 seconds (10 years) |

**Result**

`true`. If the address is already banned until a later time, that time stays.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "ban", "params": ["203.0.113.7", 600]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": true
}
```

### unban

Lifts a ban.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `ip` | string | Yes | IPv4 or IPv6 address |

**Result**

boolean: `true` if the address was banned.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "unban", "params": ["203.0.113.7"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": true
}
```

### listbanned

Returns the banned IP addresses, sorted by address.

**Parameters**

None.

**Result**

Array of objects:

| Field | Type | Description |
|---|---|---|
| `ip` | string | IP address |
| `until` | number | When the ban ends, in Unix seconds |

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "listbanned"}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": []
}
```

### stop

Stops the node. It deletes the cookie file and exits about 200 ms after replying. A node that is mining finishes its current block first.

**Parameters**

None.

**Result**

The string `"stopping"`.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "stop"}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "stopping"
}
```

## Subscriptions

Subscriptions push events to the client over a [WebSocket](#websocket). Over HTTP, these methods return error `-32004`.

### subscribe

Starts sending events on a topic.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `topic` | string | Yes | `newtip`, `newtx`, or `addr:<address>` |

| Topic | Sends an event when |
|---|---|
| `newtip` | The tip of the best chain changes |
| `newtx` | A transaction enters the mempool |
| `addr:<address>` | A transaction that pays to or spends from the address enters the mempool or is confirmed |

**Result**

string: the subscription ID, a number that counts up within this connection. It means nothing on other connections.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 1, "method": "subscribe", "params": ["newtip"]}
```

Response:

```json
{
  "id": 1,
  "jsonrpc": "2.0",
  "result": "1"
}
```

Subscribing to an address:

Request:

```json
{"jsonrpc": "2.0", "id": 2, "method": "subscribe", "params": ["addr:dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh"]}
```

Response:

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": "2"
}
```

**Errors**

| Code | Cause |
|---|---|
| `-32004` | Called over HTTP |
| `-32005` | The connection already has 16 `newtip` and `newtx` subscriptions, or 64 `addr:` subscriptions |
| `-32602` | Unknown topic or invalid address |

Always send `subscribe` with an `id`. Without one, the subscription is created but you never learn its ID.

### unsubscribe

Ends a subscription.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `subscription` | string | Yes | Subscription ID |

**Result**

boolean: `true` if the subscription existed.

**Example**

Request:

```json
{"jsonrpc": "2.0", "id": 3, "method": "unsubscribe", "params": ["1"]}
```

Response:

```json
{
  "id": 3,
  "jsonrpc": "2.0",
  "result": true
}
```

### Notifications

Each event arrives as a message with the method `subscription` and no `id`:

| Field | Type | Description |
|---|---|---|
| `params.subscription` | string | Subscription ID |
| `params.result` | object | The event; its fields depend on the topic |

Notifications can arrive between a request and its response, so match responses by `id`.

#### newtip

One event per change of the tip, including reorganizations.

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | ID of the new tip |
| `height` | number | Ledger height of the new tip |
| `mining_height` | number | Mining height of the new tip |
| `disconnected` | number | Blocks removed from the old best chain. `0` unless there was a reorganization |

```json
{
  "jsonrpc": "2.0",
  "method": "subscription",
  "params": {
    "result": {
      "disconnected": 0,
      "height": 1605,
      "id": "f454273033330340f5ca3d8f8248f504d0d410df526d9a3e19a0eb2989c7d2a54a8a9104ed38f26874e7f14805f03ef0",
      "mining_height": 4950
    },
    "subscription": "1"
  }
}
```

#### newtx

One event per transaction that enters the mempool, whether it was submitted to this node, relayed by another node, or returned to the mempool by a reorganization.

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |

When a reorganization returns transactions to the mempool, the `newtip` event comes before their `newtx` events.

#### addr

One event when a matching transaction enters the mempool, and another when it is confirmed.

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |
| `height` | number | Ledger height of the block that contains it. Absent while the transaction is in the mempool |

```json
{
  "jsonrpc": "2.0",
  "method": "subscription",
  "params": {
    "result": {
      "txid": "83d1464f1073605cfc3b2129e42da704e85c6d771f8b85b0c9604cc2387a300036e5db0b9165d1aee18d3f81d34dbfe5"
    },
    "subscription": "2"
  }
}
```

When the tip changes, confirmed transactions arrive in chain order. Each subscription gets at most 100 of them per change; if there are more, only the newest 100 are sent.

### Delivery rules

- **No replay.** You receive only events that happen after you subscribe. Subscribe first, then load the current state with [`getinfo`](#getinfo), [`getmempool`](#getmempool), or [`getaddresstxs`](#getaddresstxs). After a reconnect, subscribe again and reload.
- **Address events are hints.** A reorganization can send the same transaction again, and a large update can leave some out. Use [`getaddresstxs`](#getaddresstxs) and [`getutxos`](#getutxos) as the source of truth.
- **Reorganizations.** When `disconnected` is above 0, that many blocks left the best chain. Reload anything you stored from them.
- **Subscriptions end with the connection.** They do not carry over to a new one.

The node can close the connection with one of these codes:

| Code | Reason |
|---|---|
| 1001 | The node is shutting down |
| 1003 | The client sent a binary frame |
| 1008 | The client fell more than 256 events behind |
| 1011 | The node failed while processing a request |

## See also

- [Node operations](../guides/node-operations.md)
- [Mining](../guides/mining.md)
- [TypeScript SDK](../developers/typescript.md) and [Python SDK](../developers/python.md)
- [AI service orders](../concepts/ai-orders.md)
- [Contracts](../concepts/contracts.md)
