# TypeScript SDK reference

The TypeScript SDK runs in browsers and Node.js 20 or later. Import the SDK from `@bombyx/sdk`, file helpers from `@bombyx/sdk/node`, and signing functions from `@bombyx/sdk/signing`. See the [TypeScript SDK guide](../developers/typescript.md) and the [Python SDK reference](sdk-python.md).

## Addresses

### Network {#Network}

```ts
type Network = "main" | "test" | "dev";
```

Address network class: main, test, or development.

### NETWORKS {#NETWORKS}

```ts
const NETWORKS: readonly Network[] = ["main", "test", "dev"];
```

Supported address network classes in main, test, development order.

### NETWORK_NAME {#NETWORK_NAME}

```ts
const NETWORK_NAME: Record<Network, string> =
  { main: "bombyx-mainnet", test: "bombyx-testnet", dev: "bombyx-devnet" };
```

Base chain name for each address network class; test and development names may have a hyphenated suffix.

### HRP {#HRP}

```ts
const HRP: Record<Network, string> = { main: "bx", test: "tbx", dev: "dbx" };
```

Bech32m address prefixes: `bx` for main, `tbx` for test, and `dbx` for development.

### ALG_ML_DSA_65 {#ALG_ML_DSA_65}

```ts
const ALG_ML_DSA_65 = 3;
```

Policy algorithm number of ML-DSA-65: 3.

### PUBKEY_LEN {#PUBKEY_LEN}

```ts
const PUBKEY_LEN = 1952;
```

ML-DSA-65 public-key length in bytes: 1952.

### POLICY_LEN {#POLICY_LEN}

```ts
const POLICY_LEN = 1954;
```

Single-key policy length in bytes, including the two-byte `01 03` prefix.

### SIG_LEN {#SIG_LEN}

```ts
const SIG_LEN = 3309;
```

ML-DSA-65 signature length in bytes: 3309.

### chainId {#chainId}

```ts
const chainId: (name: string) => Uint8Array;
```

Derives a 48-byte chain ID from the full UTF-8 chain name.

**Parameters** name: Full chain name reported by node RPC or the wallet API, including any suffix.

**Returns** The domain-separated chain-name hash.

### networkOf {#networkOf}

```ts
function networkOf(name: string): Network;
```

Resolves a full chain name to its address network class.

**Parameters** name: Exact main chain name, or a test/development base name with an optional hyphenated suffix.

**Returns** The matching network class.

**Throws** BombyxError - With code `network` for an unrecognized chain name.

### checkPolicy {#checkPolicy}

```ts
function checkPolicy(policy: Uint8Array, what?: string): void;
```

Validates the length and prefix of a single-key authorization policy.

**Parameters** policy: Bytes in the form `01 03` followed by a 1952-byte ML-DSA-65 public key.\
what: Label included in validation errors; defaults to `policy`.

**Returns** Nothing if the policy has the required encoding.

**Throws** BombyxError - With code `format` for an incorrect length or prefix.

### MAX_KEYS {#MAX_KEYS}

```ts
const MAX_KEYS = 7;
```

Maximum number of public keys in a threshold spending policy: 7.

### MAX_POLICY_LEN {#MAX_POLICY_LEN}

```ts
const MAX_POLICY_LEN = 13668;
```

Maximum threshold spending policy length in bytes, including its four-byte header.

### checkSpendPolicy {#checkSpendPolicy}

```ts
function checkSpendPolicy(p: Uint8Array, what?: string): { m: number; n: number; } | null;
```

Validates a single-key or threshold spending policy encoding.

**Parameters** p: Policy bytes; threshold policies require 2–7 strictly increasing keys and a threshold from 1 to the key count.\
what: Label included in validation errors; defaults to `policy`.

**Returns** `null` for a single-key policy, or the required signature count `m` and key count `n`.

**Throws** BombyxError - With code `format` for an invalid version, algorithm, length, threshold, key count, or key order.

### addressOfPolicy {#addressOfPolicy}

```ts
function addressOfPolicy(policy: Uint8Array): Uint8Array;
```

Derives the raw address hash of a validated spending policy.

**Parameters** policy: Single-key or threshold spending policy bytes.

**Returns** The 32-byte address hash.

**Throws** BombyxError - With code `format` if the spending policy is malformed.

### addressToText {#addressToText}

```ts
function addressToText(net: Network, addr: Uint8Array): string;
```

Encodes a raw address as version-zero Bech32m text for a network.

**Parameters** net: Address network class selecting the prefix.\
addr: Exactly 32 raw address bytes.

**Returns** The lowercase Bech32m address.

**Throws** BombyxError - With code `length` if the address is not 32 bytes.

### addressFromText {#addressFromText}

```ts
function addressFromText(text: string): { network: Network; address: Uint8Array; };
```

Decodes and validates a version-zero Bech32m address.

**Parameters** text: All-lowercase or all-uppercase address text; mixed case is rejected.

**Returns** The detected network class and 32 raw address bytes.

**Throws** BombyxError - For invalid length, characters, case, separator, checksum, prefix, version, or padding.

### parseAddress {#parseAddress}

```ts
function parseAddress(s: string, net: Network): Uint8Array;
```

Parses network-specific Bech32m text or a raw lowercase hexadecimal address.

**Parameters** s: Bech32m address or exactly 64 lowercase hexadecimal characters.\
net: Required network for Bech32m text; raw hexadecimal has no network check.

**Returns** The 32 raw address bytes.

**Throws** BombyxError - For malformed address text or a Bech32m network mismatch.

## Transactions

### Hex48 {#Hex48}

```ts
type Hex48 = string;
```

A 48-byte hash, such as a transaction, block, or order ID, encoded as 96 lowercase hexadecimal characters.

### Hex32 {#Hex32}

```ts
type Hex32 = string;
```

A 32-byte address, program ID, or account ID encoded as 64 lowercase hexadecimal characters.

### U64 {#U64}

```ts
type U64 = string;
```

An unsigned 64-bit integer as a canonical decimal string; monetary values are atoms, with 1 BOMX = 100 000 000 atoms.

### Prev {#Prev}

`interface Prev`

Identifies a transaction output by transaction ID and zero-based output index.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID containing the referenced output. |
| index | number | Zero-based output index in the referenced transaction. |

### Input {#Input}

```ts
type Input = Prev & ({
  policy: string;
  signature: string;
} | {
  policy: string;
  sigs: {
    key_index: number;
    signature: string;
  }[];
} | {
  sigs: {
    key_index: number;
    signature: string;
  }[];
});
```

A spending input with a single-key, threshold, or reference witness encoded as lowercase hexadecimal.
Threshold witnesses contain exactly `m` signatures with strictly increasing, zero-based `key_index` values.
A reference witness omits `policy`: the spender's address registered it with an earlier signed spend, and the chain resolves it from there.

| Name | Type | Description |
| --- | --- | --- |
| policy | string | Spending policy as lowercase hexadecimal. |
| signature | string | ML-DSA-65 signature as lowercase hexadecimal. |
| sigs | object[] | Exactly the policy threshold number of signatures, ordered by increasing key index. |
| sigs.key_index | number | Zero-based public-key index in the threshold policy. |
| sigs.signature | string | ML-DSA-65 signature as lowercase hexadecimal. |
| sigs | object[] | 1–7 signatures checked against the registered policy; a single-key policy takes one with `key_index` 0. |
| sigs.key_index | number | Zero-based public-key index in the registered policy. |

### Auth {#Auth}

`interface Auth`

A single-key off-chain authorization containing a hexadecimal policy and ML-DSA-65 signature.

| Name | Type | Description |
| --- | --- | --- |
| policy | string | Single-key policy as lowercase hexadecimal, including its two-byte prefix. |
| signature | string | ML-DSA-65 signature as lowercase hexadecimal. |

### Terms {#Terms}

`interface Terms`

Defines the participants, atom-denominated amounts, and block-count time windows of an AI service order.

| Name | Type | Description |
| --- | --- | --- |
| customer | Hex32 | Raw address hash of the customer. |
| provider | Hex32 | Raw address hash of the provider. |
| gateway | Hex32 | Raw address hash of the gateway authorizing result availability. |
| arbitrator | Hex32 | Raw address hash of the arbitrator resolving disputes. |
| budget | U64 | Total customer escrow budget as a decimal string in atoms. |
| bond_required | U64 | Required provider bond as a decimal string in atoms. |
| dispute_deposit | U64 | Customer dispute deposit as a decimal string in atoms. |
| max_penalty | U64 | Maximum provider penalty as a decimal string in atoms. |
| challenge_blocks | number | Challenge window for closing an order, measured in blocks. |
| review_blocks | number | Customer delivery review window, measured in blocks. |
| arb_blocks | number | Arbitrator ruling window, measured in blocks. |

### Lock {#Lock}

```ts
type Lock = {
  type: "pay";
  address: Hex32;
} | {
  type: "timed";
  address: Hex32;
  unlock: U64;
} | {
  type: "bond";
  provider: Hex32;
  order: Hex48 | null;
} | {
  type: "escrow";
  order_id: Hex48;
  terms: Terms;
  settled: U64;
  seq: U64;
  penalty: U64;
  closing: {
    cumulative: U64;
    seq: U64;
    deadline: U64;
  } | null;
  pending: {
    seq: U64;
    cumulative: U64;
    price: U64;
    input_commitment: Hex48;
    result_commitment: Hex48;
    review_deadline: U64;
    arb_deadline: U64 | null;
  } | null;
};
```

Defines a payment, provider bond, or AI service order escrow output lock.
Amounts are decimal strings in atoms; sequences and block heights are unsigned decimal strings.
A bond with `order: null` is unbound; escrow `closing` and `pending` are null when those states are absent.

| Name | Type | Description |
| --- | --- | --- |
| type | "pay" \| "timed" \| "bond" \| "escrow" | Lock variant discriminator. |
| address | Hex32 | Raw address hash authorized to spend this payment. |
| address | Hex32 | Raw address hash authorized to spend this output once unlocked. |
| unlock | U64 | Mining height from which the output can be spent, as an unsigned decimal string. |
| provider | Hex32 | Raw address hash of the provider owning the bond. |
| order | Hex48 \| null | Bound AI service order ID, or null for an unbound bond. |
| order_id | Hex48 | AI service order ID controlled by this escrow. |
| terms | Terms | Participants, monetary limits, and timing windows for this order. |
| settled | U64 | Cumulative settled amount as a decimal string in atoms. |
| seq | U64 | Current order sequence as an unsigned decimal string. |
| penalty | U64 | Accumulated provider penalty as a decimal string in atoms. |
| closing | object \| null | Pending close state, or null if no close is in progress. |
| closing.cumulative | U64 | Proposed cumulative settlement as a decimal string in atoms. |
| closing.seq | U64 | Receipt sequence used for closing, as an unsigned decimal string. |
| closing.deadline | U64 | Closing challenge deadline as a decimal block height. |
| pending | object \| null | Delivered preauthorization awaiting review or arbitration, or null when absent. |
| pending.seq | U64 | Delivered preauthorization sequence as an unsigned decimal string. |
| pending.cumulative | U64 | Authorized cumulative settlement including this delivery, as a decimal string in atoms. |
| pending.price | U64 | Authorized delivery price as a decimal string in atoms. |
| pending.input_commitment | Hex48 | Hash committing to the authorized input. |
| pending.result_commitment | Hex48 | Hash committing to the delivered result. |
| pending.review_deadline | U64 | Customer review deadline as a decimal block height. |
| pending.arb_deadline | U64 \| null | Arbitrator deadline as a decimal block height, or null if no dispute is pending. |

### Output {#Output}

`interface Output`

A transaction output pairing an atom-denominated value with its spending lock.

| Name | Type | Description |
| --- | --- | --- |
| value | U64 | Output value as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. |
| lock | Lock | Conditions controlling how the output can be spent. |

### Receipt {#Receipt}

`interface Receipt`

A customer-signed receipt authorizing cumulative settlement for an AI service order sequence.

| Name | Type | Description |
| --- | --- | --- |
| seq | U64 | Receipt sequence as an unsigned decimal string. |
| cumulative | U64 | Total authorized settlement as a decimal string in atoms. |
| auth | Auth | Customer authorization over the receipt fields. |

### Action {#Action}

```ts
type Action = {
  type: "checkpoint";
  receipt: Receipt;
} | {
  type: "coop_close";
  cumulative: U64;
  customer: Auth;
  provider: Auth;
} | {
  type: "start_close";
  initiator: "customer" | "provider";
  auth: Auth;
  receipt: Receipt | null;
  anchor: U64;
} | {
  type: "challenge";
  receipt: Receipt;
} | {
  type: "finalize";
} | {
  type: "deliver";
  batch: {
    seq: U64;
    cumulative: U64;
    price: U64;
    deliver_by: U64;
    input_commitment: Hex48;
    auth: Auth;
  };
  result_commitment: Hex48;
  gateway: Auth;
  receipt: Receipt | null;
  anchor: U64;
} | {
  type: "dispute";
  auth: Auth;
  anchor: U64;
} | {
  type: "ruling";
  for_provider: boolean;
  penalty: U64;
  auth: Auth;
} | {
  type: "expire";
};
```

An AI service order transition with the authorizations required by its action type.
Amounts are decimal strings in atoms; `anchor` and deadlines are block heights.
`deliver.batch` carries customer preauthorization, while `gateway` authorizes the delivered result.

| Name | Type | Description |
| --- | --- | --- |
| type | "checkpoint" \| "coop_close" \| "start_close" \| "challenge" \| "finalize" \| "deliver" \| "dispute" \| "ruling" \| "expire" | AI service order action discriminator. |
| receipt | Receipt \| null | Customer receipt used by this action; null where the action permits no receipt. |
| cumulative | U64 | Agreed cumulative settlement as a decimal string in atoms. |
| customer | Auth | Customer authorization for cooperative closing. |
| provider | Auth | Provider authorization for cooperative closing. |
| initiator | "customer" \| "provider" | Participant initiating the close. |
| auth | Auth | Authorization by the initiator for start-close, customer for dispute, or arbitrator for ruling. |
| anchor | U64 | Anchor block height as an unsigned decimal string. |
| batch | object | Customer preauthorization for the delivered batch. |
| batch.seq | U64 | Preauthorization sequence as an unsigned decimal string. |
| batch.cumulative | U64 | Authorized cumulative settlement including this batch, as a decimal string in atoms. |
| batch.price | U64 | Authorized batch price as a decimal string in atoms. |
| batch.deliver_by | U64 | Last permitted delivery block height as an unsigned decimal string. |
| batch.input_commitment | Hex48 | Hash committing to the authorized input. |
| batch.auth | Auth | Customer signature authorizing these batch fields. |
| result_commitment | Hex48 | Hash committing to the delivered result. |
| gateway | Auth | Gateway authorization over the sequence and result commitment. |
| for_provider | boolean | Whether the arbitrator rules in favor of the provider. |
| penalty | U64 | Provider penalty imposed by the ruling, as a decimal string in atoms. |

### Call {#Call}

`interface Call`

A contract invocation with ordered accounts, hexadecimal instruction data, and gas limits.

| Name | Type | Description |
| --- | --- | --- |
| program | Hex32 | ID of the contract program to invoke. |
| accounts | object[] | Accounts supplied to the program in instruction order. |
| accounts.id | Hex32 | Account ID. |
| accounts.writable | boolean | Whether the call may modify this account. |
| data | string | Instruction data as lowercase hexadecimal. |
| deposit | object \| null | Optional funding deposit into one supplied account; null for no deposit. |
| deposit.account | number | Zero-based index of the recipient in `accounts`. |
| deposit.amount | U64 | Deposit as a decimal string in atoms. |
| gas_limit | U64 | Maximum gas units available to the call, as an unsigned decimal string. |
| gas_price | U64 | Price per gas unit in atoms, as an unsigned decimal string. |

### Tx {#Tx}

```ts
type Tx = {
  kind: "coinbase";
  height: U64;
  outputs: Output[];
} | {
  kind: "transfer";
  inputs: Input[];
  outputs: Output[];
} | {
  kind: "order";
  escrow_in: Prev;
  bond_in: Prev | null;
  action: Action;
  funding: Input[];
  outputs: Output[];
} | {
  kind: "deploy";
  funding: Input[];
  code: string;
  salt: {
    authority: Hex32;
    salt: Hex32;
  } | null;
  outputs: Output[];
} | {
  kind: "call";
  funding: Input[];
  call: Call;
  outputs: Output[];
};
```

A decoded coinbase, transfer, AI service order, contract deployment, or contract call transaction.
Byte fields are lowercase hexadecimal; amounts are decimal strings in atoms.
`funding` supplies signed spending inputs, and deployment `code` contains WebAssembly bytes.

| Name | Type | Description |
| --- | --- | --- |
| kind | "coinbase" \| "transfer" \| "order" \| "deploy" \| "call" | Transaction variant discriminator. |
| height | U64 | Coinbase block height as an unsigned decimal string. |
| outputs | Output[] | Explicit transaction outputs in encoded order. |
| inputs | Input[] | Transfer spending inputs and their witnesses. |
| escrow_in | Prev | Previous escrow output consumed by the order action. |
| bond_in | Prev \| null | Previous provider bond output, or null when none is supplied. |
| action | Action | AI service order state transition. |
| funding | Input[] | Signed inputs funding fees, deposits, or outputs. |
| code | string | Contract WebAssembly code as lowercase hexadecimal. |
| salt | object \| null | Deterministic deployment: the program ID becomes H(authority, salt, code); null derives it from the txid. |
| salt.authority | Hex32 | Address that must sign the first funding input. |
| salt.salt | Hex32 | 32-byte salt chosen by the authority. |
| call | Call | Contract program, accounts, data, and gas settings. |

### encodeTx {#encodeTx}

```ts
const encodeTx: (tx: Tx) => Uint8Array;
```

Encodes a complete transaction including its spending witnesses.

**Parameters** tx: Transaction with canonical decimal strings and lowercase hexadecimal byte fields.

**Returns** Canonical full transaction bytes, including the version byte.

**Throws** BombyxError - For malformed fields, invalid policies or witness structure, out-of-range values, or exceeded size limits; signatures are not cryptographically verified.

**Example**

```ts
import { encodeTx, decodeTx, type Tx } from "@bombyx/sdk";

function serializeSignedTransfer(tx: Extract<Tx, { kind: "transfer" }>) {
  const bytes = encodeTx(tx);
  console.log(decodeTx(bytes).kind); // "transfer"
  return bytes;
}
```

### encodeStripped {#encodeStripped}

```ts
const encodeStripped: (tx: Tx) => Uint8Array;
```

Encodes a transaction without appended spending witnesses.

**Parameters** tx: Complete transaction; witnesses are still validated while encoding.

**Returns** The byte prefix used to derive the transaction ID and signing digest.

**Throws** BombyxError - For malformed fields or witnesses, out-of-range values, or exceeded full-transaction size limits.

### decodeTx {#decodeTx}

```ts
function decodeTx(bytes: Uint8Array | string): Tx;
```

Decodes a full transaction while enforcing field encodings, size limits, and complete consumption.
Spending signatures and threshold witness key-index order are not verified by decoding.

**Parameters** bytes: Full transaction bytes or even-length lowercase hexadecimal text.

**Returns** The decoded transaction with amounts in decimal atom strings.

**Throws** BombyxError - For invalid hexadecimal, version, flags, policies, lengths, amounts, or trailing bytes.

### txid {#txid}

```ts
const txid: (tx: Tx) => Hex48;
```

Hashes the stripped transaction encoding to derive its transaction ID.

**Parameters** tx: Complete transaction whose fields and witnesses can be encoded.

**Returns** A 48-byte transaction ID as lowercase hexadecimal.

**Throws** BombyxError - If transaction encoding fails.

### wtxid {#wtxid}

```ts
const wtxid: (tx: Tx) => Hex48;
```

Hashes the full transaction encoding to derive its witness transaction ID.

**Parameters** tx: Complete transaction including spending witnesses.

**Returns** A 48-byte witness transaction ID as lowercase hexadecimal.

**Throws** BombyxError - If transaction encoding fails.

### signedInputs {#signedInputs}

```ts
function signedInputs(tx: Tx): Input[];
```

Selects the spending inputs that require transaction signatures.

**Parameters** tx: Transaction to inspect.

**Returns** The original transfer `inputs` or order/deploy/call `funding` array; a new empty array for coinbase.

### encodeOutput {#encodeOutput}

```ts
const encodeOutput: (o: Output) => Uint8Array;
```

Encodes a transaction output using the canonical binary format.

**Parameters** o: Output with a decimal atom value and spending lock.

**Returns** The encoded output bytes.

**Throws** BombyxError - For malformed fields, invalid amounts, or invalid lock encodings.

### decodeOutput {#decodeOutput}

```ts
const decodeOutput: (b: Uint8Array | string) => Output;
```

Decodes one transaction output and rejects trailing bytes.

**Parameters** b: Output bytes or even-length lowercase hexadecimal text.

**Returns** The output with its value expressed as a decimal atom string.

**Throws** BombyxError - For invalid hexadecimal, truncated or trailing data, invalid lock tags or flags, or out-of-range amounts.

### sighash {#sighash}

```ts
function sighash(chainId: Uint8Array, tx: Tx, spent: Output[], index: number): Uint8Array;
```

Derives the signature digest for one spending input, binding its ordered spent outputs and chain ID.

**Parameters** chainId: Raw chain ID bytes; the caller supplies the expected 48-byte ID.\
tx: Transaction to sign, with structurally valid witnesses.\
spent: Previous outputs in the same order as `signedInputs(tx)`.\
index: Zero-based index into the signing inputs.

**Returns** The 48-byte domain-separated signature digest.

**Throws** BombyxError - If the spent-output count differs, the index is out of range, or transaction/output encoding fails.

## Order authorizations

### orderId {#orderId}

```ts
function orderId(terms: Terms, firstInput: Prev): Hex48;
```

Derives the AI service order ID from its terms and first funding outpoint.

**Parameters** terms: Customer, provider, gateway, arbitrator, amounts in decimal atoms, and timing windows.\
firstInput: First input of the transaction that opens the order.

**Returns** The 48-byte order ID as lowercase hexadecimal.

**Throws** BombyxError if either value has invalid fields, encodings, or numeric ranges.

### encodeTerms {#encodeTerms}

```ts
const encodeTerms: (t: Terms) => Uint8Array;
```

Encodes AI service order terms in their canonical binary form.

**Parameters** t: Order terms; amounts are decimal strings in atoms (1 BOMX = 100 000 000 atoms).

**Returns** The encoded terms.

**Throws** BombyxError if fields, addresses, or numeric values are invalid.

### decodeTerms {#decodeTerms}

```ts
const decodeTerms: (b: Uint8Array) => Terms;
```

Decodes a complete binary AI service order terms record.

**Parameters** b: Encoded order terms.

**Returns** Terms with amounts expressed as decimal strings in atoms.

**Throws** BombyxError if the bytes are truncated, contain trailing data, or encode an out-of-range amount.

### AuthKind {#AuthKind}

```ts
type AuthKind = "receipt" | "batch" | "close" | "start" | "avail" | "dispute" | "ruling";
```

Identifies a receipt, batch preauthorization, close, start-close, gateway availability, dispute, or arbitrator ruling authorization.

### AUTH_KINDS {#AUTH_KINDS}

```ts
const AUTH_KINDS: AuthKind[] =
  ["receipt", "batch", "close", "start", "avail", "dispute", "ruling"];
```

Lists the supported AI service order authorization kinds.

### AuthFields {#AuthFields}

```ts
type AuthFields = Record<string, string>;
```

Maps authorization field names to their canonical text values.
Amounts are decimal strings in atoms; sequence numbers and block heights are unsigned decimal strings.
Hashes use 96 lowercase hexadecimal digits, `for_provider` is `"0"` or `"1"`, and `party` is `customer` or `provider`.

### authMessage {#authMessage}

```ts
function authMessage(
  chainId: Uint8Array,
  order: Hex48,
  kind: AuthKind,
  fields: AuthFields
): Uint8Array;
```

Computes the domain-separated digest to sign for an AI service order authorization.
Fields must match the kind exactly: receipt (`seq`, `cumulative`), batch preauthorization
(`seq`, `cumulative`, `price`, `deliver_by`, `input`), close (`cumulative`), start (`party`),
avail (`seq`, `result`), dispute (`seq`), or ruling (`seq`, `for_provider`, `penalty`).
The start authorization validates `party` but does not include it in the digest.

**Parameters** chainId: Chain ID bytes, expected to be 48 bytes; length is not checked here.\
order: Order ID as 96 lowercase hexadecimal digits.\
kind: Authorization purpose.\
fields: Exact fields for that purpose; amounts are decimal atoms and `deliver_by` is a block height.

**Returns** The 48-byte digest; this function does not create or verify a signature.

**Throws** BombyxError if the kind, field set, value format, order ID, or numeric range is invalid.

**Example**

```ts
import { authMessage, chainId, toHex } from "@bombyx/sdk";
const order = "12".repeat(48);
const digest = authMessage(chainId("bombyx-mainnet"), order, "receipt", {
  seq: "1", cumulative: "100000000",
});
console.log(toHex(digest));
```

### encodeAuth {#encodeAuth}

```ts
const encodeAuth: (a: Auth) => Uint8Array;
```

Encodes a single-key policy and signature with their byte-length prefixes.

**Parameters** a: Lowercase hexadecimal policy and ML-DSA-65 signature.

**Returns** The binary authorization.

**Throws** BombyxError if fields, hexadecimal text, policy format, or signature length are invalid.

### decodeAuth {#decodeAuth}

```ts
const decodeAuth: (b: Uint8Array | string) => Auth;
```

Decodes a complete single-key authorization without verifying its signature.

**Parameters** b: Binary authorization or lowercase hexadecimal encoding.

**Returns** The policy and signature as lowercase hexadecimal strings.

**Throws** BombyxError if the encoding, policy, or signature length is invalid, truncated, or has trailing bytes.

### authSigner {#authSigner}

```ts
const authSigner: (a: Auth) => Hex32;
```

Derives the address of the single-key policy revealed by an authorization.

**Parameters** a: Authorization containing the policy; its signature is not inspected.

**Returns** The signer address as 64 lowercase hexadecimal digits.

**Throws** BombyxError if the policy hexadecimal encoding, length, or format is invalid.

### AuthFile {#AuthFile}

`interface AuthFile`

Represents a parsed AI service order authorization file without asserting signature validity.

| Name | Type | Description |
| --- | --- | --- |
| kind | AuthKind | Purpose of the signed authorization. |
| order | Hex48 | AI service order ID as 96 lowercase hexadecimal digits. |
| fields | AuthFields | Message fields encoded as canonical text for the selected kind. |
| auth | Auth | Revealed single-key policy and signature; parsing does not verify the signature. |

### parseAuthFile {#parseAuthFile}

```ts
function parseAuthFile(text: string): AuthFile;
```

Parses and validates the structure of a `bombyx-auth v1` authorization file.
Accepts LF or CRLF lines and an optional final newline; keys may be reordered but cannot repeat.

**Parameters** text: Complete authorization file text.

**Returns** Its kind, normalized order ID, fields, policy, and signature; no signature verification is performed.

**Throws** BombyxError if the header, keys, required fields, values, or authorization encoding are invalid.

### formatAuthFile {#formatAuthFile}

```ts
function formatAuthFile(f: AuthFile): string;
```

Formats an authorization file with field keys in lexical order and a final newline.
Only the policy and signature encoding is validated; other supplied fields are written unchanged.

**Parameters** f: Authorization file data to serialize.

**Returns** `bombyx-auth v1` text with kind and order first, sorted fields next, and authorization last.

**Throws** BombyxError if the policy or signature cannot be encoded.

### checkAuthFile {#checkAuthFile}

```ts
function checkAuthFile(
  f: AuthFile,
  chainId: Uint8Array,
  signer: Hex32,
  order: Hex48,
  kind: AuthKind,
  fields: AuthFields
): Uint8Array;
```

Checks an authorization file against the intended signer and message, then returns its digest.
Compares kind, order, and fields exactly and derives the address of the revealed policy; it does not verify the signature.

**Parameters** f: Parsed authorization file to inspect.\
chainId: Chain ID bytes, expected to be 48 bytes; length is not checked here.\
signer: Expected signer address as 64 lowercase hexadecimal digits.\
order: Expected AI service order ID.\
kind: Expected authorization purpose.\
fields: Expected canonical fields; amounts are decimal atoms.

**Returns** The 48-byte digest for verification by an ML-DSA-65 implementation.

**Throws** BombyxError with code `mismatch` if the request or signer differs, or a validation code if the policy or message fields are invalid.

## Contracts

### MAX_SEEDS {#MAX_SEEDS}

```ts
const MAX_SEEDS = 16;
```

Maximum number of seeds in a program-derived account ID: 16.

### MAX_SEED_LEN {#MAX_SEED_LEN}

```ts
const MAX_SEED_LEN = 32;
```

Maximum length of one program-derived account seed, in bytes: 32.

### ACCOUNT_OVERHEAD_BYTES {#ACCOUNT_OVERHEAD_BYTES}

```ts
const ACCOUNT_OVERHEAD_BYTES = 400n;
```

Account overhead included in storage deposits, in bytes: 400.

### STORAGE_ATOMS_PER_BYTE {#STORAGE_ATOMS_PER_BYTE}

```ts
const STORAGE_ATOMS_PER_BYTE = 1000n;
```

Storage deposit charged per byte, in atoms: 1000 (1 BOMX = 100 000 000 atoms).

### minBalance {#minBalance}

```ts
const minBalance: (len: number) => bigint;
```

Calculates an account storage deposit as `(400 + len) * 1000` atoms.

**Parameters** len: Account data length in bytes, as a nonnegative safe integer.

**Returns** The storage deposit as a bigint in atoms.

**Throws** BombyxError with code `range` if `len` is negative, fractional, or not a safe integer.

### PROGRAM_META_HEADER {#PROGRAM_META_HEADER}

```ts
const PROGRAM_META_HEADER = 33;
```

Program metadata header length used to calculate deployment deposits, in bytes: 33.

### deployDeposit {#deployDeposit}

```ts
const deployDeposit: (codeLen: number) => bigint;
```

Calculates the combined storage deposit for program code and its metadata account.

**Parameters** codeLen: Program code length in bytes, as a nonnegative safe integer.

**Returns** The two account deposits as a bigint in atoms.

**Throws** BombyxError with code `range` if `codeLen` is negative, fractional, or not a safe integer.

### IdlType {#IdlType}

```ts
type IdlType = {
  t: "u8" | "u16" | "u32" | "u64" | "bool" | "id";
} | {
  t: "bytes";
  n: number;
} | {
  t: "array";
  n: number;
};
```

Describes an unsigned integer, boolean, 32-byte ID, bounded byte string, or fixed byte array.
For `bytes`, `n` is the maximum payload length; for `array`, it is the exact length, both in bytes.

| Name | Type | Description |
| --- | --- | --- |
| t | "u8" \| "u16" \| "u32" \| "u64" \| "bool" \| "id" | Scalar wire type. |
| t | "bytes" | Variable-length bytes with a one-byte length prefix. |
| n | number | Maximum payload length in bytes. |
| t | "array" | Fixed-length bytes without a length prefix. |
| n | number | Exact payload length in bytes. |

### IdlField {#IdlField}

`interface IdlField`

Describes a named instruction argument or event field and its encoded type.

| Name | Type | Description |
| --- | --- | --- |
| name | string | Field name used in argument maps or decoded events. |
| type | IdlType | Wire type of the field. |

### IdlInstruction {#IdlInstruction}

`interface IdlInstruction`

Describes an instruction tag, ordered account requirements, and ordered arguments.

| Name | Type | Description |
| --- | --- | --- |
| tag | number | One-byte instruction discriminator, from 0 through 255. |
| name | string | Name declared in the contract interface. |
| accounts | object[] | Required accounts in call order. |
| accounts.name | string | Account role name. |
| accounts.writable | boolean | Whether the instruction may modify the account. |
| accounts.signer | boolean | Whether the account must authorize the call. |
| args | IdlField[] | Arguments in wire encoding order. |

### IdlEvent {#IdlEvent}

`interface IdlEvent`

Describes a fixed-width contract event identified by an eight-byte topic.

| Name | Type | Description |
| --- | --- | --- |
| name | string | Event name, at most eight ASCII bytes. |
| topic | string | Eight-byte, zero-padded event name in lowercase hexadecimal. |
| fields | IdlField[] | Fixed-width fields in encoded order. |

### IdlState {#IdlState}

`interface IdlState`

Describes an account data layout declared with `#[state]`.

| Name | Type | Description |
| --- | --- | --- |
| name | string | Rust type name of the state. |
| tag | number \| null | Leading type byte, or null when the layout has none. |
| trailing | boolean | Whether the account may hold bytes after the fields. |
| fields | IdlField[] | Fields in encoded order. |

### Idl {#Idl}

`interface Idl`

Contains the validated contract interface used to encode instructions and decode events and accounts.

| Name | Type | Description |
| --- | --- | --- |
| name | string | Name declared in the contract interface. |
| version | string | Contract package version, distinct from the IDL format version. |
| instructions | IdlInstruction[] | Supported instruction definitions. |
| accounts | IdlState[] | Account data layouts; empty for format 1. |
| events | IdlEvent[] | Recognized contract event definitions. |
| errors | object[] | Contract custom errors with unique names and codes. |
| errors.name | string | Symbolic error name. |
| errors.code | number | Integer custom error code, from 100 through 2147483647. |

### fixedLen {#fixedLen}

```ts
function fixedLen(ty: IdlType): number | null;
```

Returns the encoded width of a fixed-size IDL type.

**Parameters** ty: Parsed IDL type.

**Returns** Its width in bytes, or null for a variable-length `bytes` type.

### parseIdl {#parseIdl}

```ts
function parseIdl(json: string): Idl;
```

Parses and validates a contract IDL JSON document in format 1 or 2.
Rejects unknown keys, duplicate names or tags, invalid types, oversized events, and invalid custom error codes.

**Parameters** json: Complete IDL JSON text, at most 16 KiB in UTF-8.

**Returns** The validated interface with parsed argument and event types.

**Throws** BombyxError with code `idl` if JSON syntax or any checked IDL constraint is invalid.

**Example**

```ts
import { parseIdl, encodeInstruction, toHex } from "@bombyx/sdk";
const idl = parseIdl(JSON.stringify({
  bombyx_idl: 2, name: "counter", version: "1.0.0",
  instructions: [{ tag: 0, name: "increment", accounts: [],
    args: [{ name: "amount", type: "u64" }] }],
  accounts: [], events: [], errors: [],
}));
console.log(toHex(encodeInstruction(idl, "increment", { amount: "1" })));
```

### ArgValue {#ArgValue}

```ts
type ArgValue = string | bigint | number | boolean | Uint8Array;
```

Represents a contract instruction argument before encoding.
Integer text is canonical unsigned decimal; booleans use `true` or `false`; byte strings use `hex:` or `text:`.
IDs accept 64 hexadecimal digits or, when a network is supplied, address text.
Bigint, safe integer number, boolean, and Uint8Array inputs are accepted for the corresponding types.

### EncodeOptions {#EncodeOptions}

`interface EncodeOptions`

Controls address-text parsing when encoding contract instruction arguments.

| Name | Type | Description |
| --- | --- | --- |
| network? | Network | If given, `id` arguments also accept address text for this network. |

### encodeInstruction {#encodeInstruction}

```ts
function encodeInstruction(
  idl: Idl,
  ix: string,
  args: Record<string, ArgValue>,
  opts?: EncodeOptions
): Uint8Array;
```

Encodes an instruction as its one-byte tag followed by its ordered argument values.

**Parameters** idl: Parsed contract interface.\
ix: Instruction name to encode.\
args: Exactly the named arguments declared by the instruction; numeric units are defined by the contract.\
opts: Optional network for parsing address-text ID arguments.

**Returns** Instruction data bytes, excluding account IDs and signatures.

**Throws** BombyxError if the instruction is absent, arguments are missing or extra, or values have invalid types, sizes, ranges, or address encodings.

### DecodedEvent {#DecodedEvent}

`interface DecodedEvent`

Contains a recognized contract event name and its ordered text field values.

| Name | Type | Description |
| --- | --- | --- |
| name | string | Name declared in the contract interface. |
| fields | [ string, string ][] | Ordered name/value pairs: unsigned integers in decimal, booleans as `true`/`false`, IDs and arrays in lowercase hexadecimal. |

### decodeEvent {#decodeEvent}

```ts
function decodeEvent(idl: Idl, log: Uint8Array): DecodedEvent | null;
```

Decodes a contract log with the `EVT` prefix and an eight-byte event topic.

**Parameters** idl: Parsed interface containing event definitions.\
log: Raw log bytes.

**Returns** The decoded event, or null if the prefix, topic, length, or boolean encoding is invalid.

### DecodedAccount {#DecodedAccount}

`interface DecodedAccount`

Decoded account data.

| Name | Type | Description |
| --- | --- | --- |
| name | string | State type name from the IDL. |
| fields | [ string, string ][] | Ordered name/value pairs: unsigned integers in decimal, booleans as `true`/`false`, IDs and arrays in lowercase hexadecimal, bytes as `text:` or `hex:`. |

### decodeAccount {#decodeAccount}

```ts
function decodeAccount(idl: Idl, data: Uint8Array): DecodedAccount | null;
```

Decodes account data by the IDL state layout it matches.
A single tagged layout whose type byte matches wins; otherwise exactly one untagged layout must match the length.

**Parameters** idl: Parsed interface containing account layouts.\
data: Raw account data.

**Returns** The decoded state, or null if no single layout matches.

### errorName {#errorName}

```ts
const errorName: (idl: Idl, code: number) => string | null;
```

Looks up a contract custom error name by its numeric code.

**Parameters** idl: Parsed interface containing error definitions.\
code: Custom error code returned by the contract.

**Returns** The declared name, or null when the code is unknown.

### loaderId {#loaderId}

```ts
const loaderId: () => Hex32;
```

Derives the built-in contract loader ID.

**Returns** The loader ID as 64 lowercase hexadecimal digits.

### programMetaId {#programMetaId}

```ts
const programMetaId: (program: Hex32) => Hex32;
```

Derives the metadata account ID for a program.

**Parameters** program: Program ID as 64 lowercase hexadecimal digits.

**Returns** The metadata account ID as 64 lowercase hexadecimal digits.

**Throws** BombyxError if the program ID is not a valid 32-byte lowercase hexadecimal value.

### programId {#programId}

```ts
const programId: (txid: Hex48, index: number) => Hex32;
```

Derives a program ID from its deployment transaction ID and index.

**Parameters** txid: Deployment transaction ID as 96 lowercase hexadecimal digits.\
index: Unsigned 16-bit program index in the deployment transaction.

**Returns** The program ID as 64 lowercase hexadecimal digits.

**Throws** BombyxError if the transaction ID is malformed or the index is outside 0 through 65535.\
RangeError if the index is fractional or nonfinite.

### saltedProgramId {#saltedProgramId}

```ts
const saltedProgramId: (authority: Hex32, salt: Hex32, code: Uint8Array) => Hex32;
```

Derives the ID of a program deployed with a salt; the same on every network for the same deployer, salt and code.

**Parameters** authority: Deployer address hash as 64 lowercase hexadecimal digits.\
salt: 32-byte salt as 64 lowercase hexadecimal digits.\
code: Deployed WebAssembly code.

**Returns** The program ID as 64 lowercase hexadecimal digits.

**Throws** BombyxError if the authority or salt is not a valid 32-byte lowercase hexadecimal value.

### systemProgramId {#systemProgramId}

```ts
const systemProgramId: (name: string) => Hex32;
```

Derives the ID of a system program preset in the genesis state of every network.

**Parameters** name: System program name.

**Returns** The program ID as 64 lowercase hexadecimal digits.

### SYSTEM_PROGRAMS {#SYSTEM_PROGRAMS}

```ts
const SYSTEM_PROGRAMS = {
  brc1: "219e270215571df4e34537b6ac6dbe878d0089864d55dc039de92e6790c89a1b",
  multisig: "b0ba78821855e2a0bab52c550de94bc008cf8ba60c4ec098c69d7205ae42c333",
  escrow: "f13698677daa5b3b9c68d2b0974677648981bbe5a9eb396134d6dea8e3bcae67",
  airdrop: "67eb3bd7f4df4c895801b80e972a850ec65c657372bb7092dffc14bfba77c8c1",
  wbomx: "35a45e1d124b4799269eb8bada34c0251756758c2158856a4554c85d64ce258d"
} as const;
```

IDs of the system programs preset in the genesis state: BRC-1 tokens, multisig vaults, escrow offers, Merkle airdrops and Wrapped BOMX.

### encodeSeeds {#encodeSeeds}

```ts
function encodeSeeds(seeds: Uint8Array[]): Uint8Array;
```

Encodes seeds with a one-byte count and a one-byte length before each seed.

**Parameters** seeds: At most 16 seeds, each at most 32 bytes; empty seeds are allowed.

**Returns** The complete seed encoding.

**Throws** BombyxError with code `size` if there are too many seeds or a seed is too long.

### decodeSeeds {#decodeSeeds}

```ts
function decodeSeeds(b: Uint8Array): Uint8Array[];
```

Decodes a complete seed encoding and enforces seed count and length limits.

**Parameters** b: Encoded count followed by length-prefixed seeds.

**Returns** Seed views into the supplied buffer.

**Throws** BombyxError with code `decode` for empty, truncated, or trailing data, or `size` when a limit is exceeded.

### pda {#pda}

```ts
function pda(program: Hex32, seeds: Uint8Array[]): Hex32;
```

Derives an account ID from a program ID and its ordered seeds.

**Parameters** program: Program ID as 64 lowercase hexadecimal digits.\
seeds: At most 16 seeds, each at most 32 bytes.

**Returns** The program-derived account ID as 64 lowercase hexadecimal digits.

**Throws** BombyxError if the program ID is malformed or seed count or length limits are exceeded.

## Verification

### Prepared {#Prepared}

`interface Prepared`

Contains a wallet-prepared transaction and the claimed outputs spent by its signing inputs.

| Name | Type | Description |
| --- | --- | --- |
| tx_hex | string | Full transaction encoding returned by the wallet. |
| spent_hex | string[] | Encodings of the outputs spent by the signing inputs, in signing input order. |
| txid | Hex48 | txid claimed by the wallet. |

### Checked {#Checked}

`interface Checked`

Contains decoded transaction details and locally calculated amounts after an intent check.
All monetary values here are bigint atoms (1 BOMX = 100 000 000 atoms).
Checks use the supplied spent outputs; they do not authenticate those outputs against node RPC or verify signatures.

| Name | Type | Description |
| --- | --- | --- |
| tx | Tx | Decoded transaction whose structure matched the requested intent. |
| txid | Hex48 | Recomputed transaction ID as 96 lowercase hexadecimal digits. |
| spent | Output[] | Decoded claimed spent outputs in signing-input order. |
| inputsTotal | bigint | Sum of claimed signing-input values in bigint atoms. |
| paid | bigint | Amount paid to the intended recipient in bigint atoms; zero for calls and deployments. |
| locked | bigint | Contract account deposit or deployment storage deposit in bigint atoms; zero for payments. |
| change | bigint | Total value of change outputs in bigint atoms. |
| changeAddress | Hex32 \| null | Change address, or null if there is no change. |
| fee | bigint | Input total minus outputs and deposits, in bigint atoms. |

### PaymentIntent {#PaymentIntent}

`interface PaymentIntent`

Specifies the exact recipient, payment amount, and optional transaction fee cap.

| Name | Type | Description |
| --- | --- | --- |
| to | Hex32 | Expected recipient address as 64 lowercase hexadecimal digits. |
| amount | bigint | Exact amount to pay in bigint atoms. |
| maxFee? | bigint | Maximum accepted transaction fee in bigint atoms; omitted means no fee cap. |

### checkPayment {#checkPayment}

```ts
function checkPayment(p: Prepared, intent: PaymentIntent): Checked;
```

Checks that a prepared transfer pays exactly the requested amount to its recipient.
Requires pay-locked inputs owned by the revealed policies, pay-locked outputs, and at most one other change address.
The change address is reported but is not checked for wallet ownership; signatures and spent-output provenance are not verified.

**Parameters** p: Wallet-prepared transaction and claimed spent outputs.\
intent: Recipient address, exact payment in bigint atoms, and optional fee cap in bigint atoms.

**Returns** The decoded transfer, calculated fee, recipient payment, and change amounts.

**Throws** BombyxError if decoding fails, the transaction or claimed ID differs, input ownership or outputs fail checks, payment differs, outputs exceed inputs, or the fee exceeds the cap.

### CallIntent {#CallIntent}

`interface CallIntent`

Specifies the contract call, deposit, and optional gas and fee constraints to check.

| Name | Type | Description |
| --- | --- | --- |
| program | Hex32 | Expected program ID as 64 lowercase hexadecimal digits. |
| accounts | object[] | Exact account list and write permissions, in call order. |
| accounts.id | Hex32 | Account ID as 64 lowercase hexadecimal digits. |
| accounts.writable | boolean | Whether the account may be modified. |
| data | string | Instruction data, in hex. |
| deposit? | object \| null | Expected deposit; omitted or null means the call must have no deposit. |
| deposit.account | number | Zero-based index in the call account list. |
| deposit.amount | bigint | Deposit value in bigint atoms. |
| gas_limit? | bigint | Exact allowed gas limit in gas units, if supplied; otherwise this check does not constrain it. |
| gas_price? | bigint | Exact allowed gas price in bigint atoms per gas unit, if supplied. |
| maxFee? | bigint | Maximum accepted transaction fee in bigint atoms; omitted means no fee cap. |

### checkCall {#checkCall}

```ts
function checkCall(p: Prepared, intent: CallIntent): Checked;
```

Checks that a prepared contract call matches its intended program, accounts, data, and deposit.
Optional gas constraints must match when supplied; outputs must be change to at most one address.
The change address is reported but is not checked for wallet ownership; signatures and spent-output provenance are not verified.

**Parameters** p: Wallet-prepared transaction and claimed spent outputs.\
intent: Expected call details; deposit, gas price, and fee cap use bigint atoms, while gas limit is in gas units.

**Returns** The decoded call, deposited amount, change, and fee calculated from the supplied spent outputs.

**Throws** BombyxError if decoding fails, the transaction or claimed ID differs, input ownership or outputs fail checks, call details differ, outputs plus deposit exceed inputs, or the fee exceeds the cap.

### DeployIntent {#DeployIntent}

`interface DeployIntent`

Specifies the program code and optional transaction fee cap for deployment.

| Name | Type | Description |
| --- | --- | --- |
| code | string | Program code, in hex. |
| maxFee? | bigint | Maximum accepted transaction fee in bigint atoms; omitted means no fee cap. |

### checkDeploy {#checkDeploy}

```ts
function checkDeploy(p: Prepared, intent: DeployIntent): Checked;
```

Checks that a prepared deployment contains the intended program code and only change outputs.
Calculates the required storage deposits from code length and allows change to at most one address.
The change address is reported but is not checked for wallet ownership; signatures and spent-output provenance are not verified.

**Parameters** p: Wallet-prepared transaction and claimed spent outputs.\
intent: Expected code as hexadecimal text and optional fee cap in bigint atoms.

**Returns** The decoded deployment, calculated storage deposit, change, and fee.

**Throws** BombyxError if decoding fails, the transaction or claimed ID differs, input ownership or outputs fail checks, code differs, outputs plus deposit exceed inputs, or the fee exceeds the cap.

## Node RPC

### RpcError {#RpcError}

```ts
class RpcError extends Error
```

Reports a JSON-RPC error returned by the node or detected in a response envelope.

#### RpcError.constructor {#RpcError.constructor}

```ts
constructor(code: number, message: string, data?: unknown);
```

Creates a JSON-RPC error with optional details included in its message.

**Parameters** code: Numeric JSON-RPC error code.\
message: Error description.\
data: Optional error details; non-string values are JSON-serialized.

**Throws** TypeError if supplied details cannot be JSON-serialized.

#### RpcError.code {#RpcError.code}

```ts
readonly code: number;
```

Numeric JSON-RPC error code; see RpcCode and the Node RPC reference.

#### RpcError.data {#RpcError.data}

```ts
readonly data: unknown;
```

Optional error details supplied by the node.

### RpcCode {#RpcCode}

```ts
const RpcCode = {
  PARSE: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL: -32603,
  TX_REJECTED: -32001,
  WORK_REJECTED: -32002,
  STALE_TEMPLATE: -32003,
  WS_ONLY: -32004,
  TOO_MANY_SUBSCRIPTIONS: -32005,
  SIMULATION_BUSY: -32006
} as const;
```

Standard JSON-RPC and node-specific error codes; see the Node RPC reference.
`PARSE` and `INVALID_REQUEST` describe invalid JSON or request envelopes; `METHOD_NOT_FOUND`
and `INVALID_PARAMS` describe invalid calls; `INTERNAL` reports node failures or malformed responses.
`TX_REJECTED`, `WORK_REJECTED`, and `STALE_TEMPLATE` describe submission failures.
`WS_ONLY` and `TOO_MANY_SUBSCRIPTIONS` describe subscription restrictions; `SIMULATION_BUSY`
means the node cannot accept another contract simulation now.

### MAX_BATCH {#MAX_BATCH}

```ts
const MAX_BATCH = 50;
```

Maximum number of node RPC calls accepted by NodeRpc.batch: 50.

### Params {#Params}

```ts
type Params = Json[] | {
  [k: string]: Json;
};
```

Positional or named JSON-RPC parameters.

| Name | Type | Description |
| --- | --- | --- |
| [k: string] | Json | Named method parameters as JSON values. |

### RpcCall {#RpcCall}

`interface RpcCall`

One method invocation in a node RPC batch.

| Name | Type | Description |
| --- | --- | --- |
| method | string | Node RPC method name. |
| params? | Params | Optional positional or named parameters; omitted parameters become an empty array. |

### BatchResult {#BatchResult}

```ts
type BatchResult<T = unknown> = {
  ok: true;
  result: T;
} | {
  ok: false;
  error: RpcError;
};
```

An individual batch result, containing either the returned value or its RPC error.

| Name | Type | Description |
| --- | --- | --- |
| ok | true \| false | Whether the operation succeeded. |
| result | T | Returned value when the call succeeds. |
| error | RpcError | Error description or details when the operation fails. |

### BlockRef {#BlockRef}

```ts
type BlockRef = number | Hex48;
```

A best-chain block height or a 48-byte block ID encoded as 96 hexadecimal digits.

### NodeInfo {#NodeInfo}

`interface NodeInfo`

Node status, chain identity, and resource counts.

| Name | Type | Description |
| --- | --- | --- |
| network | string | Network name reported by the service. |
| chain_id | Hex48 | 48-byte chain identifier as hexadecimal text. |
| height | number | Ledger height of the chain tip. |
| mining_height | number | Mining height of the chain tip, used by order deadlines, anchors, and reward settlement. |
| final_height | number | Ledger height of the latest final block. |
| tip | Hex48 | Current chain-tip block ID. |
| state_root | Hex48 | Commitment to chain state after this block. |
| peers | number | Connected peer count. |
| mempool | object | Pending transaction count and total encoded bytes. |
| mempool.txs | number | Number of pending transactions. |
| mempool.bytes | number | Encoded size in bytes. |
| orphans | number | Number of blocks awaiting their parent. |
| version | string | Node software version. |

### PeersInfo {#PeersInfo}

`interface PeersInfo`

Peer address-book statistics and connected peer details.

| Name | Type | Description |
| --- | --- | --- |
| book | object | Counts of new and previously tried peer addresses. |
| book.new | number | Number of peer addresses not yet tried. |
| book.tried | number | Number of previously tried peer addresses. |
| auto_outbound | number | Number of automatic outbound connections currently being dialed. |
| peers | object[] | Connected peers with IDs, network addresses, directions, and advertised heights. |
| peers.id | number | Identifier of this entity. |
| peers.addr | string | Peer network address. |
| peers.kind | "in" \| "out" \| "static" | Connection or entity category. |
| peers.best_height | number | Best block height advertised by the peer. |

### HeaderFields {#HeaderFields}

`interface HeaderFields`

Ledger block header fields without the block's chain placement.

| Name | Type | Description |
| --- | --- | --- |
| version | number | Block header format version. |
| chain_id | Hex48 | 48-byte chain identifier as hexadecimal text. |
| slot | number | Ledger slot number. |
| time | number \| null | Slot start time in Unix seconds: genesis time plus slot times the slot length, or null on overflow. |
| parent | Hex48 | Parent block ID. |
| mined_root | Hex48 | Commitment to the mining blocks this block includes. |
| tx_root | Hex48 | Commitment to the block’s transactions. |
| state_root | Hex48 | Commitment to chain state after this block. |
| leader_key | Hex48 | Hash of the vote key of the slot leader that signed this block. |
| final_epochs | number | Number of epochs finalized as of this block. |
| aux_root | Hex48 | Commitment to the block's votes, evidence, and finality proof. |
| hex | string | Serialized header encoded as hexadecimal text. |

### BlockPlace {#BlockPlace}

`interface BlockPlace`

A block's position on the chain.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex48 | Identifier of this entity. |
| height | number | Ledger height of the block. |
| mining_height | number | Height of the last mining block included up to this block. |
| active | boolean | Whether the block belongs to the current best chain. |
| final | boolean | Whether the block is final; final blocks are never reorganized. |

### BlockHeader {#BlockHeader}

```ts
type BlockHeader = BlockPlace & HeaderFields;
```

Decoded block header with its chain position.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex48 | Identifier of this entity. |
| height | number | Ledger height of the block. |
| mining_height | number | Height of the last mining block included up to this block. |
| active | boolean | Whether the block belongs to the current best chain. |
| final | boolean | Whether the block is final; final blocks are never reorganized. |
| version | number | Block header format version. |
| chain_id | Hex48 | 48-byte chain identifier as hexadecimal text. |
| slot | number | Ledger slot number. |
| time | number \| null | Slot start time in Unix seconds: genesis time plus slot times the slot length, or null on overflow. |
| parent | Hex48 | Parent block ID. |
| mined_root | Hex48 | Commitment to the mining blocks this block includes. |
| tx_root | Hex48 | Commitment to the block’s transactions. |
| state_root | Hex48 | Commitment to chain state after this block. |
| leader_key | Hex48 | Hash of the vote key of the slot leader that signed this block. |
| final_epochs | number | Number of epochs finalized as of this block. |
| aux_root | Hex48 | Commitment to the block's votes, evidence, and finality proof. |
| hex | string | Serialized header encoded as hexadecimal text. |

### MinedEntry {#MinedEntry}

`interface MinedEntry`

A mining block included in a ledger block.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex48 | Mining block ID. |
| height | number | Mining height of the mining block. |
| coinbase | Hex48 | Transaction ID of the mining block's coinbase. |

### BlockSummary {#BlockSummary}

`interface BlockSummary extends BlockPlace`

Block metadata shared by the structured block responses.

| Name | Type | Description |
| --- | --- | --- |
| size | number | Encoded size in bytes. |
| header | HeaderFields | Decoded block header fields. |
| mined | MinedEntry[] | Mining blocks included by this block, in inclusion order. |
| aux | object | Counts of votes and evidence carried by this block, and whether it carries a finality proof. |
| aux.votes | number | Number of votes. |
| aux.evidence | number | Number of equivocation evidence items. |
| aux.final_proof | boolean | Whether the block carries a finality proof. |

### BlockV1 {#BlockV1}

```ts
type BlockV1 = BlockSummary & {
  txids: Hex48[];
};
```

Block metadata with transaction IDs.

| Name | Type | Description |
| --- | --- | --- |
| txids | Hex48[] | Transaction IDs in block order: included mining-block coinbases first, then transactions. |

### BlockV2 {#BlockV2}

```ts
type BlockV2 = BlockSummary & {
  txs: {
    txid: Hex48;
    hex: string;
  }[];
};
```

Block metadata with transaction IDs and full transaction encodings.

| Name | Type | Description |
| --- | --- | --- |
| txs | object[] | Transactions in this result. |
| txs.txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| txs.hex | string | Serialized data encoded as hexadecimal text. |

### TxInfo {#TxInfo}

`interface TxInfo`

A confirmed transaction and its position in the chain.

| Name | Type | Description |
| --- | --- | --- |
| hex | string | Serialized data encoded as hexadecimal text. |
| height | number | Ledger height of the containing block. |
| mining_height | number | Mining height of the containing block. |
| block | Hex48 | Containing block ID. |
| index | number | Zero-based position in the block, counting included mining-block coinbases first. |
| final | boolean | Whether the containing block is final. |

### TxStatus {#TxStatus}

```ts
type TxStatus = {
  status: "mempool";
} | {
  status: "confirmed";
  height: number;
  final: boolean;
  block: Hex48 | null;
} | {
  status: "missing";
} | {
  status: "conflicted";
} | {
  status: "unknown";
};
```

The node’s current assessment of a transaction’s confirmation or conflict status.

| Name | Type | Description |
| --- | --- | --- |
| status | "mempool" \| "confirmed" \| "missing" \| "conflicted" \| "unknown" | Current transaction or AI service order status. |
| height | number | Ledger height of the containing block. |
| final | boolean | Whether the containing block is final. |
| block | Hex48 \| null | Containing block ID, or null if the best chain changed during the lookup. |

### Utxo {#Utxo}

`interface Utxo`

An unspent output belonging to an address.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| index | number | Zero-based transaction or output position in its containing object. |
| amount | U64 | Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. |
| mining_height | number | Mining height at which the output was created. |
| coinbase | boolean | Whether the output is a reward or seat fee paid at seat settlement. |
| unlock? | number | Only on timed outputs: mining height at which the output unlocks; the spent output's lock is timed with this address and height. |

### SeatStatus {#SeatStatus}

```ts
type SeatStatus = "pending" | "paid" | "burned";
```

Settlement status of a mining block's seat.

### SeatInfo {#SeatInfo}

`interface SeatInfo`

The seat of the best-chain mining block at a mining height.

| Name | Type | Description |
| --- | --- | --- |
| mblock_id | Hex48 | Mining block ID. |
| mining_height | number | Mining height of the mining block. |
| status | SeatStatus | `pending` until the reward settles 500 mining blocks later, then `paid` or `burned`. |

### Settlement {#Settlement}

`interface Settlement`

A seat settled by a ledger block and the outputs it created.

| Name | Type | Description |
| --- | --- | --- |
| mining_height | number | Mining height of the settled mining block. |
| mblock_id | Hex48 | Mining block ID. |
| status | "paid" \| "burned" | Whether the reward was paid or burned. |
| reward | U64 | Coinbase total of the mining block as a decimal string in atoms. |
| fees | U64 | Fees the seat earned as leader, as a decimal string in atoms. |
| outputs | OutRef[] | Outputs this block creates for the seat; empty when burned. Rewards keep the coinbase txid. |

### AddressTxs {#AddressTxs}

`interface AddressTxs`

One page of confirmed address transactions and its continuation cursor.

| Name | Type | Description |
| --- | --- | --- |
| txs | object[] | Transactions in this result. |
| txs.txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| txs.height | number | Block height associated with this result. |
| txs.index | number | Zero-based transaction or output position in its containing object. |
| next | string \| null | Cursor for the next address transaction page, or null when no cursor is returned. |

### TestTxResult {#TestTxResult}

```ts
type TestTxResult = {
  ok: true;
  txid: Hex48;
  fee: U64;
  size: number;
} | {
  ok: false;
  txid: Hex48;
  error: string;
};
```

Transaction admission result without broadcasting the transaction.

| Name | Type | Description |
| --- | --- | --- |
| ok | true \| false | Whether the operation succeeded. |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| fee | U64 | Transaction fee as a decimal string in atoms. |
| size | number | Encoded size in bytes. |
| error | string | Error description or details when the operation fails. |

### FeeEstimate {#FeeEstimate}

`interface FeeEstimate`

Suggested fee rate and the requested confirmation target.

| Name | Type | Description |
| --- | --- | --- |
| atoms_per_byte | U64 \| number | Fee rate in atoms per encoded transaction byte. |
| blocks | number | Requested confirmation target in blocks. |

### OutRef {#OutRef}

`interface OutRef`

An output reference with its amount and serialized output.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| index | number | Zero-based transaction or output position in its containing object. |
| amount | U64 | Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. |
| txout_hex | string | Full output encoding as hexadecimal text. |

### OrderInfo {#OrderInfo}

`interface OrderInfo`

Current escrow and bond outputs for an AI service order.

| Name | Type | Description |
| --- | --- | --- |
| mining_height | number | Mining height of the chain tip. |
| escrow | OutRef \| null | Current AI service order escrow output, or null if absent. |
| bond | OutRef \| null | Current provider bond output, or null if absent. |
| escrow_spent_in_mempool | boolean | Whether a pending transaction spends this escrow output. |

### Role {#Role}

```ts
type Role = "customer" | "provider" | "gateway" | "arbitrator";
```

A participant role in an AI service order.

### OrdersOf {#OrdersOf}

`interface OrdersOf`

Active AI service orders associated with an address.

| Name | Type | Description |
| --- | --- | --- |
| mining_height | number | Mining height of the chain tip. |
| orders | object[] | AI service orders returned for the queried address. |
| orders.order_id | Hex48 | AI service order ID as 96 hexadecimal digits. |
| orders.roles | Role[] | Roles held by the queried address in this AI service order. |
| orders.escrow | OutRef | Current AI service order escrow output. |
| orders.escrow_spent_in_mempool | boolean | Whether a pending transaction spends this escrow output. |

### AccountState {#AccountState}

`interface AccountState`

Current contract account ownership, balance, executable flag, and data.

| Name | Type | Description |
| --- | --- | --- |
| owner | Hex32 | Owning contract program ID, or the protocol ownership marker. |
| balance | U64 | Account balance as a decimal string in atoms. |
| executable | boolean | Whether the account contains executable contract code. |
| data_hex | string | Account or call data encoded as hexadecimal text. |

### AccountInfo {#AccountInfo}

```ts
type AccountInfo = AccountState & {
  id: Hex32;
};
```

Contract account state paired with its account ID.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex32 | Identifier of this entity. |

### PolicyInfo {#PolicyInfo}

```ts
type PolicyInfo = {
  policy: string;
  height: number;
};
```

Spend policy an address registered with its first signed spend.

| Name | Type | Description |
| --- | --- | --- |
| policy | string | Encoded spend policy as hexadecimal text. |
| height | number | Ledger height of the block that registered the policy. |

### ContractReceipt {#ContractReceipt}

`interface ContractReceipt`

Execution receipt for a contract transaction in a block.

| Name | Type | Description |
| --- | --- | --- |
| tx | number | Zero-based transaction index within the block. |
| ok | boolean | Whether the operation succeeded. |
| gas_used | number | Gas units consumed by execution. |
| exit_code | number | Contract execution exit code. |
| error | string \| null | Error description or details when the operation fails. |
| return_hex | string | Returned contract bytes encoded as hexadecimal text. |
| appended | object[] | Contract-created outputs with their transaction output indices and amounts in atoms. |
| appended.index | number | Zero-based transaction or output position in its containing object. |
| appended.amount | U64 | Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. |
| appended.txout_hex | string | Full output encoding as hexadecimal text. |
| logs_hex | string[] | Contract log payloads encoded as hexadecimal text. |
| log_programs | Hex32[] | Program IDs identifying the source of each corresponding log. |

### SimulateArgs {#SimulateArgs}

`interface SimulateArgs`

Contract invocation to execute against a snapshot without publishing a transaction.

| Name | Type | Description |
| --- | --- | --- |
| program | Hex32 | Program account ID to execute. |
| accounts | object[] | Ordered contract account access list. |
| accounts.id | Hex32 | Identifier of this entity. |
| accounts.writable | boolean | Whether the contract may modify this account. |
| data_hex | string | Account or call data encoded as hexadecimal text. |
| gas | number | Maximum gas units available to the simulation. |
| deposit? | object | Optional deposit into an account in the ordered access list. |
| deposit.account | number | Zero-based index of the deposit destination in accounts. |
| deposit.amount | U64 | Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. |
| signers? | string[] | Addresses treated as authorized signers during simulation; no signatures are produced. |

### SimulateResult {#SimulateResult}

`interface SimulateResult`

Contract simulation outcome and the state changes it would produce.

| Name | Type | Description |
| --- | --- | --- |
| tip | Hex48 | Current chain-tip block ID. |
| height | number | Block height associated with this result. |
| ok | boolean | Whether the operation succeeded. |
| gas_used | number | Gas units consumed by execution. |
| exit_code | number | Contract execution exit code. |
| error | string \| null | Error description or details when the operation fails. |
| return_hex | string | Returned contract bytes encoded as hexadecimal text. |
| logs_hex | string[] | Contract log payloads encoded as hexadecimal text. |
| log_programs | Hex32[] | Program IDs identifying the source of each corresponding log. |
| appended | object[] | Outputs the simulation would create, with amounts in decimal-string atoms. |
| appended.amount | U64 | Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. |
| appended.txout_hex | string | Full output encoding as hexadecimal text. |
| changed_accounts | object[] | Accounts affected by the simulation; a null account denotes removal. |
| changed_accounts.id | Hex32 | Identifier of this entity. |
| changed_accounts.account | AccountState \| null | Resulting account state, or null if the account would be removed. |

### Template {#Template}

`interface Template`

A mining template containing the proposed header and block reward.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex48 | Identifier of this entity. |
| height | number | Mining height of the proposed mining block. |
| header_hex | string | Proposed serialized block header as hexadecimal text. |
| reward | U64 | Block reward as a decimal string in atoms. |
| anchor | Hex48 | Ledger block ID the mining block anchors to. |
| vote_key | Hex48 | Hash of the vote key of the node that issued the template. |

### SubmitResult {#SubmitResult}

`interface SubmitResult`

The node’s result after accepting submitted work.

| Name | Type | Description |
| --- | --- | --- |
| block_id | Hex48 | Submitted mining block ID. |
| result | "accepted" \| "already_known" | Whether the mining block was accepted or already known. |

### AddressValidation {#AddressValidation}

`interface AddressValidation`

Address validation outcome with decoded fields when valid.

| Name | Type | Description |
| --- | --- | --- |
| valid | boolean | Whether the address passed validation. |
| network? | string | Network name reported by the service. |
| hex? | Hex32 | Decoded 32-byte address hash as hexadecimal text when valid. |
| error? | string | Error description or details when the operation fails. |

### RpcOptions {#RpcOptions}

`interface RpcOptions`

Connection and Basic authentication options for a node RPC client.

| Name | Type | Description |
| --- | --- | --- |
| url | string | Node RPC HTTP endpoint URL. |
| user? | string | Basic authentication username; omit for public endpoints. |
| password? | string | Basic authentication password, given together with `user`. |
| fetch? | Fetch | Optional fetch-compatible transport; defaults to global fetch. |

### NodeRpc {#NodeRpc}

```ts
class NodeRpc
```

Calls the node RPC over HTTP using Basic authentication.
Amounts are decimal strings in atoms unless a field states otherwise; 1 BOMX = 100 000 000 atoms.

**Example**

```ts
import { NodeRpc } from "@bombyx/sdk";
const rpc = new NodeRpc({
  url: "http://127.0.0.1:18911/",
  user: process.env.BOMBYX_RPC_USER!,
  password: process.env.BOMBYX_RPC_PASSWORD!,
});
const info = await rpc.getInfo();
console.log(info.height, info.tip);
```

**Throws** (methods except programIdl, fetchAccount, socket)\
HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

**Throws** (methods except batch, programIdl, fetchAccount, socket)\
RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.constructor {#NodeRpc.constructor}

```ts
constructor(o: RpcOptions);
```

Creates a node RPC client without opening a connection.

**Parameters** o: Endpoint, Basic authentication credentials, and optional fetch transport.

#### NodeRpc.url {#NodeRpc.url}

```ts
readonly url: string;
```

HTTP endpoint used for node RPC calls.

#### NodeRpc.authorization {#NodeRpc.authorization}

```ts
readonly authorization: string;
```

Returns the Basic authorization header value for an authenticated WebSocket upgrade.

**Returns** The complete Basic header value, or an empty string without credentials.

#### NodeRpc.call {#NodeRpc.call}

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

Calls a node RPC method and unwraps its result without validating the result shape.

**Parameters** method: Node RPC method name.\
params: Positional or named parameters; defaults to an empty array.

**Returns** The node’s result cast to T.

#### NodeRpc.batch {#NodeRpc.batch}

```ts
batch(calls: RpcCall[]): Promise<BatchResult[]>;
```

Sends 1–50 node RPC calls together and returns their results in input order.

**Parameters** calls: Method names and optional parameters, in the desired result order.

**Returns** One success or error per call; missing responses become individual RpcError results.

**Throws** RangeError if the batch is empty or exceeds MAX_BATCH.\
RpcError for a batch-level RPC error or a non-array batch response.\
TypeError if a non-array response is null or is not an object.

#### NodeRpc.getInfo {#NodeRpc.getInfo}

```ts
getInfo(): Promise<NodeInfo>;
```

Reads node status and chain identity.

**Returns** Node status and resource counts.

#### NodeRpc.getPeers {#NodeRpc.getPeers}

```ts
getPeers(): Promise<PeersInfo>;
```

Lists connected peers and address-book statistics.

**Returns** Peer details and connection statistics.

#### NodeRpc.getBlockHash {#NodeRpc.getBlockHash}

```ts
getBlockHash(height: number): Promise<Hex48 | null>;
```

Looks up the best-chain block ID at a height.

**Parameters** height: Block height.

**Returns** The block ID, or null if no block is found.

#### NodeRpc.getSeat {#NodeRpc.getSeat}

```ts
getSeat(miningHeight: number): Promise<SeatInfo | null>;
```

Reads the seat of the best-chain mining block at a mining height.

**Parameters** miningHeight: Mining height.

**Returns** The mining block ID and seat status, or null if no mining block is at that height.

#### NodeRpc.getSettlement {#NodeRpc.getSettlement}

```ts
getSettlement(block: BlockRef): Promise<Settlement[] | null>;
```

Lists the seats a best-chain ledger block settles, in ascending mining height.

**Parameters** block: Best-chain ledger height or block ID.

**Returns** Settled seats with their created outputs, or null if the block is not on the best chain.

#### NodeRpc.getBlock {#NodeRpc.getBlock}

```ts
getBlock(block: BlockRef, verbosity: 0): Promise<string | null>;
getBlock(block: BlockRef, verbosity?: 1): Promise<BlockV1 | null>;
getBlock(block: BlockRef, verbosity: 2): Promise<BlockV2 | null>;
```

Reads a block in hexadecimal or structured form.

**Parameters** block: Best-chain height or block ID.\
verbosity: 0 returns block hex; 1 (the default) returns transaction IDs; 2 returns full transaction hex.

**Returns** The requested block representation, or null if not found.

#### NodeRpc.getBlockHeader {#NodeRpc.getBlockHeader}

```ts
getBlockHeader(block: BlockRef): Promise<BlockHeader | null>;
```

Reads a decoded block header.

**Parameters** block: Best-chain height or block ID.

**Returns** The header and its hexadecimal encoding, or null if not found.

#### NodeRpc.getTx {#NodeRpc.getTx}

```ts
getTx(txid: Hex48): Promise<TxInfo | null>;
```

Reads a confirmed transaction.

**Parameters** txid: Transaction ID as 96 hexadecimal digits.

**Returns** The serialized transaction and confirmation metadata, or null if not found.

#### NodeRpc.txStatus {#NodeRpc.txStatus}

```ts
txStatus(txid: Hex48, hex?: string): Promise<TxStatus>;
```

Checks a transaction’s current status.

**Parameters** txid: Transaction ID as 96 hexadecimal digits.\
hex: Optional full transaction hex used by the node to assess conflicts.

**Returns** The node’s transaction status.

#### NodeRpc.getUtxos {#NodeRpc.getUtxos}

```ts
getUtxos(address: string, opts?: { timed?: boolean; }): Promise<Utxo[]>;
```

Lists unspent outputs for an address.

**Parameters** address: Address accepted by the node RPC.\
opts: Set timed to also list timed outputs that are already spendable; they carry unlock.

**Returns** Spendable outputs with amounts in decimal-string atoms; unsettled rewards are not included.

#### NodeRpc.getPolicy {#NodeRpc.getPolicy}

```ts
getPolicy(address: string): Promise<PolicyInfo | null>;
```

Reads the spend policy an address registered on the best chain; later spends from it can use reference witnesses.

**Parameters** address: Address accepted by the node RPC.

**Returns** The registered policy and its ledger height, or null if the address has not spent yet.

#### NodeRpc.getAddressTxs {#NodeRpc.getAddressTxs}

```ts
getAddressTxs(
  address: string,
  opts?: {
    before?: string;
    limit?: number;
  }
): Promise<AddressTxs>;
```

Reads a page of confirmed transactions involving an address.

**Parameters** address: Address accepted by the node RPC.\
opts: Optional before cursor from a previous next value and maximum result count.

**Returns** Transaction positions and the cursor for a subsequent page.

#### NodeRpc.addressesUsed {#NodeRpc.addressesUsed}

```ts
addressesUsed(addresses: string[]): Promise<boolean[]>;
```

Checks whether each address has appeared on the chain.

**Parameters** addresses: Addresses to check in result order.

**Returns** One usage flag per input address.

#### NodeRpc.sendRawTx {#NodeRpc.sendRawTx}

```ts
sendRawTx(hex: string): Promise<Hex48>;
```

Submits a serialized transaction to the node.

**Parameters** hex: Full transaction encoding as hexadecimal text.

**Returns** The accepted transaction ID.

#### NodeRpc.testTx {#NodeRpc.testTx}

```ts
testTx(hex: string): Promise<TestTxResult>;
```

Checks transaction admission without broadcasting it.

**Parameters** hex: Full transaction encoding as hexadecimal text.

**Returns** An acceptance result with fee in atoms and size in bytes, or a rejection reason.

#### NodeRpc.estimateFee {#NodeRpc.estimateFee}

```ts
estimateFee(targetBlocks?: number): Promise<FeeEstimate>;
```

Requests a fee-rate estimate for a confirmation target.

**Parameters** targetBlocks: Desired confirmation delay in blocks; defaults to 6.

**Returns** The estimated atoms per byte and target block count.

#### NodeRpc.getMempool {#NodeRpc.getMempool}

```ts
getMempool(): Promise<Hex48[]>;
```

Lists transaction IDs in the node’s mempool.

**Returns** The pending transaction IDs.

#### NodeRpc.getMempoolTx {#NodeRpc.getMempoolTx}

```ts
getMempoolTx(txid: Hex48): Promise<string | null>;
```

Reads a transaction from the node’s mempool.

**Parameters** txid: Transaction ID as 96 hexadecimal digits.

**Returns** Full transaction hex, or null if absent.

#### NodeRpc.getOrder {#NodeRpc.getOrder}

```ts
getOrder(orderId: Hex48): Promise<OrderInfo>;
```

Reads the current escrow and bond of an AI service order.

**Parameters** orderId: AI service order ID as 96 hexadecimal digits.

**Returns** Order state at the reported mining height; absent outputs are null.

#### NodeRpc.getOrdersOf {#NodeRpc.getOrdersOf}

```ts
getOrdersOf(address: string): Promise<OrdersOf>;
```

Lists active AI service orders associated with an address.

**Parameters** address: Customer, provider, gateway, or arbitrator address.

**Returns** Order IDs, matching roles, and escrow state at the reported mining height.

#### NodeRpc.getAccount {#NodeRpc.getAccount}

```ts
getAccount(id: Hex32): Promise<AccountInfo | null>;
```

Reads a contract account’s current state.

**Parameters** id: Contract account ID as 64 hexadecimal digits.

**Returns** Account state with balance in atoms, or null if absent.

#### NodeRpc.programIdl {#NodeRpc.programIdl}

```ts
programIdl(program: Hex32): Promise<Idl | null>;
```

Reads the IDL registered for a program.

**Parameters** program: Program ID as 64 hexadecimal digits.

**Returns** The parsed IDL, or null if the program has no registered IDL.

**Throws** BombyxError with code `idl` if the registered IDL is invalid.

#### NodeRpc.fetchAccount {#NodeRpc.fetchAccount}

```ts
fetchAccount(
  id: Hex32,
  idl?: Idl
): Promise<(AccountInfo & {
  state: DecodedAccount | null;
}) | null>;
```

Reads a contract account and decodes its data with the owning program's IDL.

**Parameters** id: Account ID as 64 hexadecimal digits.\
idl: IDL to decode with; defaults to the one registered for the account's owner.

**Returns** The account with `state` set to the decoded data, or null if absent. `state` is null when no layout matches.

**Example**

```ts
const counter = await rpc.fetchAccount(counterId);
console.log(counter?.state?.fields); // [["owner", "…"], ["value", "5"]]
```

#### NodeRpc.getReceipts {#NodeRpc.getReceipts}

```ts
getReceipts(blockId: Hex48): Promise<ContractReceipt[] | null>;
```

Reads contract execution receipts for a block.

**Parameters** blockId: Block ID as 96 hexadecimal digits.

**Returns** The block’s execution receipts, or null if unavailable.

#### NodeRpc.simulateCall {#NodeRpc.simulateCall}

```ts
simulateCall(a: SimulateArgs): Promise<SimulateResult>;
```

Simulates a contract call against the node’s current state.

**Parameters** a: Program, ordered account access list, call data, gas limit, and optional deposit and signers.

**Returns** Execution outcome and proposed account changes without persisting them.

#### NodeRpc.getTemplate {#NodeRpc.getTemplate}

```ts
getTemplate(payee: string): Promise<Template>;
```

Requests a mining template paying rewards to an address.

**Parameters** payee: Reward destination address.

**Returns** Template ID, header hex, reward in atoms, anchor, and vote key.

#### NodeRpc.submitWork {#NodeRpc.submitWork}

```ts
submitWork(
  headerHex: string,
  certVersion: number,
  certHex: string
): Promise<SubmitResult>;
```

Submits a completed block header and proof certificate.

**Parameters** headerHex: Serialized block header as hexadecimal text.\
certVersion: Certificate format version.\
certHex: Serialized proof certificate as hexadecimal text.

**Returns** Mining block ID and whether it was accepted or already known.

#### NodeRpc.validateAddress {#NodeRpc.validateAddress}

```ts
validateAddress(str: string): Promise<AddressValidation>;
```

Asks the node to validate and decode an address.

**Parameters** str: Address string to validate.

**Returns** Validity and decoded network and address hash, or an error description.

#### NodeRpc.ban {#NodeRpc.ban}

```ts
ban(ip: string, seconds?: number): Promise<true>;
```

Bans an IP address for a specified duration.

**Parameters** ip: IP address to ban.\
seconds: Ban duration in seconds; defaults to 86 400.

**Returns** True when the node accepts the ban.

#### NodeRpc.unban {#NodeRpc.unban}

```ts
unban(ip: string): Promise<boolean>;
```

Removes an IP address from the node’s ban list.

**Parameters** ip: IP address to unban.

**Returns** Whether a ban was removed.

#### NodeRpc.listBanned {#NodeRpc.listBanned}

```ts
listBanned(): Promise<{ ip: string; until: number; }[]>;
```

Lists the node’s current IP bans.

**Returns** Banned IP addresses with expiration times in Unix seconds.

#### NodeRpc.stop {#NodeRpc.stop}

```ts
stop(): Promise<"stopping">;
```

Requests an orderly node shutdown.

**Returns** The string stopping when the request is accepted.

#### NodeRpc.socket {#NodeRpc.socket}

```ts
socket(opts?: SocketOptions): Promise<RpcSocket>;
```

Opens an authenticated WebSocket connection at the node RPC endpoint.

**Parameters** opts: Optional authenticated WebSocket factory; HTTP and HTTPS schemes become WS and WSS.

**Returns** The connected RPC socket.

**Throws** Error if no global WebSocket is available or the connection fails before opening; factory errors propagate.

### TipEvent {#TipEvent}

`interface TipEvent`

A chain-tip notification with the number of disconnected blocks.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex48 | Identifier of this entity. |
| height | number | Ledger height of the new tip. |
| mining_height | number | Mining height of the new tip. |
| disconnected | number | Number of blocks removed from the best chain during a tip change. |

### TxEvent {#TxEvent}

`interface TxEvent`

A transaction notification containing its transaction ID.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |

### AddrEvent {#AddrEvent}

`interface AddrEvent`

An address activity notification; height is present for confirmed activity.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| height? | number | Block height associated with this result. |

### WebSocketLike {#WebSocketLike}

`interface WebSocketLike`

The WebSocket operations required by RpcSocket.

| Name | Type | Description |
| --- | --- | --- |
| readonly readyState | number | WebSocket connection state using the standard numeric state values. |
| send | (data: string) => void | Sends a text frame on the connection. |
| close | (code?: number, reason?: string) => void | Requests closure of the connection. |
| addEventListener | (type: "open" \| "message" \| "close" \| "error", fn: (ev: { data?: unknown; code?: number; reason?: string; }) => void) => void | Registers a WebSocket lifecycle or message listener. |

### SocketOptions {#SocketOptions}

`interface SocketOptions`

Optional factory for creating an authenticated WebSocket connection.

| Name | Type | Description |
| --- | --- | --- |
| connect? | (url: string, authorization: string) => WebSocketLike | Creates an authenticated connection from a URL and authorization header. Supply a factory that supports authentication headers; browser WebSocket constructors cannot set these headers directly. |

### Subscription {#Subscription}

```ts
class Subscription<T> implements AsyncIterable<T>
```

Queues subscription events until the subscription ends. Use `for await` to iterate over events.

#### Subscription.id {#Subscription.id}

```ts
readonly id: string;
```

Identifier of this entity.

#### Subscription.topic {#Subscription.topic}

```ts
readonly topic: string;
```

Node RPC subscription topic.

#### Subscription.forEach {#Subscription.forEach}

```ts
forEach(fn: (v: T) => void | Promise<void>): Promise<void>;
```

Calls a callback sequentially for each subscription event.

**Parameters** fn: Callback to run for each event; returned promises are awaited.

**Returns** A promise that resolves when iteration ends.

**Throws** The callback’s error if processing an event fails.

#### Subscription.unsubscribe {#Subscription.unsubscribe}

```ts
unsubscribe(): Promise<boolean>;
```

Ends local delivery and asks the node to remove the subscription.

**Returns** The node’s unsubscribe result, or false if already ended or the socket is closed.

**Throws** RpcError if the node rejects the request; connection and send errors propagate.

### RpcSocket {#RpcSocket}

```ts
class RpcSocket
```

Sends node RPC calls and receives subscription events over a WebSocket.

**Throws** (methods except close, connect)\
RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.closed {#RpcSocket.closed}

```ts
readonly closed: Promise<{
  code: number;
  reason: string;
}>;
```

Resolves with the WebSocket close code and reason when the connection closes.

#### RpcSocket.call {#RpcSocket.call}

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

Sends a node RPC request over the open socket.

**Parameters** method: Node RPC method name.\
params: Positional or named parameters; defaults to an empty array.

**Returns** The matching response result cast to T.

#### RpcSocket.subscribe {#RpcSocket.subscribe}

```ts
subscribe<T = unknown>(topic: string): Promise<Subscription<T>>;
```

Subscribes to node RPC notifications for a topic.

**Parameters** topic: newtip, newtx, or addr:<address>.

**Returns** An async iterable subscription, including events queued before its ID response.

#### RpcSocket.subscribeTips {#RpcSocket.subscribeTips}

```ts
subscribeTips(): Promise<Subscription<TipEvent>>;
```

Subscribes to chain-tip changes.

**Returns** An async iterable of tip events.

#### RpcSocket.subscribeTxs {#RpcSocket.subscribeTxs}

```ts
subscribeTxs(): Promise<Subscription<TxEvent>>;
```

Subscribes to transaction notifications.

**Returns** An async iterable of transaction events.

#### RpcSocket.subscribeAddress {#RpcSocket.subscribeAddress}

```ts
subscribeAddress(address: string): Promise<Subscription<AddrEvent>>;
```

Subscribes to activity involving an address.

**Parameters** address: Address to watch.

**Returns** An async iterable of address events.

#### RpcSocket.forget {#RpcSocket.forget}

```ts
forget(id: string): Promise<boolean>;
```

Removes a subscription locally and asks the node to unsubscribe it.

**Parameters** id: Subscription ID to remove.

**Returns** The node’s result, or false if the socket is closed.

#### RpcSocket.close {#RpcSocket.close}

```ts
close(): Promise<void>;
```

Closes the WebSocket and waits for pending calls and subscriptions to end.

**Returns** A promise resolved after the connection closes.

#### RpcSocket.connect {#RpcSocket.connect}

```ts
static connect(
  url: string,
  authorization: string,
  opts?: SocketOptions
): Promise<RpcSocket>;
```

Opens a WebSocket and attaches node RPC response and subscription handlers.

**Parameters** url: WebSocket endpoint URL.\
authorization: Complete authorization header value supplied to the connection factory.\
opts: Optional connection factory; otherwise attempts to pass headers to the global WebSocket constructor.

**Returns** The socket once the open event arrives.

**Throws** Error if the global WebSocket is unavailable, the connection errors, or it closes before opening; factory errors propagate.

## Explorer

### ExplorerStats {#ExplorerStats}

`interface ExplorerStats`

Explorer indexing progress, chain statistics, and supply amounts; chain fields may be null before indexing has caught up.

| Name | Type | Description |
| --- | --- | --- |
| network | string | Network name reported by the service. |
| height | number \| null | Indexed ledger tip height, or null before indexing begins. |
| tip | Hex48 \| null | Indexed chain-tip block ID, or null before indexing begins. |
| indexed_height | number \| null | Highest block height indexed by the explorer, or null before indexing begins. |
| node_height | number \| null | Node-reported ledger height, or null if unavailable. |
| final_height | number \| null | Node-reported ledger height of the latest final block, or null if unavailable. |
| mining_height | number \| null | Mining height of the indexed tip, or null before indexing begins. |
| supply_atoms | U64 | Circulating supply as a decimal string in atoms; rewards awaiting settlement are excluded. |
| supply_bomx | string | Issued supply as BOMX decimal text. |
| in_contracts_atoms | U64 | Total contract account balances as a decimal string in atoms. |
| block_reward_atoms | U64 | Reward for the next mining block as a decimal string in atoms. |
| mempool_txs | number \| null | Number of transactions in the node mempool, or null if the node has not been reached. |
| avg_block_secs_last_100 | number \| null | Average block interval in seconds over up to the last 100 blocks; null when no interval is available. |
| error? | string | Error description or details when the operation fails. |

### ExplorerBlock {#ExplorerBlock}

`interface ExplorerBlock`

Indexed ledger block metadata, fees, and seat settlement amounts.

| Name | Type | Description |
| --- | --- | --- |
| height | number | Ledger height of the block. |
| id | Hex48 | Identifier of this entity. |
| slot | number | Ledger slot number. |
| timestamp | number | Block time in Unix seconds. |
| mining_height | number | Height of the last mining block included up to this block. |
| final | boolean | Whether the block is final according to the node. |
| txs | number | Number of entries in `txids`: included mining-block coinbases, then transactions. |
| mined_blocks | number | Number of included mining blocks. |
| size | number | Encoded size in bytes. |
| fees_atoms | U64 | Total non-coinbase transaction fees as a decimal string in atoms. |
| order_fees_atoms | U64 | Portion of the fees from AI service order settlement, as a decimal string in atoms. |
| settled_atoms | U64 | Rewards and seat fees paid by seats settling in this block, as a decimal string in atoms. |
| burned_atoms | U64 | Rewards and seat fees of seats burned in this block, as a decimal string in atoms. |
| [k: string] | unknown | Additional fields returned by the service. |

### ExplorerBlockDetail {#ExplorerBlockDetail}

```ts
type ExplorerBlockDetail = ExplorerBlock & {
  parent: Hex48;
  leader_key: Hex48;
  final_epochs: number;
  tx_root: Hex48;
  mined: Hex48[];
  txids: Hex48[];
  settled_txids: Hex48[];
};
```

Indexed ledger block metadata with header fields, included mining blocks, and transaction IDs.

| Name | Type | Description |
| --- | --- | --- |
| parent | Hex48 | Parent block ID. |
| leader_key | Hex48 | Hash of the vote key of the slot leader that signed this block. |
| final_epochs | number | Number of epochs finalized as of this block. |
| tx_root | Hex48 | Commitment to the block’s transactions. |
| mined | Hex48[] | Included mining block IDs, matching the first entries of `txids`. |
| txids | Hex48[] | Included mining-block coinbases, then transactions, in block order. |
| settled_txids | Hex48[] | Settlement entries created by this block, positioned after `txids`. |

### ExplorerSeat {#ExplorerSeat}

`interface ExplorerSeat`

Settlement state of a mining block's seat.

| Name | Type | Description |
| --- | --- | --- |
| mblock_id | Hex48 | Mining block ID. |
| mining_height | number | Mining height of the mining block. |
| included_height | number | Ledger height of the block that included the mining block. |
| coinbase | Hex48 | Coinbase transaction ID of the mining block. |
| status | "pending" \| "paid" \| "burned" | `pending` until the seat settles, then `paid` or `burned`. |
| settled_height? | number | Ledger height of the settling block, once settled. |
| fees_atoms? | U64 | Fees the seat earned as leader, as a decimal string in atoms, once settled. |

### ExplorerLock {#ExplorerLock}

`interface ExplorerLock`

A payment, bond, or escrow lock with its corresponding destination or order fields.

| Name | Type | Description |
| --- | --- | --- |
| lock | "pay" \| "bond" \| "escrow" \| "timed" | Output lock category: payment, provider bond, AI service order escrow, or timed (vesting). |
| unlock_height? | number | Mining height from which a timed output can be spent. |
| address? | string | Payment destination or queried address. |
| provider? | string | Provider address for a bond or AI service order. |
| order? | Hex48 \| null | AI service order ID associated with a bond, or null for an unassigned bond. |
| order_id? | Hex48 | AI service order ID as 96 hexadecimal digits. |

### ExplorerTx {#ExplorerTx}

`interface ExplorerTx`

Indexed transaction details, including input and output locks and any contract receipt.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| height | number \| null | Ledger height of the containing block, or null if unconfirmed. |
| block_id | Hex48 \| null | Containing block ID, or null if unconfirmed. |
| index | number \| null | Zero-based position in the block, counting included mining-block coinbases first, or null if unconfirmed. |
| timestamp | number \| null | Block time in Unix seconds, or null if unconfirmed. |
| final | boolean | Whether the containing block is final according to the node. |
| kind | "coinbase" \| "transfer" \| "order" \| "deploy" \| "call" \| "settlement" | Transaction kind; `settlement` marks a reward or seat-fee entry created at seat settlement. |
| seat? | ExplorerSeat | Seat of a coinbase or settlement entry. |
| entry? | "reward" \| "seat_fees" | Settlement entry kind. |
| value_atoms? | U64 | Total output value of a settlement entry as a decimal string in atoms. |
| order_action? | string | AI service order transition performed by this transaction. |
| order_id? | Hex48 | AI service order ID as 96 hexadecimal digits. |
| inputs | (ExplorerLock & { txid: Hex48; index: number; value_atoms: U64 \| null; })[] | Spent output references and their resolved lock and value when available. |
| inputs.txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| inputs.index | number | Zero-based transaction position in the block, or null if unconfirmed. |
| inputs.value_atoms | U64 \| null | Output amount as a decimal string in atoms; null when unavailable. |
| outputs | (ExplorerLock & { index: number; appended: boolean; value_atoms: U64; spent_by?: Hex48 \| null; })[] | Declared and contract-created outputs in output-index order. |
| outputs.index | number | Zero-based transaction position in the block, or null if unconfirmed. |
| outputs.appended | boolean | Whether contract execution appended this output after the declared outputs. |
| outputs.value_atoms | U64 | Output amount as a decimal string in atoms; null when unavailable. |
| outputs.spent_by? | Hex48 \| null | Spending transaction ID, or null for an unspent output. |
| fee_atoms | U64 \| null | Transaction fee as a decimal string in atoms; null when unavailable. |
| contract_in_atoms? | U64 | Amount entering contract accounts as a decimal string in atoms. |
| contract? | object | Contract deployment or invocation details. |
| contract.program_id | Hex32 | Contract program account ID. |
| contract.accounts | object[] | Ordered contract account access list. |
| contract.accounts.id | Hex32 | Identifier of this entity. |
| contract.accounts.writable | boolean | Whether the contract may modify this account. |
| contract.code_bytes? | number | Encoded deployed program size in bytes. |
| receipt? | object | Contract execution receipt associated with this transaction. |
| receipt.ok | boolean | Whether the operation succeeded. |
| receipt.gas_used | number | Gas units consumed by execution. |
| receipt.logs | string[] | Contract log payloads encoded as hexadecimal text. |
| receipt.log_programs | Hex32[] | Program IDs identifying the source of each corresponding log. |
| size? | number | Encoded size in bytes; absent for settlement entries. |
| [k: string] | unknown | Additional fields returned by the service. |

### ExplorerAccount {#ExplorerAccount}

`interface ExplorerAccount`

The latest contract account state fetched from the node.

| Name | Type | Description |
| --- | --- | --- |
| id | Hex32 | Identifier of this entity. |
| network | string | Network name reported by the service. |
| source | "node" | Source of this account state; always the node. |
| indexed_height | number \| null | Highest block height indexed by the explorer, or null before indexing begins. |
| node_height | number | Node chain-tip height at which the account state was read. |
| state | "latest" \| "absent" | `latest` when the node has the account; `absent` when only indexed history remains, in which case the state fields are omitted. |
| owner? | Hex32 | Owning contract program ID, or the protocol ownership marker; present when state is `latest`. |
| owner_kind? | "loader" \| "unowned" \| "program" | Whether the owner is the loader, no owner, or a contract program; present when state is `latest`. |
| executable? | boolean | Whether the account contains executable contract code; present when state is `latest`. |
| balance_atoms? | U64 | Balance as a decimal string in atoms; present when state is `latest`. |
| balance_bomx? | string | Balance as BOMX decimal text; present when state is `latest`. |
| data_len? | number | Total account data length in bytes; present when state is `latest`. |
| data_hex? | string | First 256 bytes of account data as hexadecimal text; present when state is `latest`. |
| data_truncated? | boolean | Whether data_hex omits part of the stored account data; present when state is `latest`. |
| value_hash? | Hex48 | Commitment to the full account value; present when state is `latest`. |
| txs | object[] | Page of indexed transactions that referenced the account, newest first. |
| txs.txid | Hex48 | Transaction ID. |
| txs.height | number | Block height of the transaction. |
| txs.ok | boolean | Whether the transaction succeeded. |
| txs.writable | boolean | Whether the account was writable in the call. |
| txs.program | boolean | Whether the account was the called program. |
| txs.deploy | boolean | Whether the transaction deployed the account. |

### ExplorerAddress {#ExplorerAddress}

`interface ExplorerAddress`

Address balances, mining totals, and a page of indexed transactions.

| Name | Type | Description |
| --- | --- | --- |
| address | string | Payment destination or queried address. |
| balance_atoms | U64 | Unspent payment balance as a decimal string in atoms. |
| pending_atoms | U64 | Rewards of included mining blocks whose seats have not settled, as a decimal string in atoms. |
| bonded_atoms | U64 | Amount locked in provider bonds as a decimal string in atoms. |
| mined_atoms | U64 | Total settled rewards and seat fees as a decimal string in atoms. |
| mined_bomx | string | Total settled rewards and seat fees as BOMX decimal text. |
| mined_blocks | number | Number of paid seats whose coinbase paid the address. |
| tx_count | number | Total indexed transaction count for the address. |
| txs | object[] | Transactions in this result. |
| txs.txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| txs.height | number | Block height associated with this result. |
| txs.delta_atoms | string | Signed balance change as a decimal string in atoms. |
| txs.[k: string] | unknown | Additional fields returned by the service. |
| [k: string] | unknown | Additional fields returned by the service. |

### ExplorerOrder {#ExplorerOrder}

`interface ExplorerOrder`

Indexed AI service order participants, amounts, deadlines, and event history.

| Name | Type | Description |
| --- | --- | --- |
| order_id | Hex48 | AI service order ID as 96 hexadecimal digits. |
| status | "open" \| "closing" \| "pending_delivery" \| "disputed" \| "closed" | Current transaction or AI service order status. |
| customer | string | Customer address for the AI service order. |
| provider | string | Provider address for a bond or AI service order. |
| budget_atoms | U64 | AI service order budget as a decimal string in atoms. |
| settled_atoms | U64 | Cumulative settled amount as a decimal string in atoms. |
| seq | number \| string | Latest receipt or preauthorization sequence number. |
| penalty_atoms | U64 | Assessed provider penalty as a decimal string in atoms. |
| deadlines | Record\<string, number> | Challenge, review, and arbitration durations in blocks, plus any active deadline block heights. |
| events | object[] | Indexed AI service order transitions in the returned history. |
| events.height | number | Block height associated with this result. |
| events.txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| events.action | string | AI service order transition name. |
| events.settled_atoms | U64 | Cumulative settled amount as a decimal string in atoms. |
| [k: string] | unknown | Additional fields returned by the service. |

### SupplyRange {#SupplyRange}

`interface SupplyRange`

A mining-height interval with a constant block reward.

| Name | Type | Description |
| --- | --- | --- |
| height_from | number | First mining height in the reward interval, inclusive. |
| height_to | number \| null | Last mining height in the reward interval, inclusive. |
| reward_atoms | U64 | Block reward as a decimal string in atoms. |

### SearchHit {#SearchHit}

`interface SearchHit`

An explorer search result identifying a block, transaction, address, or AI service order.

| Name | Type | Description |
| --- | --- | --- |
| kind | "block" \| "tx" \| "address" \| "order" | Connection or entity category. |
| key | string | Identifier or address to use for the matching explorer lookup. |

### Page {#Page}

`interface Page`

Pagination options for explorer block and address queries.

| Name | Type | Description |
| --- | --- | --- |
| before? | number | Exclusive block-height cursor for older results. |
| limit? | number | Maximum number of results requested. |

### Explorer {#Explorer}

```ts
class Explorer
```

Reads chain data from the explorer HTTP API.
Amounts are decimal strings in atoms unless a field states otherwise; 1 BOMX = 100 000 000 atoms. Lookup methods return null on HTTP 404.

**Example**

```ts
import { Explorer } from "@bombyx/sdk";
const explorer = new Explorer({ url: "http://127.0.0.1:8094" });
const stats = await explorer.stats();
const latest = await explorer.block(stats.height);
console.log(latest?.id);
```

**Throws** (get, stats, blocks, mempool, supply)\
HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

**Throws** (methods except get, stats, blocks, mempool, supply)\
HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

#### Explorer.constructor {#Explorer.constructor}

```ts
constructor(o: { url: string; fetch?: Fetch; });
```

Creates an explorer client without making a request.

**Parameters** o: Explorer base URL and optional fetch-compatible transport; defaults to global fetch.

#### Explorer.get {#Explorer.get}

```ts
get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>;
```

Requests JSON from an explorer API path.

**Parameters** path: Path appended to the base URL, beginning with a slash.\
query: Query values; undefined entries are omitted and values are URL-encoded.

**Returns** The parsed response body cast to T without shape validation.

#### Explorer.stats {#Explorer.stats}

```ts
stats(): Promise<ExplorerStats>;
```

Reads explorer statistics.

**Returns** Chain status, indexing progress, and supply amounts.

#### Explorer.blocks {#Explorer.blocks}

```ts
blocks(p?: Page): Promise<ExplorerBlock[]>;
```

Lists indexed blocks.

**Parameters** p: Optional exclusive before height and result limit.

**Returns** The returned page of block summaries.

#### Explorer.block {#Explorer.block}

```ts
block(heightOrId: number | Hex48): Promise<ExplorerBlockDetail | null>;
```

Looks up an indexed block by height or ID.

**Parameters** heightOrId: Block height or 96-digit hexadecimal block ID.

**Returns** Block details, or null on HTTP 404.

#### Explorer.tx {#Explorer.tx}

```ts
tx(txid: Hex48): Promise<ExplorerTx | null>;
```

Looks up an indexed transaction.

**Parameters** txid: Transaction ID as 96 hexadecimal digits.

**Returns** Transaction details, or null on HTTP 404.

#### Explorer.account {#Explorer.account}

```ts
account(id: Hex32): Promise<ExplorerAccount | null>;
```

Reads the latest contract account state.

**Parameters** id: Account ID as 64 hexadecimal digits.

**Returns** Account details, or null on HTTP 404.

#### Explorer.address {#Explorer.address}

```ts
address(addr: string, p?: Page): Promise<ExplorerAddress | null>;
```

Reads balances and a page of transactions for an address.

**Parameters** addr: Address to look up.\
p: Optional exclusive before height and transaction limit.

**Returns** Address details, or null on HTTP 404.

#### Explorer.order {#Explorer.order}

```ts
order(id: Hex48): Promise<ExplorerOrder | null>;
```

Looks up an AI service order.

**Parameters** id: AI service order ID as 96 hexadecimal digits.

**Returns** Order details, or null on HTTP 404.

#### Explorer.mempool {#Explorer.mempool}

```ts
mempool(
  limit?: number
): Promise<{
  txid: Hex48;
  size: number;
  fee_atoms?: U64 | null;
}[]>;
```

Lists pending transactions reported by the explorer.

**Parameters** limit: Optional maximum result count.

**Returns** Transaction IDs, sizes in bytes, and fees in decimal-string atoms when available.

#### Explorer.supply {#Explorer.supply}

```ts
supply(range?: { from?: number; to?: number; }): Promise<SupplyRange[]>;
```

Reads the block-reward schedule over a mining-height range.

**Parameters** range: Optional start and end mining heights.

**Returns** Intervals with their block rewards in decimal-string atoms.

#### Explorer.search {#Explorer.search}

```ts
search(q: string): Promise<SearchHit | null>;
```

Searches the explorer for a block, transaction, address, or AI service order.

**Parameters** q: Block height, ID, or address to resolve.

**Returns** A matching entity and lookup key, or null on HTTP 404.

## Wallet

### WalletStatus {#WalletStatus}

`interface WalletStatus`

Wallet lock, address-generation, and node-connection status.

| Name | Type | Description |
| --- | --- | --- |
| network | string | Network name reported by the wallet. |
| locked | boolean | Whether the wallet is locked. |
| watch_only | boolean | Whether the wallet can observe addresses but cannot sign. |
| idle_lock_secs | number \| null | Automatic lock interval in seconds, or null when disabled. |
| node_height | number \| null | Latest reported node block height, or null when unavailable. |
| node_reachable | boolean | Whether the wallet can reach its node. |
| next_index | number | Next wallet address derivation index. |
| explorer | boolean | Whether explorer access is configured. |

### WalletBalance {#WalletBalance}

`interface WalletBalance`

Wallet balance and per-address coin totals.

| Name | Type | Description |
| --- | --- | --- |
| total | AmountJson | Combined wallet balance. |
| next_index | number | Next wallet address derivation index. |
| addresses | object[] | Per-address balances and coin counts. |
| addresses.index | number | Wallet address derivation index. |
| addresses.address | string | Wallet address in text form. |
| addresses.atoms | U64 | Amount as a decimal string in atoms. |
| addresses.bomx | string | Amount as BOMX text; 1 BOMX = 100 000 000 atoms. |
| addresses.coins | number | Number of coins associated with this address. |

### WalletHistory {#WalletHistory}

`interface WalletHistory`

Wallet transaction history and its availability.

| Name | Type | Description |
| --- | --- | --- |
| available | boolean | Whether transaction history is available. |
| source? | "node" | Source of the returned history. |
| truncated | boolean | Whether the returned history was truncated. |
| txs | object[] | Wallet transaction entries. |
| txs.txid | Hex48 | Transaction ID as 96 lowercase hex digits. |
| txs.height | number \| null | Confirmation block height, or null for an unconfirmed transaction. |
| txs.delta_atoms | string | Signed balance change as a decimal string in atoms. |
| txs.delta_bomx | string | Signed balance change as BOMX text. |

### SendPrepared {#SendPrepared}

```ts
type SendPrepared = PreparedBase & {
  to: string;
  amount: AmountJson;
};
```

A prepared payment and the wallet summary awaiting confirmation.
Includes the preparation ID, signed transaction hex, spent-output hex in signing-input order, txid, fee, change, input total, input count, byte size, and expiry in seconds; amount objects contain decimal atoms and BOMX text.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Wallet preparation ID used to confirm the transaction. |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| tx_hex | string | Signed transaction encoded as hexadecimal text. |
| spent_hex | string[] | Hex-encoded spent outputs in signing-input order. |
| fee | AmountJson | Transaction fee in atoms and BOMX. |
| change | AmountJson | Change returned to the wallet in atoms and BOMX. |
| change_address | string | Address receiving the change. |
| inputs | number | Number of funding inputs. |
| inputs_total | AmountJson | Total value of funding inputs in atoms and BOMX. |
| size | number | Signed transaction size in bytes. |
| expires_in_secs | number | Seconds remaining to confirm the transaction. |
| to | string | Payment recipient address. |
| amount | AmountJson | Payment amount in decimal atoms and BOMX text. |

### CallPrepared {#CallPrepared}

```ts
type CallPrepared = PreparedBase & {
  kind: "call";
  locked: AmountJson;
  refund_address: string | null;
  signers: string[];
  from_index: number | null;
  program: Hex32;
  accounts: {
    id: Hex32;
    writable: boolean;
  }[];
  data_hex: string;
  deposit: {
    account: number;
    amount: AmountJson;
  } | null;
  gas_limit: number;
  gas_price: number;
  simulation: Json;
};
```

A prepared contract call and the wallet summary awaiting confirmation.
Includes the preparation ID, signed transaction hex, spent-output hex in signing-input order, txid, fee, change, input total, input count, byte size, and expiry in seconds; amount objects contain decimal atoms and BOMX text.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Wallet preparation ID used to confirm the transaction. |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| tx_hex | string | Signed transaction encoded as hexadecimal text. |
| spent_hex | string[] | Hex-encoded spent outputs in signing-input order. |
| fee | AmountJson | Transaction fee in atoms and BOMX. |
| change | AmountJson | Change returned to the wallet in atoms and BOMX. |
| change_address | string | Address receiving the change. |
| inputs | number | Number of funding inputs. |
| inputs_total | AmountJson | Total value of funding inputs in atoms and BOMX. |
| size | number | Signed transaction size in bytes. |
| expires_in_secs | number | Seconds remaining to confirm the transaction. |
| kind | "call" | Discriminator selecting the operation or authorization shape. |
| locked | AmountJson | Amount locked by this operation, in decimal atoms and BOMX text. |
| refund_address | string \| null | Address receiving refunds, or null when absent. |
| signers | string[] | Signing addresses reported by the wallet. |
| from_index | number \| null | Selected funding address index, or null when no fixed address was requested. |
| program | Hex32 | Contract program ID as 64 lowercase hex digits. |
| accounts | object[] | Ordered contract account references. |
| accounts.id | Hex32 | Contract account ID as 64 lowercase hex digits. |
| accounts.writable | boolean | Whether the call may modify this account. |
| data_hex | string | Hex-encoded instruction data. |
| deposit | object \| null | Optional transfer into a contract account, or null. |
| deposit.account | number | Zero-based index in the call’s accounts list. |
| deposit.amount | AmountJson | Deposit amount in decimal atoms and BOMX text. |
| gas_limit | number | Maximum gas units permitted for execution. |
| gas_price | number | Price in atoms per gas unit. |
| simulation | Json | Simulation result reported by the wallet. |

### DeployPrepared {#DeployPrepared}

```ts
type DeployPrepared = PreparedBase & {
  kind: "deploy";
  locked: AmountJson;
  refund_address: string | null;
  signers: string[];
  from_index: number | null;
  program_id: Hex32;
  code_bytes: number;
};
```

A prepared contract deployment and the wallet summary awaiting confirmation.
Includes the preparation ID, signed transaction hex, spent-output hex in signing-input order, txid, fee, change, input total, input count, byte size, and expiry in seconds; amount objects contain decimal atoms and BOMX text.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Wallet preparation ID used to confirm the transaction. |
| txid | Hex48 | Transaction ID as 96 hexadecimal digits. |
| tx_hex | string | Signed transaction encoded as hexadecimal text. |
| spent_hex | string[] | Hex-encoded spent outputs in signing-input order. |
| fee | AmountJson | Transaction fee in atoms and BOMX. |
| change | AmountJson | Change returned to the wallet in atoms and BOMX. |
| change_address | string | Address receiving the change. |
| inputs | number | Number of funding inputs. |
| inputs_total | AmountJson | Total value of funding inputs in atoms and BOMX. |
| size | number | Signed transaction size in bytes. |
| expires_in_secs | number | Seconds remaining to confirm the transaction. |
| kind | "deploy" | Discriminator selecting the operation or authorization shape. |
| locked | AmountJson | Amount locked by this operation, in decimal atoms and BOMX text. |
| refund_address | string \| null | Address receiving refunds, or null when absent. |
| signers | string[] | Signing addresses reported by the wallet. |
| from_index | number \| null | Selected funding address index, or null when no fixed address was requested. |
| program_id | Hex32 | Derived program ID as 64 lowercase hex digits. |
| code_bytes | number | Wasm code length in bytes. |

### AuthorizeRequest {#AuthorizeRequest}

```ts
type AuthorizeRequest = {
  kind: "receipt";
  seq: number;
  cumulative: bigint;
} | {
  kind: "batch";
  seq: number;
  cumulative: bigint;
  price: bigint;
  deliver_by: number;
  input: Hex48;
} | {
  kind: "close";
  cumulative: bigint;
} | {
  kind: "start";
  role: "customer" | "provider";
} | {
  kind: "dispute";
  seq: number;
};
```

An AI service order authorization request using bigint atoms for amounts.
The `batch` kind requests a preauthorization; `seq` is the sequence number and `deliver_by` is a block height.

| Name | Type | Description |
| --- | --- | --- |
| kind | "receipt" \| "batch" \| "close" \| "start" \| "dispute" | Discriminator selecting the operation or authorization shape. |
| seq | number | AI service order sequence number. |
| cumulative | bigint | Cumulative authorized amount in bigint atoms. |
| price | bigint | Price authorized for this micro-batch in bigint atoms. |
| deliver_by | number | Last delivery block height. |
| input | Hex48 | Input commitment as 96 lowercase hex digits. |
| role | "customer" \| "provider" | Whether the signer acts as customer or provider. |

### AuthPreview {#AuthPreview}

`interface AuthPreview`

The wallet preview of an AI service order authorization, with decimal-string amounts in atoms.

| Name | Type | Description |
| --- | --- | --- |
| order | Hex48 | AI service order ID. |
| kind | AuthKind | Discriminator selecting the operation or authorization shape. |
| role | "customer" \| "provider" | Whether the signer acts as customer or provider. |
| signer | Hex32 | Signing address as 64 lowercase hex digits. |
| counterparty | Hex32 | Other party’s address as 64 lowercase hex digits. |
| seq | number \| null | AI service order sequence number, or null when unused. |
| cumulative | U64 \| null | Cumulative authorized amount in decimal atoms, or null when unused. |
| delta | U64 \| null | Increase over the previously settled or authorized amount, in decimal atoms. |
| price | U64 \| null | Preauthorized price in decimal atoms, or null when unused. |
| deliver_by | number \| null | Last delivery block height, or null when unused. |
| input | Hex48 \| null | Input commitment as 96 lowercase hex digits, or null when unused. |
| budget | U64 | AI service order budget in decimal atoms. |
| settled | U64 | Amount already settled in decimal atoms. |

### Pairing {#Pairing}

`interface Pairing`

A customer application pairing with a wallet address, gateway, allowance, and expiry.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Pairing identifier. |
| address | string | Wallet address in text form. |
| index | number | Wallet address derivation index. |
| gateway | string | Gateway associated with the pairing. |
| cap | U64 | Pairing spending limit in decimal atoms. |
| spent | U64 | Amount spent against the pairing limit in decimal atoms. |
| expires_in_secs | number | Remaining lifetime in seconds. |
| orders | number | Number of AI service orders associated with the pairing. |

### PendingBridgeRequest {#PendingBridgeRequest}

`interface PendingBridgeRequest`

A customer application request awaiting wallet approval.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Pending request identifier. |
| pairing | Pairing | Pairing that issued this request. |
| request | Json | Customer application request awaiting approval. |
| cost | U64 | Requested cost in decimal atoms. |
| allowance_left | U64 | Remaining pairing allowance in decimal atoms. |
| age_secs | number | Age of the pending request in seconds. |

### FlowOptions {#FlowOptions}

`interface FlowOptions<S>`

Options for checking and reviewing a prepared wallet transaction.

| Name | Type | Description |
| --- | --- | --- |
| maxFee? | bigint | Maximum accepted transaction fee in bigint atoms. |
| review? | (summary: S) => boolean \| Promise\<boolean> | Called after checks pass and before confirmation; return false to reject, or throw/reject to propagate an error. |

### TxResult {#TxResult}

`interface TxResult<P>`

A confirmed transaction together with its independent checks and wallet preparation.

| Name | Type | Description |
| --- | --- | --- |
| txid | Hex48 | Transaction ID as 96 lowercase hex digits. |
| checked | Checked | Independently checked transaction and amounts. |
| prepared | P | Wallet preparation retained for inspection. |

### AuthorizeResult {#AuthorizeResult}

`interface AuthorizeResult`

An authorization file, wallet preview, and message digest for separate signature verification.

| Name | Type | Description |
| --- | --- | --- |
| file | AuthFile | Parsed authorization file. |
| text | string | Original authorization-file text. |
| preview | AuthPreview | Wallet preview checked against the request. |
| message | Uint8Array | Digest of the signed message for separate ML-DSA signature verification. |

### WalletOptions {#WalletOptions}

`interface WalletOptions`

Connection settings for the wallet API.

| Name | Type | Description |
| --- | --- | --- |
| url | string | Wallet API base URL, such as http://127.0.0.1:8091. |
| token | string | Session token from the wallet startup URL’s token fragment. |
| fetch? | Fetch | Optional fetch implementation; defaults to global fetch. |

### Wallet {#Wallet}

```ts
class Wallet
```

A wallet API client that checks high-level transaction and authorization requests before confirmation.
Private keys remain in the wallet; transaction checks and authorization checks do not perform cryptographic signature verification.

**Example**

```ts
import { Wallet } from "@bombyx/sdk";
const wallet = Wallet.fromUrl("http://127.0.0.1:8091/#token=YOUR_SESSION_TOKEN");
const balance = await wallet.balance();
console.log(balance.total.bomx);
```

**Throws** (methods except network, send, authorizePrepare, authorize, callContract, deploy, pair, fromUrl)\
HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

**Throws** (send, callContract, deploy)\
BombyxError for invalid values, mismatched transaction or summary fields, an exceeded fee cap, or a rejected review; errors from the review callback; HttpError or fetch errors if a wallet API request fails.

#### Wallet.constructor {#Wallet.constructor}

```ts
constructor(o: WalletOptions);
```

Creates a wallet API client without making a request.

**Parameters** o: Wallet API URL, session token, and optional fetch implementation.

#### Wallet.status {#Wallet.status}

```ts
status(): Promise<WalletStatus>;
```

Reads wallet and node-connection status.

**Returns** The reported wallet status.

#### Wallet.unlock {#Wallet.unlock}

```ts
unlock(password: string): Promise<{ locked: false; }>;
```

Unlocks the wallet with its password.

**Parameters** password: Wallet password.

**Returns** The unlocked state reported by the wallet API.

#### Wallet.lock {#Wallet.lock}

```ts
lock(): Promise<{ locked: true; }>;
```

Locks the wallet.

**Returns** The locked state reported by the wallet API.

#### Wallet.balance {#Wallet.balance}

```ts
balance(): Promise<WalletBalance>;
```

Reads the wallet balance and per-address totals.

**Returns** Balances in decimal atoms and BOMX text.

#### Wallet.addresses {#Wallet.addresses}

```ts
addresses(): Promise<{ addresses: { index: number; address: string; }[]; }>;
```

Lists wallet addresses.

**Returns** Addresses and their wallet derivation indices.

#### Wallet.newAddress {#Wallet.newAddress}

```ts
newAddress(): Promise<{ index: number; address: string; }>;
```

Creates the next wallet address.

**Returns** The new address and its derivation index.

#### Wallet.history {#Wallet.history}

```ts
history(): Promise<WalletHistory>;
```

Reads wallet transaction history.

**Returns** History entries, availability, and truncation status.

#### Wallet.network {#Wallet.network}

```ts
network(): Promise<{ name: string; network: Network; }>;
```

Reads the wallet network and resolves its SDK network configuration.

**Returns** The network name and matching network configuration.

**Throws** BombyxError if the reported network name is unsupported; HttpError or fetch errors if the request fails.

#### Wallet.sendPrepare {#Wallet.sendPrepare}

```ts
sendPrepare(
  body: {
    to: string;
    amount: string;
    fee_atoms?: U64;
  }
): Promise<SendPrepared>;
```

Prepares a payment without independently checking its summary.

**Parameters** body: Recipient `to`, `amount` as BOMX text, and optional `fee_atoms` as decimal atoms; use `send` for checked confirmation.

**Returns** The prepared signed transaction and payment summary.

#### Wallet.sendConfirm {#Wallet.sendConfirm}

```ts
sendConfirm(id: string): Promise<{ txid: Hex48; }>;
```

Confirms a prepared payment without independently checking it.

**Parameters** id: Preparation ID returned by the corresponding prepare method.

**Returns** The transaction ID reported by the wallet API.

#### Wallet.send {#Wallet.send}

```ts
send(
  intent: {
    to: string;
    amount: bigint;
    fee?: bigint;
  },
  opts?: FlowOptions<SendPrepared>
): Promise<TxResult<SendPrepared>>;
```

Prepares, checks, reviews, and confirms a payment.

**Parameters** intent: Recipient `to` as a network address or hex address, positive `amount` in bigint atoms, and optional exact `fee` in bigint atoms.\
opts: Optional maximum fee in bigint atoms and review callback; returning false rejects confirmation.

**Returns** The confirmed txid, checked amounts, and prepared payment.

#### Wallet.orders {#Wallet.orders}

```ts
orders(): Promise<{ height: number; orders: Json[]; }>;
```

Lists the wallet’s AI service orders.

**Returns** The current block height and order records.

#### Wallet.authorizePrepare {#Wallet.authorizePrepare}

```ts
authorizePrepare(
  order: Hex48,
  r: AuthorizeRequest
): Promise<{
  id: string;
  preview: AuthPreview;
  expires_in_secs: number;
}>;
```

Prepares an AI service order authorization without checking the returned preview.

**Parameters** order: AI service order ID as 96 lowercase hex digits.\
r: Authorization kind and fields; bigint amounts are serialized as decimal atoms.

**Returns** The preparation ID, authorization preview, and expiry in seconds.

**Throws** BombyxError if sequence or delivery height is not a nonnegative safe integer; HttpError or fetch errors if the request fails.

#### Wallet.authorizeConfirm {#Wallet.authorizeConfirm}

```ts
authorizeConfirm(
  order: Hex48,
  id: string
): Promise<{
  auth: string;
  preview: AuthPreview;
}>;
```

Confirms a prepared AI service order authorization without independently checking it.

**Parameters** order: AI service order ID.\
id: Authorization preparation ID.

**Returns** Authorization-file text and the wallet’s confirmation preview.

#### Wallet.authorize {#Wallet.authorize}

```ts
authorize(
  order: Hex48,
  r: AuthorizeRequest,
  opts?: Omit<FlowOptions<AuthPreview>, "maxFee">
): Promise<AuthorizeResult>;
```

Prepares, checks, reviews, and confirms an AI service order authorization.
Checks the requested fields and signer policy, and returns the message digest without verifying the signature.

**Parameters** order: AI service order ID as 96 lowercase hex digits.\
r: Requested receipt, preauthorization, close, start-close, or dispute fields; amounts are bigint atoms.\
opts: Optional review callback; returning false rejects confirmation.

**Returns** The parsed authorization, original file text, checked preview, and message digest.

**Throws** BombyxError for malformed values or authorization files, preview or signer mismatches, or a rejected review; errors from the review callback; HttpError or fetch errors if a wallet API request fails.

#### Wallet.callPrepare {#Wallet.callPrepare}

```ts
callPrepare(body: { [k: string]: Json; }): Promise<CallPrepared>;
```

Prepares a contract call without independently checking its summary.

**Parameters** body: Wallet API call fields: program, ordered accounts, data_hex, optional deposit, gas_limit, gas_price, fee_atoms, and from_index; deposit amount and fee_atoms are decimal atoms.

**Returns** The prepared transaction, simulation, and call summary.

#### Wallet.callConfirm {#Wallet.callConfirm}

```ts
callConfirm(id: string): Promise<{ txid: Hex48; }>;
```

Confirms a prepared contract call without independently checking it.

**Parameters** id: Preparation ID returned by the corresponding prepare method.

**Returns** The transaction ID reported by the wallet API.

#### Wallet.deployPrepare {#Wallet.deployPrepare}

```ts
deployPrepare(
  body: {
    code_hex: string;
    fee_atoms?: U64;
    from_index?: number;
  }
): Promise<DeployPrepared>;
```

Prepares a contract deployment without independently checking its summary.

**Parameters** body: Wasm code_hex, optional fee_atoms in decimal atoms, and optional from_index selecting the funding address.

**Returns** The prepared transaction and deployment summary.

#### Wallet.deployConfirm {#Wallet.deployConfirm}

```ts
deployConfirm(id: string): Promise<{ txid: Hex48; }>;
```

Confirms a prepared contract deployment without independently checking it.

**Parameters** id: Preparation ID returned by the corresponding prepare method.

**Returns** The transaction ID reported by the wallet API.

#### Wallet.callContract {#Wallet.callContract}

```ts
callContract(
  intent: Omit<CallIntent, "maxFee"> & {
    fee?: bigint;
    fromIndex?: number;
  },
  opts?: FlowOptions<CallPrepared>
): Promise<TxResult<CallPrepared>>;
```

Prepares, checks, reviews, and confirms a contract call.

**Parameters** intent: Program, ordered accounts, instruction hex, and optional deposit, gas settings, exact fee, and fromIndex; amounts are bigint atoms and gas_price is atoms per gas unit. A fromIndex restricts funding and change to that wallet address.\
opts: Optional maximum fee in bigint atoms and review callback; returning false rejects confirmation.

**Returns** The confirmed txid, checked amounts, and prepared call.

#### Wallet.deploy {#Wallet.deploy}

```ts
deploy(
  codeHex: string,
  opts?: FlowOptions<DeployPrepared> & {
    fee?: bigint;
    fromIndex?: number;
  }
): Promise<TxResult<DeployPrepared>>;
```

Prepares, checks, reviews, and confirms a Wasm contract deployment.

**Parameters** codeHex: Wasm program bytes encoded as hex; normalized to lowercase.\
opts: Optional exact fee and maximum fee in bigint atoms, review callback, and fromIndex restricting funding and change to one wallet address.

**Returns** The confirmed txid, checked amounts, and prepared deployment.

#### Wallet.pair {#Wallet.pair}

```ts
pair(
  o: {
    gateway: string;
    index: number;
    cap: bigint;
    ttl_secs?: number;
  }
): Promise<{
  token: string;
  pairing: Pairing;
}>;
```

Pairs a customer application with a wallet address and gateway.

**Parameters** o: Gateway URL, wallet address index, bigint allowance cap in atoms, and optional ttl_secs lifetime in seconds.

**Returns** The application token and pairing record.

**Throws** BombyxError if cap is outside the unsigned 64-bit range; HttpError or fetch errors if the request fails.

#### Wallet.pairings {#Wallet.pairings}

```ts
pairings(): Promise<{ pairings: Pairing[]; }>;
```

Lists active customer application pairings.

**Returns** Pairing records with allowances and expiry.

#### Wallet.unpair {#Wallet.unpair}

```ts
unpair(id: string): Promise<{ unpaired: string; }>;
```

Revokes a customer application pairing.

**Parameters** id: Pairing ID to revoke.

**Returns** The revoked pairing ID.

#### Wallet.pending {#Wallet.pending}

```ts
pending(): Promise<{ pending: PendingBridgeRequest[]; }>;
```

Lists customer application requests awaiting approval.

**Returns** Pending requests with costs and remaining allowances.

#### Wallet.approve {#Wallet.approve}

```ts
approve(
  id: string,
  approve: boolean
): Promise<{
  id: string;
  result: "approved" | "rejected" | "failed";
  error?: string;
}>;
```

Approves or rejects a pending customer application request.

**Parameters** id: Pending request ID.\
approve: True to approve the request; false to reject it.

**Returns** The request ID and outcome; a failed outcome may include an error message.

#### Wallet.fromUrl {#Wallet.fromUrl}

```ts
static fromUrl(url: string, fetch?: Fetch): Wallet;
```

Creates a wallet API client from a startup URL containing a session token.

**Parameters** url: Startup URL with a `#token=` fragment; only its origin is used as the API base.\
fetch: Optional fetch implementation; defaults to global fetch.

**Returns** The configured wallet client.

**Throws** TypeError for an invalid URL; BombyxError if the token is missing.

## AI batch client

### FileObject {#FileObject}

`interface FileObject`

Metadata for an uploaded or generated JSONL file.

| Name | Type | Description |
| --- | --- | --- |
| id | string | File identifier. |
| object | "file" | OpenAI-compatible object discriminator. |
| bytes | number | File size in bytes. |
| created_at | number | Creation time as Unix seconds. |
| filename | string | Filename reported by the service. |
| purpose | string | Intended file use, such as batch. |
| status? | string | Current lifecycle status. |
| [k: string] | unknown | Additional file attributes returned by the service. |

### ModelObject {#ModelObject}

`interface ModelObject`

An available AI model and its BOMX service metadata.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Model identifier. |
| object | "model" | OpenAI-compatible object discriminator. |
| created | number | Creation time as Unix seconds. |
| owned_by | string | Model owner reported by the service. |
| bombyx | Json | BOMX-specific model and service metadata. |

### Quote {#Quote}

`interface Quote`

An estimated batch price, with max_price expressed as decimal atoms.

| Name | Type | Description |
| --- | --- | --- |
| object | "quote" | OpenAI-compatible object discriminator. |
| model | string | AI model identifier. |
| manifest | string | Model manifest identifier. |
| lines | number | Number of JSONL request lines. |
| micro_batches | number | Number of micro-batches in the quote. |
| input_tokens | number | Number of input tokens. |
| max_output_tokens | number | Maximum requested output-token count. |
| max_price | U64 | Maximum price in decimal atoms. |
| unit | "atom" | Amount unit; atom denotes the smallest BOMX unit. |

### BatchStatus {#BatchStatus}

```ts
type BatchStatus = "validating" | "in_progress" | "finalizing" | "completed" | "failed" | "expired" | "cancelling" | "cancelled";
```

An OpenAI-compatible batch lifecycle status.

### Batch {#Batch}

`interface Batch`

An OpenAI-compatible batch record with AI service order and metering details.
Timestamps are Unix seconds; amount fields are decimal strings in atoms, with 1 BOMX = 100 000 000 atoms.

| Name | Type | Description |
| --- | --- | --- |
| id | string | Batch identifier. |
| object | "batch" | OpenAI-compatible object discriminator. |
| endpoint | string | API endpoint used for batch requests. |
| errors | object \| null | Batch-level errors, or null when absent. |
| errors.data | object[] | Service errors associated with this batch. |
| errors.data.code | string | Service error code. |
| errors.data.message? | string | Human-readable service error description. |
| input_file_id | string | Uploaded input JSONL file ID. |
| completion_window | string | Requested batch completion window. |
| status | BatchStatus | Current lifecycle status. |
| output_file_id | string \| null | Output JSONL file ID, or null when unavailable. |
| error_file_id | string \| null | Error JSONL file ID, or null when unavailable. |
| created_at | number | Creation time as Unix seconds. |
| in_progress_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| expires_at | number | Batch expiry time as Unix seconds. |
| finalizing_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| completed_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| failed_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| expired_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| cancelling_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| cancelled_at | number \| null | Time this state began as Unix seconds, or null before it is reached. |
| request_counts | object | Total, completed, and failed request counts. |
| request_counts.total | number | Total request count. |
| request_counts.completed | number | Number of completed requests. |
| request_counts.failed | number | Number of failed requests. |
| metadata | object \| null | Caller-supplied metadata returned by the service. |
| metadata.[k: string] | Json | Values keyed by caller-defined metadata names. |
| bombyx | object | AI service order progress, pricing, and metering details. |
| bombyx.phase | string | AI service order processing phase. |
| bombyx.order | string \| null | AI service order ID, or null before one is assigned. |
| bombyx.model | string | AI model identifier. |
| bombyx.manifest | string | Model manifest identifier. |
| bombyx.max_price | U64 | Maximum price in decimal atoms. |
| bombyx.quote | U64 | Quoted amount in decimal atoms. |
| bombyx.metered | U64 | Measured usage cost in decimal atoms. |
| bombyx.micro_batches | object[] | Per-micro-batch line ranges, sequence numbers, and amounts. |
| bombyx.micro_batches.lines | [ number, number ] | Input line range as [start, exclusive end]. |
| bombyx.micro_batches.seq | number \| null | AI service order sequence number, or null before authorization. |
| bombyx.micro_batches.quote | U64 | Quoted amount in decimal atoms. |
| bombyx.micro_batches.metered | U64 \| null | Measured cost in decimal atoms, or null before metering. |
| bombyx.last_error | string \| null | Latest service error message, or null. |

### BatchReview {#BatchReview}

`interface BatchReview`

A preview of the micro-batch awaiting customer acceptance.
Amounts are decimal strings in atoms; deliver_by is a block height.

| Name | Type | Description |
| --- | --- | --- |
| object | "batch.review" | OpenAI-compatible object discriminator. |
| batch_id | string | Batch identifier. |
| order | string | AI service order ID. |
| seq | number | AI service order sequence number. |
| micro_batch | number | Index of the micro-batch under review. |
| lines | object | Input line range for the reviewed micro-batch. |
| lines.start | number | First line in the reviewed input range. |
| lines.end | number | Exclusive end of the reviewed input range. |
| request_counts | object | Total, completed, and failed request counts. |
| request_counts.total | number | Total request count. |
| request_counts.completed | number | Number of completed requests. |
| request_counts.failed | number | Number of failed requests. |
| input_tokens | number | Number of input tokens. |
| output_tokens | number | Number of output tokens. |
| metered | U64 | Measured usage cost in decimal atoms. |
| authorized_price | U64 | Preauthorized price for this micro-batch in decimal atoms. |
| receipt_cumulative | U64 | Cumulative amount to be signed in the receipt, in decimal atoms. |
| deliver_by | number | Last delivery block height. |
| unit | "atom" | Amount unit; atom denotes the smallest BOMX unit. |

### BillingOpenOrder {#BillingOpenOrder}

`interface BillingOpenOrder`

Amounts committed and available for refund in an open AI service order, in decimal atoms.

| Name | Type | Description |
| --- | --- | --- |
| order | string | AI service order ID. |
| open | true | Whether the AI service order remains open. |
| retired | boolean | Whether the service has stopped assigning new work to this order. |
| budget | U64 | AI service order budget in decimal atoms. |
| settled | U64 | Amount already settled in decimal atoms. |
| authorized_unsettled | U64 | Authorized amount that may still settle, in decimal atoms. |
| refundable | U64 | Budget not committed to settlement, in decimal atoms. |
| disputing | boolean | Whether this order is involved in a dispute. |

### BillingClosedOrder {#BillingClosedOrder}

`interface BillingClosedOrder`

An AI service order’s closing amounts and transaction details, when available from the explorer.
Amounts are decimal strings in atoms.

| Name | Type | Description |
| --- | --- | --- |
| order | string | AI service order ID. |
| open | false | Whether the AI service order remains open. |
| budget? | U64 | AI service order budget in decimal atoms. |
| settled? | U64 | Amount already settled in decimal atoms. |
| refunded? | U64 | Budget returned to the customer in decimal atoms. |
| penalty_received? | U64 | Cumulative bond penalty paid to the customer in decimal atoms. |
| closed_height? | number | Block height of the closing transaction. |
| closing_txid? | string \| null | Closing transaction ID, or null if unavailable. |
| history_error? | string | Reason closing-history details could not be obtained. |

### Billing {#Billing}

`interface Billing`

Customer wallet, open-order, and batch billing totals in decimal atoms.

| Name | Type | Description |
| --- | --- | --- |
| object | "billing" | OpenAI-compatible object discriminator. |
| unit | "atom" | Amount unit; atom denotes the smallest BOMX unit. |
| wallet | U64 | Spendable customer wallet balance in decimal atoms. |
| settled | U64 | Amount already settled in decimal atoms. |
| authorized_unsettled | U64 | Authorized amount that may still settle, in decimal atoms. |
| refundable | U64 | Budget not committed to settlement, in decimal atoms. |
| orders | (BillingOpenOrder \| BillingClosedOrder)[] | Open and closed AI service order billing records. |
| batches | object[] | Per-batch billing records. |
| batches.batch | string | Batch identifier. |
| batches.status | BatchStatus | Current lifecycle status. |
| batches.quote | U64 | Quoted amount in decimal atoms. |
| batches.metered | U64 | Measured usage cost in decimal atoms. |

### List {#List}

`interface List<T>`

An OpenAI-compatible list response with optional pagination cursors.

| Name | Type | Description |
| --- | --- | --- |
| object | "list" | OpenAI-compatible object discriminator. |
| data | T[] | Items in this response page. |
| has_more? | boolean | Whether more entries are available. |
| first_id? | string \| null | First item ID in this page, or null for an empty page. |
| last_id? | string \| null | Last item ID in this page, or null for an empty page. |

### BATCH_FINAL {#BATCH_FINAL}

```ts
const BATCH_FINAL: readonly BatchStatus[] =
  ["completed", "failed", "expired", "cancelled"];
```

Batch statuses that stop waitBatch polling.

### BatchClient {#BatchClient}

```ts
class BatchClient
```

A client for the OpenAI-compatible batch API backed by AI service orders.

**Example**

```ts
import { BatchClient } from "@bombyx/sdk";
const client = new BatchClient({ url: "http://127.0.0.1:8090", apiKey: "YOUR_API_KEY" });
const models = await client.models();
console.log(models.data.map(model => model.id));
```

**Throws** (methods except fileContent, createBatch, acceptBatch, disputeBatch, waitBatch, results)\
HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.constructor {#BatchClient.constructor}

```ts
constructor(o: { url: string; apiKey: string; fetch?: Fetch; });
```

Creates a batch API client without making a request.

**Parameters** o: API base URL, bearer apiKey, and optional fetch implementation.

#### BatchClient.models {#BatchClient.models}

```ts
models(): Promise<List<ModelObject>>;
```

Lists available AI models.

**Returns** The model list.

#### BatchClient.model {#BatchClient.model}

```ts
model(id: string): Promise<ModelObject>;
```

Reads metadata for one AI model.

**Parameters** id: Model identifier.

**Returns** The model metadata.

#### BatchClient.uploadFile {#BatchClient.uploadFile}

```ts
uploadFile(content: string | Uint8Array, filename?: string): Promise<FileObject>;
```

Uploads JSONL request data with purpose batch.

**Parameters** content: UTF-8 JSONL text or raw JSONL bytes; not validated locally.\
filename: Uploaded filename; defaults to batch.jsonl.

**Returns** Metadata for the uploaded file.

#### BatchClient.files {#BatchClient.files}

```ts
files(): Promise<List<FileObject>>;
```

Lists uploaded and generated files.

**Returns** The file metadata list.

#### BatchClient.file {#BatchClient.file}

```ts
file(id: string): Promise<FileObject>;
```

Reads metadata for one file.

**Parameters** id: File identifier.

**Returns** The file metadata.

#### BatchClient.fileContent {#BatchClient.fileContent}

```ts
fileContent(id: string): Promise<Uint8Array>;
```

Downloads a file’s raw content.

**Parameters** id: File identifier.

**Returns** The downloaded bytes.

**Throws** HttpError for a non-2xx response; fetch or body-reading errors if the download fails.

#### BatchClient.quote {#BatchClient.quote}

```ts
quote(inputFileId: string): Promise<Quote>;
```

Requests a price estimate for an uploaded batch input file.

**Parameters** inputFileId: Identifier of an uploaded JSONL input file.

**Returns** The estimated price in decimal atoms and request/token counts.

#### BatchClient.createBatch {#BatchClient.createBatch}

```ts
createBatch(
  o: {
    inputFileId: string;
    metadata?: {
      [k: string]: Json;
    };
    maxPrice?: bigint;
    idempotencyKey?: string;
    endpoint?: string;
  }
): Promise<Batch>;
```

Creates a chat-completions batch with a 24-hour completion window.
A supplied maxPrice replaces metadata.max_price with BOMX text; the service enforces the effective spending cap.

**Parameters** o: Uploaded inputFileId, optional metadata, optional maxPrice in bigint atoms, and optional idempotencyKey sent unchanged in the Idempotency-Key header. Reuse the key for retries of the same request.

**Returns** The created batch record.

**Throws** BombyxError if maxPrice is outside the amount range; HttpError for API errors (including conflicting idempotency keys) or invalid JSON; fetch errors if the request fails.

#### BatchClient.batches {#BatchClient.batches}

```ts
batches(o?: { limit?: number; after?: string; }): Promise<List<Batch>>;
```

Lists batches with optional pagination.

**Parameters** o: Optional limit and after cursor identifying the last batch on the previous page.

**Returns** The batch list and any pagination metadata.

#### BatchClient.batch {#BatchClient.batch}

```ts
batch(id: string): Promise<Batch>;
```

Reads the current state of a batch.

**Parameters** id: Batch identifier.

**Returns** The batch record.

#### BatchClient.cancelBatch {#BatchClient.cancelBatch}

```ts
cancelBatch(id: string): Promise<Batch>;
```

Requests cancellation of a batch.

**Parameters** id: Batch identifier.

**Returns** The batch state returned by the service; cancellation need not be complete.

#### BatchClient.review {#BatchClient.review}

```ts
review(id: string): Promise<BatchReview>;
```

Reads the micro-batch preview awaiting customer acceptance.

**Parameters** id: Batch identifier in the review phase with manual acceptance enabled.

**Returns** The acceptance preview with decimal-atom amounts.

#### BatchClient.acceptBatch {#BatchClient.acceptBatch}

```ts
acceptBatch(
  id: string,
  seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">
): Promise<Batch>;
```

Accepts the micro-batch preview checked by the customer.
Requires manual acceptance; the service checks that the preview still matches.

**Parameters** id: Batch identifier.\
seen: Reviewed order ID, sequence number, cumulative receipt amount, and metered amount from review(); amounts are decimal atoms.

**Returns** The updated batch record.

**Throws** HttpError if the preview has changed (409), the service rejects the request, or the response is invalid JSON; fetch errors if the request fails.

#### BatchClient.disputeBatch {#BatchClient.disputeBatch}

```ts
disputeBatch(
  id: string,
  seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">
): Promise<Batch>;
```

Refuses the micro-batch preview checked by the customer.
Requires manual acceptance; the service checks that the preview still matches.

**Parameters** id: Batch identifier.\
seen: Reviewed order ID, sequence number, cumulative receipt amount, and metered amount from review(); amounts are decimal atoms.

**Returns** The updated batch record.

**Throws** HttpError if the preview has changed (409), the service rejects the request, or the response is invalid JSON; fetch errors if the request fails.

#### BatchClient.billing {#BatchClient.billing}

```ts
billing(): Promise<Billing>;
```

Reads customer wallet, order, and batch billing totals.

**Returns** Billing amounts as decimal strings in atoms.

#### BatchClient.waitBatch {#BatchClient.waitBatch}

```ts
waitBatch(
  id: string,
  o?: {
    intervalMs?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    until?: (b: Batch) => boolean;
  }
): Promise<Batch>;
```

Polls a batch until it reaches a terminal status or satisfies a predicate.
Abort and timeout checks occur after each unsuccessful status check; they do not cancel an active request or sleep.

**Parameters** id: Batch identifier.\
o: Optional intervalMs (default 2000 milliseconds), timeoutMs (no timeout by default), abort signal, and until predicate evaluated for nonterminal batches.

**Returns** The first batch record with a terminal status or a true until result, even if it arrives after the timeout.

**Throws** The abort reason (or Error) when aborted, Error after the timeout, callback errors from until, or HttpError/fetch errors from polling.

#### BatchClient.results {#BatchClient.results}

```ts
results(b: Batch): Promise<{ output: string | null; errors: string | null; }>;
```

Downloads a batch’s output and error JSONL as UTF-8 text.

**Parameters** b: Batch record containing output_file_id and error_file_id.

**Returns** Output and error text, with null for each absent file.

**Throws** HttpError for a non-2xx download response; fetch or body-reading errors if a download fails.

### EXTRACT_ARTICLE_ENDPOINT {#EXTRACT_ARTICLE_ENDPOINT}

```ts
const EXTRACT_ARTICLE_ENDPOINT: string = "/v1/bombyx/tools/extract-article";
```

Batch endpoint of extract-article tool lines.

### Article {#Article}

`interface Article`

Article fields returned by the extract-article tool.

| Name | Type | Description |
| --- | --- | --- |
| author | string \| null | Author name, or null when none was found. |
| date | string \| null | Publication date as YYYY-MM-DD, or null when none was found. |
| text | string | Main text; empty when the page has no article body. |
| title | string \| null | Headline, or null when none was found. |

### ArticleResult {#ArticleResult}

`interface ArticleResult`

Successful extract-article result body.

| Name | Type | Description |
| --- | --- | --- |
| confidence | number | Confidence that all four fields are right, 0..=1000. |
| escalated | boolean | Whether the line went to the fallback model. |
| fallback_content? | string | Raw fallback model answer, present only when escalated. |
| output | Article | Extracted article. |
| tool | "extract-article" | Tool name, always extract-article. |

### extractArticleLine {#extractArticleLine}

```ts
function extractArticleLine(
  o: {
    customId: string;
    model: string;
    html: string;
    url?: string;
    escalate?: boolean;
  }
): string;
```

Builds one JSONL input line for the extract-article tool, without the trailing newline.

**Parameters** o: Line custom ID, tool model name, page HTML, optional page URL used as a feature only, and optional escalate flag (the service defaults it to true) that allows the fallback model for low-confidence lines.

**Returns** The line as compact JSON text.

**Throws** BombyxError if customId, model or html is empty, or url is empty or longer than 2048 characters.

**Example**

```ts
const input = pages.map((p, i) => extractArticleLine({ customId: `p${i}`, model: "webx-1", html: p.html, url: p.url })).join("\n") + "\n";
const file = await client.uploadFile(input);
await client.createBatch({ inputFileId: file.id, endpoint: EXTRACT_ARTICLE_ENDPOINT });
```

## Signing

### recoveryWords {#recoveryWords}

```ts
function recoveryWords(entropy?: Uint8Array<ArrayBufferLike>): string;
```

Import from `@bombyx/sdk/signing`

Creates a 24-word English BIP39 recovery phrase.

**Parameters** entropy: Exactly 32 bytes of entropy. Defaults to random bytes from Web Crypto.

**Returns** The recovery words separated by spaces.

**Throws** BombyxError if the entropy is not 32 bytes long.

### isRecoveryWord {#isRecoveryWord}

```ts
const isRecoveryWord: (word: string) => boolean;
```

Import from `@bombyx/sdk/signing`

Reports whether a word belongs to the English BIP39 list used for recovery phrases.

**Parameters** word: Lowercase word without surrounding whitespace.

**Returns** Whether the list contains the exact word.

### recover {#recover}

```ts
function recover(
  words: string,
  passphrase?: string
): Promise<{
  entropy: Uint8Array;
  seed: Uint8Array;
}>;
```

Import from `@bombyx/sdk/signing`

Validates a recovery phrase and derives its wallet seed.

**Parameters** words: A 24-word English BIP39 phrase. Case and whitespace are normalized.\
passphrase: BIP39 passphrase, empty by default.

**Returns** The original 32 bytes of entropy and the 64-byte seed for `deriveSigner`.

**Throws** If the word count, vocabulary, or checksum is invalid.

### messageDigest {#messageDigest}

```ts
function messageDigest(network: string, origin: string, message: string): Uint8Array;
```

Import from `@bombyx/sdk/signing`

Binds a message to a chain and web origin for signing.

**Parameters** network: Full chain name, including any suffix.\
origin: Canonical HTTP or HTTPS origin without a trailing slash.\
message: Message text occupying 1 to 4096 UTF-8 bytes.

**Returns** The 48-byte message digest.

**Throws** If the origin is invalid or the message fails the UTF-8 or length check.

### deriveSigner {#deriveSigner}

```ts
function deriveSigner(
  seed: Uint8Array,
  net: Network,
  account?: number,
  index?: number
): {
  policy: string;
  owner: string;
  address: string;
  close(): void;
  signMessage(network: string, origin: string, text: string): {
    policy: string;
    signature: string;
  };
  signPayment(network: string, prepared: Prepared, intent: PaymentIntent & {
    maxFee: bigint;
  }): Prepared;
  signCall(network: string, prepared: Prepared, intent: CallIntent & {
    maxFee: bigint;
  }): Prepared;
};
```

Import from `@bombyx/sdk/signing`

Derives an ML-DSA-65 signer for one wallet address.

**Parameters** seed: The 64-byte seed returned by `recover`.\
net: Address network class.\
account: Unsigned 32-bit account number, defaulting to zero.\
index: Unsigned 32-bit address index within the account, defaulting to zero.

**Returns** A signer for messages, payments, and contract calls. Call `close()` to erase its secret key.

**Throws** If the seed length, network, account, or index is invalid.

| Name | Type | Description |
| --- | --- | --- |
| policy | string | Single-key spending policy as lowercase hexadecimal text. |
| owner | string | Raw address as 64 lowercase hexadecimal digits. |
| address | string | Bech32m address for the selected network. |
| close | () => void | Erases the secret key and disables further signing. |
| signMessage | (network: string, origin: string, text: string) => { policy: string; signature: string; } | Signs a message bound to the full chain name and web origin. |
| signMessage.policy | string | Signer's single-key spending policy as hexadecimal text. |
| signMessage.signature | string | ML-DSA-65 signature as hexadecimal text. |
| signPayment | (network: string, prepared: Prepared, intent: PaymentIntent & { maxFee: bigint; }) => Prepared | Checks the payment intent, change address, and fee limit before signing the funding inputs. |
| signCall | (network: string, prepared: Prepared, intent: CallIntent & { maxFee: bigint; }) => Prepared | Signs every funding input of a prepared contract call after `checkCall` confirms it matches the intent. Change may only return to this signer. A fee above `intent.maxFee` is rejected. |

### verifyMessage {#verifyMessage}

```ts
function verifyMessage(
  network: string,
  origin: string,
  text: string,
  expectedAddress: string,
  proof: {
    policy: string;
    signature: string;
  }
): boolean;
```

Import from `@bombyx/sdk/signing`

Verifies a signed message against the expected address, chain, and web origin.

**Parameters** network: Full chain name used for signing.\
origin: Canonical HTTP or HTTPS origin used for signing.\
text: Original message text.\
expectedAddress: Expected signer address in Bech32m or hexadecimal form.\
proof: Policy and signature returned by `signMessage`.

**Returns** True for a matching address and valid signature, false for invalid or mismatched inputs.

## Node.js helpers

### readCookie {#readCookie}

```ts
function readCookie(path: string): { user: string; password: string; };
```

Import from `@bombyx/sdk/node`

Reads Basic authentication credentials from the first line of a UTF-8 cookie file.

**Parameters** path: Cookie file path; the first colon separates username and password.

**Returns** The username and password, with a trailing carriage return removed.

**Throws** Error if the first line has no colon after a nonempty username; file-system read errors propagate.

### readPasswordFile {#readPasswordFile}

```ts
function readPasswordFile(path: string): string;
```

Import from `@bombyx/sdk/node`

Reads the first line of a UTF-8 password file.

**Parameters** path: Password file path.

**Returns** The first line without its line ending, or an empty string for an empty file.

**Throws** File-system read errors if the file cannot be read.

### rpcFromCookie {#rpcFromCookie}

```ts
function rpcFromCookie(url: string, cookiePath: string, fetch?: Fetch): NodeRpc;
```

Import from `@bombyx/sdk/node`

Creates a node RPC client using credentials read from a cookie file.

**Parameters** url: HTTP node RPC endpoint.\
cookiePath: Path to the cookie file containing username:password on its first line.\
fetch: Optional fetch-compatible transport; defaults to global fetch.

**Returns** A client ready to send requests; creation does not contact the node.

**Throws** Error for a malformed cookie; file-system read errors propagate.

### rpcFromPasswordFile {#rpcFromPasswordFile}

```ts
function rpcFromPasswordFile(
  url: string,
  user: string,
  passwordPath: string,
  fetch?: Fetch
): NodeRpc;
```

Import from `@bombyx/sdk/node`

Creates a node RPC client using a username and a password file.

**Parameters** url: HTTP node RPC endpoint.\
user: Basic authentication username.\
passwordPath: Path to a UTF-8 file whose first line contains the password.\
fetch: Optional fetch-compatible transport; defaults to global fetch.

**Returns** A client ready to send requests; creation does not contact the node.

**Throws** File-system read errors if the password file cannot be read.

### localNodeCookie {#localNodeCookie}

```ts
function localNodeCookie(port?: number): string;
```

Import from `@bombyx/sdk/node`

Returns the cookie file that `reel node` writes for its RPC port.

**Parameters** port: RPC port of the local node; `reel node` uses 18545.

**Returns** `$XDG_CACHE_HOME/bombyx/reel/rpc-<port>.cookie` when `XDG_CACHE_HOME` is absolute, otherwise the same path under `~/Library/Caches` on macOS or `~/.cache` elsewhere.

### localNode {#localNode}

```ts
function localNode(port?: number, fetch?: Fetch): NodeRpc;
```

Import from `@bombyx/sdk/node`

Creates a node RPC client for the local devnet started by `reel node`.

**Parameters** port: RPC port of the local node; `reel node` uses 18545.\
fetch: Optional fetch-compatible transport; defaults to global fetch.

**Returns** A client for `http://127.0.0.1:<port>` authenticated with the node's cookie; creation does not contact the node.

**Throws** Error if the cookie file is missing because no `reel node` runs on that port, or if it is malformed.

## Bytes and amounts

### BombyxError {#BombyxError}

```ts
class BombyxError extends Error
```

Reports an SDK validation failure with a machine-readable reason code.

#### BombyxError.constructor {#BombyxError.constructor}

```ts
constructor(code: string, detail: string);
```

Creates a validation error whose message is prefixed with its code.

**Parameters** code: Machine-readable validation reason.\
detail: Human-readable explanation.

#### BombyxError.code {#BombyxError.code}

```ts
readonly code: string;
```

Validation reason, such as `format`, `range`, or `checksum`.

### U64_MAX {#U64_MAX}

```ts
const U64_MAX = 18446744073709551615n;
```

Largest unsigned 64-bit integer, represented as a bigint.

### MAX_AMOUNT {#MAX_AMOUNT}

```ts
const MAX_AMOUNT = 100000000000000000n;
```

Maximum encoded amount in atoms as a bigint: 1 billion BOMX, with 100 000 000 atoms per BOMX.

### ATOMS_PER_BOMX {#ATOMS_PER_BOMX}

```ts
const ATOMS_PER_BOMX = 100000000n;
```

Number of atoms in 1 BOMX: 100 000 000, represented as a bigint.

### AmountJson {#AmountJson}

`interface AmountJson`

A token amount expressed as decimal atoms and BOMX text; 1 BOMX = 100 000 000 atoms.

| Name | Type | Description |
| --- | --- | --- |
| atoms | U64 | Amount as a decimal string in atoms. |
| bomx | string | Amount as BOMX text; 1 BOMX = 100 000 000 atoms. |

### formatBomx {#formatBomx}

```ts
function formatBomx(atoms: bigint): string;
```

Formats an integer amount in atoms as BOMX without trailing fractional zeros.

**Parameters** atoms: Amount as bigint, from zero through MAX_AMOUNT; 1 BOMX = 100 000 000 atoms.

**Returns** BOMX decimal text with at most eight fractional digits.

**Throws** BombyxError with code range if the value is not a bigint or is outside the permitted amount range.

### parseBomx {#parseBomx}

```ts
function parseBomx(s: string): bigint;
```

Parses unsigned BOMX decimal text into an integer amount in atoms.

**Parameters** s: BOMX text with no whitespace or leading zeros, except zero itself, and at most eight fractional digits.

**Returns** The amount as bigint atoms; 1 BOMX = 100 000 000 atoms.

**Throws** BombyxError with code decimal for invalid syntax, or range when the amount exceeds MAX_AMOUNT.

### toHex {#toHex}

```ts
function toHex(b: Uint8Array): string;
```

Encodes bytes as lowercase hexadecimal without a prefix.

**Parameters** b: Bytes to encode.

**Returns** Two hexadecimal characters per byte, or an empty string for no bytes.

### fromHex {#fromHex}

```ts
function fromHex(s: string, len?: number, what?: string): Uint8Array;
```

Parses an even-length lowercase hexadecimal string without a prefix.

**Parameters** s: Hexadecimal text; an empty string encodes no bytes.\
len: Required byte length, if supplied.\
what: Label included in validation errors; defaults to `hex`.

**Returns** The decoded bytes.

**Throws** BombyxError - With code `format` for invalid hexadecimal or a mismatched length.

### concat {#concat}

```ts
function concat(...parts: Uint8Array[]): Uint8Array;
```

Copies byte arrays into one contiguous array.

**Parameters** parts: Arrays in concatenation order.

**Returns** A new array containing all bytes, or an empty array when none are supplied.

### equalBytes {#equalBytes}

```ts
function equalBytes(a: Uint8Array, b: Uint8Array): boolean;
```

Compares two byte arrays for equal length and contents.

**Parameters** a: First array.\
b: Second array.

**Returns** Whether both arrays contain the same bytes.

### utf8 {#utf8}

```ts
const utf8: (s: string) => Uint8Array;
```

Encodes text as UTF-8 bytes.

**Parameters** s: Text to encode.

**Returns** A new UTF-8 byte array.

### le {#le}

```ts
function le(v: bigint | number, w: number): Uint8Array;
```

Encodes an unsigned integer in little-endian byte order.

**Parameters** v: Integer value as a bigint or integral number.\
w: Nonnegative integer output width in bytes.

**Returns** Exactly `w` bytes.

**Throws** BombyxError - With code `range` if the value is negative or does not fit.\
RangeError - If conversion to bigint or allocation fails, including fractional numeric inputs.

### readLe {#readLe}

```ts
function readLe(b: Uint8Array): bigint;
```

Decodes an unsigned little-endian integer.

**Parameters** b: Integer bytes, least significant byte first.

**Returns** The integer as a bigint; an empty array yields zero.

### parseDec {#parseDec}

```ts
function parseDec(s: string, what?: string, max?: bigint): bigint;
```

Parses a canonical unsigned decimal string within an upper bound.

**Parameters** s: Decimal digits with no sign or leading zeros, except `0` itself.\
what: Label included in errors; defaults to `u64`.\
max: Inclusive upper bound; defaults to the unsigned 64-bit maximum.

**Returns** The parsed bigint, in the same units as the input.

**Throws** BombyxError - With code `decimal` for noncanonical text or `range` when above the bound.

### taggedHash {#taggedHash}

```ts
function taggedHash(tag: string, ...data: Uint8Array[]): Uint8Array;
```

Computes SHA-384 over a length-prefixed UTF-8 domain tag followed by the supplied bytes.

**Parameters** tag: Domain tag, at most 255 UTF-8 bytes.\
data: Byte arrays appended after the tag in order.

**Returns** The 48-byte digest.

**Throws** BombyxError - With code `range` when the tag exceeds 255 bytes.

### taggedHash32 {#taggedHash32}

```ts
function taggedHash32(tag: string, ...data: Uint8Array[]): Uint8Array;
```

Computes SHA-256 over a length-prefixed UTF-8 domain tag followed by the supplied bytes.
Addresses, program IDs and program-derived account IDs use this hash.

**Parameters** tag: Domain tag, at most 255 UTF-8 bytes.\
data: Byte arrays appended after the tag in order.

**Returns** The 32-byte digest.

**Throws** BombyxError - With code `range` when the tag exceeds 255 bytes.

### Tag {#Tag}

```ts
const Tag = {
  CHAIN_ID: "bombyx/v1/chain-id",
  ADDRESS: "bombyx/v1/address32",
  TX_ID: "bombyx/v1/tx-id",
  WTX_ID: "bombyx/v1/wtx-id",
  SIGHASH: "bombyx/v1/sighash",
  ORDER_ID: "bombyx/v1/order-id",
  ORDER_MSG: "bombyx/v1/order-msg",
  RECEIPT: "bombyx/v1/receipt",
  LOADER: "bombyx/v1/loader32",
  PROGRAM_META: "bombyx/v1/program-meta32",
  PROGRAM: "bombyx/v1/program32",
  PROGRAM_SALTED: "bombyx/v1/program-salted32",
  SYSTEM_PROGRAM: "bombyx/v1/system-program32",
  PDA: "bombyx/v1/pda32"
} as const;
```

Domain-separation tags used for chain, address, transaction, AI service order, and contract hashes.

### Reader {#Reader}

```ts
class Reader
```

Reads sequential byte slices and little-endian integers from a shared buffer.

#### Reader.constructor {#Reader.constructor}

```ts
constructor(buf: Uint8Array);
```

Creates a reader without copying the input bytes.

**Parameters** buf: Input bytes shared with the reader.

#### Reader.take {#Reader.take}

```ts
take(n: number): Uint8Array;
```

Advances the cursor and returns a view of the requested bytes.

**Parameters** n: Number of bytes to read; callers must supply a nonnegative integer.

**Returns** A view of the original input, without copying.

**Throws** BombyxError - With code `decode` if the requested end exceeds the buffer.

#### Reader.uint {#Reader.uint}

```ts
uint(w: number): bigint;
```

Reads an unsigned little-endian integer and advances the cursor.

**Parameters** w: Nonnegative integer width in bytes.

**Returns** The decoded bigint.

**Throws** BombyxError - With code `decode` if the requested bytes exceed the buffer.

#### Reader.small {#Reader.small}

```ts
small(w: 1 | 2 | 4): number;
```

Reads an unsigned 8-, 16-, or 32-bit little-endian integer.

**Parameters** w: Integer width in bytes: 1, 2, or 4.

**Returns** The decoded number, advancing the cursor by `w`.

**Throws** BombyxError - With code `decode` if the requested bytes exceed the buffer.

#### Reader.finish {#Reader.finish}

```ts
finish(): void;
```

Checks that the cursor is exactly at the end of the buffer.

**Returns** Nothing when all bytes have been consumed.

**Throws** BombyxError - With code `decode` if the cursor differs from the buffer length.

### Writer {#Writer}

```ts
class Writer
```

Accumulates references to byte arrays and copies them when producing output.

#### Writer.length {#Writer.length}

```ts
readonly length: number;
```

Returns the total number of appended bytes.

**Returns** Current output length in bytes.

#### Writer.push {#Writer.push}

```ts
push(b: Uint8Array): this;
```

Appends a byte-array reference to the pending output.

**Parameters** b: Bytes to append; later changes remain visible until output is copied.

**Returns** This writer for chaining.

#### Writer.byte {#Writer.byte}

```ts
byte(v: number): this;
```

Appends a number using JavaScript unsigned-byte conversion.

**Parameters** v: Value converted to an unsigned byte; no range validation is performed.

**Returns** This writer for chaining.

#### Writer.bytes {#Writer.bytes}

```ts
bytes(): Uint8Array;
```

Copies all appended bytes into a single array without clearing the writer.

**Returns** A new contiguous output array.

## Binary codec

### Spec {#Spec}

```ts
type Spec = "hash" | "id" | "u8" | "u16" | "u32" | "u64" | "amt" | "bool" | {
  readonly bytes: number;
  readonly kind?: "policy" | "sig";
} | {
  readonly enum: readonly string[];
} | {
  readonly opt: Spec;
} | {
  readonly list: Spec;
  readonly max: number;
} | {
  readonly ins: number;
} | {
  readonly struct: Fields;
} | {
  readonly union: string;
  readonly variants: Readonly<Record<string, readonly [
    number,
    Fields
  ]>>;
};
```

Describes the canonical binary encoding of a value.
`hash` is a 48-byte hash and `id` a 32-byte address or account ID; both, like byte strings, use lowercase hexadecimal.
`u64` uses decimal strings, and `amt` uses decimal strings in atoms.
Small integers use numbers, optional values use `null`, and struct fields are encoded in declaration order.

| Name | Type | Description |
| --- | --- | --- |
| readonly bytes | number | Maximum byte-string length, encoded with a four-byte length prefix. |
| readonly kind? | "policy" \| "sig" | Optional validation of a single-key policy or ML-DSA-65 signature encoding. |
| readonly enum | readonly string[] | Variant names in their one-byte discriminator order. |
| readonly opt | Spec | Schema for the value following a presence flag; absent values use null. |
| readonly list | Spec | Schema for each element of a length-prefixed list. |
| readonly max | number | Maximum number of list elements. |
| readonly ins | number | Maximum signing-input count; transaction witnesses follow the stripped encoding. |
| readonly struct | Fields | Ordered pairs of field names and their encoding schemas. |
| readonly union | string | Name of the property selecting the tagged union variant. |
| readonly variants | Readonly\<Record\<string, readonly [ number, Fields ]>> | Maps each variant name to its byte tag and ordered field schemas. |

### Value {#Value}

```ts
type Value = string | number | boolean | null | Value[] | {
  [k: string]: Value;
};
```

A decoded codec value using JSON-compatible primitives, arrays, and objects; amounts are decimal strings in atoms.

| Name | Type | Description |
| --- | --- | --- |
| [k: string] | Value | Decoded values keyed by field name. |

### PREV {#PREV}

```ts
const PREV: Spec = { struct: [["txid", "hash"], ["index", "u16"]] };
```

Encoding schema for a previous-output reference: a 48-byte transaction ID and a 16-bit output index.

### TERMS {#TERMS}

```ts
const TERMS: Spec = {
  struct: [
    ["customer", "id"],
    ["provider", "id"],
    ["gateway", "id"],
    ["arbitrator", "id"],
    ["budget", "amt"],
    ["bond_required", "amt"],
    ["dispute_deposit", "amt"],
    ["max_penalty", "amt"],
    ["challenge_blocks", "u32"],
    ["review_blocks", "u32"],
    ["arb_blocks", "u32"]
  ]
};
```

Encoding schema for AI service order participants, atom-denominated amounts, and block-count time windows.

### LOCK {#LOCK}

```ts
const LOCK: Spec = {
  union: "type",
  variants: {
    pay: [0, [["address", "id"]]],
    bond: [1, [["provider", "id"], ["order", { opt: "hash" }]]],
    timed: [3, [["address", "id"], ["unlock", "u64"]]],
    escrow: [2, [
      ["order_id", "hash"],
      ["terms", TERMS],
      ["settled", "amt"],
      ["seq", "u64"],
      ["penalty", "amt"],
      ["closing", { opt: { struct: [["cumulative", "amt"], ["seq", "u64"], ["deadline", "u64"]] } }],
      ["pending", {
        opt: {
          struct: [
            ["seq", "u64"],
            ["cumulative", "amt"],
            ["price", "amt"],
            ["input_commitment", "hash"],
            ["result_commitment", "hash"],
            ["review_deadline", "u64"],
            ["arb_deadline", { opt: "u64" }]
          ]
        }
      }]
    ]]
  }
};
```

Tagged encoding schema for payment, provider bond, AI service order escrow, and timed (vesting) locks.

### OUTPUT {#OUTPUT}

```ts
const OUTPUT: Spec = {
  struct: [
    ["value", "amt"],
    ["lock", {
      union: "type",
      variants: {
        pay: [0, [["address", "id"]]],
        bond: [1, [["provider", "id"], ["order", { opt: "hash" }]]],
        timed: [3, [["address", "id"], ["unlock", "u64"]]],
        escrow: [2, [
          ["order_id", "hash"],
          ["terms", TERMS],
          ["settled", "amt"],
          ["seq", "u64"],
          ["penalty", "amt"],
          ["closing", {
            opt: { struct: [["cumulative", "amt"], ["seq", "u64"], ["deadline", "u64"]] }
          }],
          ["pending", {
            opt: {
              struct: [
                ["seq", "u64"],
                ["cumulative", "amt"],
                ["price", "amt"],
                ["input_commitment", "hash"],
                ["result_commitment", "hash"],
                ["review_deadline", "u64"],
                ["arb_deadline", { opt: "u64" }]
              ]
            }
          }]
        ]]
      }
    }]
  ]
};
```

Encoding schema for an atom-denominated output value and its spending lock.

### AUTH {#AUTH}

```ts
const AUTH: Spec = {
  struct: [
    ["policy", { bytes: 1954, kind: "policy" }],
    ["signature", { bytes: 3309, kind: "sig" }]
  ]
};
```

Encoding schema for a single-key authorization policy and ML-DSA-65 signature.

### TX {#TX}

```ts
const TX: Spec = {
  union: "kind",
  variants: {
    coinbase: [0, [["height", "u64"], ["outputs", { list: OUTPUT, max: 256 }]]],
    transfer: [1, [["inputs", { ins: 1000 }], ["outputs", { list: OUTPUT, max: 4000 }]]],
    order: [2, [
      ["escrow_in", PREV],
      ["bond_in", { opt: PREV }],
      ["action", {
        union: "type",
        variants: {
          checkpoint: [0, [
            ["receipt", { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] }]
          ]],
          coop_close: [1, [["cumulative", "amt"], ["customer", AUTH], ["provider", AUTH]]],
          start_close: [2, [
            ["initiator", { enum: ["customer", "provider"] }],
            ["auth", AUTH],
            ["receipt", { opt: { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] } }],
            ["anchor", "u64"]
          ]],
          challenge: [3, [
            ["receipt", { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] }]
          ]],
          finalize: [4, []],
          deliver: [5, [
            ["batch", {
              struct: [
                ["seq", "u64"],
                ["cumulative", "amt"],
                ["price", "amt"],
                ["deliver_by", "u64"],
                ["input_commitment", "hash"],
                ["auth", AUTH]
              ]
            }],
            ["result_commitment", "hash"],
            ["gateway", AUTH],
            ["receipt", { opt: { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] } }],
            ["anchor", "u64"]
          ]],
          dispute: [6, [["auth", AUTH], ["anchor", "u64"]]],
          ruling: [7, [["for_provider", "bool"], ["penalty", "amt"], ["auth", AUTH]]],
          expire: [8, []]
        }
      }],
      ["funding", { ins: 1000 }],
      ["outputs", { list: OUTPUT, max: 4000 }]
    ]],
    deploy: [3, [
      ["funding", { ins: 1000 }],
      ["code", { bytes: 524288 }],
      ["salt", { opt: { struct: [["authority", "id"], ["salt", "id"]] } }],
      ["outputs", { list: OUTPUT, max: 4000 }]
    ]],
    call: [4, [
      ["funding", { ins: 1000 }],
      ["call", {
        struct: [
          ["program", "id"],
          ["accounts", { list: { struct: [["id", "id"], ["writable", "bool"]] }, max: 31 }],
          ["data", { bytes: 16384 }],
          ["deposit", { opt: { struct: [["account", "u8"], ["amount", "amt"]] } }],
          ["gas_limit", "u64"],
          ["gas_price", "u64"]
        ]
      }],
      ["outputs", { list: OUTPUT, max: 4000 }]
    ]]
  }
};
```

Tagged schema for transaction contents; use `encodeTx` and `decodeTx` for version bytes and spending witnesses.

### encode {#encode}

```ts
function encode(spec: Spec, v: unknown, what?: string): Uint8Array;
```

Encodes a value according to a schema and validates its fields.

**Parameters** spec: Schema describing the binary representation.\
v: Value with exactly the fields required by the schema.\
what: Label included in validation errors; defaults to `value`.

**Returns** Encoded bytes without a transaction version prefix or appended spending witnesses.

**Throws** BombyxError - For malformed values, exceeded limits, or any nonempty signing-input list.

### decode {#decode}

```ts
function decode(spec: Spec, b: Uint8Array, what?: string): Value;
```

Decodes one schema-defined value and requires all input bytes to be consumed.

**Parameters** spec: Schema describing the binary representation.\
b: Encoded value bytes, without a transaction version prefix.\
what: Label included in validation errors; defaults to `value`.

**Returns** The decoded value; signing-input schemas yield previous-output references without witnesses.

**Throws** BombyxError - For truncated or trailing data, invalid tags or flags, malformed policies or signatures, or exceeded limits.

## HTTP

### Json {#Json}

```ts
type Json = string | number | boolean | null | Json[] | {
  [k: string]: Json;
};
```

A JSON-compatible value accepted by the HTTP clients.

| Name | Type | Description |
| --- | --- | --- |
| [k: string] | Json | Additional fields returned by the service. |

### Fetch {#Fetch}

```ts
type Fetch = typeof fetch;
```

A fetch-compatible HTTP transport, optionally supplied instead of the global fetch function.

### HttpError {#HttpError}

```ts
class HttpError extends Error
```

Reports an unsuccessful HTTP response or an invalid JSON response.

#### HttpError.constructor {#HttpError.constructor}

```ts
constructor(status: number, message: string, body: unknown);
```

Creates an HTTP response error.

**Parameters** status: HTTP status code.\
message: Error description to include after the status code.\
body: Parsed response body or raw response text.

#### HttpError.status {#HttpError.status}

```ts
readonly status: number;
```

HTTP response status code, including successful status codes when JSON parsing fails.

#### HttpError.body {#HttpError.body}

```ts
readonly body: unknown;
```

Parsed response body, raw text when JSON parsing fails, or null for an empty body.
