# Wallet API

The wallet API is a local HTTP API for reading balances, sending BOMX, signing AI service orders, and calling contracts. The browser wallet, the SDKs, and `bombyx-client --wallet` use it. Private keys stay in the wallet process; the API never returns them.

Use this guide to make requests and interpret results. See the [Wallet API specification](../specs/wallet-api.md) for session rules, permissions and request formats.

## Connect

Start the wallet next to a running node:

```bash
bombyxd wallet serve --file wallet.json --rpc 127.0.0.1:18911 --rpc-cookie node.cookie
```

It prints one link:

```
http://127.0.0.1:8091/#token=…
```

The part after `#token=` is the session token. Send it with every request:

```bash
TOKEN='<value after #token=>'

curl http://127.0.0.1:8091/api/status \
  -H "Authorization: Bearer $TOKEN"
```

```json
{
  "explorer": false,
  "idle_lock_secs": null,
  "locked": false,
  "network": "bombyx-devnet",
  "next_index": 4,
  "node_height": 868,
  "node_reachable": true,
  "watch_only": false
}
```

### Read a balance with the SDK

Set `WALLET_URL` privately to the full session link, including the fragment. Keep it out of logs, source control and browser bundles. Check [`/api/status`](#get-apistatus) and unlock the wallet before reading the [balance](#get-apibalance).

```ts
import { Wallet } from "@bombyx/sdk";

const url = process.env.WALLET_URL;
if (!url) throw new Error("Set WALLET_URL");
const wallet = Wallet.fromUrl(url);
console.log(await wallet.balance());
```

```python
import os
from bombyx import Wallet

wallet = Wallet.from_url(os.environ["WALLET_URL"])
print(wallet.balance())
```

If you receive HTTP 401 after a restart, use the new session link. HTTP 423 means the wallet is locked. For [payments](../developers/typescript.md#send-bomx), pass whole atoms to the SDK, set `maxFee` or `max_fee` and check the recipient, amount, change and fee before confirmation. If the response is lost, look up the prepared transaction ID with [`txstatus`](node-rpc.md#txstatus) before sending another payment.

### Start options

| Option | Default | Description |
|---|---|---|
| `--file <file>` | — | Wallet file. Give either this or `--watch` |
| `--watch <file>` | — | Watch file from `bombyxd wallet export-addresses`. The wallet can read but not sign |
| `--listen <ip:port>` | `127.0.0.1:8091` | Address to listen on. Must be a loopback address |
| `--idle-lock-mins <minutes>` | `15` | Lock after this many minutes without a session request. `0` never locks |
| `--explorer <ip:port>` | — | Explorer used for transaction history. Must be a loopback address |
| `--rpc <ip:port>` | — | Node to connect to |
| `--rpc-cookie <file>` | — | Node cookie file. Alternatively, use `--rpc-user <name>` with `--rpc-password-file <file>` |

The wallet starts locked. Unlock it with [`POST /api/unlock`](#post-apiunlock). To start unlocked, set `BOMBYX_WALLET_PASSWORD` or `BOMBYX_WALLET_PASSWORD_FILE`.

### Access rules

- **Loopback only.** The `Host` header must be `127.0.0.1:<port>` or `localhost:<port>`; anything else returns 421.
- **Same origin.** If a request has an `Origin` header, it must be the wallet's own; otherwise it returns 403. The API sends no CORS headers, so web pages on other sites cannot call it.
- **Session token.** A new random token is created at each start. Anyone who has it can use the unlocked wallet.
- **Bridge token.** Issued by [`POST /api/bridge/pair`](#post-apibridgepair). It works only on the [bridge token endpoints](#bridge-token-endpoints), and the session token does not work there.

### Request limits

| Limit | Value |
|---|---|
| `POST` content type | `application/json` |
| `POST` body | A JSON value is always required. Send `{}` when an endpoint takes no fields |
| Request headers | 16 KiB in total |
| Request body | 16 KiB |
| Request body for `/api/contract/deploy/prepare` and `/api/bridge/open/finish` | 1,052,672 bytes (twice the 512 KiB code limit, plus 4 KiB) |
| Body encoding | `Content-Length`; `Transfer-Encoding` is not supported |
| Read timeout | 10 seconds |

## Conventions

### Amounts

- Amounts are decimal strings in atoms, such as `"500000000"`. 1 BOMX = 100,000,000 atoms.
- `{atoms, bomx}` objects give the same amount twice. Use `atoms` in code; `bomx` is for display.
- The one exception is `amount` in [`POST /api/send/prepare`](#post-apisendprepare), which is in BOMX.

### Addresses and hashes

- Transaction and order IDs are 96 hex characters. Program and account IDs are 64.
- Addresses are text such as `dbx1…` unless an endpoint says hex. A hex address is 64 hex characters.
- Examples use addresses and IDs from a local chain. Choose your own recipient and use the ID returned by your own prepare request. An ellipsis (`…`) marks omitted session values and transaction bytes.

### Prepare and confirm

Actions that sign take two calls:

1. **Prepare** builds the action and returns a summary and an `id`. Nothing is sent.
2. **Confirm** takes `{"id": "…"}` and performs exactly that action.

An `id` is valid for 120 seconds and works once. Any confirm call that finds the `id` uses it up, even if the call then fails; prepare again to retry. Locking the wallet discards every prepared action. At most 16 can wait at a time.

Preparing does not reserve coins. Two payments prepared at once may spend the same coins, and then only one can be accepted.

For payments and contracts, prepare also returns the signed transaction in `tx_hex` and the outputs it spends in `spent_hex`. A client can decode these and check the recipient, amounts, and transaction ID for itself before confirming.

### What works when

| Wallet state | Available |
|---|---|
| Unlocked | Everything |
| Locked | Status, unlock, lock, contract IDL, bridge pairings, unpair, pending requests, and the bridge `info` and `result` endpoints |
| Watch-only | Status, balance, addresses, history, orders, and contract IDL. Nothing can be signed |

### Errors

Errors return a JSON object with one field, `error`:

```json
{ "error": "missing or bad session token" }
```

| Status | Meaning |
|---|---|
| 400 | Invalid field, malformed JSON, or a request over a size limit |
| 401 | Missing or wrong session token; or a missing, wrong, or expired bridge token |
| 403 | Wrong passphrase, watch-only wallet, cross-origin request, or an action this wallet or pairing may not sign |
| 404 | Unknown endpoint, order, program, or pairing; or an `id` that is unknown, already used, or discarded |
| 409 | The order changed between prepare and confirm |
| 410 | The prepared `id` expired |
| 415 | `POST` without `Content-Type: application/json` |
| 421 | Wrong `Host` header |
| 423 | The wallet is locked |
| 429 | Too many prepared actions, pairings, or requests waiting for approval |
| 500 | The wallet could not complete the request |
| 502 | The node or explorer failed or refused the request |

## Session

### GET /api/status

Returns the state of the wallet and its node connection.

**Result**

| Field | Type | Description |
|---|---|---|
| `network` | string | Network name |
| `locked` | boolean | Whether the wallet is locked. Always `true` for a watch-only wallet |
| `watch_only` | boolean | Whether the wallet has addresses only |
| `idle_lock_secs` | number or null | Seconds without activity before locking; `null` if it never locks |
| `node_height` | number or null | Height of the node's best chain; `null` if the node is unreachable |
| `node_reachable` | boolean | Whether the node answered |
| `next_index` | number | Index of the next new address. `0` for a watch-only wallet |
| `explorer` | boolean | Whether an explorer is configured |

**Example**

See [Connect](#connect). Every request with a valid session token counts as activity, so polling this endpoint keeps the wallet from locking.

### POST /api/unlock

Unlocks the wallet.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `password` | string | Yes | Wallet passphrase |

**Result**

| Field | Type | Description |
|---|---|---|
| `locked` | boolean | `false` |

**Example**

```bash
curl http://127.0.0.1:8091/api/unlock \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"password": "<passphrase>"}'
```

**Errors**

| Status | Cause |
|---|---|
| 403 | Wrong passphrase, after a one-second delay. A watch-only wallet always returns this |

### POST /api/lock

Locks the wallet now. Keys are cleared from memory and prepared actions are discarded.

**Result**

| Field | Type | Description |
|---|---|---|
| `locked` | boolean | `true` |

**Example**

```bash
curl http://127.0.0.1:8091/api/lock \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

## Addresses and balance

### GET /api/balance

Returns the spendable balance, in total and by address. An unlocked wallet also looks past its last address for payments to addresses created on another device, stopping after 20 unused addresses in a row.

**Result**

| Field | Type | Description |
|---|---|---|
| `total` | object | Total as `{atoms, bomx}` |
| `addresses` | array | Addresses that hold coins |
| `addresses[].index` | number | Address index |
| `addresses[].address` | string (address) | Address |
| `addresses[].atoms` | string (atoms) | Balance |
| `addresses[].bomx` | string | Balance in BOMX, for display |
| `addresses[].coins` | number | Number of spendable outputs |
| `next_index` | number | Index of the next new address. For a watch-only wallet, the number of addresses |

**Example**

```bash
curl http://127.0.0.1:8091/api/balance -H "Authorization: Bearer $TOKEN"
```

```json
{
  "addresses": [
    {
      "address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek",
      "atoms": "1000000000",
      "bomx": "10.00000000",
      "coins": 1,
      "index": 0
    },
    {
      "address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
      "atoms": "2339561309",
      "bomx": "23.39561309",
      "coins": 1,
      "index": 3
    }
  ],
  "next_index": 4,
  "total": {
    "atoms": "3339561309",
    "bomx": "33.39561309"
  }
}
```

### GET /api/addresses

Returns every address created so far, with or without coins.

**Result**

| Field | Type | Description |
|---|---|---|
| `addresses[].index` | number | Address index. For a watch-only wallet, the position in the watch file |
| `addresses[].address` | string (address) | Address |

**Example**

```bash
curl http://127.0.0.1:8091/api/addresses -H "Authorization: Bearer $TOKEN"
```

```json
{
  "addresses": [
    {
      "address": "dbx1qj7whav2mcnckt8t2w03fm32df86d8mgdrrseuqyy5qv90rj35ztsuq7gek",
      "index": 0
    },
    {
      "address": "dbx1qe0dh0y36vmzeu32k5fl33smcsa2lf4pmetpa5du5x5wum0txvh0s5sase6",
      "index": 1
    },
    {
      "address": "dbx1qrjtv8cdgqmuzf5ztkteqlxrgnwzqvej0dntthvh9v3qc74pz0lxqa50w90",
      "index": 2
    },
    {
      "address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
      "index": 3
    }
  ]
}
```

### POST /api/address/new

Creates the next address and saves it in the wallet file.

**Result**

| Field | Type | Description |
|---|---|---|
| `index` | number | Address index |
| `address` | string (address) | New address |

**Example**

```bash
curl http://127.0.0.1:8091/api/address/new \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### GET /api/history

Returns recent transactions, newest first, with the net change each made to the wallet.

Without an explorer, history comes from the node and covers the 50 most recent transactions. With `--explorer`, it merges up to 100 transactions per address.

**Result**

| Field | Type | Description |
|---|---|---|
| `available` | boolean | `true` |
| `source` | string | `"node"` when history comes from the node; absent when it comes from an explorer |
| `truncated` | boolean | Whether older transactions may be missing |
| `txs[].txid` | string (hex) | Transaction ID |
| `txs[].height` | number or null | Block height; `null` if the explorer gave none |
| `txs[].delta_atoms` | string (atoms) | Net change, negative when the wallet paid |
| `txs[].delta_bomx` | string | Net change in BOMX, for display |

**Example**

```bash
curl http://127.0.0.1:8091/api/history -H "Authorization: Bearer $TOKEN"
```

The first two transactions of the response:

```json
{
  "available": true,
  "source": "node",
  "truncated": false,
  "txs": [
    {
      "delta_atoms": "-500000000",
      "delta_bomx": "-5.00000000",
      "height": 409,
      "txid": "5257d023c918b47910f095f1e6e04a37489fe605a0034f7ed39554aa10c5a1c8f6ca87c98e326faaff2e97cb970a725a"
    },
    {
      "delta_atoms": "-1147147",
      "delta_bomx": "-0.01147147",
      "height": 185,
      "txid": "94d39e761a85b584770277764c27f67a7e26873388e91830f4c297fd7c1b036c1c3061ad2d9a98167410cae022329612"
    },
    {
      "delta_atoms": "-9276810",
      "delta_bomx": "-0.09276810",
      "height": 184,
      "txid": "17cc8b6e60d852c285b4d4d4f01726481015a3f5a68106908c44b6abaa0ddb83913de5a52520e88b8468b7a3a57678c5"
    },
    {
      "delta_atoms": "-150014734",
      "delta_bomx": "-1.50014734",
      "height": 183,
      "txid": "afea6f745c86a06c04c18de121c3c27d65bf7352d8df942b5f1f4cfee4123b3c0a7d13217bd24c8a278eafb8ebade58e"
    },
    {
      "delta_atoms": "3000000000",
      "delta_bomx": "30.00000000",
      "height": 171,
      "txid": "801ef7b3c9b2b56ba9bf40c7393799c5551dd39d50f22da40620e0d335567cbc45d52a70c305490c7b5810feff1104e2"
    },
    {
      "delta_atoms": "1000000000",
      "delta_bomx": "10.00000000",
      "height": 168,
      "txid": "520dd2ae344766c030ef8caa7e63ae141a28498cc215fb0ce0ef41b4ba357441e4459c5f224facc1c31b44e68a012432"
    }
  ]
}
```

## Sending

### POST /api/send/prepare

Builds and signs a payment without sending it. The wallet spends its largest coins first and returns change to a new address.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `to` | string (address) | Yes | Recipient on the wallet's network. A hex address is also accepted, except on mainnet |
| `amount` | string | Yes | Amount in BOMX, with at most 8 decimal places, such as `"0.5"`. Must be more than zero |
| `fee_atoms` | string (atoms) | No, default 2 atoms per byte | Exact fee |

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | ID to confirm |
| `txid` | string (hex) | Transaction ID |
| `to` | string (address) | Recipient |
| `amount` | object | Amount paid, as `{atoms, bomx}` |
| `fee` | object | Fee, as `{atoms, bomx}` |
| `change` | object | Change returned, as `{atoms, bomx}` |
| `change_address` | string (address) | Address that receives the change |
| `inputs` | number | Number of coins spent |
| `inputs_total` | object | Value of the coins spent, as `{atoms, bomx}` |
| `size` | number | Transaction size in bytes |
| `tx_hex` | string (hex) | Signed transaction |
| `spent_hex` | array of string (hex) | The encoded output spent by each input, in input order |
| `expires_in_secs` | number | Seconds until the ID expires |

**Example**

```bash
curl http://127.0.0.1:8091/api/send/prepare \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh",
    "amount": "0.5"
  }'
```

```json
{
  "amount": {
    "atoms": "50000000",
    "bomx": "0.50000000"
  },
  "change": {
    "atoms": "2289546575",
    "bomx": "22.89546575"
  },
  "change_address": "dbx1qjsy36alwtawuph6dge8ulq0snj2rrutdkc9hvjkmguugvtq0t5nqmv42qc",
  "expires_in_secs": 120,
  "fee": {
    "atoms": "14734",
    "bomx": "0.00014734"
  },
  "id": "…",
  "inputs": 1,
  "inputs_total": {
    "atoms": "2339561309",
    "bomx": "23.39561309"
  },
  "size": 7367,
  "spent_hex": [
    "…"
  ],
  "to": "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh",
  "tx_hex": "…",
  "txid": "a4d62075406a4290a8f68cb8abfa6fbb3fae92af4cba79211b22e7cd36c954e7b5a38c8bd73d39abd2b942d82fd8d934"
}
```

**Errors**

| Status | Cause |
|---|---|
| 400 | Invalid address or amount, or not enough coins |

With nine decimal places in `amount`:

```json
{ "error": "invalid amount \"1.123456789\"" }
```

### POST /api/send/confirm

Sends a prepared payment.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | ID from `POST /api/send/prepare` |

**Result**

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |

**Example**

```bash
curl http://127.0.0.1:8091/api/send/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | The ID is not for a payment |
| 404 | The ID is unknown, already used, or discarded |
| 410 | The ID expired |
| 502 | The node refused the transaction |

## Orders

### GET /api/orders

Returns the open orders that involve any of the wallet's addresses, with their state on the chain and what this wallet has signed for them.

**Result**

| Field | Type | Description |
|---|---|---|
| `height` | number | Chain height |
| `orders` | array | Open orders |

Each order:

| Field | Type | Description |
|---|---|---|
| `order_id` | string (hex) | Order ID |
| `roles` | array of string | This wallet's roles: `customer`, `provider`, `gateway`, `arbitrator` |
| `first_address_index` | number | Index of the first wallet address involved in the order |
| `escrow` | object | Output that holds the order's funds: `txid`, `index`, and `amount` in atoms |
| `spent_in_mempool` | boolean | Whether an unconfirmed transaction already spends that output |
| `terms` | object | Order terms; see the next table |
| `settled` | string (atoms) | Cumulative amount settled on the chain |
| `seq` | number | Sequence number of the settled amount |
| `penalty` | string (atoms) | Amount to be taken from the provider's bond for the customer when the order closes |
| `closing` | object or null | Unilateral close in progress: `cumulative` in atoms, `seq` (`0` if no receipt supports it), and `deadline`, the height after which it can be completed |
| `pending` | object or null | Delivered batch that is not settled; see the last table |
| `signed` | object | Highest `receipt` and `batch` this wallet has signed, each `{seq, cumulative}` or `null` |

`terms`:

| Field | Type | Description |
|---|---|---|
| `customer`, `provider`, `gateway`, `arbitrator` | string (address) | The parties |
| `budget` | string (atoms) | Total the customer locked |
| `bond_required` | string (atoms) | Minimum bond from the provider |
| `dispute_deposit` | string (atoms) | Deposit the customer pays to dispute |
| `max_penalty` | string (atoms) | Cap on the total penalty taken from the provider's bond over the whole order; at most `bond_required` |
| `challenge_blocks` | number | Blocks to challenge a unilateral close |
| `review_blocks` | number | Blocks to review a delivery |
| `arb_blocks` | number | Blocks for the arbitrator to rule |

`pending`:

| Field | Type | Description |
|---|---|---|
| `seq` | number | Batch sequence number |
| `cumulative` | string (atoms) | Cumulative amount if the batch is accepted |
| `price` | string (atoms) | Batch price |
| `review_deadline` | number | A dispute must be in a block below this height |
| `arb_deadline` | number or null | A ruling must be in a block below this height; `null` if the batch is not disputed |
| `input_commitment` | string (hex) | Commitment to the batch input |
| `result_commitment` | string (hex) | Commitment to the batch result |

**Example**

```bash
curl http://127.0.0.1:8091/api/orders -H "Authorization: Bearer $TOKEN"
```

```json
{
  "height": 868,
  "orders": [
    {
      "closing": null,
      "escrow": {
        "amount": "500000000",
        "index": 0,
        "txid": "5257d023c918b47910f095f1e6e04a37489fe605a0034f7ed39554aa10c5a1c8f6ca87c98e326faaff2e97cb970a725a"
      },
      "first_address_index": 3,
      "order_id": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725",
      "penalty": "0",
      "pending": null,
      "roles": [
        "customer"
      ],
      "seq": 0,
      "settled": "0",
      "signed": {
        "batch": {
          "cumulative": "300000000",
          "seq": 1
        },
        "receipt": {
          "cumulative": "277500000",
          "seq": 1
        }
      },
      "spent_in_mempool": false,
      "terms": {
        "arb_blocks": 60,
        "arbitrator": "dbx1qfqnn76l0wgtqxr6n8zujend49pmly093qp3l5a3fu6qqxwuqujeskpp7nc",
        "bond_required": "200000000",
        "budget": "500000000",
        "challenge_blocks": 20,
        "customer": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
        "dispute_deposit": "100000000",
        "gateway": "dbx1qvd96u555ps3dv3l4rnup5vey5sl43jex5v88g3g79sn2d63qg27qfmtchq",
        "max_penalty": "100000000",
        "provider": "dbx1q6gr7unq9rkjxxavmvyklym4mvwqnlp2225rsr0lmzf8079u89gssq28gyw",
        "review_blocks": 60
      }
    }
  ]
}
```

### POST /api/order/{id}/authorize/prepare

Previews an authorization for an order. `{id}` in the path is the order ID. The wallet signs as the customer if it owns the customer address, otherwise as the provider.

| `kind` | Who signs | Fields | What it authorizes |
|---|---|---|---|
| `receipt` | Customer | `seq`, `cumulative` | Payment for delivered work |
| `batch` | Customer | `seq`, `cumulative`, `price`, `deliver_by`, `input` | A batch, before the provider runs it |
| `close` | Customer or provider | `cumulative` | Closing the order by agreement |
| `start` | Customer or provider | `role` | Starting a unilateral close |
| `dispute` | Customer | `seq` | Disputing a delivered batch |

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `kind` | string | Yes | One of the kinds above |
| `seq` | number | For `receipt`, `batch`, `dispute` | Sequence number. For a receipt or batch, must be above the settled one. For a dispute, the batch under review |
| `cumulative` | string (atoms) | For `receipt`, `batch`, `close` | Cumulative amount of the order, from the settled amount up to the budget |
| `price` | string (atoms) | For `batch` | Batch price. `cumulative − price` must not be below the settled amount |
| `deliver_by` | number | For `batch` | Last height for delivery. Must be above the current height |
| `input` | string (hex) | For `batch` | Commitment to the batch input |
| `role` | string | For `start` | `customer` or `provider`; must be the role this wallet signs as |

Receipts only increase: neither `seq` nor `cumulative` can be lower than in a receipt this wallet already signed for the order.

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | ID to confirm |
| `preview` | object | What will be signed |
| `expires_in_secs` | number | Seconds until the ID expires |

`preview` has these fields. Those that do not apply to the kind are `null`.

| Field | Type | Description |
|---|---|---|
| `order` | string (hex) | Order ID |
| `kind` | string | Authorization kind |
| `role` | string | Role the wallet signs as: `customer` or `provider` |
| `signer` | string (hex) | Signing address |
| `counterparty` | string (hex) | Address of the other party |
| `seq` | number or null | Sequence number |
| `cumulative` | string (atoms) or null | Cumulative amount |
| `delta` | string (atoms) or null | How much `cumulative` adds to the larger of the settled amount and this wallet's highest signed receipt |
| `price` | string (atoms) or null | Batch price |
| `deliver_by` | number or null | Last height for delivery |
| `input` | string (hex) or null | Commitment to the batch input |
| `budget` | string (atoms) | Order budget |
| `settled` | string (atoms) | Amount settled on the chain |

**Example**

```bash
ORDER='5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725'

curl "http://127.0.0.1:8091/api/order/$ORDER/authorize/prepare" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"kind": "receipt", "seq": 2, "cumulative": "300000000"}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | Invalid field, or the order's state does not allow the authorization |
| 403 | The wallet is neither the customer nor the provider |
| 404 | The order is not open on the chain |

### POST /api/order/{id}/authorize/confirm

Signs a prepared authorization. The wallet first rebuilds the preview from the current chain state and signs only if nothing changed. It records signed receipts and batches next to the wallet file, in `<wallet file name>.auths.json`.

The result is a signed text. This call does not send it to anyone.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | ID from `authorize/prepare` for the same order |

**Result**

| Field | Type | Description |
|---|---|---|
| `auth` | string | Signed authorization, starting with `bombyx-auth v1` |
| `preview` | object | What was signed, in the same form as `authorize/prepare` |

**Example**

```bash
curl "http://127.0.0.1:8091/api/order/$ORDER/authorize/confirm" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | The ID is not for this order, or the order's new state no longer allows the authorization |
| 404 | The ID is unknown, already used, or discarded; or the order has closed |
| 409 | The order or this wallet's signed records changed. Prepare again |
| 410 | The ID expired |

## Contracts

### POST /api/contract/call/prepare

Builds and signs a contract call, and simulates it. Nothing is sent.

> A call that fails in simulation still returns 200 with a usable `id`. Check `simulation.ok` before confirming: a failed call still costs its fee.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `program` | string (hex) | Yes | Program ID |
| `accounts` | array | Yes | Accounts the call may use, at most 31, as `{id, writable}`. `id` is hex and `writable` is a boolean |
| `data_hex` | string (hex) | No, default empty | Instruction data, at most 16 KiB. The 16 KiB request body limit also applies, so in practice less than 8 KiB |
| `deposit` | object | No | BOMX to deposit: `account` is a position in `accounts`, starting at 0, and `amount` is a string in atoms |
| `fuel_limit` | number | No | Most fuel the call may use. By default the call is simulated first, and the limit is 1.5 times the fuel used plus 10,000, up to the block limit |
| `fuel_price` | number | No, default `1` | Atoms per unit of fuel |
| `fee_atoms` | string (atoms) | No | Exact total fee, including fuel. By default `fuel_limit × fuel_price` plus 2 atoms per byte |
| `from_index` | number | No | Spend only this address's coins, and return the change to it |

**Who signs.** The addresses that fund the transaction are its signers, and the contract sees them. The first one receives any refund if the call fails. Without `from_index`, the wallet may pick coins from any of its addresses. Set `from_index` when the contract expects a particular signer, such as a token holder or mint authority.

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | ID to confirm |
| `kind` | string | `"call"` |
| `txid` | string (hex) | Transaction ID |
| `program` | string (hex) | Program ID |
| `accounts` | array | Accounts, as `{id, writable}` |
| `data_hex` | string (hex) | Instruction data |
| `deposit` | object or null | Deposit, as `{account, amount}` where `amount` is `{atoms, bomx}` |
| `fuel_limit` | number | Fuel limit |
| `fuel_price` | number | Atoms per unit of fuel |
| `fee` | object | Total fee, as `{atoms, bomx}` |
| `locked` | object | Amount deposited, as `{atoms, bomx}` |
| `change` | object | Change returned, as `{atoms, bomx}` |
| `change_address` | string (address) | Address that receives the change |
| `from_index` | number or null | The requested `from_index` |
| `signers` | array of string (address) | Signers the contract sees, in input order |
| `refund_address` | string (address) | First signer; receives any refund |
| `inputs` | number | Number of coins spent |
| `inputs_total` | object | Value of the coins spent, as `{atoms, bomx}` |
| `size` | number | Transaction size in bytes |
| `tx_hex` | string (hex) | Signed transaction |
| `spent_hex` | array of string (hex) | The encoded output spent by each input, in input order |
| `simulation` | object | Simulation result; see below |
| `expires_in_secs` | number | Seconds until the ID expires |

`simulation`:

| Field | Type | Description |
|---|---|---|
| `ok` | boolean | Whether the call succeeded |
| `error` | string or null | Kind of failure, such as `"exit"` (the program returned an error code) or `"out_of_fuel"` |
| `exit_code` | number | Error code from the program, or `0` |
| `fuel_used` | number | Fuel used |
| `height` | number | Height the call was simulated at: the next block |
| `tip` | string (hex) | Block the simulation ran on |
| `return_hex` | string (hex) | Data the program returned |
| `logs_hex` | array of string (hex) | Log entries |
| `log_programs` | array of string (hex) | Program that wrote each log entry |
| `appended` | array | Payments the call would make, as `{amount, txout_hex}` with `amount` in atoms |
| `changed_accounts` | array | Accounts after the call, as `{id, account}`. `account` is `{owner, balance, executable, data_hex}`, or `null` if deleted. Empty if the call failed |

**Example**

This call fails in simulation: the program exits with code 100.

```bash
curl http://127.0.0.1:8091/api/contract/call/prepare \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022",
    "accounts": [
      {
        "id": "ce164d526c23f0933ebae6a1ca258d8c492a372918f33259c78e67d9b1521efd",
        "writable": true
      }
    ],
    "data_hex": "010500000000000000"
  }'
```

```json
{
  "accounts": [
    {
      "id": "ce164d526c23f0933ebae6a1ca258d8c492a372918f33259c78e67d9b1521efd",
      "writable": true
    }
  ],
  "change": {
    "atoms": "2339199452",
    "bomx": "23.39199452"
  },
  "change_address": "dbx1qjsy36alwtawuph6dge8ulq0snj2rrutdkc9hvjkmguugvtq0t5nqmv42qc",
  "data_hex": "010500000000000000",
  "deposit": null,
  "expires_in_secs": 120,
  "fee": {
    "atoms": "361857",
    "bomx": "0.00361857"
  },
  "from_index": null,
  "fuel_limit": 347011,
  "fuel_price": 1,
  "id": "…",
  "inputs": 1,
  "inputs_total": {
    "atoms": "2339561309",
    "bomx": "23.39561309"
  },
  "kind": "call",
  "locked": {
    "atoms": "0",
    "bomx": "0.00000000"
  },
  "program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022",
  "refund_address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
  "signers": [
    "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c"
  ],
  "simulation": {
    "appended": [],
    "changed_accounts": [],
    "error": "exit",
    "exit_code": 100,
    "fuel_used": 224674,
    "height": 869,
    "log_programs": [],
    "logs_hex": [],
    "ok": false,
    "return_hex": "",
    "tip": "5a67c3e66dc515b9cebe25172ba5d887ca25449e955303ac9a3cfa7a03f1fffa1945edeef3984c790670a2adc895ac8e"
  },
  "size": 7423,
  "spent_hex": [
    "…"
  ],
  "tx_hex": "…",
  "txid": "78409a484a2cf6797b44524e8d6afef4d51c59edd3c49f1172f6edc322ff8b7d238631ed5a4f1f11893f7b871b1c9e1e"
}
```

**Errors**

| Status | Cause |
|---|---|
| 400 | Invalid field, not enough coins, or the simulation could not run (`simulation rejected: …`) |
| 400 | `from_index` is not a wallet address, or that address has no coins (`no spendable coins at from_index`) |

### POST /api/contract/deploy/prepare

Builds and signs a contract deployment. Nothing is sent.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `code_hex` | string (hex) | Yes | Contract code, at most 512 KiB |
| `fee_atoms` | string (atoms) | No | Exact total fee, including fuel. By default the deployment fuel plus 2 atoms per byte |
| `from_index` | number | No | Spend only this address's coins, and return the change to it |

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | ID to confirm |
| `kind` | string | `"deploy"` |
| `txid` | string (hex) | Transaction ID |
| `program_id` | string (hex) | ID the program will have |
| `code_bytes` | number | Code size in bytes |
| `fee` | object | Total fee, as `{atoms, bomx}` |
| `locked` | object | Storage deposit, as `{atoms, bomx}` |
| `change` | object | Change returned, as `{atoms, bomx}` |
| `change_address` | string (address) | Address that receives the change |
| `from_index` | number or null | The requested `from_index` |
| `signers` | array of string (address) | Funding addresses, in input order |
| `refund_address` | string (address) | First funding address; receives any refund |
| `inputs` | number | Number of coins spent |
| `inputs_total` | object | Value of the coins spent, as `{atoms, bomx}` |
| `size` | number | Transaction size in bytes |
| `tx_hex` | string (hex) | Signed transaction |
| `spent_hex` | array of string (hex) | The encoded output spent by each input, in input order |
| `expires_in_secs` | number | Seconds until the ID expires |

**Example**

```bash
printf '{"code_hex": "%s"}' "$(xxd -p program.wasm | tr -d '\n')" |
  curl http://127.0.0.1:8091/api/contract/deploy/prepare \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    --data-binary @-
```

**Errors**

| Status | Cause |
|---|---|
| 400 | The code is invalid, there are not enough coins, or `from_index` cannot be used |

### POST /api/contract/call/confirm

Sends a prepared contract call.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | ID from `POST /api/contract/call/prepare` |

**Result**

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |

**Example**

```bash
curl http://127.0.0.1:8091/api/contract/call/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**Errors**

The same as [`POST /api/send/confirm`](#post-apisendconfirm); 400 means the ID is not for a contract call.

### POST /api/contract/deploy/confirm

Sends a prepared deployment.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | ID from `POST /api/contract/deploy/prepare` |

**Result**

| Field | Type | Description |
|---|---|---|
| `txid` | string (hex) | Transaction ID |

**Example**

```bash
curl http://127.0.0.1:8091/api/contract/deploy/confirm \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<id from prepare>"}'
```

**Errors**

The same as [`POST /api/send/confirm`](#post-apisendconfirm); 400 means the ID is not for a deployment.

### GET /api/contract/idl/{program}

Returns a program's interface description (IDL): the one [registered on chain](../specs/contract-idl.md#8-on-chain-registration), or else the one embedded in its code. Works while the wallet is locked or watch-only.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `program` | string (hex) | Yes | Program ID, in the path |

**Result**

| Field | Type | Description |
|---|---|---|
| `program` | string (hex) | Program ID |
| `idl` | object or null | The IDL; `null` if the program has none or it is invalid |
| `authority` | string (address) or null | Address that can change the registered IDL; `null` if it has been given up |
| `idl_source` | string | `"registry"` if the IDL is registered on chain, `"chain"` if it is embedded in the code; present only with a valid IDL |
| `idl_error` | string | Why the IDL is invalid; present only in that case |

**Example**

```bash
curl http://127.0.0.1:8091/api/contract/idl/f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022 \
  -H "Authorization: Bearer $TOKEN"
```

```json
{
  "authority": "dbx1qa7nqq2qvgk8f2nu20428kjrn6h5ka0g75nw2np2g2duhl4z0ehcsk4f6nh",
  "idl": {
    "bombyx_idl": 1,
    "errors": [
      {
        "code": 100,
        "name": "NOT_OWNER"
      }
    ],
    "events": [
      {
        "fields": [
          {
            "name": "counter",
            "type": "id"
          },
          {
            "name": "value",
            "type": "u64"
          }
        ],
        "name": "bumped",
        "topic": "62756d7065640000"
      }
    ],
    "instructions": [
      {
        "accounts": [
          {
            "name": "counter",
            "signer": false,
            "writable": true
          }
        ],
        "args": [
          {
            "name": "owner",
            "type": "id"
          }
        ],
        "name": "init",
        "tag": 0
      },
      {
        "accounts": [
          {
            "name": "counter",
            "signer": false,
            "writable": true
          }
        ],
        "args": [
          {
            "name": "by",
            "type": "u64"
          }
        ],
        "name": "bump",
        "tag": 1
      }
    ],
    "name": "counter",
    "version": "0.1.0"
  },
  "idl_source": "chain",
  "program": "f9c939c13bfb272f611cb5b446ea309c084324dcf4998a7290c97b7e9f595022"
}
```

**Errors**

| Status | Cause |
|---|---|
| 400 | The program ID is not 64 hex characters |
| 404 | No deployed program has this ID |
| 502 | Node error |

## Bridge pairing

A pairing lets `bombyx-client` sign with one wallet address, for one gateway, up to a spending allowance. The key stays in the wallet:

```bash
bombyx-client serve --wallet 127.0.0.1:8091 --wallet-token-file bridge.token
```

The other options of `bombyx-client serve` are unchanged; `--wallet` and `--wallet-token-file` replace `--key`. See [AI service customers](../guides/ai-service-customer.md).

### Allowance

Each pairing has an allowance, `cap`, and a running total, `spent`. A request whose cost would take `spent` above `cap` is not signed. It waits for approval in the wallet and returns 202:

| Field | Type | Description |
|---|---|---|
| `pending_id` | string (hex) | ID to pass to `GET /api/bridge/result/{id}` |
| `cost` | string (atoms) | Cost of the request |
| `allowance_left` | string (atoms) | Allowance left |

| Request | Cost |
|---|---|
| Opening an order | The whole budget, counted when it is proposed |
| Batches, receipts, and closes on an order opened through this pairing | None |
| Batches, receipts, and closes on another order with the same gateway | The amount above the highest cumulative amount already counted. A batch and its receipt for the same amount count once |
| Dispute transaction | The dispute deposit plus the miner's share, on every order |
| Request signatures | None |

- For an order not opened through the pairing, counting starts from the larger of its settled amount and the wallet's highest signed receipt.
- Requests with no cost are signed even when the allowance is used up.
- `spent` never goes down, even if a proposed order is not opened.
- A pairing never signs for another gateway, or for an order where its address is not the customer. Both return 403.
- At most 16 requests can wait. Each is discarded after 10 minutes.

Bridge requests do not count as activity, so the wallet still locks on time. Locking does not remove pairings; restarting the wallet does.

### Session endpoints

These take the session token.

### POST /api/bridge/pair

Creates a pairing and returns its token. The wallet keeps only a hash of the token, so it is shown only once.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `gateway` | string (address) | Yes | Gateway the pairing may sign for |
| `index` | number | Yes | Index of an existing wallet address to sign with |
| `cap` | string (atoms) | Yes | Allowance |
| `ttl_secs` | number | No, default `86400` | Lifetime in seconds, from 60 to 2,592,000 (30 days) |

**Result**

| Field | Type | Description |
|---|---|---|
| `token` | string (hex) | Bridge token |
| `pairing` | object | The pairing, as in [`GET /api/bridge/pairings`](#get-apibridgepairings) |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/pair \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"gateway": "<gateway address>", "index": 3, "cap": "600000000"}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | Invalid field, or `index` is not a wallet address |
| 423 | The wallet is locked |
| 429 | There are already 4 pairings |

### GET /api/bridge/pairings

Returns the active pairings.

**Result**

| Field | Type | Description |
|---|---|---|
| `pairings[].id` | string (hex) | Pairing ID |
| `pairings[].address` | string (address) | Address it signs with |
| `pairings[].index` | number | Index of that address |
| `pairings[].gateway` | string (address) | Gateway it signs for |
| `pairings[].cap` | string (atoms) | Allowance |
| `pairings[].spent` | string (atoms) | Allowance used |
| `pairings[].expires_in_secs` | number | Seconds until it expires |
| `pairings[].orders` | number | Number of orders proposed through it |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/pairings -H "Authorization: Bearer $TOKEN"
```

```json
{
  "pairings": [
    {
      "address": "dbx1q548am4yxwnpapg56sw4v3e209wsrzwsc0w5fa9np68343mgl40gsd65s4c",
      "cap": "600000000",
      "expires_in_secs": 86277,
      "gateway": "dbx1qvd96u555ps3dv3l4rnup5vey5sl43jex5v88g3g79sn2d63qg27qfmtchq",
      "id": "803394174342d143",
      "index": 3,
      "orders": 1,
      "spent": "500000000"
    }
  ]
}
```

### POST /api/bridge/unpair

Removes a pairing. Its token stops working immediately, and its waiting requests are discarded.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Pairing ID |

**Result**

| Field | Type | Description |
|---|---|---|
| `unpaired` | string (hex) | Pairing ID |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/unpair \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "803394174342d143"}'
```

**Errors**

| Status | Cause |
|---|---|
| 404 | Unknown pairing |

### GET /api/bridge/pending

Returns the requests waiting for approval, in no particular order.

**Result**

| Field | Type | Description |
|---|---|---|
| `pending[].id` | string (hex) | Request ID |
| `pending[].pairing` | object | The pairing, as in [`GET /api/bridge/pairings`](#get-apibridgepairings) |
| `pending[].request` | object | What will be signed; see below |
| `pending[].cost` | string (atoms) | Cost when the request was made |
| `pending[].allowance_left` | string (atoms) | Allowance left now |
| `pending[].age_secs` | number | Seconds since the request was made |

| `request.op` | Other fields in `request` |
|---|---|
| `"open"` | `terms`: the order terms, as in [`GET /api/orders`](#get-apiorders) |
| `"authorize"` | `preview`: as in [`POST /api/order/{id}/authorize/prepare`](#post-apiorderidauthorizeprepare) |
| `"dispute"` | `order`: order ID; `seq`: batch sequence number; `deposit`: dispute deposit in atoms |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/pending -H "Authorization: Bearer $TOKEN"
```

```json
{ "pending": [] }
```

### POST /api/bridge/approve

Approves or rejects a waiting request. On approval, the wallet checks the request and its cost again, then signs it. The cost is added to `spent`, which may then be above `cap`.

Unlock the wallet before approving. Approving while it is locked fails the request for good, and the bridge must ask again.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `id` | string (hex) | Yes | Request ID |
| `approve` | boolean | Yes | `true` to approve, `false` to reject |

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Request ID |
| `result` | string | `"approved"`, `"rejected"`, or `"failed"` |
| `error` | string | Why it failed; present only with `"failed"` |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/approve \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"id": "<request ID>", "approve": true}'
```

**Errors**

| Status | Cause |
|---|---|
| 404 | The request is unknown, expired, or already decided |

### Bridge token endpoints

These take the bridge token, shown as `$BRIDGE_TOKEN`. Except for `info` and `result`, they return 423 while the wallet is locked. A watch-only wallet returns 403 for all of them.

### GET /api/bridge/info

Returns the pairing this token belongs to.

**Result**

| Field | Type | Description |
|---|---|---|
| `id` | string (hex) | Pairing ID |
| `address` | string (hex) | Address it signs with |
| `gateway` | string (hex) | Gateway it signs for |
| `network` | string | Network name |
| `cap` | string (atoms) | Allowance |
| `spent` | string (atoms) | Allowance used |
| `expires_in_secs` | number | Seconds until it expires |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/info -H "Authorization: Bearer $BRIDGE_TOKEN"
```

### POST /api/bridge/sign-request

Signs one HTTP request to the paired gateway. The wallet sees the hash of the request body, not the body.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `method` | string | Yes | `GET`, `POST`, `PUT`, or `DELETE` |
| `path` | string | Yes | Request path with its query string. Starts with `/`, at most 2,048 bytes |
| `body_hash` | string (hex) | Yes | Gateway hash of the request body, 96 hex characters |
| `time` | number | Yes | Current time in Unix seconds |
| `nonce` | number | Yes | A random integer, new for each request |

**Result**

| Field | Type | Description |
|---|---|---|
| `auth_hex` | string (hex) | Signature with its public key, for the gateway to verify |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/sign-request \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "method": "GET",
    "path": "/v1/orders",
    "body_hash": "<96 hex characters>",
    "time": <Unix seconds>,
    "nonce": <random integer>
  }'
```

### POST /api/bridge/open/propose

Builds an unsigned draft that opens an order. Send the draft to the provider, who adds the bond and signs, then pass it to `open/finish`.

The order's budget is counted against the allowance here.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `terms` | object | Yes | Order terms: the fields of `terms` in [`GET /api/orders`](#get-apiorders), all required, with addresses in hex |

`terms.customer` must be the pairing's address and `terms.gateway` its gateway.

**Result**

| Field | Type | Description |
|---|---|---|
| `draft` | string | Draft text, starting with `bombyx-open-draft v1` |
| `order` | string (hex) | Order ID |

Returns 202 if it needs approval; see [Allowance](#allowance).

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/open/propose \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "terms": {
      "customer": "<hex address>",
      "provider": "<hex address>",
      "gateway": "<hex address>",
      "arbitrator": "<hex address>",
      "budget": "500000000",
      "bond_required": "200000000",
      "dispute_deposit": "100000000",
      "max_penalty": "100000000",
      "challenge_blocks": 20,
      "review_blocks": 60,
      "arb_blocks": 60
    }
  }'
```

**Errors**

| Status | Cause |
|---|---|
| 403 | Another customer or gateway in the terms, or the request was rejected |
| 502 | Node error, or the address does not have enough coins |

### POST /api/bridge/open/finish

Signs a draft that the provider has completed. The draft must be for an order proposed through this pairing, and the customer must pay exactly the budget. The wallet does not send the transaction.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `draft` | string | Yes | Draft text from the provider |

**Result**

| Field | Type | Description |
|---|---|---|
| `tx_hex` | string (hex) | Signed transaction |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/open/finish \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"draft": "<draft text>"}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | The draft is invalid, or does not pay exactly the budget |
| 403 | The order was not proposed through this pairing |

### POST /api/bridge/authorize

Signs an order authorization as the customer, in one step.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `order` | string (hex) | Yes | Order ID |
| `kind`, `seq`, `cumulative`, `price`, `deliver_by`, `input`, `role` | — | By kind | As in [`POST /api/order/{id}/authorize/prepare`](#post-apiorderidauthorizeprepare) |

**Result**

| Field | Type | Description |
|---|---|---|
| `auth` | string | Signed authorization, starting with `bombyx-auth v1` |
| `preview` | object | What was signed, as in [`POST /api/order/{id}/authorize/prepare`](#post-apiorderidauthorizeprepare) |

Returns 202 if it needs approval; see [Allowance](#allowance).

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/authorize \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"order": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725", "kind": "receipt", "seq": 2, "cumulative": "300000000"}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | Invalid field, or the order's state does not allow the authorization |
| 403 | The order is with another gateway, or its customer is another address |
| 404 | The order is not open on the chain |

### POST /api/bridge/dispute

Builds and signs a transaction that disputes a delivered batch. The pairing's address pays the deposit. The wallet does not send the transaction; the bridge does.

**Parameters**

| Name | Type | Required | Description |
|---|---|---|---|
| `order` | string (hex) | Yes | Order ID |
| `seq` | number | Yes | Sequence number of the batch under review |

**Result**

| Field | Type | Description |
|---|---|---|
| `tx_hex` | string (hex) | Signed transaction |

Returns 202 if it needs approval; see [Allowance](#allowance).

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/dispute \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"order": "5b554b48d6e692d522f83fb38d90841517acf99d095b82e56324eaf9cac9df01e42dcfcef6321d0c4801bc3f9bb78725", "seq": 1}'
```

**Errors**

| Status | Cause |
|---|---|
| 400 | The batch is not under review |
| 403 | The order is with another gateway, or its customer is another address |
| 404 | The order is not open on the chain |
| 502 | The transaction could not be built |

### GET /api/bridge/result/{id}

Returns the outcome of a request that needed approval. `{id}` is the `pending_id`. Poll it for up to 10 minutes. An outcome can be read only once.

**Result**

| Status | Body |
|---|---|
| 202 | `{"status": "waiting"}`: not decided yet |
| 200 | Approved: the result of the original request |

**Example**

```bash
curl http://127.0.0.1:8091/api/bridge/result/<pending_id> \
  -H "Authorization: Bearer $BRIDGE_TOKEN"
```

**Errors**

| Status | Cause |
|---|---|
| 403 | Rejected in the wallet |
| 404 | Unknown or expired request, or its outcome was already read |
| Other | Approved, but signing failed; the status and message give the reason |

## See also

- [Wallet guide](../guides/wallet.md)
- [TypeScript SDK](../developers/typescript.md) and [Python SDK](../developers/python.md)
- [AI service customers](../guides/ai-service-customer.md)
- [Contract IDL specification](../specs/contract-idl.md)
