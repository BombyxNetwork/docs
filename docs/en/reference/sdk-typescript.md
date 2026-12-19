# TypeScript SDK reference

The TypeScript SDK runs in browsers and Node.js 20 or later. Import it from `@bombyx/sdk`. Helpers that read files, such as cookie files, are in `@bombyx/sdk/node`. To install it and for a guided introduction, see the [TypeScript SDK guide](../developers/typescript.md).

This page is generated from the SDK source. The [Python SDK reference](sdk-python.md) has the same sections.

## Addresses

### Network

*type*

Address network class: main, test, or development.

```ts
type Network = "main" | "test" | "dev";
```

### NETWORKS

*constant*

Supported address network classes in main, test, development order.

```ts
const NETWORKS: readonly Network[];
```

### NETWORK_NAME

*constant*

Base chain name for each address network class; test and development names may have a hyphenated suffix.

```ts
const NETWORK_NAME: Record<Network, string>;
```

### HRP

*constant*

Bech32m address prefixes: `bx` for main, `tbx` for test, and `dbx` for development.

```ts
const HRP: Record<Network, string>;
```

### PUBKEY_LEN

*constant*

ML-DSA-87 public-key length in bytes: 2592.

```ts
const PUBKEY_LEN = 2592;
```

### POLICY_LEN

*constant*

Single-key policy length in bytes, including the two-byte `01 01` prefix.

```ts
const POLICY_LEN: number;
```

### SIG_LEN

*constant*

ML-DSA-87 signature length in bytes: 4627.

```ts
const SIG_LEN = 4627;
```

### chainId

*constant*

Derives a 48-byte chain ID from the full UTF-8 chain name.

**Parameters**

- `name`: Full chain name reported by node RPC or the wallet API, including any suffix.

**Returns** The domain-separated chain-name hash.

```ts
const chainId: (name: string) => Uint8Array;
```

### networkOf

*function*

Resolves a full chain name to its address network class.

**Parameters**

- `name`: Exact main chain name, or a test/development base name with an optional hyphenated suffix.

**Returns** The matching network class.

**Throws**

- BombyxError - With code `network` for an unrecognized chain name.

```ts
function networkOf(name: string): Network;
```

### checkPolicy

*function*

Validates the length and prefix of a single-key authorization policy.

**Parameters**

- `policy`: Bytes in the form `01 01` followed by a 2592-byte ML-DSA-87 public key.
- `what`: Label included in validation errors; defaults to `policy`.

**Returns** Nothing if the policy has the required encoding.

**Throws**

- BombyxError - With code `format` for an incorrect length or prefix.

```ts
function checkPolicy(policy: Uint8Array, what?: string): void;
```

### MAX_KEYS

*constant*

Maximum number of public keys in a threshold spending policy: 7.

```ts
const MAX_KEYS = 7;
```

### MAX_POLICY_LEN

*constant*

Maximum threshold spending policy length in bytes, including its four-byte header.

```ts
const MAX_POLICY_LEN: number;
```

### checkSpendPolicy

*function*

Validates a single-key or threshold spending policy encoding.

**Parameters**

- `p`: Policy bytes; threshold policies require 2–7 strictly increasing keys and a threshold from 1 to the key count.
- `what`: Label included in validation errors; defaults to `policy`.

**Returns** `null` for a single-key policy, or the required signature count `m` and key count `n`.

**Throws**

- BombyxError - With code `format` for an invalid version, algorithm, length, threshold, key count, or key order.

```ts
function checkSpendPolicy(p: Uint8Array, what?: string): {
    m: number;
    n: number;
} | null;
```

### addressOfPolicy

*function*

Derives the raw address hash of a validated spending policy.

**Parameters**

- `policy`: Single-key or threshold spending policy bytes.

**Returns** The 32-byte address hash.

**Throws**

- BombyxError - With code `format` if the spending policy is malformed.

```ts
function addressOfPolicy(policy: Uint8Array): Uint8Array;
```

### addressToText

*function*

Encodes a raw address as version-zero Bech32m text for a network.

**Parameters**

- `net`: Address network class selecting the prefix.
- `addr`: Exactly 32 raw address bytes.

**Returns** The lowercase Bech32m address.

**Throws**

- BombyxError - With code `length` if the address is not 32 bytes.

```ts
function addressToText(net: Network, addr: Uint8Array): string;
```

### addressFromText

*function*

Decodes and validates a version-zero Bech32m address.

**Parameters**

- `text`: All-lowercase or all-uppercase address text; mixed case is rejected.

**Returns** The detected network class and 32 raw address bytes.

**Throws**

- BombyxError - For invalid length, characters, case, separator, checksum, prefix, version, or padding.

```ts
function addressFromText(text: string): {
    network: Network;
    address: Uint8Array;
};
```

### parseAddress

*function*

Parses network-specific Bech32m text or a raw lowercase hexadecimal address.

**Parameters**

- `s`: Bech32m address or exactly 64 lowercase hexadecimal characters.
- `net`: Required network for Bech32m text; raw hexadecimal has no network check.

**Returns** The 32 raw address bytes.

**Throws**

- BombyxError - For malformed address text or a Bech32m network mismatch.

```ts
function parseAddress(s: string, net: Network): Uint8Array;
```

## Transactions

### Hex48

*type*

A 48-byte hash, such as a transaction, block, or order ID, encoded as 96 lowercase hexadecimal characters.

```ts
type Hex48 = string;
```

### Hex32

*type*

A 32-byte address, program ID, or account ID encoded as 64 lowercase hexadecimal characters.

```ts
type Hex32 = string;
```

### U64

*type*

An unsigned 64-bit integer as a canonical decimal string; monetary values are atoms, with 1 BOMX = 100 000 000 atoms.

```ts
type U64 = string;
```

### Prev

*interface*

Identifies a transaction output by transaction ID and zero-based output index.

```ts
interface Prev {
    /** Transaction ID containing the referenced output. */
    txid: Hex48;
    /** Zero-based output index in the referenced transaction. */
    index: number;
}
```

### Input

*type*

A spending input with a single-key or threshold witness encoded as lowercase hexadecimal.
Threshold witnesses contain exactly `m` signatures with strictly increasing, zero-based `key_index` values.

```ts
type Input = Prev & ({
    /** Spending policy as lowercase hexadecimal. */
    policy: string;
    /** ML-DSA-87 signature as lowercase hexadecimal. */
    signature: string;
} | {
    /** Spending policy as lowercase hexadecimal. */
    policy: string;
    /** Exactly the policy threshold number of signatures, ordered by increasing key index. */
    sigs: {
        /** Zero-based public-key index in the threshold policy. */
        key_index: number;
        /** ML-DSA-87 signature as lowercase hexadecimal. */
        signature: string;
    }[];
});
```

### Auth

*interface*

A single-key off-chain authorization containing a hexadecimal policy and ML-DSA-87 signature.

```ts
interface Auth {
    /** Single-key policy as lowercase hexadecimal, including its two-byte prefix. */
    policy: string;
    /** ML-DSA-87 signature as lowercase hexadecimal. */
    signature: string;
}
```

### Terms

*interface*

Defines the participants, atom-denominated amounts, and block-count time windows of an AI service order.

```ts
interface Terms {
    /** Raw address hash of the customer. */
    customer: Hex32;
    /** Raw address hash of the provider. */
    provider: Hex32;
    /** Raw address hash of the gateway authorizing result availability. */
    gateway: Hex32;
    /** Raw address hash of the arbitrator resolving disputes. */
    arbitrator: Hex32;
    /** Total customer escrow budget as a decimal string in atoms. */
    budget: U64;
    /** Required provider bond as a decimal string in atoms. */
    bond_required: U64;
    /** Customer dispute deposit as a decimal string in atoms. */
    dispute_deposit: U64;
    /** Maximum provider penalty as a decimal string in atoms. */
    max_penalty: U64;
    /** Challenge window for closing an order, measured in blocks. */
    challenge_blocks: number;
    /** Customer delivery review window, measured in blocks. */
    review_blocks: number;
    /** Arbitrator ruling window, measured in blocks. */
    arb_blocks: number;
}
```

### Lock

*type*

Defines a payment, provider bond, or AI service order escrow output lock.
Amounts are decimal strings in atoms; sequences and block heights are unsigned decimal strings.
A bond with `order: null` is unbound; escrow `closing` and `pending` are null when those states are absent.

```ts
type Lock = {
    /** Lock variant discriminator. */
    type: "pay";
    /** Raw address hash authorized to spend this payment. */
    address: Hex32;
} | {
    /** Lock variant discriminator. */
    type: "bond";
    /** Raw address hash of the provider owning the bond. */
    provider: Hex32;
    /** Bound AI service order ID, or null for an unbound bond. */
    order: Hex48 | null;
} | {
    /** Lock variant discriminator. */
    type: "escrow";
    /** AI service order ID controlled by this escrow. */
    order_id: Hex48;
    /** Participants, monetary limits, and timing windows for this order. */
    terms: Terms;
    /** Cumulative settled amount as a decimal string in atoms. */
    settled: U64;
    /** Current order sequence as an unsigned decimal string. */
    seq: U64;
    /** Accumulated provider penalty as a decimal string in atoms. */
    penalty: U64;
    /** Pending close state, or null if no close is in progress. */
    closing: {
        /** Proposed cumulative settlement as a decimal string in atoms. */
        cumulative: U64;
        /** Receipt sequence used for closing, as an unsigned decimal string. */
        seq: U64;
        /** Closing challenge deadline as a decimal block height. */
        deadline: U64;
    } | null;
    /** Delivered preauthorization awaiting review or arbitration, or null when absent. */
    pending: {
        /** Delivered preauthorization sequence as an unsigned decimal string. */
        seq: U64;
        /** Authorized cumulative settlement including this delivery, as a decimal string in atoms. */
        cumulative: U64;
        /** Authorized delivery price as a decimal string in atoms. */
        price: U64;
        /** Hash committing to the authorized input. */
        input_commitment: Hex48;
        /** Hash committing to the delivered result. */
        result_commitment: Hex48;
        /** Customer review deadline as a decimal block height. */
        review_deadline: U64;
        /** Arbitrator deadline as a decimal block height, or null if no dispute is pending. */
        arb_deadline: U64 | null;
    } | null;
};
```

### Output

*interface*

A transaction output pairing an atom-denominated value with its spending lock.

```ts
interface Output {
    /** Output value as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. */
    value: U64;
    /** Conditions controlling how the output can be spent. */
    lock: Lock;
}
```

### Receipt

*interface*

A customer-signed receipt authorizing cumulative settlement for an AI service order sequence.

```ts
interface Receipt {
    /** Receipt sequence as an unsigned decimal string. */
    seq: U64;
    /** Total authorized settlement as a decimal string in atoms. */
    cumulative: U64;
    /** Customer authorization over the receipt fields. */
    auth: Auth;
}
```

### Action

*type*

An AI service order transition with the authorizations required by its action type.
Amounts are decimal strings in atoms; `anchor` and deadlines are block heights.
`deliver.batch` carries customer preauthorization, while `gateway` authorizes the delivered result.

```ts
type Action = {
    /** AI service order action discriminator. */
    type: "checkpoint";
    /** Customer receipt used by this action; null where the action permits no receipt. */
    receipt: Receipt;
} | {
    /** AI service order action discriminator. */
    type: "coop_close";
    /** Agreed cumulative settlement as a decimal string in atoms. */
    cumulative: U64;
    /** Customer authorization for cooperative closing. */
    customer: Auth;
    /** Provider authorization for cooperative closing. */
    provider: Auth;
} | {
    /** AI service order action discriminator. */
    type: "start_close";
    /** Participant initiating the close. */
    initiator: "customer" | "provider";
    /** Authorization by the initiator for start-close, customer for dispute, or arbitrator for ruling. */
    auth: Auth;
    /** Customer receipt used by this action; null where the action permits no receipt. */
    receipt: Receipt | null;
    /** Anchor block height as an unsigned decimal string. */
    anchor: U64;
} | {
    /** AI service order action discriminator. */
    type: "challenge";
    /** Customer receipt used by this action; null where the action permits no receipt. */
    receipt: Receipt;
} | {
    /** AI service order action discriminator. */
    type: "finalize";
} | {
    /** AI service order action discriminator. */
    type: "deliver";
    /** Customer preauthorization for the delivered batch. */
    batch: {
        /** Preauthorization sequence as an unsigned decimal string. */
        seq: U64;
        /** Authorized cumulative settlement including this batch, as a decimal string in atoms. */
        cumulative: U64;
        /** Authorized batch price as a decimal string in atoms. */
        price: U64;
        /** Last permitted delivery block height as an unsigned decimal string. */
        deliver_by: U64;
        /** Hash committing to the authorized input. */
        input_commitment: Hex48;
        /** Customer signature authorizing these batch fields. */
        auth: Auth;
    };
    /** Hash committing to the delivered result. */
    result_commitment: Hex48;
    /** Gateway authorization over the sequence and result commitment. */
    gateway: Auth;
    /** Customer receipt used by this action; null where the action permits no receipt. */
    receipt: Receipt | null;
    /** Anchor block height as an unsigned decimal string. */
    anchor: U64;
} | {
    /** AI service order action discriminator. */
    type: "dispute";
    /** Authorization by the initiator for start-close, customer for dispute, or arbitrator for ruling. */
    auth: Auth;
    /** Anchor block height as an unsigned decimal string. */
    anchor: U64;
} | {
    /** AI service order action discriminator. */
    type: "ruling";
    /** Whether the arbitrator rules in favor of the provider. */
    for_provider: boolean;
    /** Provider penalty imposed by the ruling, as a decimal string in atoms. */
    penalty: U64;
    /** Authorization by the initiator for start-close, customer for dispute, or arbitrator for ruling. */
    auth: Auth;
} | {
    /** AI service order action discriminator. */
    type: "expire";
};
```

### Call

*interface*

A contract invocation with ordered accounts, hexadecimal instruction data, and fuel limits.

```ts
interface Call {
    /** ID of the contract program to invoke. */
    program: Hex32;
    /** Accounts supplied to the program in instruction order. */
    accounts: {
        /** Account ID. */
        id: Hex32;
        /** Whether the call may modify this account. */
        writable: boolean;
    }[];
    /** Instruction data as lowercase hexadecimal. */
    data: string;
    /** Optional funding deposit into one supplied account; null for no deposit. */
    deposit: {
        /** Zero-based index of the recipient in `accounts`. */
        account: number;
        /** Deposit as a decimal string in atoms. */
        amount: U64;
    } | null;
    /** Maximum fuel units available to the call, as an unsigned decimal string. */
    fuel_limit: U64;
    /** Price per fuel unit in atoms, as an unsigned decimal string. */
    fuel_price: U64;
}
```

### Tx

*type*

A decoded coinbase, transfer, AI service order, contract deployment, or contract call transaction.
Byte fields are lowercase hexadecimal; amounts are decimal strings in atoms.
`funding` supplies signed spending inputs, and deployment `code` contains WebAssembly bytes.

```ts
type Tx = {
    /** Transaction variant discriminator. */
    kind: "coinbase";
    /** Coinbase block height as an unsigned decimal string. */
    height: U64;
    /** Explicit transaction outputs in encoded order. */
    outputs: Output[];
} | {
    /** Transaction variant discriminator. */
    kind: "transfer";
    /** Transfer spending inputs and their witnesses. */
    inputs: Input[];
    /** Explicit transaction outputs in encoded order. */
    outputs: Output[];
} | {
    /** Transaction variant discriminator. */
    kind: "order";
    /** Previous escrow output consumed by the order action. */
    escrow_in: Prev;
    /** Previous provider bond output, or null when none is supplied. */
    bond_in: Prev | null;
    /** AI service order state transition. */
    action: Action;
    /** Signed inputs funding fees, deposits, or outputs. */
    funding: Input[];
    /** Explicit transaction outputs in encoded order. */
    outputs: Output[];
} | {
    /** Transaction variant discriminator. */
    kind: "deploy";
    /** Signed inputs funding fees, deposits, or outputs. */
    funding: Input[];
    /** Contract WebAssembly code as lowercase hexadecimal. */
    code: string;
    /** Explicit transaction outputs in encoded order. */
    outputs: Output[];
} | {
    /** Transaction variant discriminator. */
    kind: "call";
    /** Signed inputs funding fees, deposits, or outputs. */
    funding: Input[];
    /** Contract program, accounts, data, and fuel settings. */
    call: Call;
    /** Explicit transaction outputs in encoded order. */
    outputs: Output[];
};
```

### encodeTx

*constant*

Encodes a complete transaction including its spending witnesses.

**Parameters**

- `tx`: Transaction with canonical decimal strings and lowercase hexadecimal byte fields.

**Returns** Canonical full transaction bytes, including the version byte.

**Throws**

- BombyxError - For malformed fields, invalid policies or witness structure, out-of-range values, or exceeded size limits; signatures are not cryptographically verified.

**Example**

```ts
import { encodeTx, decodeTx, type Tx } from "@bombyx/sdk";

function serializeSignedTransfer(tx: Extract<Tx, { kind: "transfer" }>) {
  const bytes = encodeTx(tx);
  console.log(decodeTx(bytes).kind); // "transfer"
  return bytes;
}
```

```ts
const encodeTx: (tx: Tx) => Uint8Array;
```

### encodeStripped

*constant*

Encodes a transaction without appended spending witnesses.

**Parameters**

- `tx`: Complete transaction; witnesses are still validated while encoding.

**Returns** The byte prefix used to derive the transaction ID and signing digest.

**Throws**

- BombyxError - For malformed fields or witnesses, out-of-range values, or exceeded full-transaction size limits.

```ts
const encodeStripped: (tx: Tx) => Uint8Array;
```

### decodeTx

*function*

Decodes a full transaction while enforcing field encodings, size limits, and complete consumption.
Spending signatures and threshold witness key-index order are not verified by decoding.

**Parameters**

- `bytes`: Full transaction bytes or even-length lowercase hexadecimal text.

**Returns** The decoded transaction with amounts in decimal atom strings.

**Throws**

- BombyxError - For invalid hexadecimal, version, flags, policies, lengths, amounts, or trailing bytes.

```ts
function decodeTx(bytes: Uint8Array | string): Tx;
```

### txid

*constant*

Hashes the stripped transaction encoding to derive its transaction ID.

**Parameters**

- `tx`: Complete transaction whose fields and witnesses can be encoded.

**Returns** A 48-byte transaction ID as lowercase hexadecimal.

**Throws**

- BombyxError - If transaction encoding fails.

```ts
const txid: (tx: Tx) => Hex48;
```

### wtxid

*constant*

Hashes the full transaction encoding to derive its witness transaction ID.

**Parameters**

- `tx`: Complete transaction including spending witnesses.

**Returns** A 48-byte witness transaction ID as lowercase hexadecimal.

**Throws**

- BombyxError - If transaction encoding fails.

```ts
const wtxid: (tx: Tx) => Hex48;
```

### signedInputs

*function*

Selects the spending inputs that require transaction signatures.

**Parameters**

- `tx`: Transaction to inspect.

**Returns** The original transfer `inputs` or order/deploy/call `funding` array; a new empty array for coinbase.

```ts
function signedInputs(tx: Tx): Input[];
```

### encodeOutput

*constant*

Encodes a transaction output using the canonical binary format.

**Parameters**

- `o`: Output with a decimal atom value and spending lock.

**Returns** The encoded output bytes.

**Throws**

- BombyxError - For malformed fields, invalid amounts, or invalid lock encodings.

```ts
const encodeOutput: (o: Output) => Uint8Array;
```

### decodeOutput

*constant*

Decodes one transaction output and rejects trailing bytes.

**Parameters**

- `b`: Output bytes or even-length lowercase hexadecimal text.

**Returns** The output with its value expressed as a decimal atom string.

**Throws**

- BombyxError - For invalid hexadecimal, truncated or trailing data, invalid lock tags or flags, or out-of-range amounts.

```ts
const decodeOutput: (b: Uint8Array | string) => Output;
```

### sighash

*function*

Derives the signature digest for one spending input, binding its ordered spent outputs and chain ID.

**Parameters**

- `chainId`: Raw chain ID bytes; the caller supplies the expected 48-byte ID.
- `tx`: Transaction to sign, with structurally valid witnesses.
- `spent`: Previous outputs in the same order as `signedInputs(tx)`.
- `index`: Zero-based index into the signing inputs.

**Returns** The 48-byte domain-separated signature digest.

**Throws**

- BombyxError - If the spent-output count differs, the index is out of range, or transaction/output encoding fails.

```ts
function sighash(chainId: Uint8Array, tx: Tx, spent: Output[], index: number): Uint8Array;
```

## Order authorizations

### orderId

*function*

Derives the AI service order ID from its terms and first funding outpoint.

**Parameters**

- `terms`: Customer, provider, gateway, arbitrator, amounts in decimal atoms, and timing windows.
- `firstInput`: First input of the transaction that opens the order.

**Returns** The 48-byte order ID as lowercase hexadecimal.

**Throws**

- BombyxError if either value has invalid fields, encodings, or numeric ranges.

```ts
function orderId(terms: Terms, firstInput: Prev): Hex48;
```

### encodeTerms

*constant*

Encodes AI service order terms in their canonical binary form.

**Parameters**

- `t`: Order terms; amounts are decimal strings in atoms (1 BOMX = 100 000 000 atoms).

**Returns** The encoded terms.

**Throws**

- BombyxError if fields, addresses, or numeric values are invalid.

```ts
const encodeTerms: (t: Terms) => Uint8Array;
```

### decodeTerms

*constant*

Decodes a complete binary AI service order terms record.

**Parameters**

- `b`: Encoded order terms.

**Returns** Terms with amounts expressed as decimal strings in atoms.

**Throws**

- BombyxError if the bytes are truncated, contain trailing data, or encode an out-of-range amount.

```ts
const decodeTerms: (b: Uint8Array) => Terms;
```

### AuthKind

*type*

Identifies a receipt, batch preauthorization, close, start-close, gateway availability, dispute, or arbitrator ruling authorization.

```ts
type AuthKind = "receipt" | "batch" | "close" | "start" | "avail" | "dispute" | "ruling";
```

### AUTH_KINDS

*constant*

Lists the supported AI service order authorization kinds.

```ts
const AUTH_KINDS: AuthKind[];
```

### AuthFields

*type*

Maps authorization field names to their canonical text values.
Amounts are decimal strings in atoms; sequence numbers and block heights are unsigned decimal strings.
Hashes use 96 lowercase hexadecimal digits, `for_provider` is `"0"` or `"1"`, and `party` is `customer` or `provider`.

```ts
type AuthFields = Record<string, string>;
```

### authMessage

*function*

Computes the domain-separated digest to sign for an AI service order authorization.
Fields must match the kind exactly: receipt (`seq`, `cumulative`), batch preauthorization
(`seq`, `cumulative`, `price`, `deliver_by`, `input`), close (`cumulative`), start (`party`),
avail (`seq`, `result`), dispute (`seq`), or ruling (`seq`, `for_provider`, `penalty`).
The start authorization validates `party` but does not include it in the digest.

**Parameters**

- `chainId`: Chain ID bytes, expected to be 48 bytes; length is not checked here.
- `order`: Order ID as 96 lowercase hexadecimal digits.
- `kind`: Authorization purpose.
- `fields`: Exact fields for that purpose; amounts are decimal atoms and `deliver_by` is a block height.

**Returns** The 48-byte digest; this function does not create or verify a signature.

**Throws**

- BombyxError if the kind, field set, value format, order ID, or numeric range is invalid.

**Example**

```ts
import { authMessage, chainId, toHex } from "@bombyx/sdk";
const order = "12".repeat(48);
const digest = authMessage(chainId("bombyx-mainnet"), order, "receipt", {
  seq: "1", cumulative: "100000000",
});
console.log(toHex(digest));
```

```ts
function authMessage(chainId: Uint8Array, order: Hex48, kind: AuthKind, fields: AuthFields): Uint8Array;
```

### encodeAuth

*constant*

Encodes a single-key policy and signature with their byte-length prefixes.

**Parameters**

- `a`: Lowercase hexadecimal policy and ML-DSA-87 signature.

**Returns** The binary authorization.

**Throws**

- BombyxError if fields, hexadecimal text, policy format, or signature length are invalid.

```ts
const encodeAuth: (a: Auth) => Uint8Array;
```

### decodeAuth

*constant*

Decodes a complete single-key authorization without verifying its signature.

**Parameters**

- `b`: Binary authorization or lowercase hexadecimal encoding.

**Returns** The policy and signature as lowercase hexadecimal strings.

**Throws**

- BombyxError if the encoding, policy, or signature length is invalid, truncated, or has trailing bytes.

```ts
const decodeAuth: (b: Uint8Array | string) => Auth;
```

### authSigner

*constant*

Derives the address of the single-key policy revealed by an authorization.

**Parameters**

- `a`: Authorization containing the policy; its signature is not inspected.

**Returns** The signer address as 64 lowercase hexadecimal digits.

**Throws**

- BombyxError if the policy hexadecimal encoding, length, or format is invalid.

```ts
const authSigner: (a: Auth) => Hex32;
```

### AuthFile

*interface*

Represents a parsed AI service order authorization file without asserting signature validity.

```ts
interface AuthFile {
    /** Purpose of the signed authorization. */
    kind: AuthKind;
    /** AI service order ID as 96 lowercase hexadecimal digits. */
    order: Hex48;
    /** Message fields encoded as canonical text for the selected kind. */
    fields: AuthFields;
    /** Revealed single-key policy and signature; parsing does not verify the signature. */
    auth: Auth;
}
```

### parseAuthFile

*function*

Parses and validates the structure of a `bombyx-auth v1` authorization file.
Accepts LF or CRLF lines and an optional final newline; keys may be reordered but cannot repeat.

**Parameters**

- `text`: Complete authorization file text.

**Returns** Its kind, normalized order ID, fields, policy, and signature; no signature verification is performed.

**Throws**

- BombyxError if the header, keys, required fields, values, or authorization encoding are invalid.

```ts
function parseAuthFile(text: string): AuthFile;
```

### formatAuthFile

*function*

Formats an authorization file with field keys in lexical order and a final newline.
Only the policy and signature encoding is validated; other supplied fields are written unchanged.

**Parameters**

- `f`: Authorization file data to serialize.

**Returns** `bombyx-auth v1` text with kind and order first, sorted fields next, and authorization last.

**Throws**

- BombyxError if the policy or signature cannot be encoded.

```ts
function formatAuthFile(f: AuthFile): string;
```

### checkAuthFile

*function*

Checks an authorization file against the intended signer and message, then returns its digest.
Compares kind, order, and fields exactly and derives the address of the revealed policy; it does not verify the signature.

**Parameters**

- `f`: Parsed authorization file to inspect.
- `chainId`: Chain ID bytes, expected to be 48 bytes; length is not checked here.
- `signer`: Expected signer address as 64 lowercase hexadecimal digits.
- `order`: Expected AI service order ID.
- `kind`: Expected authorization purpose.
- `fields`: Expected canonical fields; amounts are decimal atoms.

**Returns** The 48-byte digest for verification by an ML-DSA-87 implementation.

**Throws**

- BombyxError with code `mismatch` if the request or signer differs, or a validation code if the policy or message fields are invalid.

```ts
function checkAuthFile(f: AuthFile, chainId: Uint8Array, signer: Hex32, order: Hex48, kind: AuthKind, fields: AuthFields): Uint8Array;
```

## Contracts

### MAX_SEEDS

*constant*

Maximum number of seeds in a program-derived account ID: 16.

```ts
const MAX_SEEDS = 16;
```

### MAX_SEED_LEN

*constant*

Maximum length of one program-derived account seed, in bytes: 32.

```ts
const MAX_SEED_LEN = 32;
```

### ACCOUNT_OVERHEAD_BYTES

*constant*

Account overhead included in storage deposits, in bytes: 400.

```ts
const ACCOUNT_OVERHEAD_BYTES = 400n;
```

### STORAGE_ATOMS_PER_BYTE

*constant*

Storage deposit charged per byte, in atoms: 1000 (1 BOMX = 100 000 000 atoms).

```ts
const STORAGE_ATOMS_PER_BYTE = 1000n;
```

### minBalance

*constant*

Calculates an account storage deposit as `(400 + len) * 1000` atoms.

**Parameters**

- `len`: Account data length in bytes, as a nonnegative safe integer.

**Returns** The storage deposit as a bigint in atoms.

**Throws**

- BombyxError with code `range` if `len` is negative, fractional, or not a safe integer.

```ts
const minBalance: (len: number) => bigint;
```

### PROGRAM_META_HEADER

*constant*

Program metadata header length used to calculate deployment deposits, in bytes: 33.

```ts
const PROGRAM_META_HEADER = 33;
```

### deployDeposit

*constant*

Calculates the combined storage deposit for program code and its metadata account.

**Parameters**

- `codeLen`: Program code length in bytes, as a nonnegative safe integer.

**Returns** The two account deposits as a bigint in atoms.

**Throws**

- BombyxError with code `range` if `codeLen` is negative, fractional, or not a safe integer.

```ts
const deployDeposit: (codeLen: number) => bigint;
```

### IdlType

*type*

Describes an unsigned integer, boolean, 32-byte ID, bounded byte string, or fixed byte array.
For `bytes`, `n` is the maximum payload length; for `array`, it is the exact length, both in bytes.

```ts
type IdlType = {
    /** Scalar wire type. */
    t: "u8" | "u16" | "u32" | "u64" | "bool" | "id";
} | {
    /** Variable-length bytes with a one-byte length prefix. */
    t: "bytes";
    /** Maximum payload length in bytes. */
    n: number;
} | {
    /** Fixed-length bytes without a length prefix. */
    t: "array";
    /** Exact payload length in bytes. */
    n: number;
};
```

### IdlField

*interface*

Describes a named instruction argument or event field and its encoded type.

```ts
interface IdlField {
    /** Field name used in argument maps or decoded events. */
    name: string;
    /** Wire type of the field. */
    type: IdlType;
}
```

### IdlInstruction

*interface*

Describes an instruction tag, ordered account requirements, and ordered arguments.

```ts
interface IdlInstruction {
    /** One-byte instruction discriminator, from 0 through 255. */
    tag: number;
    /** Name declared in the contract interface. */
    name: string;
    /** Required accounts in call order. */
    accounts: {
        /** Account role name. */
        name: string;
        /** Whether the instruction may modify the account. */
        writable: boolean;
        /** Whether the account must authorize the call. */
        signer: boolean;
    }[];
    /** Arguments in wire encoding order. */
    args: IdlField[];
}
```

### IdlEvent

*interface*

Describes a fixed-width contract event identified by an eight-byte topic.

```ts
interface IdlEvent {
    /** Event name, at most eight ASCII bytes. */
    name: string;
    /** Eight-byte, zero-padded event name in lowercase hexadecimal. */
    topic: string;
    /** Fixed-width fields in encoded order. */
    fields: IdlField[];
}
```

### Idl

*interface*

Contains the validated contract interface used to encode instructions and decode events.

```ts
interface Idl {
    /** Name declared in the contract interface. */
    name: string;
    /** Contract package version, distinct from the IDL format version. */
    version: string;
    /** Supported instruction definitions. */
    instructions: IdlInstruction[];
    /** Recognized contract event definitions. */
    events: IdlEvent[];
    /** Contract custom errors with unique names and codes. */
    errors: {
        /** Symbolic error name. */
        name: string;
        /** Integer custom error code, from 100 through 2147483647. */
        code: number;
    }[];
}
```

### fixedLen

*function*

Returns the encoded width of a fixed-size IDL type.

**Parameters**

- `ty`: Parsed IDL type.

**Returns** Its width in bytes, or null for a variable-length `bytes` type.

```ts
function fixedLen(ty: IdlType): number | null;
```

### parseIdl

*function*

Parses and validates a version 1 contract IDL JSON document.
Rejects unknown keys, duplicate names or tags, invalid types, oversized events, and invalid custom error codes.

**Parameters**

- `json`: Complete IDL JSON text, at most 16 KiB in UTF-8.

**Returns** The validated interface with parsed argument and event types.

**Throws**

- BombyxError with code `idl` if JSON syntax or any checked IDL constraint is invalid.

**Example**

```ts
import { parseIdl, encodeInstruction, toHex } from "@bombyx/sdk";
const idl = parseIdl(JSON.stringify({
  bombyx_idl: 1, name: "counter", version: "1.0.0",
  instructions: [{ tag: 0, name: "increment", accounts: [],
    args: [{ name: "amount", type: "u64" }] }],
  events: [], errors: [],
}));
console.log(toHex(encodeInstruction(idl, "increment", { amount: "1" })));
```

```ts
function parseIdl(json: string): Idl;
```

### ArgValue

*type*

Represents a contract instruction argument before encoding.
Integer text is canonical unsigned decimal; booleans use `true` or `false`; byte strings use `hex:` or `text:`.
IDs accept 64 hexadecimal digits or, when a network is supplied, address text.
Bigint, safe integer number, boolean, and Uint8Array inputs are accepted for the corresponding types.

```ts
type ArgValue = string | bigint | number | boolean | Uint8Array;
```

### EncodeOptions

*interface*

Controls address-text parsing when encoding contract instruction arguments.

```ts
interface EncodeOptions {
    /** If given, `id` arguments also accept address text for this network. */
    network?: Network;
}
```

### encodeInstruction

*function*

Encodes an instruction as its one-byte tag followed by its ordered argument values.

**Parameters**

- `idl`: Parsed contract interface.
- `ix`: Instruction name to encode.
- `args`: Exactly the named arguments declared by the instruction; numeric units are defined by the contract.
- `opts`: Optional network for parsing address-text ID arguments.

**Returns** Instruction data bytes, excluding account IDs and signatures.

**Throws**

- BombyxError if the instruction is absent, arguments are missing or extra, or values have invalid types, sizes, ranges, or address encodings.

```ts
function encodeInstruction(idl: Idl, ix: string, args: Record<string, ArgValue>, opts?: EncodeOptions): Uint8Array;
```

### DecodedEvent

*interface*

Contains a recognized contract event name and its ordered text field values.

```ts
interface DecodedEvent {
    /** Name declared in the contract interface. */
    name: string;
    /** Ordered name/value pairs: unsigned integers in decimal, booleans as `true`/`false`, IDs and arrays in lowercase hexadecimal. */
    fields: [
        string,
        string
    ][];
}
```

### decodeEvent

*function*

Decodes a contract log with the `EVT` prefix and an eight-byte event topic.

**Parameters**

- `idl`: Parsed interface containing event definitions.
- `log`: Raw log bytes.

**Returns** The decoded event, or null if the prefix, topic, length, or boolean encoding is invalid.

```ts
function decodeEvent(idl: Idl, log: Uint8Array): DecodedEvent | null;
```

### errorName

*constant*

Looks up a contract custom error name by its numeric code.

**Parameters**

- `idl`: Parsed interface containing error definitions.
- `code`: Custom error code returned by the contract.

**Returns** The declared name, or null when the code is unknown.

```ts
const errorName: (idl: Idl, code: number) => string | null;
```

### loaderId

*constant*

Derives the built-in contract loader ID.

**Returns** The loader ID as 64 lowercase hexadecimal digits.

```ts
const loaderId: () => Hex32;
```

### programMetaId

*constant*

Derives the metadata account ID for a program.

**Parameters**

- `program`: Program ID as 64 lowercase hexadecimal digits.

**Returns** The metadata account ID as 64 lowercase hexadecimal digits.

**Throws**

- BombyxError if the program ID is not a valid 32-byte lowercase hexadecimal value.

```ts
const programMetaId: (program: Hex32) => Hex32;
```

### programId

*constant*

Derives a program ID from its deployment transaction ID and index.

**Parameters**

- `txid`: Deployment transaction ID as 96 lowercase hexadecimal digits.
- `index`: Unsigned 16-bit program index in the deployment transaction.

**Returns** The program ID as 64 lowercase hexadecimal digits.

**Throws**

- BombyxError if the transaction ID is malformed or the index is outside 0 through 65535.
- RangeError if the index is fractional or nonfinite.

```ts
const programId: (txid: Hex48, index: number) => Hex32;
```

### encodeSeeds

*function*

Encodes seeds with a one-byte count and a one-byte length before each seed.

**Parameters**

- `seeds`: At most 16 seeds, each at most 32 bytes; empty seeds are allowed.

**Returns** The complete seed encoding.

**Throws**

- BombyxError with code `size` if there are too many seeds or a seed is too long.

```ts
function encodeSeeds(seeds: Uint8Array[]): Uint8Array;
```

### decodeSeeds

*function*

Decodes a complete seed encoding and enforces seed count and length limits.

**Parameters**

- `b`: Encoded count followed by length-prefixed seeds.

**Returns** Seed views into the supplied buffer.

**Throws**

- BombyxError with code `decode` for empty, truncated, or trailing data, or `size` when a limit is exceeded.

```ts
function decodeSeeds(b: Uint8Array): Uint8Array[];
```

### pda

*function*

Derives an account ID from a program ID and its ordered seeds.

**Parameters**

- `program`: Program ID as 64 lowercase hexadecimal digits.
- `seeds`: At most 16 seeds, each at most 32 bytes.

**Returns** The program-derived account ID as 64 lowercase hexadecimal digits.

**Throws**

- BombyxError if the program ID is malformed or seed count or length limits are exceeded.

```ts
function pda(program: Hex32, seeds: Uint8Array[]): Hex32;
```

## Verification

### Prepared

*interface*

Contains a wallet-prepared transaction and the claimed outputs spent by its signing inputs.

```ts
interface Prepared {
    /** Full transaction encoding returned by the wallet. */
    tx_hex: string;
    /** Encodings of the outputs spent by the signing inputs, in signing input order. */
    spent_hex: string[];
    /** txid claimed by the wallet. */
    txid: Hex48;
}
```

### Checked

*interface*

Contains decoded transaction details and locally calculated amounts after an intent check.
All monetary values here are bigint atoms (1 BOMX = 100 000 000 atoms).
Checks use the supplied spent outputs; they do not authenticate those outputs against node RPC or verify signatures.

```ts
interface Checked {
    /** Decoded transaction whose structure matched the requested intent. */
    tx: Tx;
    /** Recomputed transaction ID as 96 lowercase hexadecimal digits. */
    txid: Hex48;
    /** Decoded claimed spent outputs in signing-input order. */
    spent: Output[];
    /** Sum of claimed signing-input values in bigint atoms. */
    inputsTotal: bigint;
    /** Amount paid to the intended recipient in bigint atoms; zero for calls and deployments. */
    paid: bigint;
    /** Contract account deposit or deployment storage deposit in bigint atoms; zero for payments. */
    locked: bigint;
    /** Total value of change outputs in bigint atoms. */
    change: bigint;
    /** Change address, or null if there is no change. */
    changeAddress: Hex32 | null;
    /** Input total minus outputs and deposits, in bigint atoms. */
    fee: bigint;
}
```

### PaymentIntent

*interface*

Specifies the exact recipient, payment amount, and optional transaction fee cap.

```ts
interface PaymentIntent {
    /** Expected recipient address as 64 lowercase hexadecimal digits. */
    to: Hex32;
    /** Exact amount to pay in bigint atoms. */
    amount: bigint;
    /** Maximum accepted transaction fee in bigint atoms; omitted means no fee cap. */
    maxFee?: bigint;
}
```

### checkPayment

*function*

Checks that a prepared transfer pays exactly the requested amount to its recipient.
Requires pay-locked inputs owned by the revealed policies, pay-locked outputs, and at most one other change address.
The change address is reported but is not checked for wallet ownership; signatures and spent-output provenance are not verified.

**Parameters**

- `p`: Wallet-prepared transaction and claimed spent outputs.
- `intent`: Recipient address, exact payment in bigint atoms, and optional fee cap in bigint atoms.

**Returns** The decoded transfer, calculated fee, recipient payment, and change amounts.

**Throws**

- BombyxError if decoding fails, the transaction or claimed ID differs, input ownership or outputs fail checks, payment differs, outputs exceed inputs, or the fee exceeds the cap.

```ts
function checkPayment(p: Prepared, intent: PaymentIntent): Checked;
```

### CallIntent

*interface*

Specifies the contract call, deposit, and optional fuel and fee constraints to check.

```ts
interface CallIntent {
    /** Expected program ID as 64 lowercase hexadecimal digits. */
    program: Hex32;
    /** Exact account list and write permissions, in call order. */
    accounts: {
        /** Account ID as 64 lowercase hexadecimal digits. */
        id: Hex32;
        /** Whether the account may be modified. */
        writable: boolean;
    }[];
    /** Instruction data, in hex. */
    data: string;
    /** Expected deposit; omitted or null means the call must have no deposit. */
    deposit?: {
        /** Zero-based index in the call account list. */
        account: number;
        /** Deposit value in bigint atoms. */
        amount: bigint;
    } | null;
    /** Exact allowed fuel limit in fuel units, if supplied; otherwise this check does not constrain it. */
    fuel_limit?: bigint;
    /** Exact allowed fuel price in bigint atoms per fuel unit, if supplied. */
    fuel_price?: bigint;
    /** Maximum accepted transaction fee in bigint atoms; omitted means no fee cap. */
    maxFee?: bigint;
}
```

### checkCall

*function*

Checks that a prepared contract call matches its intended program, accounts, data, and deposit.
Optional fuel constraints must match when supplied; outputs must be change to at most one address.
The change address is reported but is not checked for wallet ownership; signatures and spent-output provenance are not verified.

**Parameters**

- `p`: Wallet-prepared transaction and claimed spent outputs.
- `intent`: Expected call details; deposit, fuel price, and fee cap use bigint atoms, while fuel limit is in fuel units.

**Returns** The decoded call, deposited amount, change, and fee calculated from the supplied spent outputs.

**Throws**

- BombyxError if decoding fails, the transaction or claimed ID differs, input ownership or outputs fail checks, call details differ, outputs plus deposit exceed inputs, or the fee exceeds the cap.

```ts
function checkCall(p: Prepared, intent: CallIntent): Checked;
```

### DeployIntent

*interface*

Specifies the program code and optional transaction fee cap for deployment.

```ts
interface DeployIntent {
    /** Program code, in hex. */
    code: string;
    /** Maximum accepted transaction fee in bigint atoms; omitted means no fee cap. */
    maxFee?: bigint;
}
```

### checkDeploy

*function*

Checks that a prepared deployment contains the intended program code and only change outputs.
Calculates the required storage deposits from code length and allows change to at most one address.
The change address is reported but is not checked for wallet ownership; signatures and spent-output provenance are not verified.

**Parameters**

- `p`: Wallet-prepared transaction and claimed spent outputs.
- `intent`: Expected code as hexadecimal text and optional fee cap in bigint atoms.

**Returns** The decoded deployment, calculated storage deposit, change, and fee.

**Throws**

- BombyxError if decoding fails, the transaction or claimed ID differs, input ownership or outputs fail checks, code differs, outputs plus deposit exceed inputs, or the fee exceeds the cap.

```ts
function checkDeploy(p: Prepared, intent: DeployIntent): Checked;
```

## Node RPC

### RpcError

*class*

```ts
class RpcError extends Error
```

Reports a JSON-RPC error returned by the node or detected in a response envelope.

#### RpcError.code

```ts
readonly code: number;
```

Numeric JSON-RPC error code; see RpcCode and the Node RPC reference.

#### RpcError.data

```ts
readonly data: unknown;
```

Optional error details supplied by the node.

#### RpcError.constructor

```ts
constructor(code: number, message: string, data?: unknown);
```

Creates a JSON-RPC error with optional details included in its message.

**Parameters**

- `code`: Numeric JSON-RPC error code.
- `message`: Error description.
- `data`: Optional error details; non-string values are JSON-serialized.

**Throws**

- TypeError if supplied details cannot be JSON-serialized.

### RpcCode

*constant*

Standard JSON-RPC and node-specific error codes; see the Node RPC reference.
`PARSE` and `INVALID_REQUEST` describe invalid JSON or request envelopes; `METHOD_NOT_FOUND`
and `INVALID_PARAMS` describe invalid calls; `INTERNAL` reports node failures or malformed responses.
`TX_REJECTED`, `WORK_REJECTED`, and `STALE_TEMPLATE` describe submission failures.
`WS_ONLY` and `TOO_MANY_SUBSCRIPTIONS` describe subscription restrictions; `SIMULATION_BUSY`
means the node cannot accept another contract simulation now.

```ts
const RpcCode: {
    readonly PARSE: -32700;
    readonly INVALID_REQUEST: -32600;
    readonly METHOD_NOT_FOUND: -32601;
    readonly INVALID_PARAMS: -32602;
    readonly INTERNAL: -32603;
    readonly TX_REJECTED: -32001;
    readonly WORK_REJECTED: -32002;
    readonly STALE_TEMPLATE: -32003;
    readonly WS_ONLY: -32004;
    readonly TOO_MANY_SUBSCRIPTIONS: -32005;
    readonly SIMULATION_BUSY: -32006;
};
```

### MAX_BATCH

*constant*

Maximum number of node RPC calls accepted by NodeRpc.batch: 50.

```ts
const MAX_BATCH = 50;
```

### Params

*type*

Positional or named JSON-RPC parameters.

```ts
type Params = Json[] | {
    /** Named method parameters as JSON values. */
    [k: string]: Json;
};
```

### RpcCall

*interface*

One method invocation in a node RPC batch.

```ts
interface RpcCall {
    /** Node RPC method name. */
    method: string;
    /** Optional positional or named parameters; omitted parameters become an empty array. */
    params?: Params;
}
```

### BatchResult

*type*

An individual batch result, containing either the returned value or its RPC error.

```ts
type BatchResult<T = unknown> = {
    /** Whether the operation succeeded. */
    ok: true;
    /** Returned value when the call succeeds. */
    result: T;
} | {
    /** Whether the operation succeeded. */
    ok: false;
    /** Error description or details when the operation fails. */
    error: RpcError;
};
```

### BlockRef

*type*

A best-chain block height or a 48-byte block ID encoded as 96 hexadecimal digits.

```ts
type BlockRef = number | Hex48;
```

### NodeInfo

*interface*

Node status, chain identity, and resource counts.

```ts
interface NodeInfo {
    /** Network name reported by the service. */
    network: string;
    /** 48-byte chain identifier as hexadecimal text. */
    chain_id: Hex48;
    /** Ledger height of the chain tip. */
    height: number;
    /** Mining height of the chain tip, used by order deadlines, anchors, and reward settlement. */
    mining_height: number;
    /** Ledger height of the latest final block. */
    final_height: number;
    /** Current chain-tip block ID. */
    tip: Hex48;
    /** Commitment to chain state after this block. */
    state_root: Hex48;
    /** Connected peer count. */
    peers: number;
    /** Pending transaction count and total encoded bytes. */
    mempool: {
        /** Number of pending transactions. */
        txs: number;
        /** Encoded size in bytes. */
        bytes: number;
    };
    /** Number of blocks awaiting their parent. */
    orphans: number;
    /** Node software version. */
    version: string;
}
```

### PeersInfo

*interface*

Peer address-book statistics and connected peer details.

```ts
interface PeersInfo {
    /** Counts of new and previously tried peer addresses. */
    book: {
        /** Number of peer addresses not yet tried. */
        new: number;
        /** Number of previously tried peer addresses. */
        tried: number;
    };
    /** Number of automatic outbound connections currently being dialed. */
    auto_outbound: number;
    /** Connected peers with IDs, network addresses, directions, and advertised heights. */
    peers: {
        /** Identifier of this entity. */
        id: number;
        /** Peer network address. */
        addr: string;
        /** Connection or entity category. */
        kind: "in" | "out" | "static";
        /** Best block height advertised by the peer. */
        best_height: number;
    }[];
}
```

### HeaderFields

*interface*

Ledger block header fields without the block's chain placement.

```ts
interface HeaderFields {
    /** Block header format version. */
    version: number;
    /** 48-byte chain identifier as hexadecimal text. */
    chain_id: Hex48;
    /** Ledger slot number. */
    slot: number;
    /** Slot start time in Unix seconds: genesis time plus slot times the slot length, or null on overflow. */
    time: number | null;
    /** Parent block ID. */
    parent: Hex48;
    /** Commitment to the mining blocks this block includes. */
    mined_root: Hex48;
    /** Commitment to the block’s transactions. */
    tx_root: Hex48;
    /** Commitment to chain state after this block. */
    state_root: Hex48;
    /** Hash of the vote key of the slot leader that signed this block. */
    leader_key: Hex48;
    /** Number of epochs finalized as of this block. */
    final_epochs: number;
    /** Commitment to the block's votes, evidence, and finality proof. */
    aux_root: Hex48;
    /** Serialized header encoded as hexadecimal text. */
    hex: string;
}
```

### BlockPlace

*interface*

A block's position on the chain.

```ts
interface BlockPlace {
    /** Identifier of this entity. */
    id: Hex48;
    /** Ledger height of the block. */
    height: number;
    /** Height of the last mining block included up to this block. */
    mining_height: number;
    /** Whether the block belongs to the current best chain. */
    active: boolean;
    /** Whether the block is final; final blocks are never reorganized. */
    final: boolean;
}
```

### BlockHeader

*type*

Decoded block header with its chain position.

```ts
type BlockHeader = BlockPlace & HeaderFields;
```

### MinedEntry

*interface*

A mining block included in a ledger block.

```ts
interface MinedEntry {
    /** Mining block ID. */
    id: Hex48;
    /** Mining height of the mining block. */
    height: number;
    /** Transaction ID of the mining block's coinbase. */
    coinbase: Hex48;
}
```

### BlockSummary

*interface*

Block metadata shared by the structured block responses.

```ts
interface BlockSummary extends BlockPlace {
    /** Encoded size in bytes. */
    size: number;
    /** Decoded block header fields. */
    header: HeaderFields;
    /** Mining blocks included by this block, in inclusion order. */
    mined: MinedEntry[];
    /** Counts of votes and evidence carried by this block, and whether it carries a finality proof. */
    aux: {
        /** Number of votes. */
        votes: number;
        /** Number of equivocation evidence items. */
        evidence: number;
        /** Whether the block carries a finality proof. */
        final_proof: boolean;
    };
}
```

### BlockV1

*type*

Block metadata with transaction IDs.

```ts
type BlockV1 = BlockSummary & {
    /** Transaction IDs in block order: included mining-block coinbases first, then transactions. */
    txids: Hex48[];
};
```

### BlockV2

*type*

Block metadata with transaction IDs and full transaction encodings.

```ts
type BlockV2 = BlockSummary & {
    /** Transactions in this result. */
    txs: {
        /** Transaction ID as 96 hexadecimal digits. */
        txid: Hex48;
        /** Serialized data encoded as hexadecimal text. */
        hex: string;
    }[];
};
```

### TxInfo

*interface*

A confirmed transaction and its position in the chain.

```ts
interface TxInfo {
    /** Serialized data encoded as hexadecimal text. */
    hex: string;
    /** Ledger height of the containing block. */
    height: number;
    /** Mining height of the containing block. */
    mining_height: number;
    /** Containing block ID. */
    block: Hex48;
    /** Zero-based position in the block, counting included mining-block coinbases first. */
    index: number;
    /** Whether the containing block is final. */
    final: boolean;
}
```

### TxStatus

*type*

The node’s current assessment of a transaction’s confirmation or conflict status.

```ts
type TxStatus = {
    /** Current transaction or AI service order status. */
    status: "mempool";
} | {
    /** Current transaction or AI service order status. */
    status: "confirmed";
    /** Ledger height of the containing block. */
    height: number;
    /** Whether the containing block is final. */
    final: boolean;
    /** Containing block ID, or null if the best chain changed during the lookup. */
    block: Hex48 | null;
} | {
    /** Current transaction or AI service order status. */
    status: "missing";
} | {
    /** Current transaction or AI service order status. */
    status: "conflicted";
} | {
    /** Current transaction or AI service order status. */
    status: "unknown";
};
```

### Utxo

*interface*

An unspent output belonging to an address.

```ts
interface Utxo {
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
    /** Zero-based transaction or output position in its containing object. */
    index: number;
    /** Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. */
    amount: U64;
    /** Mining height at which the output was created. */
    mining_height: number;
    /** Whether the output is a reward or seat fee paid at seat settlement. */
    coinbase: boolean;
}
```

### SeatStatus

*type*

Settlement status of a mining block's seat.

```ts
type SeatStatus = "pending" | "paid" | "burned";
```

### SeatInfo

*interface*

The seat of the best-chain mining block at a mining height.

```ts
interface SeatInfo {
    /** Mining block ID. */
    mblock_id: Hex48;
    /** Mining height of the mining block. */
    mining_height: number;
    /** `pending` until the reward settles 500 mining blocks later, then `paid` or `burned`. */
    status: SeatStatus;
}
```

### Settlement

*interface*

A seat settled by a ledger block and the outputs it created.

```ts
interface Settlement {
    /** Mining height of the settled mining block. */
    mining_height: number;
    /** Mining block ID. */
    mblock_id: Hex48;
    /** Whether the reward was paid or burned. */
    status: "paid" | "burned";
    /** Coinbase total of the mining block as a decimal string in atoms. */
    reward: U64;
    /** Fees the seat earned as leader, as a decimal string in atoms. */
    fees: U64;
    /** Outputs this block creates for the seat; empty when burned. Rewards keep the coinbase txid. */
    outputs: OutRef[];
}
```

### AddressTxs

*interface*

One page of confirmed address transactions and its continuation cursor.

```ts
interface AddressTxs {
    /** Transactions in this result. */
    txs: {
        /** Transaction ID as 96 hexadecimal digits. */
        txid: Hex48;
        /** Block height associated with this result. */
        height: number;
        /** Zero-based transaction or output position in its containing object. */
        index: number;
    }[];
    /** Cursor for the next address transaction page, or null when no cursor is returned. */
    next: string | null;
}
```

### TestTxResult

*type*

Transaction admission result without broadcasting the transaction.

```ts
type TestTxResult = {
    /** Whether the operation succeeded. */
    ok: true;
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
    /** Transaction fee as a decimal string in atoms. */
    fee: U64;
    /** Encoded size in bytes. */
    size: number;
} | {
    /** Whether the operation succeeded. */
    ok: false;
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
    /** Error description or details when the operation fails. */
    error: string;
};
```

### FeeEstimate

*interface*

Suggested fee rate and the requested confirmation target.

```ts
interface FeeEstimate {
    /** Fee rate in atoms per encoded transaction byte. */
    atoms_per_byte: U64 | number;
    /** Requested confirmation target in blocks. */
    blocks: number;
}
```

### OutRef

*interface*

An output reference with its amount and serialized output.

```ts
interface OutRef {
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
    /** Zero-based transaction or output position in its containing object. */
    index: number;
    /** Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. */
    amount: U64;
    /** Full output encoding as hexadecimal text. */
    txout_hex: string;
}
```

### OrderInfo

*interface*

Current escrow and bond outputs for an AI service order.

```ts
interface OrderInfo {
    /** Mining height of the chain tip. */
    mining_height: number;
    /** Current AI service order escrow output, or null if absent. */
    escrow: OutRef | null;
    /** Current provider bond output, or null if absent. */
    bond: OutRef | null;
    /** Whether a pending transaction spends this escrow output. */
    escrow_spent_in_mempool: boolean;
}
```

### Role

*type*

A participant role in an AI service order.

```ts
type Role = "customer" | "provider" | "gateway" | "arbitrator";
```

### OrdersOf

*interface*

Active AI service orders associated with an address.

```ts
interface OrdersOf {
    /** Mining height of the chain tip. */
    mining_height: number;
    /** AI service orders returned for the queried address. */
    orders: {
        /** AI service order ID as 96 hexadecimal digits. */
        order_id: Hex48;
        /** Roles held by the queried address in this AI service order. */
        roles: Role[];
        /** Current AI service order escrow output. */
        escrow: OutRef;
        /** Whether a pending transaction spends this escrow output. */
        escrow_spent_in_mempool: boolean;
    }[];
}
```

### AccountState

*interface*

Current contract account ownership, balance, executable flag, and data.

```ts
interface AccountState {
    /** Owning contract program ID, or the protocol ownership marker. */
    owner: Hex32;
    /** Account balance as a decimal string in atoms. */
    balance: U64;
    /** Whether the account contains executable contract code. */
    executable: boolean;
    /** Account or call data encoded as hexadecimal text. */
    data_hex: string;
}
```

### AccountInfo

*type*

Contract account state paired with its account ID.

```ts
type AccountInfo = AccountState & {
    /** Identifier of this entity. */
    id: Hex32;
};
```

### ContractReceipt

*interface*

Execution receipt for a contract transaction in a block.

```ts
interface ContractReceipt {
    /** Zero-based transaction index within the block. */
    tx: number;
    /** Whether the operation succeeded. */
    ok: boolean;
    /** Fuel units consumed by execution. */
    fuel_used: number;
    /** Contract execution exit code. */
    exit_code: number;
    /** Error description or details when the operation fails. */
    error: string | null;
    /** Returned contract bytes encoded as hexadecimal text. */
    return_hex: string;
    /** Contract-created outputs with their transaction output indices and amounts in atoms. */
    appended: {
        /** Zero-based transaction or output position in its containing object. */
        index: number;
        /** Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. */
        amount: U64;
        /** Full output encoding as hexadecimal text. */
        txout_hex: string;
    }[];
    /** Contract log payloads encoded as hexadecimal text. */
    logs_hex: string[];
    /** Program IDs identifying the source of each corresponding log. */
    log_programs: Hex32[];
}
```

### SimulateArgs

*interface*

Contract invocation to execute against a snapshot without publishing a transaction.

```ts
interface SimulateArgs {
    /** Program account ID to execute. */
    program: Hex32;
    /** Ordered contract account access list. */
    accounts: {
        /** Identifier of this entity. */
        id: Hex32;
        /** Whether the contract may modify this account. */
        writable: boolean;
    }[];
    /** Account or call data encoded as hexadecimal text. */
    data_hex: string;
    /** Maximum fuel units available to the simulation. */
    fuel: number;
    /** Optional deposit into an account in the ordered access list. */
    deposit?: {
        /** Zero-based index of the deposit destination in accounts. */
        account: number;
        /** Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. */
        amount: U64;
    };
    /** Addresses treated as authorized signers during simulation; no signatures are produced. */
    signers?: string[];
}
```

### SimulateResult

*interface*

Contract simulation outcome and the state changes it would produce.

```ts
interface SimulateResult {
    /** Current chain-tip block ID. */
    tip: Hex48;
    /** Block height associated with this result. */
    height: number;
    /** Whether the operation succeeded. */
    ok: boolean;
    /** Fuel units consumed by execution. */
    fuel_used: number;
    /** Contract execution exit code. */
    exit_code: number;
    /** Error description or details when the operation fails. */
    error: string | null;
    /** Returned contract bytes encoded as hexadecimal text. */
    return_hex: string;
    /** Contract log payloads encoded as hexadecimal text. */
    logs_hex: string[];
    /** Program IDs identifying the source of each corresponding log. */
    log_programs: Hex32[];
    /** Outputs the simulation would create, with amounts in decimal-string atoms. */
    appended: {
        /** Amount as a decimal string in atoms; 1 BOMX = 100 000 000 atoms. */
        amount: U64;
        /** Full output encoding as hexadecimal text. */
        txout_hex: string;
    }[];
    /** Accounts affected by the simulation; a null account denotes removal. */
    changed_accounts: {
        /** Identifier of this entity. */
        id: Hex32;
        /** Resulting account state, or null if the account would be removed. */
        account: AccountState | null;
    }[];
}
```

### Template

*interface*

A mining template containing the proposed header and block reward.

```ts
interface Template {
    /** Identifier of this entity. */
    id: Hex48;
    /** Mining height of the proposed mining block. */
    height: number;
    /** Proposed serialized block header as hexadecimal text. */
    header_hex: string;
    /** Block reward as a decimal string in atoms. */
    reward: U64;
    /** Ledger block ID the mining block anchors to. */
    anchor: Hex48;
    /** Hash of the vote key of the node that issued the template. */
    vote_key: Hex48;
}
```

### SubmitResult

*interface*

The node’s result after accepting submitted work.

```ts
interface SubmitResult {
    /** Submitted mining block ID. */
    block_id: Hex48;
    /** Whether the mining block was accepted or already known. */
    result: "accepted" | "already_known";
}
```

### AddressValidation

*interface*

Address validation outcome with decoded fields when valid.

```ts
interface AddressValidation {
    /** Whether the address passed validation. */
    valid: boolean;
    /** Network name reported by the service. */
    network?: string;
    /** Decoded 32-byte address hash as hexadecimal text when valid. */
    hex?: Hex32;
    /** Error description or details when the operation fails. */
    error?: string;
}
```

### RpcOptions

*interface*

Connection and Basic authentication options for a node RPC client.

```ts
interface RpcOptions {
    /** Node RPC HTTP endpoint URL. */
    url: string;
    /** Basic authentication username. */
    user: string;
    /** Basic authentication password. */
    password: string;
    /** Optional fetch-compatible transport; defaults to global fetch. */
    fetch?: Fetch;
}
```

### NodeRpc

*class*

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

#### NodeRpc.url

```ts
readonly url: string;
```

HTTP endpoint used for node RPC calls.

#### NodeRpc.constructor

```ts
constructor(o: RpcOptions);
```

Creates a node RPC client without opening a connection.

**Parameters**

- `o`: Endpoint, Basic authentication credentials, and optional fetch transport.

#### NodeRpc.authorization

```ts
get authorization(): string;
```

Returns the Basic authorization header value for an authenticated WebSocket upgrade.

**Returns** The complete Basic header value.

#### NodeRpc.call

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

Calls a node RPC method and unwraps its result without validating the result shape.

**Parameters**

- `method`: Node RPC method name.
- `params`: Positional or named parameters; defaults to an empty array.

**Returns** The node’s result cast to T.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.batch

```ts
batch(calls: RpcCall[]): Promise<BatchResult[]>;
```

Sends 1–50 node RPC calls together and returns their results in input order.

**Parameters**

- `calls`: Method names and optional parameters, in the desired result order.

**Returns** One success or error per call; missing responses become individual RpcError results.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RangeError if the batch is empty or exceeds MAX_BATCH.
- RpcError for a batch-level RPC error or a non-array batch response.
- TypeError if a non-array response is null or is not an object.

#### NodeRpc.getInfo

```ts
getInfo(): Promise<NodeInfo>;
```

Reads node status and chain identity.

**Returns** Node status and resource counts.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getPeers

```ts
getPeers(): Promise<PeersInfo>;
```

Lists connected peers and address-book statistics.

**Returns** Peer details and connection statistics.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getBlockHash

```ts
getBlockHash(height: number): Promise<Hex48 | null>;
```

Looks up the best-chain block ID at a height.

**Parameters**

- `height`: Block height.

**Returns** The block ID, or null if no block is found.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getSeat

```ts
getSeat(miningHeight: number): Promise<SeatInfo | null>;
```

Reads the seat of the best-chain mining block at a mining height.

**Parameters**

- `miningHeight`: Mining height.

**Returns** The mining block ID and seat status, or null if no mining block is at that height.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getSettlement

```ts
getSettlement(block: BlockRef): Promise<Settlement[] | null>;
```

Lists the seats a best-chain ledger block settles, in ascending mining height.

**Parameters**

- `block`: Best-chain ledger height or block ID.

**Returns** Settled seats with their created outputs, or null if the block is not on the best chain.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getBlock

```ts
getBlock(block: BlockRef, verbosity: 0): Promise<string | null>;
```

Reads a block in hexadecimal or structured form.

**Parameters**

- `block`: Best-chain height or block ID.
- `verbosity`: 0 returns block hex; 1 (the default) returns transaction IDs; 2 returns full transaction hex.

**Returns** The requested block representation, or null if not found.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

```ts
getBlock(block: BlockRef, verbosity?: 1): Promise<BlockV1 | null>;
```

Reads a block in hexadecimal or structured form.

**Parameters**

- `block`: Best-chain height or block ID.
- `verbosity`: 0 returns block hex; 1 (the default) returns transaction IDs; 2 returns full transaction hex.

**Returns** The requested block representation, or null if not found.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

```ts
getBlock(block: BlockRef, verbosity: 2): Promise<BlockV2 | null>;
```

Reads a block in hexadecimal or structured form.

**Parameters**

- `block`: Best-chain height or block ID.
- `verbosity`: 0 returns block hex; 1 (the default) returns transaction IDs; 2 returns full transaction hex.

**Returns** The requested block representation, or null if not found.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getBlockHeader

```ts
getBlockHeader(block: BlockRef): Promise<BlockHeader | null>;
```

Reads a decoded block header.

**Parameters**

- `block`: Best-chain height or block ID.

**Returns** The header and its hexadecimal encoding, or null if not found.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getTx

```ts
getTx(txid: Hex48): Promise<TxInfo | null>;
```

Reads a confirmed transaction.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** The serialized transaction and confirmation metadata, or null if not found.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.txStatus

```ts
txStatus(txid: Hex48, hex?: string): Promise<TxStatus>;
```

Checks a transaction’s current status.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.
- `hex`: Optional full transaction hex used by the node to assess conflicts.

**Returns** The node’s transaction status.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getUtxos

```ts
getUtxos(address: string): Promise<Utxo[]>;
```

Lists unspent outputs for an address.

**Parameters**

- `address`: Address accepted by the node RPC.

**Returns** Spendable outputs with amounts in decimal-string atoms; unsettled rewards are not included.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getAddressTxs

```ts
getAddressTxs(address: string, opts?: {
    before?: string;
    limit?: number;
}): Promise<AddressTxs>;
```

Reads a page of confirmed transactions involving an address.

**Parameters**

- `address`: Address accepted by the node RPC.
- `opts`: Optional before cursor from a previous next value and maximum result count.

**Returns** Transaction positions and the cursor for a subsequent page.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.addressesUsed

```ts
addressesUsed(addresses: string[]): Promise<boolean[]>;
```

Checks whether each address has appeared on the chain.

**Parameters**

- `addresses`: Addresses to check in result order.

**Returns** One usage flag per input address.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.sendRawTx

```ts
sendRawTx(hex: string): Promise<Hex48>;
```

Submits a serialized transaction to the node.

**Parameters**

- `hex`: Full transaction encoding as hexadecimal text.

**Returns** The accepted transaction ID.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.testTx

```ts
testTx(hex: string): Promise<TestTxResult>;
```

Checks transaction admission without broadcasting it.

**Parameters**

- `hex`: Full transaction encoding as hexadecimal text.

**Returns** An acceptance result with fee in atoms and size in bytes, or a rejection reason.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.estimateFee

```ts
estimateFee(targetBlocks?: number): Promise<FeeEstimate>;
```

Requests a fee-rate estimate for a confirmation target.

**Parameters**

- `targetBlocks`: Desired confirmation delay in blocks; defaults to 6.

**Returns** The estimated atoms per byte and target block count.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getMempool

```ts
getMempool(): Promise<Hex48[]>;
```

Lists transaction IDs in the node’s mempool.

**Returns** The pending transaction IDs.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getMempoolTx

```ts
getMempoolTx(txid: Hex48): Promise<string | null>;
```

Reads a transaction from the node’s mempool.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** Full transaction hex, or null if absent.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getOrder

```ts
getOrder(orderId: Hex48): Promise<OrderInfo>;
```

Reads the current escrow and bond of an AI service order.

**Parameters**

- `orderId`: AI service order ID as 96 hexadecimal digits.

**Returns** Order state at the reported mining height; absent outputs are null.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getOrdersOf

```ts
getOrdersOf(address: string): Promise<OrdersOf>;
```

Lists active AI service orders associated with an address.

**Parameters**

- `address`: Customer, provider, gateway, or arbitrator address.

**Returns** Order IDs, matching roles, and escrow state at the reported mining height.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getAccount

```ts
getAccount(id: Hex32): Promise<AccountInfo | null>;
```

Reads a contract account’s current state.

**Parameters**

- `id`: Contract account ID as 64 hexadecimal digits.

**Returns** Account state with balance in atoms, or null if absent.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getReceipts

```ts
getReceipts(blockId: Hex48): Promise<ContractReceipt[] | null>;
```

Reads contract execution receipts for a block.

**Parameters**

- `blockId`: Block ID as 96 hexadecimal digits.

**Returns** The block’s execution receipts, or null if unavailable.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.simulateCall

```ts
simulateCall(a: SimulateArgs): Promise<SimulateResult>;
```

Simulates a contract call against the node’s current state.

**Parameters**

- `a`: Program, ordered account access list, call data, fuel limit, and optional deposit and signers.

**Returns** Execution outcome and proposed account changes without persisting them.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.getTemplate

```ts
getTemplate(payee: string): Promise<Template>;
```

Requests a mining template paying rewards to an address.

**Parameters**

- `payee`: Reward destination address.

**Returns** Template ID, header hex, reward in atoms, anchor, and vote key.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.submitWork

```ts
submitWork(headerHex: string, certVersion: number, certHex: string): Promise<SubmitResult>;
```

Submits a completed block header and proof certificate.

**Parameters**

- `headerHex`: Serialized block header as hexadecimal text.
- `certVersion`: Certificate format version.
- `certHex`: Serialized proof certificate as hexadecimal text.

**Returns** Mining block ID and whether it was accepted or already known.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.validateAddress

```ts
validateAddress(str: string): Promise<AddressValidation>;
```

Asks the node to validate and decode an address.

**Parameters**

- `str`: Address string to validate.

**Returns** Validity and decoded network and address hash, or an error description.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.ban

```ts
ban(ip: string, seconds?: number): Promise<true>;
```

Bans an IP address for a specified duration.

**Parameters**

- `ip`: IP address to ban.
- `seconds`: Ban duration in seconds; defaults to 86 400.

**Returns** True when the node accepts the ban.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.unban

```ts
unban(ip: string): Promise<boolean>;
```

Removes an IP address from the node’s ban list.

**Parameters**

- `ip`: IP address to unban.

**Returns** Whether a ban was removed.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.listBanned

```ts
listBanned(): Promise<{
    ip: string;
    until: number;
}[]>;
```

Lists the node’s current IP bans.

**Returns** Banned IP addresses with expiration times in Unix seconds.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.stop

```ts
stop(): Promise<"stopping">;
```

Requests an orderly node shutdown.

**Returns** The string stopping when the request is accepted.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.
- RpcError if the node reports an RPC error or the response envelope is invalid.

#### NodeRpc.socket

```ts
socket(opts?: SocketOptions): Promise<RpcSocket>;
```

Opens an authenticated WebSocket connection at the node RPC endpoint.

**Parameters**

- `opts`: Optional authenticated WebSocket factory; HTTP and HTTPS schemes become WS and WSS.

**Returns** The connected RPC socket.

**Throws**

- Error if no global WebSocket is available or the connection fails before opening; factory errors propagate.

### TipEvent

*interface*

A chain-tip notification with the number of disconnected blocks.

```ts
interface TipEvent {
    /** Identifier of this entity. */
    id: Hex48;
    /** Ledger height of the new tip. */
    height: number;
    /** Mining height of the new tip. */
    mining_height: number;
    /** Number of blocks removed from the best chain during a tip change. */
    disconnected: number;
}
```

### TxEvent

*interface*

A transaction notification containing its transaction ID.

```ts
interface TxEvent {
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
}
```

### AddrEvent

*interface*

An address activity notification; height is present for confirmed activity.

```ts
interface AddrEvent {
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
    /** Block height associated with this result. */
    height?: number;
}
```

### WebSocketLike

*interface*

The WebSocket operations required by RpcSocket.

```ts
interface WebSocketLike {
    /** WebSocket connection state using the standard numeric state values. */
    readonly readyState: number;
    /**
     * Sends a text frame on the connection.
     * @param data - Serialized JSON-RPC request.
     * @returns Nothing.
     * @throws Transport-specific errors if the frame cannot be sent.
     */
    send(data: string): void;
    /**
     * Requests closure of the connection.
     * @param code - Optional WebSocket close status code.
     * @param reason - Optional close reason.
     * @returns Nothing.
     * @throws Transport-specific errors if closing fails.
     */
    close(code?: number, reason?: string): void;
    /**
     * Registers a WebSocket lifecycle or message listener.
     * @param type - Event name.
     * @param fn - Callback receiving text data or close details when available.
     * @returns Nothing.
     */
    addEventListener(type: "open" | "message" | "close" | "error", fn: (ev: {
        /** Message payload supplied by the WebSocket implementation. */
        data?: unknown;
        /** WebSocket close status code, when available. */
        code?: number;
        /** WebSocket close reason, when available. */
        reason?: string;
    }) => void): void;
}
```

### SocketOptions

*interface*

Optional factory for creating an authenticated WebSocket connection.

```ts
interface SocketOptions {
    /**
     * Creates an authenticated connection from a URL and authorization header.
     * Supply a factory that supports authentication headers; browser WebSocket constructors cannot set these headers directly.
     * @param url - WebSocket endpoint URL.
     * @param authorization - Complete Basic authorization header value.
     * @returns A WebSocket-like transport.
     * @throws Connection factory errors propagate.
     */
    connect?: (url: string, authorization: string) => WebSocketLike;
}
```

### Subscription

*class*

```ts
class Subscription<T> implements AsyncIterable<T>
```

Queues subscription events for async iteration until ended or unsubscribed.

#### Subscription.id

```ts
readonly id: string;
```

Identifier of this entity.

#### Subscription.topic

```ts
readonly topic: string;
```

Node RPC subscription topic.

#### Subscription.constructor

```ts
constructor(id: string, topic: string, sock: RpcSocket);
```

Creates a subscription associated with an RPC socket.

**Parameters**

- `id`: Subscription ID returned by the node.
- `topic`: Subscribed topic, such as newtip or addr:<address>.
- `sock`: Socket used to send unsubscribe requests.

#### Subscription.push

```ts
push(v: T): void;
```

Queues an event or delivers it to a waiting iterator unless the subscription has ended.

**Parameters**

- `v`: Event value to deliver.

**Returns** Nothing.

#### Subscription.end

```ts
end(): void;
```

Ends the subscription locally and completes waiting iterators.
Already queued events remain available; no unsubscribe request is sent.

**Returns** Nothing.

#### Subscription.forEach

```ts
forEach(fn: (v: T) => void | Promise<void>): Promise<void>;
```

Calls a callback sequentially for each subscription event.

**Parameters**

- `fn`: Callback to run for each event; returned promises are awaited.

**Returns** A promise that resolves when iteration ends.

**Throws**

- The callback’s error if processing an event fails.

#### Subscription.unsubscribe

```ts
unsubscribe(): Promise<boolean>;
```

Ends local delivery and asks the node to remove the subscription.

**Returns** The node’s unsubscribe result, or false if already ended or the socket is closed.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### Subscription.[Symbol.asyncIterator]

```ts
[Symbol.asyncIterator](): AsyncIterator<T>;
```

Creates an iterator that consumes queued and future subscription events.

**Returns** An async iterator whose return operation unsubscribes and suppresses unsubscribe errors.

### RpcSocket

*class*

```ts
class RpcSocket
```

Sends node RPC calls and receives subscription events over a WebSocket.

#### RpcSocket.closed

```ts
readonly closed: Promise<{
    code: number;
    reason: string;
}>;
```

Resolves with the WebSocket close code and reason when the connection closes.

#### RpcSocket.connect

```ts
static connect(url: string, authorization: string, opts?: SocketOptions): Promise<RpcSocket>;
```

Opens a WebSocket and attaches node RPC response and subscription handlers.

**Parameters**

- `url`: WebSocket endpoint URL.
- `authorization`: Complete authorization header value supplied to the connection factory.
- `opts`: Optional connection factory; otherwise attempts to pass headers to the global WebSocket constructor.

**Returns** The socket once the open event arrives.

**Throws**

- Error if the global WebSocket is unavailable, the connection errors, or it closes before opening; factory errors propagate.

#### RpcSocket.call

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

Sends a node RPC request over the open socket.

**Parameters**

- `method`: Node RPC method name.
- `params`: Positional or named parameters; defaults to an empty array.

**Returns** The matching response result cast to T.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.subscribe

```ts
subscribe<T = unknown>(topic: string): Promise<Subscription<T>>;
```

Subscribes to node RPC notifications for a topic.

**Parameters**

- `topic`: newtip, newtx, or addr:<address>.

**Returns** An async iterable subscription, including events queued before its ID response.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.subscribeTips

```ts
subscribeTips(): Promise<Subscription<TipEvent>>;
```

Subscribes to chain-tip changes.

**Returns** An async iterable of tip events.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.subscribeTxs

```ts
subscribeTxs(): Promise<Subscription<TxEvent>>;
```

Subscribes to transaction notifications.

**Returns** An async iterable of transaction events.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.subscribeAddress

```ts
subscribeAddress(address: string): Promise<Subscription<AddrEvent>>;
```

Subscribes to activity involving an address.

**Parameters**

- `address`: Address to watch.

**Returns** An async iterable of address events.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.forget

```ts
forget(id: string): Promise<boolean>;
```

Removes a subscription locally and asks the node to unsubscribe it.

**Parameters**

- `id`: Subscription ID to remove.

**Returns** The node’s result, or false if the socket is closed.

**Throws**

- RpcError if the node rejects the request; connection and send errors propagate.

#### RpcSocket.close

```ts
close(): Promise<void>;
```

Closes the WebSocket and waits for pending calls and subscriptions to end.

**Returns** A promise resolved after the connection closes.

## Explorer

### ExplorerStats

*interface*

Explorer indexing progress, chain statistics, and supply amounts; chain fields may be null before indexing has caught up.

```ts
interface ExplorerStats {
    /** Network name reported by the service. */
    network: string;
    /** Indexed ledger tip height, or null before indexing begins. */
    height: number | null;
    /** Indexed chain-tip block ID, or null before indexing begins. */
    tip: Hex48 | null;
    /** Highest block height indexed by the explorer, or null before indexing begins. */
    indexed_height: number | null;
    /** Node-reported ledger height, or null if unavailable. */
    node_height: number | null;
    /** Node-reported ledger height of the latest final block, or null if unavailable. */
    final_height: number | null;
    /** Mining height of the indexed tip, or null before indexing begins. */
    mining_height: number | null;
    /** Circulating supply as a decimal string in atoms; rewards awaiting settlement are excluded. */
    supply_atoms: U64;
    /** Issued supply as BOMX decimal text. */
    supply_bomx: string;
    /** Total contract account balances as a decimal string in atoms. */
    in_contracts_atoms: U64;
    /** Reward for the next mining block as a decimal string in atoms. */
    block_reward_atoms: U64;
    /** Number of transactions in the node mempool, or null if the node has not been reached. */
    mempool_txs: number | null;
    /** Average block interval in seconds over up to the last 100 blocks; null when no interval is available. */
    avg_block_secs_last_100: number | null;
    /** Error description or details when the operation fails. */
    error?: string;
}
```

### ExplorerBlock

*interface*

Indexed ledger block metadata, fees, and seat settlement amounts.

```ts
interface ExplorerBlock {
    /** Ledger height of the block. */
    height: number;
    /** Identifier of this entity. */
    id: Hex48;
    /** Ledger slot number. */
    slot: number;
    /** Block time in Unix seconds. */
    timestamp: number;
    /** Height of the last mining block included up to this block. */
    mining_height: number;
    /** Whether the block is final according to the node. */
    final: boolean;
    /** Number of entries in `txids`: included mining-block coinbases, then transactions. */
    txs: number;
    /** Number of included mining blocks. */
    mined_blocks: number;
    /** Encoded size in bytes. */
    size: number;
    /** Total non-coinbase transaction fees as a decimal string in atoms. */
    fees_atoms: U64;
    /** Portion of the fees from AI service order settlement, as a decimal string in atoms. */
    order_fees_atoms: U64;
    /** Rewards and seat fees paid by seats settling in this block, as a decimal string in atoms. */
    settled_atoms: U64;
    /** Rewards and seat fees of seats burned in this block, as a decimal string in atoms. */
    burned_atoms: U64;
    /** Additional fields returned by the service. */
    [k: string]: unknown;
}
```

### ExplorerBlockDetail

*type*

Indexed ledger block metadata with header fields, included mining blocks, and transaction IDs.

```ts
type ExplorerBlockDetail = ExplorerBlock & {
    /** Parent block ID. */
    parent: Hex48;
    /** Hash of the vote key of the slot leader that signed this block. */
    leader_key: Hex48;
    /** Number of epochs finalized as of this block. */
    final_epochs: number;
    /** Commitment to the block’s transactions. */
    tx_root: Hex48;
    /** Included mining block IDs, matching the first entries of `txids`. */
    mined: Hex48[];
    /** Included mining-block coinbases, then transactions, in block order. */
    txids: Hex48[];
    /** Settlement entries created by this block, positioned after `txids`. */
    settled_txids: Hex48[];
};
```

### ExplorerSeat

*interface*

Settlement state of a mining block's seat.

```ts
interface ExplorerSeat {
    /** Mining block ID. */
    mblock_id: Hex48;
    /** Mining height of the mining block. */
    mining_height: number;
    /** Ledger height of the block that included the mining block. */
    included_height: number;
    /** Coinbase transaction ID of the mining block. */
    coinbase: Hex48;
    /** `pending` until the seat settles, then `paid` or `burned`. */
    status: "pending" | "paid" | "burned";
    /** Ledger height of the settling block, once settled. */
    settled_height?: number;
    /** Fees the seat earned as leader, as a decimal string in atoms, once settled. */
    fees_atoms?: U64;
}
```

### ExplorerLock

*interface*

A payment, bond, or escrow lock with its corresponding destination or order fields.

```ts
interface ExplorerLock {
    /** Output lock category: payment, provider bond, or AI service order escrow. */
    lock: "pay" | "bond" | "escrow";
    /** Payment destination or queried address. */
    address?: string;
    /** Provider address for a bond or AI service order. */
    provider?: string;
    /** AI service order ID associated with a bond, or null for an unassigned bond. */
    order?: Hex48 | null;
    /** AI service order ID as 96 hexadecimal digits. */
    order_id?: Hex48;
}
```

### ExplorerTx

*interface*

Indexed transaction details, including input and output locks and any contract receipt.

```ts
interface ExplorerTx {
    /** Transaction ID as 96 hexadecimal digits. */
    txid: Hex48;
    /** Ledger height of the containing block, or null if unconfirmed. */
    height: number | null;
    /** Containing block ID, or null if unconfirmed. */
    block_id: Hex48 | null;
    /** Zero-based position in the block, counting included mining-block coinbases first, or null if unconfirmed. */
    index: number | null;
    /** Block time in Unix seconds, or null if unconfirmed. */
    timestamp: number | null;
    /** Whether the containing block is final according to the node. */
    final: boolean;
    /** Transaction kind; `settlement` marks a reward or seat-fee entry created at seat settlement. */
    kind: "coinbase" | "transfer" | "order" | "deploy" | "call" | "settlement";
    /** Seat of a coinbase or settlement entry. */
    seat?: ExplorerSeat;
    /** Settlement entry kind. */
    entry?: "reward" | "seat_fees";
    /** Total output value of a settlement entry as a decimal string in atoms. */
    value_atoms?: U64;
    /** AI service order transition performed by this transaction. */
    order_action?: string;
    /** AI service order ID as 96 hexadecimal digits. */
    order_id?: Hex48;
    /** Spent output references and their resolved lock and value when available. */
    inputs: (ExplorerLock & {
        /** Transaction ID as 96 hexadecimal digits. */
        txid: Hex48;
        /** Zero-based transaction position in the block, or null if unconfirmed. */
        index: number;
        /** Output amount as a decimal string in atoms; null when unavailable. */
        value_atoms: U64 | null;
    })[];
    /** Declared and contract-created outputs in output-index order. */
    outputs: (ExplorerLock & {
        /** Zero-based transaction position in the block, or null if unconfirmed. */
        index: number;
        /** Whether contract execution appended this output after the declared outputs. */
        appended: boolean;
        /** Output amount as a decimal string in atoms; null when unavailable. */
        value_atoms: U64;
        /** Spending transaction ID, or null for an unspent output. */
        spent_by?: Hex48 | null;
    })[];
    /** Transaction fee as a decimal string in atoms; null when unavailable. */
    fee_atoms: U64 | null;
    /** Amount entering contract accounts as a decimal string in atoms. */
    contract_in_atoms?: U64;
    /** Contract deployment or invocation details. */
    contract?: {
        /** Contract program account ID. */
        program_id: Hex32;
        /** Ordered contract account access list. */
        accounts: {
            /** Identifier of this entity. */
            id: Hex32;
            /** Whether the contract may modify this account. */
            writable: boolean;
        }[];
        /** Encoded deployed program size in bytes. */
        code_bytes?: number;
    };
    /** Contract execution receipt associated with this transaction. */
    receipt?: {
        /** Whether the operation succeeded. */
        ok: boolean;
        /** Fuel units consumed by execution. */
        fuel_used: number;
        /** Contract log payloads encoded as hexadecimal text. */
        logs: string[];
        /** Program IDs identifying the source of each corresponding log. */
        log_programs: Hex32[];
    };
    /** Encoded size in bytes; absent for settlement entries. */
    size?: number;
    /** Additional fields returned by the service. */
    [k: string]: unknown;
}
```

### ExplorerAccount

*interface*

The latest contract account state fetched from the node.

```ts
interface ExplorerAccount {
    /** Identifier of this entity. */
    id: Hex32;
    /** Network name reported by the service. */
    network: string;
    /** Source of this account state; always the node. */
    source: "node";
    /** Highest block height indexed by the explorer, or null before indexing begins. */
    indexed_height: number | null;
    /** Node chain-tip height at which the account state was read. */
    node_height: number;
    /** `latest` when the node has the account; `absent` when only indexed history remains, in which case the state fields are omitted. */
    state: "latest" | "absent";
    /** Owning contract program ID, or the protocol ownership marker; present when state is `latest`. */
    owner?: Hex32;
    /** Whether the owner is the loader, no owner, or a contract program; present when state is `latest`. */
    owner_kind?: "loader" | "unowned" | "program";
    /** Whether the account contains executable contract code; present when state is `latest`. */
    executable?: boolean;
    /** Balance as a decimal string in atoms; present when state is `latest`. */
    balance_atoms?: U64;
    /** Balance as BOMX decimal text; present when state is `latest`. */
    balance_bomx?: string;
    /** Total account data length in bytes; present when state is `latest`. */
    data_len?: number;
    /** First 256 bytes of account data as hexadecimal text; present when state is `latest`. */
    data_hex?: string;
    /** Whether data_hex omits part of the stored account data; present when state is `latest`. */
    data_truncated?: boolean;
    /** Commitment to the full account value; present when state is `latest`. */
    value_hash?: Hex48;
    /** Page of indexed transactions that referenced the account, newest first. */
    txs: {
        /** Transaction ID. */
        txid: Hex48;
        /** Block height of the transaction. */
        height: number;
        /** Whether the transaction succeeded. */
        ok: boolean;
        /** Whether the account was writable in the call. */
        writable: boolean;
        /** Whether the account was the called program. */
        program: boolean;
        /** Whether the transaction deployed the account. */
        deploy: boolean;
    }[];
}
```

### ExplorerAddress

*interface*

Address balances, mining totals, and a page of indexed transactions.

```ts
interface ExplorerAddress {
    /** Payment destination or queried address. */
    address: string;
    /** Unspent payment balance as a decimal string in atoms. */
    balance_atoms: U64;
    /** Rewards of included mining blocks whose seats have not settled, as a decimal string in atoms. */
    pending_atoms: U64;
    /** Amount locked in provider bonds as a decimal string in atoms. */
    bonded_atoms: U64;
    /** Total settled rewards and seat fees as a decimal string in atoms. */
    mined_atoms: U64;
    /** Total settled rewards and seat fees as BOMX decimal text. */
    mined_bomx: string;
    /** Number of paid seats whose coinbase paid the address. */
    mined_blocks: number;
    /** Total indexed transaction count for the address. */
    tx_count: number;
    /** Transactions in this result. */
    txs: {
        /** Transaction ID as 96 hexadecimal digits. */
        txid: Hex48;
        /** Block height associated with this result. */
        height: number;
        /** Signed balance change as a decimal string in atoms. */
        delta_atoms: string;
        /** Additional fields returned by the service. */
        [k: string]: unknown;
    }[];
    /** Additional fields returned by the service. */
    [k: string]: unknown;
}
```

### ExplorerOrder

*interface*

Indexed AI service order participants, amounts, deadlines, and event history.

```ts
interface ExplorerOrder {
    /** AI service order ID as 96 hexadecimal digits. */
    order_id: Hex48;
    /** Current transaction or AI service order status. */
    status: "open" | "closing" | "pending_delivery" | "disputed" | "closed";
    /** Customer address for the AI service order. */
    customer: string;
    /** Provider address for a bond or AI service order. */
    provider: string;
    /** AI service order budget as a decimal string in atoms. */
    budget_atoms: U64;
    /** Cumulative settled amount as a decimal string in atoms. */
    settled_atoms: U64;
    /** Latest receipt or preauthorization sequence number. */
    seq: number | string;
    /** Assessed provider penalty as a decimal string in atoms. */
    penalty_atoms: U64;
    /** Challenge, review, and arbitration durations in blocks, plus any active deadline block heights. */
    deadlines: Record<string, number>;
    /** Indexed AI service order transitions in the returned history. */
    events: {
        /** Block height associated with this result. */
        height: number;
        /** Transaction ID as 96 hexadecimal digits. */
        txid: Hex48;
        /** AI service order transition name. */
        action: string;
        /** Cumulative settled amount as a decimal string in atoms. */
        settled_atoms: U64;
    }[];
    /** Additional fields returned by the service. */
    [k: string]: unknown;
}
```

### SupplyRange

*interface*

A mining-height interval with a constant block reward.

```ts
interface SupplyRange {
    /** First mining height in the reward interval, inclusive. */
    height_from: number;
    /** Last mining height in the reward interval, inclusive. */
    height_to: number | null;
    /** Block reward as a decimal string in atoms. */
    reward_atoms: U64;
}
```

### SearchHit

*interface*

An explorer search result identifying a block, transaction, address, or AI service order.

```ts
interface SearchHit {
    /** Connection or entity category. */
    kind: "block" | "tx" | "address" | "order";
    /** Identifier or address to use for the matching explorer lookup. */
    key: string;
}
```

### Page

*interface*

Pagination options for explorer block and address queries.

```ts
interface Page {
    /** Exclusive block-height cursor for older results. */
    before?: number;
    /** Maximum number of results requested. */
    limit?: number;
}
```

### Explorer

*class*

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

#### Explorer.constructor

```ts
constructor(o: {
    url: string;
    fetch?: Fetch;
});
```

Creates an explorer client without making a request.

**Parameters**

- `o`: Explorer base URL and optional fetch-compatible transport; defaults to global fetch.

#### Explorer.get

```ts
get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>;
```

Requests JSON from an explorer API path.

**Parameters**

- `path`: Path appended to the base URL, beginning with a slash.
- `query`: Query values; undefined entries are omitted and values are URL-encoded.

**Returns** The parsed response body cast to T without shape validation.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

#### Explorer.stats

```ts
stats(): Promise<ExplorerStats>;
```

Reads explorer statistics.

**Returns** Chain status, indexing progress, and supply amounts.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

#### Explorer.blocks

```ts
blocks(p?: Page): Promise<ExplorerBlock[]>;
```

Lists indexed blocks.

**Parameters**

- `p`: Optional exclusive before height and result limit.

**Returns** The returned page of block summaries.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

#### Explorer.block

```ts
block(heightOrId: number | Hex48): Promise<ExplorerBlockDetail | null>;
```

Looks up an indexed block by height or ID.

**Parameters**

- `heightOrId`: Block height or 96-digit hexadecimal block ID.

**Returns** Block details, or null on HTTP 404.

**Throws**

- HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

#### Explorer.tx

```ts
tx(txid: Hex48): Promise<ExplorerTx | null>;
```

Looks up an indexed transaction.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** Transaction details, or null on HTTP 404.

**Throws**

- HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

#### Explorer.account

```ts
account(id: Hex32): Promise<ExplorerAccount | null>;
```

Reads the latest contract account state.

**Parameters**

- `id`: Account ID as 64 hexadecimal digits.

**Returns** Account details, or null on HTTP 404.

**Throws**

- HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

#### Explorer.address

```ts
address(addr: string, p?: Page): Promise<ExplorerAddress | null>;
```

Reads balances and a page of transactions for an address.

**Parameters**

- `addr`: Address to look up.
- `p`: Optional exclusive before height and transaction limit.

**Returns** Address details, or null on HTTP 404.

**Throws**

- HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

#### Explorer.order

```ts
order(id: Hex48): Promise<ExplorerOrder | null>;
```

Looks up an AI service order.

**Parameters**

- `id`: AI service order ID as 96 hexadecimal digits.

**Returns** Order details, or null on HTTP 404.

**Throws**

- HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

#### Explorer.mempool

```ts
mempool(limit?: number): Promise<{
    txid: Hex48;
    size: number;
    fee_atoms?: U64 | null;
}[]>;
```

Lists pending transactions reported by the explorer.

**Parameters**

- `limit`: Optional maximum result count.

**Returns** Transaction IDs, sizes in bytes, and fees in decimal-string atoms when available.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

#### Explorer.supply

```ts
supply(range?: {
    from?: number;
    to?: number;
}): Promise<SupplyRange[]>;
```

Reads the block-reward schedule over a mining-height range.

**Parameters**

- `range`: Optional start and end mining heights.

**Returns** Intervals with their block rewards in decimal-string atoms.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

#### Explorer.search

```ts
search(q: string): Promise<SearchHit | null>;
```

Searches the explorer for a block, transaction, address, or AI service order.

**Parameters**

- `q`: Block height, ID, or address to resolve.

**Returns** A matching entity and lookup key, or null on HTTP 404.

**Throws**

- HttpError for non-404 unsuccessful responses or invalid JSON; transport errors propagate.

## Wallet

### AmountJson

*interface*

A token amount expressed as decimal atoms and BOMX text; 1 BOMX = 100 000 000 atoms.

```ts
interface AmountJson {
    /** Amount as a decimal string in atoms. */
    atoms: U64;
    /** Amount as BOMX text; 1 BOMX = 100 000 000 atoms. */
    bomx: string;
}
```

### WalletStatus

*interface*

Wallet lock, address-generation, and node-connection status.

```ts
interface WalletStatus {
    /** Network name reported by the wallet. */
    network: string;
    /** Whether the wallet is locked. */
    locked: boolean;
    /** Whether the wallet can observe addresses but cannot sign. */
    watch_only: boolean;
    /** Automatic lock interval in seconds, or null when disabled. */
    idle_lock_secs: number | null;
    /** Latest reported node block height, or null when unavailable. */
    node_height: number | null;
    /** Whether the wallet can reach its node. */
    node_reachable: boolean;
    /** Next wallet address derivation index. */
    next_index: number;
    /** Whether explorer access is configured. */
    explorer: boolean;
}
```

### WalletBalance

*interface*

Wallet balance and per-address coin totals.

```ts
interface WalletBalance {
    /** Combined wallet balance. */
    total: AmountJson;
    /** Next wallet address derivation index. */
    next_index: number;
    /** Per-address balances and coin counts. */
    addresses: {
        /** Wallet address derivation index. */
        index: number;
        /** Wallet address in text form. */
        address: string;
        /** Amount as a decimal string in atoms. */
        atoms: U64;
        /** Amount as BOMX text; 1 BOMX = 100 000 000 atoms. */
        bomx: string;
        /** Number of coins associated with this address. */
        coins: number;
    }[];
}
```

### WalletHistory

*interface*

Wallet transaction history and its availability.

```ts
interface WalletHistory {
    /** Whether transaction history is available. */
    available: boolean;
    /** Source of the returned history. */
    source?: "node";
    /** Whether the returned history was truncated. */
    truncated: boolean;
    /** Wallet transaction entries. */
    txs: {
        /** Transaction ID as 96 lowercase hex digits. */
        txid: Hex48;
        /** Confirmation block height, or null for an unconfirmed transaction. */
        height: number | null;
        /** Signed balance change as a decimal string in atoms. */
        delta_atoms: string;
        /** Signed balance change as BOMX text. */
        delta_bomx: string;
    }[];
}
```

### SendPrepared

*type*

A prepared payment and the wallet summary awaiting confirmation.
Includes the preparation ID, signed transaction hex, spent-output hex in signing-input order, txid, fee, change, input total, input count, byte size, and expiry in seconds; amount objects contain decimal atoms and BOMX text.

```ts
type SendPrepared = PreparedBase & {
    /** Payment recipient address. */
    to: string;
    /** Payment amount in decimal atoms and BOMX text. */
    amount: AmountJson;
};
```

### CallPrepared

*type*

A prepared contract call and the wallet summary awaiting confirmation.
Includes the preparation ID, signed transaction hex, spent-output hex in signing-input order, txid, fee, change, input total, input count, byte size, and expiry in seconds; amount objects contain decimal atoms and BOMX text.

```ts
type CallPrepared = PreparedBase & {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "call";
    /** Amount locked by this operation, in decimal atoms and BOMX text. */
    locked: AmountJson;
    /** Address receiving refunds, or null when absent. */
    refund_address: string | null;
    /** Signing addresses reported by the wallet. */
    signers: string[];
    /** Selected funding address index, or null when no fixed address was requested. */
    from_index: number | null;
    /** Contract program ID as 64 lowercase hex digits. */
    program: Hex32;
    /** Ordered contract account references. */
    accounts: {
        /** Contract account ID as 64 lowercase hex digits. */
        id: Hex32;
        /** Whether the call may modify this account. */
        writable: boolean;
    }[];
    /** Hex-encoded instruction data. */
    data_hex: string;
    /** Optional transfer into a contract account, or null. */
    deposit: {
        /** Zero-based index in the call’s accounts list. */
        account: number;
        /** Deposit amount in decimal atoms and BOMX text. */
        amount: AmountJson;
    } | null;
    /** Maximum fuel units permitted for execution. */
    fuel_limit: number;
    /** Price in atoms per fuel unit. */
    fuel_price: number;
    /** Simulation result reported by the wallet. */
    simulation: Json;
};
```

### DeployPrepared

*type*

A prepared contract deployment and the wallet summary awaiting confirmation.
Includes the preparation ID, signed transaction hex, spent-output hex in signing-input order, txid, fee, change, input total, input count, byte size, and expiry in seconds; amount objects contain decimal atoms and BOMX text.

```ts
type DeployPrepared = PreparedBase & {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "deploy";
    /** Amount locked by this operation, in decimal atoms and BOMX text. */
    locked: AmountJson;
    /** Address receiving refunds, or null when absent. */
    refund_address: string | null;
    /** Signing addresses reported by the wallet. */
    signers: string[];
    /** Selected funding address index, or null when no fixed address was requested. */
    from_index: number | null;
    /** Derived program ID as 64 lowercase hex digits. */
    program_id: Hex32;
    /** Wasm code length in bytes. */
    code_bytes: number;
};
```

### AuthorizeRequest

*type*

An AI service order authorization request using bigint atoms for amounts.
The `batch` kind requests a preauthorization; `seq` is the sequence number and `deliver_by` is a block height.

```ts
type AuthorizeRequest = {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "receipt";
    /** AI service order sequence number. */
    seq: number;
    /** Cumulative authorized amount in bigint atoms. */
    cumulative: bigint;
} | {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "batch";
    /** AI service order sequence number. */
    seq: number;
    /** Cumulative authorized amount in bigint atoms. */
    cumulative: bigint;
    /** Price authorized for this micro-batch in bigint atoms. */
    price: bigint;
    /** Last delivery block height. */
    deliver_by: number;
    /** Input commitment as 96 lowercase hex digits. */
    input: Hex48;
} | {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "close";
    /** Cumulative authorized amount in bigint atoms. */
    cumulative: bigint;
} | {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "start";
    /** Whether the signer acts as customer or provider. */
    role: "customer" | "provider";
} | {
    /** Discriminator selecting the operation or authorization shape. */
    kind: "dispute";
    /** AI service order sequence number. */
    seq: number;
};
```

### AuthPreview

*interface*

The wallet preview of an AI service order authorization, with decimal-string amounts in atoms.

```ts
interface AuthPreview {
    /** AI service order ID. */
    order: Hex48;
    /** Discriminator selecting the operation or authorization shape. */
    kind: AuthKind;
    /** Whether the signer acts as customer or provider. */
    role: "customer" | "provider";
    /** Signing address as 64 lowercase hex digits. */
    signer: Hex32;
    /** Other party’s address as 64 lowercase hex digits. */
    counterparty: Hex32;
    /** AI service order sequence number, or null when unused. */
    seq: number | null;
    /** Cumulative authorized amount in decimal atoms, or null when unused. */
    cumulative: U64 | null;
    /** Increase over the previously settled or authorized amount, in decimal atoms. */
    delta: U64 | null;
    /** Preauthorized price in decimal atoms, or null when unused. */
    price: U64 | null;
    /** Last delivery block height, or null when unused. */
    deliver_by: number | null;
    /** Input commitment as 96 lowercase hex digits, or null when unused. */
    input: Hex48 | null;
    /** AI service order budget in decimal atoms. */
    budget: U64;
    /** Amount already settled in decimal atoms. */
    settled: U64;
}
```

### Pairing

*interface*

A customer application pairing with a wallet address, gateway, allowance, and expiry.

```ts
interface Pairing {
    /** Pairing identifier. */
    id: string;
    /** Wallet address in text form. */
    address: string;
    /** Wallet address derivation index. */
    index: number;
    /** Gateway associated with the pairing. */
    gateway: string;
    /** Pairing spending limit in decimal atoms. */
    cap: U64;
    /** Amount spent against the pairing limit in decimal atoms. */
    spent: U64;
    /** Remaining lifetime in seconds. */
    expires_in_secs: number;
    /** Number of AI service orders associated with the pairing. */
    orders: number;
}
```

### PendingBridgeRequest

*interface*

A customer application request awaiting wallet approval.

```ts
interface PendingBridgeRequest {
    /** Pending request identifier. */
    id: string;
    /** Pairing that issued this request. */
    pairing: Pairing;
    /** Customer application request awaiting approval. */
    request: Json;
    /** Requested cost in decimal atoms. */
    cost: U64;
    /** Remaining pairing allowance in decimal atoms. */
    allowance_left: U64;
    /** Age of the pending request in seconds. */
    age_secs: number;
}
```

### FlowOptions

*interface*

Options for checking and reviewing a prepared wallet transaction.

```ts
interface FlowOptions<S> {
    /** Maximum accepted transaction fee in bigint atoms. */
    maxFee?: bigint;
    /** Called after checks pass and before confirmation; return false to reject, or throw/reject to propagate an error. */
    review?: (summary: S) => boolean | Promise<boolean>;
}
```

### TxResult

*interface*

A confirmed transaction together with its independent checks and wallet preparation.

```ts
interface TxResult<P> {
    /** Transaction ID as 96 lowercase hex digits. */
    txid: Hex48;
    /** Independently checked transaction and amounts. */
    checked: Checked;
    /** Wallet preparation retained for inspection. */
    prepared: P;
}
```

### AuthorizeResult

*interface*

An authorization file, wallet preview, and message digest for separate signature verification.

```ts
interface AuthorizeResult {
    /** Parsed authorization file. */
    file: AuthFile;
    /** Original authorization-file text. */
    text: string;
    /** Wallet preview checked against the request. */
    preview: AuthPreview;
    /** Digest of the signed message for separate ML-DSA signature verification. */
    message: Uint8Array;
}
```

### WalletOptions

*interface*

Connection settings for the wallet API.

```ts
interface WalletOptions {
    /** Wallet API base URL, such as http://127.0.0.1:8091. */
    url: string;
    /** Session token from the wallet startup URL’s token fragment. */
    token: string;
    /** Optional fetch implementation; defaults to global fetch. */
    fetch?: Fetch;
}
```

### Wallet

*class*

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

#### Wallet.constructor

```ts
constructor(o: WalletOptions);
```

Creates a wallet API client without making a request.

**Parameters**

- `o`: Wallet API URL, session token, and optional fetch implementation.

#### Wallet.fromUrl

```ts
static fromUrl(url: string, fetch?: Fetch): Wallet;
```

Creates a wallet API client from a startup URL containing a session token.

**Parameters**

- `url`: Startup URL with a `#token=` fragment; only its origin is used as the API base.
- `fetch`: Optional fetch implementation; defaults to global fetch.

**Returns** The configured wallet client.

**Throws**

- TypeError for an invalid URL; BombyxError if the token is missing.

#### Wallet.status

```ts
status(): Promise<WalletStatus>;
```

Reads wallet and node-connection status.

**Returns** The reported wallet status.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.unlock

```ts
unlock(password: string): Promise<{
    locked: false;
}>;
```

Unlocks the wallet with its password.

**Parameters**

- `password`: Wallet password.

**Returns** The unlocked state reported by the wallet API.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.lock

```ts
lock(): Promise<{
    locked: true;
}>;
```

Locks the wallet.

**Returns** The locked state reported by the wallet API.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.balance

```ts
balance(): Promise<WalletBalance>;
```

Reads the wallet balance and per-address totals.

**Returns** Balances in decimal atoms and BOMX text.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.addresses

```ts
addresses(): Promise<{
    addresses: {
        index: number;
        address: string;
    }[];
}>;
```

Lists wallet addresses.

**Returns** Addresses and their wallet derivation indices.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.newAddress

```ts
newAddress(): Promise<{
    index: number;
    address: string;
}>;
```

Creates the next wallet address.

**Returns** The new address and its derivation index.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.history

```ts
history(): Promise<WalletHistory>;
```

Reads wallet transaction history.

**Returns** History entries, availability, and truncation status.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.network

```ts
network(): Promise<{
    name: string;
    network: Network;
}>;
```

Reads the wallet network and resolves its SDK network configuration.

**Returns** The network name and matching network configuration.

**Throws**

- BombyxError if the reported network name is unsupported; HttpError or fetch errors if the request fails.

#### Wallet.sendPrepare

```ts
sendPrepare(body: {
    to: string;
    amount: string;
    fee_atoms?: U64;
}): Promise<SendPrepared>;
```

Prepares a payment without independently checking its summary.

**Parameters**

- `body`: Recipient `to`, `amount` as BOMX text, and optional `fee_atoms` as decimal atoms; use `send` for checked confirmation.

**Returns** The prepared signed transaction and payment summary.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.sendConfirm

```ts
sendConfirm(id: string): Promise<{
    txid: Hex48;
}>;
```

Confirms a prepared payment without independently checking it.

**Parameters**

- `id`: Preparation ID returned by the corresponding prepare method.

**Returns** The transaction ID reported by the wallet API.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.send

```ts
send(intent: {
    to: string;
    amount: bigint;
    fee?: bigint;
}, opts?: FlowOptions<SendPrepared>): Promise<TxResult<SendPrepared>>;
```

Prepares, checks, reviews, and confirms a payment.

**Parameters**

- `intent`: Recipient `to` as a network address or hex address, positive `amount` in bigint atoms, and optional exact `fee` in bigint atoms.
- `opts`: Optional maximum fee in bigint atoms and review callback; returning false rejects confirmation.

**Returns** The confirmed txid, checked amounts, and prepared payment.

**Throws**

- BombyxError for invalid values, mismatched transaction or summary fields, an exceeded fee cap, or a rejected review; errors from the review callback; HttpError or fetch errors if a wallet API request fails.

#### Wallet.orders

```ts
orders(): Promise<{
    height: number;
    orders: Json[];
}>;
```

Lists the wallet’s AI service orders.

**Returns** The current block height and order records.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.authorizePrepare

```ts
authorizePrepare(order: Hex48, r: AuthorizeRequest): Promise<{
    id: string;
    preview: AuthPreview;
    expires_in_secs: number;
}>;
```

Prepares an AI service order authorization without checking the returned preview.

**Parameters**

- `order`: AI service order ID as 96 lowercase hex digits.
- `r`: Authorization kind and fields; bigint amounts are serialized as decimal atoms.

**Returns** The preparation ID, authorization preview, and expiry in seconds.

**Throws**

- BombyxError if sequence or delivery height is not a nonnegative safe integer; HttpError or fetch errors if the request fails.

#### Wallet.authorizeConfirm

```ts
authorizeConfirm(order: Hex48, id: string): Promise<{
    auth: string;
    preview: AuthPreview;
}>;
```

Confirms a prepared AI service order authorization without independently checking it.

**Parameters**

- `order`: AI service order ID.
- `id`: Authorization preparation ID.

**Returns** Authorization-file text and the wallet’s confirmation preview.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.authorize

```ts
authorize(order: Hex48, r: AuthorizeRequest, opts?: Omit<FlowOptions<AuthPreview>, "maxFee">): Promise<AuthorizeResult>;
```

Prepares, checks, reviews, and confirms an AI service order authorization.
Checks the requested fields and signer policy, and returns the message digest without verifying the signature.

**Parameters**

- `order`: AI service order ID as 96 lowercase hex digits.
- `r`: Requested receipt, preauthorization, close, start-close, or dispute fields; amounts are bigint atoms.
- `opts`: Optional review callback; returning false rejects confirmation.

**Returns** The parsed authorization, original file text, checked preview, and message digest.

**Throws**

- BombyxError for malformed values or authorization files, preview or signer mismatches, or a rejected review; errors from the review callback; HttpError or fetch errors if a wallet API request fails.

#### Wallet.callPrepare

```ts
callPrepare(body: {
    [k: string]: Json;
}): Promise<CallPrepared>;
```

Prepares a contract call without independently checking its summary.

**Parameters**

- `body`: Wallet API call fields: program, ordered accounts, data_hex, optional deposit, fuel_limit, fuel_price, fee_atoms, and from_index; deposit amount and fee_atoms are decimal atoms.

**Returns** The prepared transaction, simulation, and call summary.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.callConfirm

```ts
callConfirm(id: string): Promise<{
    txid: Hex48;
}>;
```

Confirms a prepared contract call without independently checking it.

**Parameters**

- `id`: Preparation ID returned by the corresponding prepare method.

**Returns** The transaction ID reported by the wallet API.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.deployPrepare

```ts
deployPrepare(body: {
    code_hex: string;
    fee_atoms?: U64;
    from_index?: number;
}): Promise<DeployPrepared>;
```

Prepares a contract deployment without independently checking its summary.

**Parameters**

- `body`: Wasm code_hex, optional fee_atoms in decimal atoms, and optional from_index selecting the funding address.

**Returns** The prepared transaction and deployment summary.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.deployConfirm

```ts
deployConfirm(id: string): Promise<{
    txid: Hex48;
}>;
```

Confirms a prepared contract deployment without independently checking it.

**Parameters**

- `id`: Preparation ID returned by the corresponding prepare method.

**Returns** The transaction ID reported by the wallet API.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.callContract

```ts
callContract(intent: Omit<CallIntent, "maxFee"> & {
    fee?: bigint;
    fromIndex?: number;
}, opts?: FlowOptions<CallPrepared>): Promise<TxResult<CallPrepared>>;
```

Prepares, checks, reviews, and confirms a contract call.

**Parameters**

- `intent`: Program, ordered accounts, instruction hex, and optional deposit, fuel settings, exact fee, and fromIndex; amounts are bigint atoms and fuel_price is atoms per fuel unit. A fromIndex restricts funding and change to that wallet address.
- `opts`: Optional maximum fee in bigint atoms and review callback; returning false rejects confirmation.

**Returns** The confirmed txid, checked amounts, and prepared call.

**Throws**

- BombyxError for invalid values, mismatched transaction or summary fields, an exceeded fee cap, or a rejected review; errors from the review callback; HttpError or fetch errors if a wallet API request fails.

#### Wallet.deploy

```ts
deploy(codeHex: string, opts?: FlowOptions<DeployPrepared> & {
    fee?: bigint;
    fromIndex?: number;
}): Promise<TxResult<DeployPrepared>>;
```

Prepares, checks, reviews, and confirms a Wasm contract deployment.

**Parameters**

- `codeHex`: Wasm program bytes encoded as hex; normalized to lowercase.
- `opts`: Optional exact fee and maximum fee in bigint atoms, review callback, and fromIndex restricting funding and change to one wallet address.

**Returns** The confirmed txid, checked amounts, and prepared deployment.

**Throws**

- BombyxError for invalid values, mismatched transaction or summary fields, an exceeded fee cap, or a rejected review; errors from the review callback; HttpError or fetch errors if a wallet API request fails.

#### Wallet.pair

```ts
pair(o: {
    gateway: string;
    index: number;
    cap: bigint;
    ttl_secs?: number;
}): Promise<{
    token: string;
    pairing: Pairing;
}>;
```

Pairs a customer application with a wallet address and gateway.

**Parameters**

- `o`: Gateway URL, wallet address index, bigint allowance cap in atoms, and optional ttl_secs lifetime in seconds.

**Returns** The application token and pairing record.

**Throws**

- BombyxError if cap is outside the unsigned 64-bit range; HttpError or fetch errors if the request fails.

#### Wallet.pairings

```ts
pairings(): Promise<{
    pairings: Pairing[];
}>;
```

Lists active customer application pairings.

**Returns** Pairing records with allowances and expiry.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.unpair

```ts
unpair(id: string): Promise<{
    unpaired: string;
}>;
```

Revokes a customer application pairing.

**Parameters**

- `id`: Pairing ID to revoke.

**Returns** The revoked pairing ID.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.pending

```ts
pending(): Promise<{
    pending: PendingBridgeRequest[];
}>;
```

Lists customer application requests awaiting approval.

**Returns** Pending requests with costs and remaining allowances.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### Wallet.approve

```ts
approve(id: string, approve: boolean): Promise<{
    id: string;
    result: "approved" | "rejected" | "failed";
    error?: string;
}>;
```

Approves or rejects a pending customer application request.

**Parameters**

- `id`: Pending request ID.
- `approve`: True to approve the request; false to reject it.

**Returns** The request ID and outcome; a failed outcome may include an error message.

**Throws**

- HttpError if the wallet API returns a non-2xx response or invalid JSON; fetch errors if the request fails.

## AI batch client

### FileObject

*interface*

Metadata for an uploaded or generated JSONL file.

```ts
interface FileObject {
    /** File identifier. */
    id: string;
    /** OpenAI-compatible object discriminator. */
    object: "file";
    /** File size in bytes. */
    bytes: number;
    /** Creation time as Unix seconds. */
    created_at: number;
    /** Filename reported by the service. */
    filename: string;
    /** Intended file use, such as batch. */
    purpose: string;
    /** Current lifecycle status. */
    status?: string;
    [k: string]: unknown;
}
```

### ModelObject

*interface*

An available AI model and its BOMX service metadata.

```ts
interface ModelObject {
    /** Model identifier. */
    id: string;
    /** OpenAI-compatible object discriminator. */
    object: "model";
    /** Creation time as Unix seconds. */
    created: number;
    /** Model owner reported by the service. */
    owned_by: string;
    /** BOMX-specific model and service metadata. */
    bombyx: Json;
}
```

### Quote

*interface*

An estimated batch price, with max_price expressed as decimal atoms.

```ts
interface Quote {
    /** OpenAI-compatible object discriminator. */
    object: "quote";
    /** AI model identifier. */
    model: string;
    /** Model manifest identifier. */
    manifest: string;
    /** Number of JSONL request lines. */
    lines: number;
    /** Number of micro-batches in the quote. */
    micro_batches: number;
    /** Number of input tokens. */
    input_tokens: number;
    /** Maximum requested output-token count. */
    max_output_tokens: number;
    /** Maximum price in decimal atoms. */
    max_price: U64;
    /** Amount unit; atom denotes the smallest BOMX unit. */
    unit: "atom";
}
```

### BatchStatus

*type*

An OpenAI-compatible batch lifecycle status.

```ts
type BatchStatus = "validating" | "in_progress" | "finalizing" | "completed" | "failed" | "expired" | "cancelling" | "cancelled";
```

### Batch

*interface*

An OpenAI-compatible batch record with AI service order and metering details.
Timestamps are Unix seconds; amount fields are decimal strings in atoms, with 1 BOMX = 100 000 000 atoms.

```ts
interface Batch {
    /** Batch identifier. */
    id: string;
    /** OpenAI-compatible object discriminator. */
    object: "batch";
    /** API endpoint used for batch requests. */
    endpoint: string;
    /** Batch-level errors, or null when absent. */
    errors: {
        /** Service errors associated with this batch. */
        data: {
            /** Service error code. */
            code: string;
            /** Human-readable service error description. */
            message?: string;
        }[];
    } | null;
    /** Uploaded input JSONL file ID. */
    input_file_id: string;
    /** Requested batch completion window. */
    completion_window: string;
    /** Current lifecycle status. */
    status: BatchStatus;
    /** Output JSONL file ID, or null when unavailable. */
    output_file_id: string | null;
    /** Error JSONL file ID, or null when unavailable. */
    error_file_id: string | null;
    /** Creation time as Unix seconds. */
    created_at: number;
    /** Time this state began as Unix seconds, or null before it is reached. */
    in_progress_at: number | null;
    /** Batch expiry time as Unix seconds. */
    expires_at: number;
    /** Time this state began as Unix seconds, or null before it is reached. */
    finalizing_at: number | null;
    /** Time this state began as Unix seconds, or null before it is reached. */
    completed_at: number | null;
    /** Time this state began as Unix seconds, or null before it is reached. */
    failed_at: number | null;
    /** Time this state began as Unix seconds, or null before it is reached. */
    expired_at: number | null;
    /** Time this state began as Unix seconds, or null before it is reached. */
    cancelling_at: number | null;
    /** Time this state began as Unix seconds, or null before it is reached. */
    cancelled_at: number | null;
    /** Total, completed, and failed request counts. */
    request_counts: {
        /** Total request count. */
        total: number;
        /** Number of completed requests. */
        completed: number;
        /** Number of failed requests. */
        failed: number;
    };
    /** Caller-supplied metadata returned by the service. */
    metadata: {
        [k: string]: Json;
    } | null;
    /** AI service order progress, pricing, and metering details. */
    bombyx: {
        /** AI service order processing phase. */
        phase: string;
        /** AI service order ID, or null before one is assigned. */
        order: string | null;
        /** AI model identifier. */
        model: string;
        /** Model manifest identifier. */
        manifest: string;
        /** Maximum price in decimal atoms. */
        max_price: U64;
        /** Quoted amount in decimal atoms. */
        quote: U64;
        /** Measured usage cost in decimal atoms. */
        metered: U64;
        /** Per-micro-batch line ranges, sequence numbers, and amounts. */
        micro_batches: {
            /** Input line range as [start, exclusive end]. */
            lines: [
                number,
                number
            ];
            /** AI service order sequence number, or null before authorization. */
            seq: number | null;
            /** Quoted amount in decimal atoms. */
            quote: U64;
            /** Measured cost in decimal atoms, or null before metering. */
            metered: U64 | null;
        }[];
        /** Latest service error message, or null. */
        last_error: string | null;
    };
}
```

### BatchReview

*interface*

A preview of the micro-batch awaiting customer acceptance.
Amounts are decimal strings in atoms; deliver_by is a block height.

```ts
interface BatchReview {
    /** OpenAI-compatible object discriminator. */
    object: "batch.review";
    /** Batch identifier. */
    batch_id: string;
    /** AI service order ID. */
    order: string;
    /** AI service order sequence number. */
    seq: number;
    /** Index of the micro-batch under review. */
    micro_batch: number;
    /** Input line range for the reviewed micro-batch. */
    lines: {
        /** First line in the reviewed input range. */
        start: number;
        /** Exclusive end of the reviewed input range. */
        end: number;
    };
    /** Total, completed, and failed request counts. */
    request_counts: {
        /** Total request count. */
        total: number;
        /** Number of completed requests. */
        completed: number;
        /** Number of failed requests. */
        failed: number;
    };
    /** Number of input tokens. */
    input_tokens: number;
    /** Number of output tokens. */
    output_tokens: number;
    /** Measured usage cost in decimal atoms. */
    metered: U64;
    /** Preauthorized price for this micro-batch in decimal atoms. */
    authorized_price: U64;
    /** Cumulative amount to be signed in the receipt, in decimal atoms. */
    receipt_cumulative: U64;
    /** Last delivery block height. */
    deliver_by: number;
    /** Amount unit; atom denotes the smallest BOMX unit. */
    unit: "atom";
}
```

### BillingOpenOrder

*interface*

Amounts committed and available for refund in an open AI service order, in decimal atoms.

```ts
interface BillingOpenOrder {
    /** AI service order ID. */
    order: string;
    /** Whether the AI service order remains open. */
    open: true;
    /** Whether the service has stopped assigning new work to this order. */
    retired: boolean;
    /** AI service order budget in decimal atoms. */
    budget: U64;
    /** Amount already settled in decimal atoms. */
    settled: U64;
    /** Authorized amount that may still settle, in decimal atoms. */
    authorized_unsettled: U64;
    /** Budget not committed to settlement, in decimal atoms. */
    refundable: U64;
    /** Whether this order is involved in a dispute. */
    disputing: boolean;
}
```

### BillingClosedOrder

*interface*

An AI service order’s closing amounts and transaction details, when available from the explorer.
Amounts are decimal strings in atoms.

```ts
interface BillingClosedOrder {
    /** AI service order ID. */
    order: string;
    /** Whether the AI service order remains open. */
    open: false;
    /** AI service order budget in decimal atoms. */
    budget?: U64;
    /** Amount already settled in decimal atoms. */
    settled?: U64;
    /** Budget returned to the customer in decimal atoms. */
    refunded?: U64;
    /** Cumulative bond penalty paid to the customer in decimal atoms. */
    penalty_received?: U64;
    /** Block height of the closing transaction. */
    closed_height?: number;
    /** Closing transaction ID, or null if unavailable. */
    closing_txid?: string | null;
    /** Reason closing-history details could not be obtained. */
    history_error?: string;
}
```

### Billing

*interface*

Customer wallet, open-order, and batch billing totals in decimal atoms.

```ts
interface Billing {
    /** OpenAI-compatible object discriminator. */
    object: "billing";
    /** Amount unit; atom denotes the smallest BOMX unit. */
    unit: "atom";
    /** Spendable customer wallet balance in decimal atoms. */
    wallet: U64;
    /** Amount already settled in decimal atoms. */
    settled: U64;
    /** Authorized amount that may still settle, in decimal atoms. */
    authorized_unsettled: U64;
    /** Budget not committed to settlement, in decimal atoms. */
    refundable: U64;
    /** Open and closed AI service order billing records. */
    orders: (BillingOpenOrder | BillingClosedOrder)[];
    /** Per-batch billing records. */
    batches: {
        /** Batch identifier. */
        batch: string;
        /** Current lifecycle status. */
        status: BatchStatus;
        /** Quoted amount in decimal atoms. */
        quote: U64;
        /** Measured usage cost in decimal atoms. */
        metered: U64;
    }[];
}
```

### List

*interface*

An OpenAI-compatible list response with optional pagination cursors.

```ts
interface List<T> {
    /** OpenAI-compatible object discriminator. */
    object: "list";
    /** Items in this response page. */
    data: T[];
    /** Whether more entries are available. */
    has_more?: boolean;
    /** First item ID in this page, or null for an empty page. */
    first_id?: string | null;
    /** Last item ID in this page, or null for an empty page. */
    last_id?: string | null;
}
```

### BATCH_FINAL

*constant*

Batch statuses that stop waitBatch polling.

```ts
const BATCH_FINAL: readonly BatchStatus[];
```

### BatchClient

*class*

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

#### BatchClient.constructor

```ts
constructor(o: {
    url: string;
    apiKey: string;
    fetch?: Fetch;
});
```

Creates a batch API client without making a request.

**Parameters**

- `o`: API base URL, bearer apiKey, and optional fetch implementation.

#### BatchClient.models

```ts
models(): Promise<List<ModelObject>>;
```

Lists available AI models.

**Returns** The model list.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.model

```ts
model(id: string): Promise<ModelObject>;
```

Reads metadata for one AI model.

**Parameters**

- `id`: Model identifier.

**Returns** The model metadata.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.uploadFile

```ts
uploadFile(content: string | Uint8Array, filename?: string): Promise<FileObject>;
```

Uploads JSONL request data with purpose batch.

**Parameters**

- `content`: UTF-8 JSONL text or raw JSONL bytes; not validated locally.
- `filename`: Uploaded filename; defaults to batch.jsonl.

**Returns** Metadata for the uploaded file.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.files

```ts
files(): Promise<List<FileObject>>;
```

Lists uploaded and generated files.

**Returns** The file metadata list.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.file

```ts
file(id: string): Promise<FileObject>;
```

Reads metadata for one file.

**Parameters**

- `id`: File identifier.

**Returns** The file metadata.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.fileContent

```ts
fileContent(id: string): Promise<Uint8Array>;
```

Downloads a file’s raw content.

**Parameters**

- `id`: File identifier.

**Returns** The downloaded bytes.

**Throws**

- HttpError for a non-2xx response; fetch or body-reading errors if the download fails.

#### BatchClient.quote

```ts
quote(inputFileId: string): Promise<Quote>;
```

Requests a price estimate for an uploaded batch input file.

**Parameters**

- `inputFileId`: Identifier of an uploaded JSONL input file.

**Returns** The estimated price in decimal atoms and request/token counts.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.createBatch

```ts
createBatch(o: {
    inputFileId: string;
    metadata?: {
        [k: string]: Json;
    };
    maxPrice?: bigint;
    idempotencyKey?: string;
}): Promise<Batch>;
```

Creates a chat-completions batch with a 24-hour completion window.
A supplied maxPrice replaces metadata.max_price with BOMX text; the service enforces the effective spending cap.

**Parameters**

- `o`: Uploaded inputFileId, optional metadata, optional maxPrice in bigint atoms, and optional idempotencyKey sent unchanged in the Idempotency-Key header. Reuse the key for retries of the same request.

**Returns** The created batch record.

**Throws**

- BombyxError if maxPrice is outside the amount range; HttpError for API errors (including conflicting idempotency keys) or invalid JSON; fetch errors if the request fails.

#### BatchClient.batches

```ts
batches(o?: {
    limit?: number;
    after?: string;
}): Promise<List<Batch>>;
```

Lists batches with optional pagination.

**Parameters**

- `o`: Optional limit and after cursor identifying the last batch on the previous page.

**Returns** The batch list and any pagination metadata.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.batch

```ts
batch(id: string): Promise<Batch>;
```

Reads the current state of a batch.

**Parameters**

- `id`: Batch identifier.

**Returns** The batch record.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.cancelBatch

```ts
cancelBatch(id: string): Promise<Batch>;
```

Requests cancellation of a batch.

**Parameters**

- `id`: Batch identifier.

**Returns** The batch state returned by the service; cancellation need not be complete.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.review

```ts
review(id: string): Promise<BatchReview>;
```

Reads the micro-batch preview awaiting customer acceptance.

**Parameters**

- `id`: Batch identifier in the review phase with manual acceptance enabled.

**Returns** The acceptance preview with decimal-atom amounts.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.acceptBatch

```ts
acceptBatch(id: string, seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">): Promise<Batch>;
```

Accepts the micro-batch preview checked by the customer.
Requires manual acceptance; the service checks that the preview still matches.

**Parameters**

- `id`: Batch identifier.
- `seen`: Reviewed order ID, sequence number, cumulative receipt amount, and metered amount from review(); amounts are decimal atoms.

**Returns** The updated batch record.

**Throws**

- HttpError if the preview has changed (409), the service rejects the request, or the response is invalid JSON; fetch errors if the request fails.

#### BatchClient.disputeBatch

```ts
disputeBatch(id: string, seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">): Promise<Batch>;
```

Refuses the micro-batch preview checked by the customer.
Requires manual acceptance; the service checks that the preview still matches.

**Parameters**

- `id`: Batch identifier.
- `seen`: Reviewed order ID, sequence number, cumulative receipt amount, and metered amount from review(); amounts are decimal atoms.

**Returns** The updated batch record.

**Throws**

- HttpError if the preview has changed (409), the service rejects the request, or the response is invalid JSON; fetch errors if the request fails.

#### BatchClient.billing

```ts
billing(): Promise<Billing>;
```

Reads customer wallet, order, and batch billing totals.

**Returns** Billing amounts as decimal strings in atoms.

**Throws**

- HttpError if the service returns a non-2xx response or invalid JSON; fetch errors if the request fails.

#### BatchClient.waitBatch

```ts
waitBatch(id: string, o?: {
    intervalMs?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    until?: (b: Batch) => boolean;
}): Promise<Batch>;
```

Polls a batch until it reaches a terminal status or satisfies a predicate.
Abort and timeout checks occur after each unsuccessful status check; they do not cancel an active request or sleep.

**Parameters**

- `id`: Batch identifier.
- `o`: Optional intervalMs (default 2000 milliseconds), timeoutMs (no timeout by default), abort signal, and until predicate evaluated for nonterminal batches.

**Returns** The first batch record with a terminal status or a true until result, even if it arrives after the timeout.

**Throws**

- The abort reason (or Error) when aborted, Error after the timeout, callback errors from until, or HttpError/fetch errors from polling.

#### BatchClient.results

```ts
results(b: Batch): Promise<{
    output: string | null;
    errors: string | null;
}>;
```

Downloads a batch’s output and error JSONL as UTF-8 text.

**Parameters**

- `b`: Batch record containing output_file_id and error_file_id.

**Returns** Output and error text, with null for each absent file.

**Throws**

- HttpError for a non-2xx download response; fetch or body-reading errors if a download fails.

## Node.js helpers

### readCookie

*function* · import from `@bombyx/sdk/node`

Reads Basic authentication credentials from the first line of a UTF-8 cookie file.

**Parameters**

- `path`: Cookie file path; the first colon separates username and password.

**Returns** The username and password, with a trailing carriage return removed.

**Throws**

- Error if the first line has no colon after a nonempty username; file-system read errors propagate.

```ts
function readCookie(path: string): {
    user: string;
    password: string;
};
```

### readPasswordFile

*function* · import from `@bombyx/sdk/node`

Reads the first line of a UTF-8 password file.

**Parameters**

- `path`: Password file path.

**Returns** The first line without its line ending, or an empty string for an empty file.

**Throws**

- File-system read errors if the file cannot be read.

```ts
function readPasswordFile(path: string): string;
```

### rpcFromCookie

*function* · import from `@bombyx/sdk/node`

Creates a node RPC client using credentials read from a cookie file.

**Parameters**

- `url`: HTTP node RPC endpoint.
- `cookiePath`: Path to the cookie file containing username:password on its first line.
- `fetch`: Optional fetch-compatible transport; defaults to global fetch.

**Returns** A client ready to send requests; creation does not contact the node.

**Throws**

- Error for a malformed cookie; file-system read errors propagate.

```ts
function rpcFromCookie(url: string, cookiePath: string, fetch?: Fetch): NodeRpc;
```

### rpcFromPasswordFile

*function* · import from `@bombyx/sdk/node`

Creates a node RPC client using a username and a password file.

**Parameters**

- `url`: HTTP node RPC endpoint.
- `user`: Basic authentication username.
- `passwordPath`: Path to a UTF-8 file whose first line contains the password.
- `fetch`: Optional fetch-compatible transport; defaults to global fetch.

**Returns** A client ready to send requests; creation does not contact the node.

**Throws**

- File-system read errors if the password file cannot be read.

```ts
function rpcFromPasswordFile(url: string, user: string, passwordPath: string, fetch?: Fetch): NodeRpc;
```

## Bytes and amounts

### BombyxError

*class*

```ts
class BombyxError extends Error
```

Reports an SDK validation failure with a machine-readable reason code.

#### BombyxError.code

```ts
readonly code: string;
```

Validation reason, such as `format`, `range`, or `checksum`.

#### BombyxError.constructor

```ts
constructor(code: string, detail: string);
```

Creates a validation error whose message is prefixed with its code.

**Parameters**

- `code`: Machine-readable validation reason.
- `detail`: Human-readable explanation.

### fail

*function*

Throws an SDK validation error.

**Parameters**

- `code`: Machine-readable validation reason.
- `detail`: Human-readable explanation.

**Returns** Never returns.

**Throws**

- BombyxError - Always, with the supplied code and detail.

```ts
function fail(code: string, detail: string): never;
```

### U64_MAX

*constant*

Largest unsigned 64-bit integer, represented as a bigint.

```ts
const U64_MAX: bigint;
```

### MAX_AMOUNT

*constant*

Maximum encoded amount in atoms as a bigint: 1 billion BOMX, with 100 000 000 atoms per BOMX.

```ts
const MAX_AMOUNT: bigint;
```

### ATOMS_PER_BOMX

*constant*

Number of atoms in 1 BOMX: 100 000 000, represented as a bigint.

```ts
const ATOMS_PER_BOMX = 100000000n;
```

### toHex

*function*

Encodes bytes as lowercase hexadecimal without a prefix.

**Parameters**

- `b`: Bytes to encode.

**Returns** Two hexadecimal characters per byte, or an empty string for no bytes.

```ts
function toHex(b: Uint8Array): string;
```

### fromHex

*function*

Parses an even-length lowercase hexadecimal string without a prefix.

**Parameters**

- `s`: Hexadecimal text; an empty string encodes no bytes.
- `len`: Required byte length, if supplied.
- `what`: Label included in validation errors; defaults to `hex`.

**Returns** The decoded bytes.

**Throws**

- BombyxError - With code `format` for invalid hexadecimal or a mismatched length.

```ts
function fromHex(s: string, len?: number, what?: string): Uint8Array;
```

### concat

*function*

Copies byte arrays into one contiguous array.

**Parameters**

- `parts`: Arrays in concatenation order.

**Returns** A new array containing all bytes, or an empty array when none are supplied.

```ts
function concat(...parts: Uint8Array[]): Uint8Array;
```

### equalBytes

*function*

Compares two byte arrays for equal length and contents.

**Parameters**

- `a`: First array.
- `b`: Second array.

**Returns** Whether both arrays contain the same bytes.

```ts
function equalBytes(a: Uint8Array, b: Uint8Array): boolean;
```

### utf8

*constant*

Encodes text as UTF-8 bytes.

**Parameters**

- `s`: Text to encode.

**Returns** A new UTF-8 byte array.

```ts
const utf8: (s: string) => Uint8Array;
```

### le

*function*

Encodes an unsigned integer in little-endian byte order.

**Parameters**

- `v`: Integer value as a bigint or integral number.
- `w`: Nonnegative integer output width in bytes.

**Returns** Exactly `w` bytes.

**Throws**

- BombyxError - With code `range` if the value is negative or does not fit.
- RangeError - If conversion to bigint or allocation fails, including fractional numeric inputs.

```ts
function le(v: bigint | number, w: number): Uint8Array;
```

### readLe

*function*

Decodes an unsigned little-endian integer.

**Parameters**

- `b`: Integer bytes, least significant byte first.

**Returns** The integer as a bigint; an empty array yields zero.

```ts
function readLe(b: Uint8Array): bigint;
```

### parseDec

*function*

Parses a canonical unsigned decimal string within an upper bound.

**Parameters**

- `s`: Decimal digits with no sign or leading zeros, except `0` itself.
- `what`: Label included in errors; defaults to `u64`.
- `max`: Inclusive upper bound; defaults to the unsigned 64-bit maximum.

**Returns** The parsed bigint, in the same units as the input.

**Throws**

- BombyxError - With code `decimal` for noncanonical text or `range` when above the bound.

```ts
function parseDec(s: string, what?: string, max?: bigint): bigint;
```

### taggedHash

*function*

Computes SHA-384 over a length-prefixed UTF-8 domain tag followed by the supplied bytes.

**Parameters**

- `tag`: Domain tag, at most 255 UTF-8 bytes.
- `data`: Byte arrays appended after the tag in order.

**Returns** The 48-byte digest.

**Throws**

- BombyxError - With code `range` when the tag exceeds 255 bytes.

```ts
function taggedHash(tag: string, ...data: Uint8Array[]): Uint8Array;
```

### taggedHash32

*function*

Computes SHA-256 over a length-prefixed UTF-8 domain tag followed by the supplied bytes.
Addresses, program IDs and program-derived account IDs use this hash.

**Parameters**

- `tag`: Domain tag, at most 255 UTF-8 bytes.
- `data`: Byte arrays appended after the tag in order.

**Returns** The 32-byte digest.

**Throws**

- BombyxError - With code `range` when the tag exceeds 255 bytes.

```ts
function taggedHash32(tag: string, ...data: Uint8Array[]): Uint8Array;
```

### Tag

*constant*

Domain-separation tags used for chain, address, transaction, AI service order, and contract hashes.

```ts
const Tag: {
    readonly CHAIN_ID: "bombyx/v1/chain-id";
    readonly ADDRESS: "bombyx/v1/address32";
    readonly TX_ID: "bombyx/v1/tx-id";
    readonly WTX_ID: "bombyx/v1/wtx-id";
    readonly SIGHASH: "bombyx/v1/sighash";
    readonly ORDER_ID: "bombyx/v1/order-id";
    readonly ORDER_MSG: "bombyx/v1/order-msg";
    readonly RECEIPT: "bombyx/v1/receipt";
    readonly LOADER: "bombyx/v1/loader32";
    readonly PROGRAM_META: "bombyx/v1/program-meta32";
    readonly PROGRAM: "bombyx/v1/program32";
    readonly PDA: "bombyx/v1/pda32";
};
```

### Reader

*class*

```ts
class Reader
```

Reads sequential byte slices and little-endian integers from a shared buffer.

#### Reader.buf

```ts
readonly buf: Uint8Array;
```

Shared source bytes; the buffer is not copied.

#### Reader.pos

```ts
pos: number;
```

Current byte offset; initially zero.

#### Reader.constructor

```ts
constructor(buf: Uint8Array);
```

Creates a reader without copying the input bytes.

**Parameters**

- `buf`: Shared input buffer exposed as the readonly `buf` property.

#### Reader.take

```ts
take(n: number): Uint8Array;
```

Advances the cursor and returns a view of the requested bytes.

**Parameters**

- `n`: Number of bytes to read; callers must supply a nonnegative integer.

**Returns** A view into `buf`, without copying.

**Throws**

- BombyxError - With code `decode` if the requested end exceeds the buffer.

#### Reader.uint

```ts
uint(w: number): bigint;
```

Reads an unsigned little-endian integer and advances the cursor.

**Parameters**

- `w`: Nonnegative integer width in bytes.

**Returns** The decoded bigint.

**Throws**

- BombyxError - With code `decode` if the requested bytes exceed the buffer.

#### Reader.small

```ts
small(w: 1 | 2 | 4): number;
```

Reads an unsigned 8-, 16-, or 32-bit little-endian integer.

**Parameters**

- `w`: Integer width in bytes: 1, 2, or 4.

**Returns** The decoded number, advancing the cursor by `w`.

**Throws**

- BombyxError - With code `decode` if the requested bytes exceed the buffer.

#### Reader.finish

```ts
finish(): void;
```

Checks that the cursor is exactly at the end of the buffer.

**Returns** Nothing when all bytes have been consumed.

**Throws**

- BombyxError - With code `decode` if the cursor differs from the buffer length.

### Writer

*class*

```ts
class Writer
```

Accumulates references to byte arrays and copies them when producing output.

#### Writer.push

```ts
push(b: Uint8Array): this;
```

Appends a byte-array reference to the pending output.

**Parameters**

- `b`: Bytes to append; later changes remain visible until output is copied.

**Returns** This writer for chaining.

#### Writer.byte

```ts
byte(v: number): this;
```

Appends a number using JavaScript unsigned-byte conversion.

**Parameters**

- `v`: Value converted to an unsigned byte; no range validation is performed.

**Returns** This writer for chaining.

#### Writer.length

```ts
get length(): number;
```

Returns the total number of appended bytes.

**Returns** Current output length in bytes.

#### Writer.bytes

```ts
bytes(): Uint8Array;
```

Copies all appended bytes into a single array without clearing the writer.

**Returns** A new contiguous output array.

## Binary codec

### Spec

*type*

Describes the canonical binary encoding of a value.
`hash` is a 48-byte hash and `id` a 32-byte address or account ID; both, like byte strings, use lowercase hexadecimal.
`u64` uses decimal strings, and `amt` uses decimal strings in atoms.
Small integers use numbers, optional values use `null`, and struct fields are encoded in declaration order.

```ts
type Spec = "hash" | "id" | "u8" | "u16" | "u32" | "u64" | "amt" | "bool" | {
    /** Maximum byte-string length, encoded with a four-byte length prefix. */
    readonly bytes: number;
    /** Optional validation of a single-key policy or ML-DSA-87 signature encoding. */
    readonly kind?: "policy" | "sig";
} | {
    /** Variant names in their one-byte discriminator order. */
    readonly enum: readonly string[];
} | {
    /** Schema for the value following a presence flag; absent values use null. */
    readonly opt: Spec;
} | {
    /** Schema for each element of a length-prefixed list. */
    readonly list: Spec;
    /** Maximum number of list elements. */
    readonly max: number;
}
/** Signing inputs: the stripped encoding holds only prev; witnesses (policy, signature) are appended in order at the end of the transaction. */
 | {
    /** Maximum signing-input count; transaction witnesses follow the stripped encoding. */
    readonly ins: number;
} | {
    /** Ordered pairs of field names and their encoding schemas. */
    readonly struct: Fields;
} | {
    /** Name of the property selecting the tagged union variant. */
    readonly union: string;
    /** Maps each variant name to its byte tag and ordered field schemas. */
    readonly variants: Readonly<Record<string, readonly [
        number,
        Fields
    ]>>;
};
```

### Value

*type*

A decoded codec value using JSON-compatible primitives, arrays, and objects; amounts are decimal strings in atoms.

```ts
type Value = string | number | boolean | null | Value[] | {
    [k: string]: Value;
};
```

### PREV

*constant*

Encoding schema for a previous-output reference: a 48-byte transaction ID and a 16-bit output index.

```ts
const PREV: Spec;
```

### TERMS

*constant*

Encoding schema for AI service order participants, atom-denominated amounts, and block-count time windows.

```ts
const TERMS: Spec;
```

### LOCK

*constant*

Tagged encoding schema for payment, provider bond, and AI service order escrow locks.

```ts
const LOCK: Spec;
```

### OUTPUT

*constant*

Encoding schema for an atom-denominated output value and its spending lock.

```ts
const OUTPUT: Spec;
```

### AUTH

*constant*

Encoding schema for a single-key authorization policy and ML-DSA-87 signature.

```ts
const AUTH: Spec;
```

### TX

*constant*

Tagged schema for transaction contents; use `encodeTx` and `decodeTx` for version bytes and spending witnesses.

```ts
const TX: Spec;
```

### encode

*function*

Encodes a value according to a schema and validates its fields.

**Parameters**

- `spec`: Schema describing the binary representation.
- `v`: Value with exactly the fields required by the schema.
- `what`: Label included in validation errors; defaults to `value`.

**Returns** Encoded bytes without a transaction version prefix or appended spending witnesses.

**Throws**

- BombyxError - For malformed values, exceeded limits, or any nonempty signing-input list.

```ts
function encode(spec: Spec, v: unknown, what?: string): Uint8Array;
```

### decode

*function*

Decodes one schema-defined value and requires all input bytes to be consumed.

**Parameters**

- `spec`: Schema describing the binary representation.
- `b`: Encoded value bytes, without a transaction version prefix.
- `what`: Label included in validation errors; defaults to `value`.

**Returns** The decoded value; signing-input schemas yield previous-output references without witnesses.

**Throws**

- BombyxError - For truncated or trailing data, invalid tags or flags, malformed policies or signatures, or exceeded limits.

```ts
function decode(spec: Spec, b: Uint8Array, what?: string): Value;
```

## HTTP

### Json

*type*

A JSON-compatible value accepted by the HTTP clients.

```ts
type Json = string | number | boolean | null | Json[] | {
    /** Additional fields returned by the service. */
    [k: string]: Json;
};
```

### Fetch

*type*

A fetch-compatible HTTP transport, optionally supplied instead of the global fetch function.

```ts
type Fetch = typeof fetch;
```

### HttpError

*class*

```ts
class HttpError extends Error
```

Reports an unsuccessful HTTP response or an invalid JSON response.

#### HttpError.status

```ts
readonly status: number;
```

HTTP response status code, including successful status codes when JSON parsing fails.

#### HttpError.body

```ts
readonly body: unknown;
```

Parsed response body, raw text when JSON parsing fails, or null for an empty body.

#### HttpError.constructor

```ts
constructor(status: number, message: string, body: unknown);
```

Creates an HTTP response error.

**Parameters**

- `status`: HTTP status code.
- `message`: Error description to include after the status code.
- `body`: Parsed response body or raw response text.

### requestJson

*function*

Sends an HTTP request without following redirects and parses its JSON response.

**Parameters**

- `f`: Fetch-compatible transport.
- `url`: Request URL.
- `init`: Fetch request options; redirect handling is always set to error.

**Returns** The HTTP status and parsed body, or null for an empty body.

**Throws**

- HttpError if the response is non-successful or contains invalid JSON; transport errors propagate.

```ts
function requestJson(f: Fetch, url: string, init: RequestInit): Promise<{
    status: number;
    body: unknown;
}>;
```

### basicAuth

*function*

Builds a Basic authorization header from UTF-8 credentials.

**Parameters**

- `user`: Authentication username.
- `password`: Authentication password.

**Returns** The complete Basic header value.

```ts
function basicAuth(user: string, password: string): string;
```

### trimBase

*constant*

Removes all trailing slashes from a URL string.

**Parameters**

- `u`: Base URL string.

**Returns** The string without trailing slashes.

```ts
const trimBase: (u: string) => string;
```

### formatBomx

*function*

Formats an integer amount in atoms as BOMX without trailing fractional zeros.

**Parameters**

- `atoms`: Amount as bigint, from zero through MAX_AMOUNT; 1 BOMX = 100 000 000 atoms.

**Returns** BOMX decimal text with at most eight fractional digits.

**Throws**

- BombyxError with code range if the value is not a bigint or is outside the permitted amount range.

```ts
function formatBomx(atoms: bigint): string;
```

### parseBomx

*function*

Parses unsigned BOMX decimal text into an integer amount in atoms.

**Parameters**

- `s`: BOMX text with no whitespace or leading zeros, except zero itself, and at most eight fractional digits.

**Returns** The amount as bigint atoms; 1 BOMX = 100 000 000 atoms.

**Throws**

- BombyxError with code decimal for invalid syntax, or range when the amount exceeds MAX_AMOUNT.

```ts
function parseBomx(s: string): bigint;
```
