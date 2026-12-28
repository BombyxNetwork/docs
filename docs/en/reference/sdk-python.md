# Python SDK reference

The Python SDK requires Python 3.10 or later and uses only the standard library. Import it as `bombyx`. See the [Python SDK guide](../developers/python.md) and the [TypeScript SDK reference](sdk-typescript.md).

## Addresses

### NETWORKS {#NETWORKS}

```python
NETWORKS: tuple[str, ...] = ('main', 'test', 'dev')
```

Supported network classes: `main`, `test`, and `dev`.

### NETWORK_NAME {#NETWORK_NAME}

```python
NETWORK_NAME: dict[str, str] = (
    {'main': 'bombyx-mainnet', 'test': 'bombyx-testnet', 'dev': 'bombyx-devnet'}
)
```

Base chain name for each network class.

### HRP {#HRP}

```python
HRP: dict[str, str] = {'main': 'bx', 'test': 'tbx', 'dev': 'dbx'}
```

Address prefix for each network class: `bx`, `tbx`, and `dbx`.

### POLICY_LEN {#POLICY_LEN}

```python
POLICY_LEN: int = 1954
```

Single-key spending policy length in bytes, including its prefix.

### SIG_LEN {#SIG_LEN}

```python
SIG_LEN: int = 3309
```

Signature length in bytes.

### chain_id {#chain_id}

```python
def chain_id(name: str) -> bytes
```

Derive a chain identifier from its full chain name.

**Parameters**

- `name`: Exact chain name reported by the node RPC or wallet API.

**Returns** The 48-byte domain-separated hash of the UTF-8 chain name.

### network_of {#network_of}

```python
def network_of(name: str) -> str
```

Identify the address network class for a chain name.

**Parameters**

- `name`: Full chain name; test and dev names may include a hyphenated suffix.

**Returns** `main`, `test`, or `dev`; main requires exactly `bombyx-mainnet`.

**Throws**

- `BombyxError`: If the name does not identify a supported network class.

### address_of_policy {#address_of_policy}

```python
def address_of_policy(policy: bytes) -> bytes
```

Derive the raw address of a validated single-key or threshold spending policy.

**Parameters**

- `policy`: Encoded policy bytes, including the version and signature algorithm.

**Returns** The 32-byte domain-separated hash of the policy.

**Throws**

- `BombyxError`: If the policy has an unsupported format, invalid key count or threshold, incorrect length, or non-increasing threshold keys.

### address_to_text {#address_to_text}

```python
def address_to_text(net: str, addr: bytes) -> str
```

Encode a raw address as lowercase Bech32m text for a network.

**Parameters**

- `net`: Network class: `main`, `test`, or `dev`.
- `addr`: Raw 32-byte address.

**Returns** Address text with the network prefix and checksum.

**Throws**

- `BombyxError`: If the address is not exactly 32 bytes.
- `KeyError`: If `net` is not a supported network class.

### address_from_text {#address_from_text}

```python
def address_from_text(text: str) -> tuple[str, bytes]
```

Decode and validate Bech32m address text.

**Parameters**

- `text`: Address text, entirely lowercase or entirely uppercase.

**Returns** A pair containing the network class and the raw 32-byte address.

**Throws**

- `BombyxError`: If the text has invalid characters, mixed case, length, separator, checksum, network prefix, version, or padding.

### parse_address {#parse_address}

```python
def parse_address(s: str, net: str) -> bytes
```

Parse a raw hexadecimal address or network-matching Bech32m address text.

**Parameters**

- `s`: Exactly 64 lowercase hexadecimal digits or Bech32m address text.
- `net`: Expected network class for Bech32m input; hexadecimal input bypasses the network check.

**Returns** The raw 32-byte address.

**Throws**

- `BombyxError`: If address text is malformed or belongs to another network.

## Transactions

### encode_tx {#encode_tx}

```python
def encode_tx(tx: dict) -> bytes
```

Encode a transaction dictionary, including all signing witnesses.

**Parameters**

- `tx`: Transaction dictionary with a `kind` of `coinbase`, `transfer`, `order`, `deploy`, or `call`; amounts are decimal strings in atoms.

**Returns** Canonical full transaction bytes, including the version byte.

**Throws**

- `BombyxError`: If fields, ranges, witness formats, or size limits are invalid.

**Example**

```python
from bombyx import decode_tx, encode_tx
tx = {"kind": "coinbase", "height": "1", "outputs": [
    {"value": "100000000", "lock": {"type": "pay", "address": "11" * 32}}
]}
raw = encode_tx(tx)
assert decode_tx(raw) == tx
```

### encode_stripped {#encode_stripped}

```python
def encode_stripped(tx: dict) -> bytes
```

Encode the transaction prefix used for its identifier and signing digest.

**Parameters**

- `tx`: Full transaction dictionary, including structurally valid witnesses; amounts are decimal strings in atoms.

**Returns** Versioned transaction bytes with all witnesses omitted.

**Throws**

- `BombyxError`: If the full transaction, including its witnesses, fails encoding.

### decode_tx {#decode_tx}

```python
def decode_tx(b: bytes | str) -> dict
```

Decode a full transaction with strict format and size checks.

Signature validity and multisignature key-index ordering are not checked.

**Parameters**

- `b`: Full transaction bytes or lowercase hexadecimal text.

**Returns** A transaction dictionary with hexadecimal byte fields and decimal strings for unsigned 64-bit integers and amounts in atoms.

**Throws**

- `BombyxError`: If the input has invalid hex, version, flags, tags, lengths, amounts, witness format, truncated data, or trailing bytes.

### txid {#txid}

```python
def txid(tx: dict) -> str
```

Compute the transaction identifier excluding witnesses.

**Parameters**

- `tx`: Full transaction dictionary, with amounts as decimal strings in atoms.

**Returns** The 48-byte transaction identifier as 96 lowercase hexadecimal characters.

**Throws**

- `BombyxError`: If the transaction or its witnesses cannot be encoded.

### wtxid {#wtxid}

```python
def wtxid(tx: dict) -> str
```

Compute the transaction identifier including witnesses.

**Parameters**

- `tx`: Full transaction dictionary, with amounts as decimal strings in atoms.

**Returns** The 48-byte witness transaction identifier as lowercase hexadecimal text.

**Throws**

- `BombyxError`: If the transaction or its witnesses cannot be encoded.

### signed_inputs {#signed_inputs}

```python
def signed_inputs(tx: dict) -> list
```

Select the transaction inputs that carry signing witnesses.

**Parameters**

- `tx`: Transaction dictionary containing `kind` and its input list.

**Returns** A new empty list for coinbase, the original `inputs` list for transfer, or the original `funding` list for other kinds; no validation is performed.

**Throws**

- `KeyError`: If kind or the selected input field is missing.

### encode_output {#encode_output}

```python
def encode_output(o: dict) -> bytes
```

Encode a transaction output containing an amount and a lock.

**Parameters**

- `o`: Dictionary with `value` as a decimal string in atoms and `lock` as a pay, bond, or escrow lock dictionary.

**Returns** Canonical output bytes without a transaction envelope.

**Throws**

- `BombyxError`: If the output fields, lock, amount, or byte fields are invalid.

### decode_output {#decode_output}

```python
def decode_output(b: bytes | str) -> dict
```

Decode one transaction output and reject trailing bytes.

**Parameters**

- `b`: Output bytes or lowercase hexadecimal text.

**Returns** A dictionary with `value` as a decimal string in atoms and a decoded lock.

**Throws**

- `BombyxError`: If hex, flags, lock tags, or amounts are invalid, or input is truncated or has trailing bytes.

### sighash {#sighash}

```python
def sighash(chain: bytes, tx: dict, spent: list, index: int) -> bytes
```

Build the domain-separated digest signed by one transaction input.

**Parameters**

- `chain`: Chain identifier bytes, normally the 48-byte result of `chain_id`; length is not checked here.
- `tx`: Full transaction dictionary, with amounts as decimal strings in atoms.
- `spent`: Spent output dictionaries in signing-input order, with atom amounts as decimal strings; must contain one output per signing input.
- `index`: Zero-based index of the input being signed.

**Returns** A 48-byte digest binding the chain, stripped transaction, all spent outputs, and input index.

**Throws**

- `BombyxError`: If counts differ, index is invalid, or encoding fails.
- `KeyError`: If the transaction lacks kind or its signing-input field.

## Order authorizations

### order_id {#order_id}

```python
def order_id(terms: dict, first_input: dict) -> str
```

Derive the ID of an AI service order from its terms and first funding input.

**Parameters**

- `terms`: Order terms accepted by `encode_terms`.
- `first_input`: Previous output with a 48-byte hex `txid` and integer `index` in the unsigned 16-bit range.

**Returns** The 48-byte order ID as lowercase hexadecimal.

**Throws**

- `BombyxError`: If fields are missing, unexpected, malformed, or out of range.

### encode_terms {#encode_terms}

```python
def encode_terms(t: dict) -> bytes
```

Encode the terms of an AI service order in canonical binary form.

**Parameters**

- `t`: Mapping with 32-byte hex customer, provider, gateway, and arbitrator addresses; decimal-string budget, bond_required, dispute_deposit, and max_penalty in atoms; and integer challenge_blocks, review_blocks, and arb_blocks durations in blocks.

**Returns** Encoded terms as bytes.

**Throws**

- `BombyxError`: If keys, encodings, or numeric ranges are invalid.

### decode_terms {#decode_terms}

```python
def decode_terms(b: bytes) -> dict
```

Decode AI service order terms and reject trailing bytes.

**Parameters**

- `b`: Canonical binary order terms.

**Returns** Terms mapping with lowercase hex addresses, decimal-string amounts in atoms, and integer durations in blocks.

**Throws**

- `BombyxError`: If input is truncated, has trailing bytes, or contains an amount exceeding `MAX_AMOUNT`.

### AUTH_KINDS {#AUTH_KINDS}

```python
AUTH_KINDS: tuple[str, ...] = (
    ('receipt', 'batch', 'close', 'start', 'avail', 'dispute', 'ruling')
)
```

Supported authorization kinds: receipt, batch, close, start, avail, dispute, and ruling.

### auth_message {#auth_message}

```python
def auth_message(chain: bytes, order: str, kind: str, fields: dict) -> bytes
```

Compute the 48-byte digest signed by an AI service order authorization.

**Parameters**

- `chain`: Chain ID bytes, normally the 48-byte result of `chain_id`.
- `order`: Order ID as 48-byte lowercase hexadecimal.
- `kind`: One of `AUTH_KINDS`.
- `fields`: Exact fields for the kind, all as strings: receipt takes seq and cumulative; batch takes seq, cumulative, price, deliver_by, and input; close takes cumulative; start takes party; avail takes seq and result; dispute takes seq; ruling takes seq, for_provider, and penalty. Amounts are decimal atoms, seq is an unsigned decimal sequence number, deliver_by is a decimal block height, input and result are 48-byte hex commitments, for_provider is "0" or "1", and party is "customer" or "provider". The start party is validated but is not included in the digest.

**Returns** Domain-separated message digest as bytes, ready for a signer.

**Throws**

- `BombyxError`: If kind, field names, field values, or order encoding are invalid. The chain ID length is not checked.

**Example**

```python
from bombyx import auth_message, chain_id

digest = auth_message(
    chain_id("bombyx-testnet"), "ab" * 48, "receipt",
    {"seq": "1", "cumulative": "100000000"},
)
```

### encode_auth {#encode_auth}

```python
def encode_auth(a: dict) -> bytes
```

Encode a single-key policy and signature as an order authorization.

**Parameters**

- `a`: Mapping containing only `policy` and `signature` as lowercase hex; the policy is 1 954 bytes starting with 0103 and the signature is 3 309 bytes.

**Returns** Length-prefixed policy bytes followed by length-prefixed signature bytes.

**Throws**

- `BombyxError`: If fields, hex, policy prefix, or lengths are invalid.

### decode_auth {#decode_auth}

```python
def decode_auth(b: bytes | str) -> dict
```

Decode a single-key order authorization without verifying its signature.

**Parameters**

- `b`: Binary authorization or its lowercase hexadecimal representation.

**Returns** Mapping with lowercase hex `policy` and `signature` fields.

**Throws**

- `BombyxError`: If hex, policy prefix, lengths, or binary encoding are invalid, including truncated input or trailing bytes.

### auth_signer {#auth_signer}

```python
def auth_signer(a: dict) -> str
```

Derive the address hash of an authorization's single-key policy.

**Parameters**

- `a`: Authorization mapping containing a 1 954-byte lowercase hex policy; the signature is not examined.

**Returns** The signer's 32-byte address hash as lowercase hexadecimal.

**Throws**

- `KeyError`: If `policy` is missing.
- `BombyxError`: If the policy hex, length, or prefix is invalid.

### AuthFile {#AuthFile}

```python
AuthFile(kind: str, order: str, fields: dict, auth: dict)
```

Hold an AI service order authorization and the fields it authorizes.

| Name | Type | Description |
| --- | --- | --- |
| `kind` | `str` | Authorization kind; construction does not validate it. |
| `order` | `str` | ID of the authorized AI service order. |
| `fields` | `dict` | Message fields, excluding kind, order, and auth. |
| `auth` | `dict` | Policy and signature associated with the message. |

**Parameters**

- `kind`: Authorization kind from `AUTH_KINDS`.
- `order`: Order ID as 48-byte lowercase hexadecimal.
- `fields`: Kind-specific string fields accepted by `auth_message`; amounts are decimal atoms.
- `auth`: Mapping containing lowercase hex policy and signature.

#### AuthFile.format {#AuthFile.format}

```python
def format() -> str
```

Serialize this authorization to newline-terminated `bombyx-auth v1` text.

Fields are ordered by their UTF-8 key bytes; kind, order, and field values
are emitted without message validation.

**Returns** File contents with header, kind, order, sorted fields, and encoded auth.

**Throws**

- `BombyxError`: If the authorization policy or signature cannot be encoded.

#### AuthFile.check {#AuthFile.check}

```python
def check(chain: bytes, signer: str, order: str, kind: str, fields: dict) -> bytes
```

Check the requested fields and signer, then return the message digest.

This checks policy ownership, not cryptographic signature validity.

**Parameters**

- `chain`: Chain ID bytes used in the digest.
- `signer`: Expected signer's 32-byte lowercase hex address hash.
- `order`: Expected 48-byte lowercase hex order ID.
- `kind`: Expected authorization kind.
- `fields`: Expected kind-specific string fields; amounts are decimal atoms.

**Returns** The 48-byte digest for independent signature verification.

**Throws**

- `BombyxError`: If kind, order, fields, or signer differ, or message or policy encoding is invalid.
- `KeyError`: If this authorization has no policy.

### parse_auth_file {#parse_auth_file}

```python
def parse_auth_file(text: str) -> AuthFile
```

Parse and validate a `bombyx-auth v1` authorization file.

**Parameters**

- `text`: File contents with the header first and one space-separated key and value per remaining line. Keys may be reordered but not repeated; LF and CRLF line endings are accepted.

**Returns** An `AuthFile` with validated fields and authorization encoding; signature validity is not checked.

**Throws**

- `BombyxError`: If the header, line format, key set, kind, values, order ID, policy, or signature encoding is invalid.

## Contracts

### min_balance {#min_balance}

```python
def min_balance(length: int) -> int
```

Calculate the storage deposit for an account data length.

**Parameters**

- `length`: Account data length in bytes, as a nonnegative integer.

**Returns** Integer atoms equal to `(400 + length) * 1000`.

**Throws**

- `BombyxError`: length is negative or not an integer.

### deploy_deposit {#deploy_deposit}

```python
def deploy_deposit(code_len: int) -> int
```

Calculate the combined storage deposits for program code and its metadata.

**Parameters**

- `code_len`: Program code length in bytes, as a nonnegative integer.

**Returns** Integer atoms for the code account and a 33-byte metadata account.

**Throws**

- `BombyxError`: code_len is negative or not an integer.

### IdlType {#IdlType}

```python
IdlType(t: str, n: int = 0)
```

Describe an IDL value type and its encoded size constraint.

| Name | Type | Description |
| --- | --- | --- |
| `t` | `str` | IDL type name. |
| `n` | `int` | Byte length constraint for `bytes` or `array`. |

**Parameters**

- `t`: Type name: `u8`, `u16`, `u32`, `u64`, `bool`, `id`, `bytes`, or `array`; construction does not validate the name.
- `n`: Maximum byte length for `bytes` or exact byte length for `array`; ignored for other types.

#### IdlType.fixed_len {#IdlType.fixed_len}

```python
def fixed_len() -> int | None
```

Return the encoded byte width when this type has a fixed size.

**Returns** The fixed byte width, or `None` for a length-prefixed `bytes` value.

**Throws**

- `KeyError`: If the type name is unsupported.

### Idl {#Idl}

```python
Idl(
    name: str,
    version: str,
    instructions: list,
    events: list,
    errors: list,
    accounts: list = field(default_factory=list),
)
```

Hold a contract interface description without validating constructor inputs.

| Name | Type | Description |
| --- | --- | --- |
| `name` | `str` | Contract package name. |
| `version` | `str` | Contract package version. |
| `instructions` | `list` | Instructions and their account and argument definitions. |
| `events` | `list` | Event topics and ordered field definitions. |
| `errors` | `list` | Named program error codes. |
| `accounts` | `list` | Account data layouts declared with `#[state]`. |

**Parameters**

- `name`: Contract package name.
- `version`: Contract package version.
- `instructions`: Instruction dictionaries with `tag`, `name`, `accounts` (name, writable, signer), and `args` (name, IdlType pairs).
- `events`: Event dictionaries with `name`, hexadecimal `topic`, and `fields` (name, IdlType pairs).
- `errors`: Program error dictionaries with `name` and integer `code`.
- `accounts`: State dictionaries with `name`, `tag` (int or None), `trailing`, and `fields` (name, IdlType pairs); empty for format 1.

#### Idl.error_name {#Idl.error_name}

```python
def error_name(code: int) -> str | None
```

Find the first named program error with the given code.

**Parameters**

- `code`: Integer program error code to look up.

**Returns** The matching error name, or `None` when the code is absent.

### parse_idl {#parse_idl}

```python
def parse_idl(text: str) -> Idl
```

Parse and validate a contract IDL JSON document in format 1 or 2.

**Parameters**

- `text`: UTF-8 JSON text of at most 16 KiB, with the exact required keys.

**Returns** An `Idl` with validated instructions, fixed-size events, and named errors.

**Throws**

- `BombyxError`: If JSON, keys, types, names, lengths, tags, topics, error codes, or uniqueness constraints are invalid.

**Example**

```python
from bombyx import encode_instruction, parse_idl

idl = parse_idl('''{
    "bombyx_idl": 2, "name": "counter", "version": "1.0.0",
    "instructions": [{"tag": 0, "name": "increment", "accounts": [],
                      "args": [{"name": "amount", "type": "u64"}]}],
    "accounts": [], "events": [], "errors": []
}''')
data = encode_instruction(idl, "increment", {"amount": "1"})
```

### encode_instruction {#encode_instruction}

```python
def encode_instruction(idl: Idl, ix: str, args: dict, network: str | None = None) -> bytes
```

Encode an instruction tag followed by its arguments in IDL order.

**Parameters**

- `idl`: Validated contract interface.
- `ix`: Instruction name.
- `args`: Exact argument-name mapping. Integers accept integers or canonical decimal strings; booleans accept bools or `true`/`false` strings. Byte values accept bytes, bytearrays, or `hex:`/`text:` strings. IDs accept 32 bytes, 64 hex digits, or address text with `network`.
- `network`: Expected network class for address-text ID arguments, if used.

**Returns** Instruction data bytes, starting with the one-byte tag.

**Throws**

- `BombyxError`: If the instruction or argument names are unknown, arguments are missing, or a value has an invalid type, range, size, or address.

### decode_account {#decode_account}

```python
def decode_account(idl: Idl, data: bytes) -> dict | None
```

Decode account data by the IDL state layout it matches.

A single tagged layout whose type byte matches wins; otherwise exactly one
untagged layout must match the length.

**Parameters**

- `idl`: Validated interface containing account layouts.
- `data`: Raw account data.

**Returns** A dictionary with the state `name` and ordered `fields` pairs. Integers are decimal strings, booleans are `true`/`false`, IDs and arrays are hex, and bytes are `text:` or `hex:`. Returns `None` if no single layout matches.

### decode_event {#decode_event}

```python
def decode_event(idl: Idl, log: bytes) -> dict | None
```

Decode a recognized contract event log into named string values.

**Parameters**

- `idl`: Validated interface containing the event definitions.
- `log`: Raw log bytes beginning with `EVT` and an eight-byte event topic.

**Returns** A dictionary with `name` and ordered `fields` pairs. Integers are decimal strings, booleans are `true`/`false`, and other values are hex. Returns `None` for an unrecognized prefix or topic, wrong data length, or invalid boolean byte.

### loader_id {#loader_id}

```python
def loader_id() -> str
```

Return the contract loader's 32-byte identifier as lowercase hex.

### program_meta_id {#program_meta_id}

```python
def program_meta_id(program: str) -> str
```

Derive the metadata account identifier for a program.

**Parameters**

- `program`: Program identifier as 64 lowercase hexadecimal digits.

**Returns** The metadata account identifier as 64 lowercase hexadecimal digits.

**Throws**

- `BombyxError`: If the program identifier is not valid 32-byte lowercase hex.

### program_id {#program_id}

```python
def program_id(txid: str, index: int) -> str
```

Derive a program identifier from its deployment transaction and index.

**Parameters**

- `txid`: Deployment transaction identifier as 96 lowercase hex digits.
- `index`: Unsigned 16-bit deployment index.

**Returns** The program identifier as 64 lowercase hexadecimal digits.

**Throws**

- `BombyxError`: If the transaction identifier or index is invalid.

### salted_program_id {#salted_program_id}

```python
def salted_program_id(authority: str, salt: str, code: bytes) -> str
```

Derive the identifier of a program deployed with a salt; the same on every network.

**Parameters**

- `authority`: Deployer address hash as 64 lowercase hex digits.
- `salt`: 32-byte salt as 64 lowercase hex digits.
- `code`: Deployed WebAssembly code.

**Returns** The program identifier as 64 lowercase hexadecimal digits.

**Throws**

- `BombyxError`: If the authority or salt is invalid.

### system_program_id {#system_program_id}

```python
def system_program_id(name: str) -> str
```

Derive the identifier of a system program preset in the genesis state.

**Parameters**

- `name`: System program name.

**Returns** The program identifier as 64 lowercase hexadecimal digits.

### SYSTEM_PROGRAMS {#SYSTEM_PROGRAMS}

```python
SYSTEM_PROGRAMS: dict[str, str] = (
    {'brc1': '219e270215571df4e34537b6ac6dbe878d0089864d55dc039de92e6790c89a1b',
     'multisig': 'b0ba78821855e2a0bab52c550de94bc008cf8ba60c4ec098c69d7205ae42c333',
     'escrow': 'f13698677daa5b3b9c68d2b0974677648981bbe5a9eb396134d6dea8e3bcae67',
     'airdrop': '67eb3bd7f4df4c895801b80e972a850ec65c657372bb7092dffc14bfba77c8c1',
     'wbomx': '35a45e1d124b4799269eb8bada34c0251756758c2158856a4554c85d64ce258d'}
)
```

IDs of the system programs preset in the genesis state, keyed by name: BRC-1 tokens, multisig vaults, escrow offers, Merkle airdrops and Wrapped BOMX.

### encode_seeds {#encode_seeds}

```python
def encode_seeds(seeds: list) -> bytes
```

Encode an ordered list of seeds with one-byte count and length prefixes.

**Parameters**

- `seeds`: Up to 16 byte sequences, each at most 32 bytes; empty seeds are valid.

**Returns** Encoded seed bytes, including the count even for an empty list.

**Throws**

- `BombyxError`: If there are too many seeds or a seed exceeds 32 bytes.

### decode_seeds {#decode_seeds}

```python
def decode_seeds(b: bytes) -> list
```

Decode one complete length-prefixed seed list.

**Parameters**

- `b`: Encoded seed bytes, beginning with a one-byte seed count.

**Returns** A list of seed byte strings in encoded order.

**Throws**

- `BombyxError`: If the input is empty, truncated, has trailing bytes, contains more than 16 seeds, or contains a seed longer than 32 bytes.

### pda {#pda}

```python
def pda(program: str, seeds: list) -> str
```

Derive a program-derived account identifier from ordered seeds.

**Parameters**

- `program`: Program identifier as 64 lowercase hexadecimal digits.
- `seeds`: Up to 16 byte sequences, each at most 32 bytes.

**Returns** The account identifier as 64 lowercase hexadecimal digits.

**Throws**

- `BombyxError`: If the program identifier or seed count or lengths are invalid.

## Verification

### Checked {#Checked}

```python
Checked(
    tx: dict,
    txid: str,
    spent: list,
    inputs_total: int,
    paid: int,
    locked: int,
    change: int,
    change_address: str | None,
    fee: int,
)
```

Hold a decoded transaction and the accounting derived by an intent check.

| Name | Type | Description |
| --- | --- | --- |
| `tx` | `dict` | Decoded transaction, with encoded amounts as decimal atom strings. |
| `txid` | `str` | Recomputed transaction identifier. |
| `spent` | `list` | Decoded spent outputs used for the check. |
| `inputs_total` | `int` | Total input value in integer atoms. |
| `paid` | `int` | Integer atoms paid to the intended recipient. |
| `locked` | `int` | Integer atoms reserved for contract storage deposits. |
| `change` | `int` | Integer atoms returned as change. |
| `change_address` | `str \| None` | Change destination; ownership is not checked here. |
| `fee` | `int` | Calculated transaction fee in integer atoms. |

**Parameters**

- `tx`: Decoded transaction dictionary.
- `txid`: Recomputed transaction identifier as lowercase hex.
- `spent`: Decoded spent outputs supplied by the wallet API.
- `inputs_total`: Total supplied input value in integer atoms.
- `paid`: Payment recipient total in integer atoms; zero for contract checks.
- `locked`: Contract deposit in integer atoms; zero for payment checks.
- `change`: Change output total in integer atoms.
- `change_address`: Raw hexadecimal change address, or `None` without change.
- `fee`: Input total minus outputs and deposits, in integer atoms.

### check_payment {#check_payment}

```python
def check_payment(p: dict, to: str, amount: int, max_fee: int | None = None) -> Checked
```

Check that a prepared transfer pays the requested amount to one recipient.

**Parameters**

- `p`: Wallet preparation dictionary with `tx_hex`, `txid`, and ordered `spent_hex` outputs corresponding to the transaction's signed inputs.
- `to`: Recipient raw address as 64 lowercase hexadecimal digits.
- `amount`: Exact payment value in integer atoms.
- `max_fee`: Maximum calculated fee in integer atoms, or `None` for no cap.

**Returns** Decoded transaction and accounting; other outputs may pay one change address, whose ownership is not checked.

**Throws**

- `BombyxError`: If encoding, transaction kind or identifier, supplied spent outputs, recipient total, output locks, or accounting do not match, or the calculated fee exceeds `max_fee`.
- `KeyError`: If required preparation or transaction fields are absent.

### check_call {#check_call}

```python
def check_call(
    p: dict,
    program: str,
    accounts: list,
    data: str,
    deposit: dict | None = None,
    gas_limit: int | None = None,
    gas_price: int | None = None,
    max_fee: int | None = None,
) -> Checked
```

Check that a prepared contract call matches the requested call and deposit.

**Parameters**

- `p`: Wallet preparation dictionary with `tx_hex`, `txid`, and ordered `spent_hex` outputs corresponding to the transaction's signed inputs.
- `program`: Expected program identifier as 64 lowercase hex digits.
- `accounts`: Ordered account dictionaries containing `id` and `writable`.
- `data`: Expected instruction bytes as hexadecimal text; case is ignored.
- `deposit`: Expected zero-based `account` index and `amount` in integer atoms, or `None` to require no deposit.
- `gas_limit`: Expected gas-unit limit, or `None` to leave it unchecked.
- `gas_price`: Expected integer atoms per gas unit, or `None` to leave it unchecked.
- `max_fee`: Maximum calculated fee in integer atoms, or `None` for no cap.

**Returns** Decoded transaction and accounting with the deposit recorded as locked; outputs may pay one change address, whose ownership is not checked.

**Throws**

- `BombyxError`: If encoding, transaction identity, supplied spent outputs, call fields, deposit, output locks, or accounting do not match, or the calculated fee exceeds `max_fee`.
- `KeyError`: If required preparation, account, or deposit fields are absent.

### check_deploy {#check_deploy}

```python
def check_deploy(p: dict, code: str, max_fee: int | None = None) -> Checked
```

Check that a prepared deployment contains the requested program code.

**Parameters**

- `p`: Wallet preparation dictionary with `tx_hex`, `txid`, and ordered `spent_hex` outputs corresponding to the transaction's signed inputs.
- `code`: Expected program bytes as hexadecimal text; case is ignored.
- `max_fee`: Maximum calculated fee in integer atoms, or `None` for no cap.

**Returns** Decoded transaction and accounting, with code and metadata storage deposits recorded as locked. Outputs may pay one change address, whose ownership is not checked.

**Throws**

- `BombyxError`: If encoding, transaction identity, supplied spent outputs, code, output locks, or accounting do not match, or the calculated fee exceeds `max_fee`.
- `KeyError`: If required preparation or transaction fields are absent.

## Node RPC

### RpcError {#RpcError}

```python
class RpcError(Exception)
```

Represent an error returned by node RPC.

#### RpcError() {#RpcError.constructor}

```python
RpcError(code: int, message: str, data: object = None)
```

Create a node RPC error.

**Parameters**

- `code`: Numeric JSON-RPC error code.
- `message`: Human-readable description.
- `data`: Optional error details.

**Attributes**

- `code`: Numeric JSON-RPC error code.
- `message`: Error description from the node or local response validation.
- `data`: Optional error details.

### read_cookie {#read_cookie}

```python
def read_cookie(path: str) -> tuple[str, str]
```

Read node RPC credentials from a UTF-8 cookie file.

**Parameters**

- `path`: File containing a username and password separated by a colon.

**Returns** A (username, password) pair with surrounding file whitespace removed.

**Throws**

- `BombyxError`: A colon, username, or password is missing.
- `OSError`: The file cannot be read.
- `UnicodeDecodeError`: The file is not UTF-8.

### local_node_cookie {#local_node_cookie}

```python
def local_node_cookie(port: int = 18545) -> str
```

Return the cookie file that `reel node` writes for its RPC port.

**Parameters**

- `port`: RPC port of the local node; `reel node` uses 18545.

**Returns** `$XDG_CACHE_HOME/bombyx/reel/rpc-<port>.cookie` when `XDG_CACHE_HOME` is absolute, otherwise the same path under `~/Library/Caches` on macOS or `~/.cache` elsewhere.

### local_node {#local_node}

```python
def local_node(port: int = 18545, timeout: float = 30.0) -> NodeRpc
```

Create a client for the local devnet started by `reel node`.

**Parameters**

- `port`: RPC port of the local node; `reel node` uses 18545.
- `timeout`: HTTP and WebSocket connection timeout in seconds.

**Returns** A client for `http://127.0.0.1:<port>` authenticated with the node's cookie. Creating it does not contact the node.

**Throws**

- `FileNotFoundError`: No `reel node` cookie exists for that port.
- `BombyxError`: The cookie is malformed.

**Example**

```python
from bombyx import local_node

height = local_node().getinfo()["height"]
```

### NodeRpc {#NodeRpc}

```python
class NodeRpc
```

Call node RPC methods and create WebSocket subscriptions.

Amounts in JSON results are decimal atom strings; 1 BOMX = 100 000 000 atoms. Convenience methods return the node result without additional validation unless stated.

**Example**

```python
from bombyx import NodeRpc

rpc = NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
height = rpc.getinfo()["height"]
```

#### NodeRpc() {#NodeRpc.constructor}

```python
NodeRpc(
    url: str,
    user: str | None = None,
    password: str | None = None,
    cookie_file: str | None = None,
    timeout: float = 30.0,
)
```

Configure a node RPC client without connecting.

**Parameters**

- `url`: HTTP or HTTPS endpoint.
- `user`: Optional HTTP Basic authentication username.
- `password`: Password paired with user.
- `cookie_file`: Optional credential file, mutually exclusive with user/password.
- `timeout`: HTTP and WebSocket connection timeout in seconds.

**Throws**

- `ValueError`: The URL is invalid or both credential forms are supplied.
- `BombyxError`: The cookie has missing credentials.
- `OSError`: The cookie file cannot be read.
- `UnicodeDecodeError`: The cookie file is not UTF-8.

**Attributes**

- `url`: Normalized HTTP endpoint with a trailing slash.
- `tls`: Whether the connection uses TLS.
- `host`: Host used for WebSocket connections.
- `port`: TCP port used for WebSocket connections.
- `timeout`: HTTP and WebSocket connection timeout in seconds.

#### NodeRpc.call {#NodeRpc.call}

```python
def call(method: str, params: list | dict | None = None) -> object
```

Call one node RPC method.

**Parameters**

- `method`: Method name from the Node RPC reference.
- `params`: Positional list, named dictionary, or None to omit parameters.

**Returns** The decoded JSON result, or None if the result field is absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `TypeError`: Parameters cannot be serialized as JSON.

#### NodeRpc.batch {#NodeRpc.batch}

```python
def batch(calls: list) -> list
```

Execute 1 to 50 node RPC calls in one HTTP request.

**Parameters**

- `calls`: Sequence of (method, params) pairs; params may be None.

**Returns** Results in input order; individual errors and missing replies are RpcError objects.

**Throws**

- `ValueError`: Batch size is outside 1..50, a pair is malformed, or JSON decoding fails.
- `RpcError`: The server rejects the entire batch or returns a single response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `TypeError`: Parameters cannot be serialized or the response is not iterable.

#### NodeRpc.websocket {#NodeRpc.websocket}

```python
def websocket(timeout: float | None = None) -> RpcSocket
```

Open a WebSocket for node RPC calls and subscriptions.

**Parameters**

- `timeout`: Read timeout in seconds; None waits indefinitely.

**Returns** An open RpcSocket; close it when finished or use it as a context manager.

**Throws**

- `ApiError`: The server refuses the WebSocket upgrade.
- `WsClosed`: The opening handshake is invalid.
- `OSError`: Connecting or completing the handshake fails or times out.

#### NodeRpc.subscribe {#NodeRpc.subscribe}

```python
def subscribe(topic: str, timeout: float | None = None) -> Subscription
```

Open a dedicated WebSocket and subscribe to a topic.

**Parameters**

- `topic`: newtip, newtx, or addr:<address>.
- `timeout`: Read timeout in seconds; None waits indefinitely.

**Returns** A Subscription that closes its connection when closed.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `ApiError`: The server refuses the WebSocket upgrade.

#### NodeRpc.getinfo {#NodeRpc.getinfo}

```python
def getinfo() -> dict
```

Fetch node and chain status.

**Returns** Network, ledger and mining heights of the tip, the latest final ledger height, peer, and mempool status.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getpeers {#NodeRpc.getpeers}

```python
def getpeers() -> dict
```

Fetch peer connection information.

**Returns** The node peer list and address-book statistics.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getblockhash {#NodeRpc.getblockhash}

```python
def getblockhash(height: int) -> str | None
```

Find a best-chain block ID by height.

**Parameters**

- `height`: Integer block height.

**Returns** The hexadecimal block ID, or None if absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getseat {#NodeRpc.getseat}

```python
def getseat(mining_height: int) -> dict | None
```

Fetch the seat of the best-chain mining block at a mining height.

**Parameters**

- `mining_height`: Integer mining height.

**Returns** The mining block ID, mining height, and status `pending`, `paid`, or `burned`; None if absent. The status is decided when the reward settles, 500 mining blocks later.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getsettlement {#NodeRpc.getsettlement}

```python
def getsettlement(block: int | str) -> list[dict] | None
```

List the seats a best-chain ledger block settles, in ascending mining height.

**Parameters**

- `block`: Best-chain ledger height or hexadecimal block ID.

**Returns** Settled seats with status, reward and fees in decimal atoms, and the outputs this block creates; None if the block is not on the best chain.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getblock {#NodeRpc.getblock}

```python
def getblock(block: int | str, verbosity: int = 1) -> str | dict | None
```

Fetch an encoded block or its decoded summary.

**Parameters**

- `block`: Best-chain height or hexadecimal block ID.
- `verbosity`: 0 for hex, 1 for a summary with transaction IDs, or 2 with transactions.

**Returns** Block hex or a summary dictionary with ledger and mining heights, finality, included mining blocks, and transaction IDs (mining-block coinbases first), or None if absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getblockheader {#NodeRpc.getblockheader}

```python
def getblockheader(block: int | str) -> dict | None
```

Fetch a block header.

**Parameters**

- `block`: Best-chain height or hexadecimal block ID.

**Returns** A header dictionary with chain position, finality, and encoded hex, or None if absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.gettx {#NodeRpc.gettx}

```python
def gettx(txid: str) -> dict | None
```

Fetch a transaction from the best-chain index.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** Transaction hex, ledger and mining heights, block, position, and `final`, or None if absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.txstatus {#NodeRpc.txstatus}

```python
def txstatus(txid: str, hex: str | None = None) -> dict
```

Query transaction confirmation or mempool status.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.
- `hex`: Optional transaction hex used to distinguish missing from conflicted.

**Returns** A status dictionary; `confirmed` includes `height`, `final`, and `block`. Without hex an unlocated transaction is unknown.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getutxos {#NodeRpc.getutxos}

```python
def getutxos(address: str, timed: bool = False) -> list[dict]
```

List unspent payment outputs for an address.

**Parameters**

- `address`: Network Bech32m address or 64 hexadecimal digits.
- `timed`: Also list timed outputs whose unlock height has been reached; they carry `unlock`.

**Returns** Spendable output dictionaries with decimal atom amounts and mining heights; unsettled rewards are not included (see `getseat`). A timed output's spent lock is timed with `unlock`.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getpolicy {#NodeRpc.getpolicy}

```python
def getpolicy(address: str) -> dict | None
```

Read the spend policy an address registered on the best chain.

Later spends from a registered address can use reference witnesses.

**Parameters**

- `address`: Network Bech32m address or 64 hexadecimal digits.

**Returns** `{"policy": hex, "height": int}`, or None if the address has not spent yet.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getaddresstxs {#NodeRpc.getaddresstxs}

```python
def getaddresstxs(address: str, before: str | None = None, limit: int = 50) -> dict
```

Page through best-chain transactions involving an address.

**Parameters**

- `address`: Network Bech32m address or 64 hexadecimal digits.
- `before`: Previous page cursor; None starts with the newest entries.
- `limit`: Page size; the node accepts 1..100.

**Returns** A dictionary containing txs and the next cursor; excludes the mempool.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.addressesused {#NodeRpc.addressesused}

```python
def addressesused(addresses: list) -> list[bool]
```

Check which addresses have best-chain payment history.

**Parameters**

- `addresses`: Sequence of 1 to 256 network Bech32m or hexadecimal addresses.

**Returns** Boolean values in input order, including True for fully spent addresses.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.sendrawtx {#NodeRpc.sendrawtx}

```python
def sendrawtx(hex: str) -> str
```

Submit a transaction and verify the transaction ID returned by the node.

**Parameters**

- `hex`: Full signed transaction encoding as hexadecimal text.

**Returns** The transaction ID as 96 lowercase hexadecimal digits.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: Transaction decoding fails or the returned transaction ID differs.

#### NodeRpc.testtx {#NodeRpc.testtx}

```python
def testtx(hex: str) -> dict
```

Validate a transaction through the node without broadcasting it.

**Parameters**

- `hex`: Full signed transaction encoding as hexadecimal text.

**Returns** A dictionary with ok and either fee/size information or an error description.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.estimatefee {#NodeRpc.estimatefee}

```python
def estimatefee(target_blocks: int = 6) -> dict
```

Request an estimated transaction fee rate.

**Parameters**

- `target_blocks`: Desired confirmation target in blocks.

**Returns** A dictionary containing atoms_per_byte and the number of sampled blocks.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getmempool {#NodeRpc.getmempool}

```python
def getmempool() -> list[str]
```

List transaction IDs in the node mempool.

**Returns** A list of hexadecimal transaction IDs.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getmempooltx {#NodeRpc.getmempooltx}

```python
def getmempooltx(txid: str) -> str | None
```

Fetch an encoded transaction from the mempool.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** Transaction hex, or None if absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getorder {#NodeRpc.getorder}

```python
def getorder(order_id: str) -> dict
```

Fetch the current escrow and bond for an AI service order.

**Parameters**

- `order_id`: AI service order ID as 96 hexadecimal digits.

**Returns** Mining height, escrow, bond, and mempool-spend status; output hex is not decoded.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getordersof {#NodeRpc.getordersof}

```python
def getordersof(address: str) -> dict
```

List unsettled AI service orders involving an address.

**Parameters**

- `address`: Customer, provider, gateway, or arbitrator address in Bech32m or hexadecimal form.

**Returns** The tip mining height and orders with roles and escrow details.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getaccount {#NodeRpc.getaccount}

```python
def getaccount(id: str) -> dict | None
```

Fetch a contract account.

**Parameters**

- `id`: Account ID as 64 hexadecimal digits.

**Returns** Ownership, balance in decimal atoms, executable flag, and data hex, or None.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.program_idl {#NodeRpc.program_idl}

```python
def program_idl(program: str) -> Idl | None
```

Fetch the IDL registered for a program.

**Parameters**

- `program`: Program ID as 64 hexadecimal digits.

**Returns** The parsed Idl, or None if the program has no registered IDL.

**Throws**

- `BombyxError`: The registered IDL is invalid.

#### NodeRpc.fetch_account {#NodeRpc.fetch_account}

```python
def fetch_account(id: str, idl: Idl | None = None) -> dict | None
```

Fetch an account and decode its data with the owning program's IDL.

**Parameters**

- `id`: Account ID as 64 hexadecimal digits.
- `idl`: Idl to decode with; defaults to the one registered for the owner.

**Returns** The getaccount result with `state` set to the decoded data (None when no layout matches), or None if the account does not exist.

**Example**

```python
counter = rpc.fetch_account(counter_id)
print(counter["state"]["fields"])  # [["owner", "…"], ["value", "5"]]
```

#### NodeRpc.getreceipts {#NodeRpc.getreceipts}

```python
def getreceipts(block_id: str) -> list[dict] | None
```

Fetch contract execution receipts for a best-chain block.

**Parameters**

- `block_id`: Block ID as 96 hexadecimal digits.

**Returns** Execution results and logs, or None outside the best chain.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.simulatecall {#NodeRpc.simulatecall}

```python
def simulatecall(
    program: str,
    accounts: list,
    data_hex: str,
    gas: int,
    deposit: dict | None = None,
    signers: list | None = None,
) -> dict
```

Simulate a contract call without submitting a transaction.

**Parameters**

- `program`: Program ID as 64 hexadecimal digits.
- `accounts`: Ordered dictionaries with id and writable fields.
- `data_hex`: Encoded instruction data as hexadecimal text.
- `gas`: Maximum execution gas units.
- `deposit`: Optional {account, amount}; account is a declared account index and amount is decimal atoms or an integer converted to text.
- `signers`: Optional signer addresses; the first is the refund address and is required for deposits.

**Returns** Execution results, logs, appended outputs, and changed accounts.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `KeyError`: deposit has no amount field.

#### NodeRpc.gettemplate {#NodeRpc.gettemplate}

```python
def gettemplate(payee: str) -> dict
```

Request a mining template paying rewards to an address.

**Parameters**

- `payee`: Reward address in network Bech32m or hexadecimal form.

**Returns** Template ID, mining height, header hex, reward in decimal atoms, anchor, and vote key.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.submitwork {#NodeRpc.submitwork}

```python
def submitwork(header_hex: str, cert_version: int, cert_hex: str) -> dict
```

Submit a mined header and certificate to the node.

**Parameters**

- `header_hex`: Encoded block header in hexadecimal form.
- `cert_version`: Certificate version number.
- `cert_hex`: Encoded certificate in hexadecimal form.

**Returns** Mining block ID and result `accepted` or `already_known`; the ID is not recomputed locally.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.validateaddress {#NodeRpc.validateaddress}

```python
def validateaddress(s: str) -> dict
```

Ask the node whether an address is valid for its network.

**Parameters**

- `s`: Address text to validate.

**Returns** A dictionary with valid and any available network, hex, or error fields.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.ban {#NodeRpc.ban}

```python
def ban(ip: str, seconds: int = 86400) -> bool
```

Ask the node to ban and disconnect an IP address.

**Parameters**

- `ip`: IP address to ban.
- `seconds`: Ban duration in seconds; the node accepts 1..315360000.

**Returns** True on success.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.unban {#NodeRpc.unban}

```python
def unban(ip: str) -> bool
```

Remove a node IP ban.

**Parameters**

- `ip`: IP address to unban.

**Returns** Whether the IP address was banned.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.listbanned {#NodeRpc.listbanned}

```python
def listbanned() -> list[dict]
```

List node IP bans.

**Returns** Dictionaries containing ip and until, where until is Unix time in seconds.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.stop {#NodeRpc.stop}

```python
def stop() -> str
```

Request node shutdown.

**Returns** The node acknowledgment, normally "stopping".

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

### WsClosed {#WsClosed}

```python
class WsClosed(ConnectionError)
```

Indicate a closed or invalid WebSocket connection.

#### WsClosed() {#WsClosed.constructor}

```python
WsClosed(code: int, reason: str = '')
```

Create a WebSocket closure error.

**Parameters**

- `code`: WebSocket close code.
- `reason`: Optional close reason.

**Attributes**

- `code`: WebSocket close code; 1006 indicates abnormal closure.
- `reason`: Human-readable close reason.

### RpcSocket {#RpcSocket}

```python
class RpcSocket
```

Exchange node RPC requests and queue subscription events on one WebSocket.

Events received while waiting for a call are queued in arrival order.

#### RpcSocket() {#RpcSocket.constructor}

```python
RpcSocket(
    host: str,
    port: int,
    auth: str | None,
    connect_timeout: float = 10.0,
    timeout: float | None = None,
    tls: bool = False,
)
```

Connect to the node and complete the WebSocket handshake.

**Parameters**

- `host`: Node hostname or IP address.
- `port`: Node RPC TCP port.
- `auth`: Complete Authorization header value, or None.
- `connect_timeout`: Connection and handshake timeout in seconds.
- `timeout`: Subsequent read timeout in seconds; None waits indefinitely.
- `tls`: Connect with TLS (wss).

**Throws**

- `ApiError`: The node refuses the WebSocket upgrade.
- `WsClosed`: The opening handshake is invalid.
- `OSError`: The connection or handshake fails or times out.

**Attributes**

- `ws`: Underlying WebSocket transport, closed by close().

#### RpcSocket.call {#RpcSocket.call}

```python
def call(method: str, params: list | dict | None = None) -> object
```

Call node RPC while queueing incoming subscription events.

**Parameters**

- `method`: Node RPC method name.
- `params`: Positional list, named dictionary, or None to omit parameters.

**Returns** The matching result, or None if its result field is absent.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `TypeError`: Parameters cannot be serialized as JSON.

#### RpcSocket.subscribe {#RpcSocket.subscribe}

```python
def subscribe(topic: str) -> Subscription
```

Subscribe to node notifications on this connection.

**Parameters**

- `topic`: newtip, newtx, or addr:<address>.

**Returns** A Subscription sharing this connection; closing it leaves the connection open.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### RpcSocket.unsubscribe {#RpcSocket.unsubscribe}

```python
def unsubscribe(subscription: str) -> bool
```

Discard queued events and request cancellation of a subscription.

**Parameters**

- `subscription`: Subscription ID returned by the node.

**Returns** Whether the node reports that the subscription existed.

**Throws**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### RpcSocket.next_event {#RpcSocket.next_event}

```python
def next_event(subscription: str | None = None) -> dict | tuple[str, dict]
```

Wait for the next matching subscription event.

**Parameters**

- `subscription`: Optional subscription ID; None accepts any subscription.

**Returns** An event when an ID is supplied, otherwise a (subscription ID, event) pair.

**Throws**

- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: Reading fails or times out.
- `ValueError`: A received message is not valid JSON.

#### RpcSocket.events {#RpcSocket.events}

```python
def events() -> Iterator[tuple[str, dict]]
```

Iterate over events from all subscriptions until the WebSocket closes.

**Returns** An iterator of (subscription ID, event) pairs; WsClosed ends iteration.

**Throws**

- `OSError`: Reading fails or times out.
- `ValueError`: A received message is not valid JSON.

#### RpcSocket.close {#RpcSocket.close}

```python
def close() -> None
```

Send a WebSocket close frame and close this connection.

**Returns** None; socket errors while sending the close frame are ignored.

### Subscription {#Subscription}

```python
class Subscription
```

Iterate over events for one node RPC subscription.

Iteration ends when the WebSocket closes.

**Attributes**

- `sock`: RpcSocket carrying this subscription.
- `id`: Node-issued subscription ID.
- `topic`: Topic associated with this subscription.
- `owns_socket`: Whether close() also closes sock; initially False.

#### Subscription.close {#Subscription.close}

```python
def close() -> None
```

Unsubscribe and close the connection if this subscription owns it.

**Returns** None; node RPC, socket, and WebSocket closure errors are ignored.

**Throws**

- `ValueError`: An unsubscribe response is not valid JSON.

## Explorer

### Explorer {#Explorer}

```python
class Explorer(JsonApi)
```

Query explorer statistics, blocks, transactions, addresses, and AI service orders.

All query methods raise `ApiError` for HTTP errors, including rejected
redirects, invalid parameters, or missing resources. Connection failures
raise `urllib.error.URLError`, socket timeouts raise `TimeoutError`,
and malformed responses raise `json.JSONDecodeError` or
`UnicodeDecodeError`. Responses are not locally schema-validated.

**Example**

```python
from bombyx import Explorer

explorer = Explorer("http://127.0.0.1:8094")
latest = explorer.blocks(limit=5)
details = explorer.block(latest[0]["height"])
```

#### Explorer() {#Explorer.constructor}

```python
Explorer(base_url: str = 'http://127.0.0.1:8094', timeout: float = 30.0)
```

Configure an explorer client without making a request.

**Parameters**

- `base_url`: Base HTTP URL of the explorer.
- `timeout`: Timeout in seconds for each HTTP operation.

**Attributes**

- `base_url`: Explorer URL without trailing slashes.
- `timeout`: HTTP operation timeout in seconds.

#### Explorer.stats {#Explorer.stats}

```python
def stats() -> dict
```

Fetch chain and explorer indexing statistics.

**Returns** The decoded statistics response: indexed ledger and mining heights, the node's final height, and atom/BOMX amounts. Circulating supply excludes rewards awaiting settlement.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.blocks {#Explorer.blocks}

```python
def blocks(before: int | None = None, limit: int | None = None) -> list[dict]
```

List indexed ledger blocks in descending height order.

**Parameters**

- `before`: Exclusive ledger-height cursor; None starts at the latest block.
- `limit`: Requested page size; None uses the explorer default.

**Returns** The decoded list of block summaries unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.block {#Explorer.block}

```python
def block(height_or_id: int | str) -> dict
```

Fetch an indexed block by height or ID.

**Parameters**

- `height_or_id`: Ledger height or 48-byte lowercase hex block ID.

**Returns** The decoded block details unchanged, including the included mining blocks and the settlement entries this block creates.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.tx {#Explorer.tx}

```python
def tx(txid: str) -> dict
```

Fetch transaction details from the explorer.

**Parameters**

- `txid`: Transaction ID as 48-byte lowercase hexadecimal.

**Returns** The decoded transaction details unchanged, including `final`. Coinbases and settlement entries (`kind == "settlement"`) carry a `seat` with its settlement status.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.account {#Explorer.account}

```python
def account(id: str) -> dict
```

Fetch a contract account state and its indexed transaction history.

**Parameters**

- `id`: Account ID as 32-byte lowercase hexadecimal.

**Returns** The decoded account response; current state comes from the node tip and may be newer than the indexed history.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.address {#Explorer.address}

```python
def address(addr: str, before: int | None = None, limit: int | None = None) -> dict
```

Fetch address balances and paginated transaction history.

**Parameters**

- `addr`: Bech32m address or 32-byte hex address hash for this network.
- `before`: Exclusive transaction block-height cursor; None starts at the latest.
- `limit`: Requested page size; the explorer may include extra entries to avoid splitting transactions at the final height.

**Returns** The decoded address response with balances in atoms and BOMX; `pending_atoms` holds rewards of included mining blocks whose seats have not settled.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.order {#Explorer.order}

```python
def order(order_id: str) -> dict
```

Fetch an AI service order and its indexed events.

**Parameters**

- `order_id`: Order ID as 48-byte lowercase hexadecimal.

**Returns** The decoded order details, including escrow amounts, status, and events.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.mempool {#Explorer.mempool}

```python
def mempool(limit: int | None = None) -> list[dict]
```

List transactions currently reported in the node mempool.

**Parameters**

- `limit`: Requested maximum number of transactions; None uses the default.

**Returns** The decoded transaction summaries; fees are present only when available.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.supply {#Explorer.supply}

```python
def supply(from_height: int | None = None, to_height: int | None = None) -> list[dict]
```

Fetch block-reward schedule segments over a mining-height range.

**Parameters**

- `from_height`: First mining height; None lets the explorer use zero.
- `to_height`: Last mining height; None uses the indexed tip's mining height, or zero before indexing.

**Returns** The decoded schedule segments, with reward amounts in atoms and BOMX.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.search {#Explorer.search}

```python
def search(q: str) -> dict
```

Resolve a block height, address, or hash through the explorer.

**Parameters**

- `q`: Search text: block height, Bech32m address, or hex ID.

**Returns** The decoded match with kind and key; an absent match raises ApiError.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

## Wallet

### SentTx {#SentTx}

```python
SentTx(txid: str, checked: Checked, prepared: dict)
```

Hold the result of a transaction checked and confirmed through the wallet.

| Name | Type | Description |
| --- | --- | --- |
| `txid` | `str` | Confirmed transaction ID. |
| `checked` | `Checked` | Checked transaction, fee, inputs, and outputs. |
| `prepared` | `dict` | Wallet preparation response, including its confirmation ID. |

**Parameters**

- `txid`: Confirmed transaction ID as 96 hexadecimal digits.
- `checked`: Locally checked transaction details with integer atom amounts.
- `prepared`: Original wallet prepare response.

### Authorized {#Authorized}

```python
Authorized(file: AuthFile, text: str, preview: dict, message: bytes)
```

Hold a checked AI service order authorization and its signed message digest.

The authorization signature is not cryptographically verified by this object.

| Name | Type | Description |
| --- | --- | --- |
| `file` | `AuthFile` | Parsed authorization kind, order, fields, policy, and signature. |
| `text` | `str` | Original authorization file text. |
| `preview` | `dict` | Checked wallet authorization preview. |
| `message` | `bytes` | Signed message digest as bytes. |

**Parameters**

- `file`: Parsed authorization file.
- `text`: Original authorization file text.
- `preview`: Wallet preview checked against the request.
- `message`: Message digest for independent ML-DSA signature verification.

### Wallet {#Wallet}

```python
class Wallet(JsonApi)
```

Use the wallet API to prepare, check, and confirm signed operations.

High-level methods check transaction contents or authorization fields before confirmation. An optional approve callback runs after those checks; a false result raises BombyxError without confirming.

**Example**

```python
import os
from bombyx import Wallet

wallet = Wallet("http://127.0.0.1:8091", os.environ["BOMBYX_WALLET_TOKEN"])
balance = wallet.balance()
```

#### Wallet() {#Wallet.constructor}

```python
Wallet(base_url: str, token: str, timeout: float = 60.0)
```

Configure a wallet API client without making a request.

**Parameters**

- `base_url`: Wallet HTTP service URL.
- `token`: Wallet session bearer token.
- `timeout`: HTTP timeout in seconds.

**Attributes**

- `base_url`: Wallet API URL without a trailing slash.
- `timeout`: HTTP timeout in seconds.

#### Wallet.status {#Wallet.status}

```python
def status() -> dict
```

Fetch wallet lock, network, and node-connection status.

**Returns** The wallet status dictionary.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.unlock {#Wallet.unlock}

```python
def unlock(password: str) -> dict
```

Request that the wallet unlock its keys.

**Parameters**

- `password`: Wallet encryption password.

**Returns** The wallet unlock response, normally {"locked": False}.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.lock {#Wallet.lock}

```python
def lock() -> dict
```

Request immediate wallet locking.

**Returns** The wallet API lock response.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.balance {#Wallet.balance}

```python
def balance() -> dict
```

Fetch wallet balances.

**Returns** Total and per-address balance information from the wallet.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.addresses {#Wallet.addresses}

```python
def addresses() -> dict
```

Fetch allocated wallet addresses.

**Returns** A dictionary containing addresses with their derivation indices.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.new_address {#Wallet.new_address}

```python
def new_address() -> dict
```

Allocate a new wallet address.

**Returns** The new address and its derivation index.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.history {#Wallet.history}

```python
def history() -> dict
```

Fetch the wallet transaction history.

**Returns** History from the explorer or the node, as returned by the wallet.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.send_prepare {#Wallet.send_prepare}

```python
def send_prepare(to: str, amount: str, fee_atoms: int | None = None) -> dict
```

Prepare a payment without local intent checks.

Use send() to check the transaction and displayed amounts before confirmation.

**Parameters**

- `to`: Recipient address accepted by the wallet API.
- `amount`: Decimal BOMX text with at most eight fractional digits, not atoms.
- `fee_atoms`: Optional requested integer fee in atoms, converted to decimal text.

**Returns** The preparation response including the signed transaction, spent outputs, and summary.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.send_confirm {#Wallet.send_confirm}

```python
def send_confirm(id: str) -> dict
```

Confirm a prepared payment without local intent checks.

**Parameters**

- `id`: One-time confirmation ID from send_prepare.

**Returns** The wallet confirmation response containing txid.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.orders {#Wallet.orders}

```python
def orders() -> dict
```

Fetch unfinished AI service orders involving wallet addresses.

**Returns** Order terms, roles, state, and signed records returned by the wallet.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.authorize_prepare {#Wallet.authorize_prepare}

```python
def authorize_prepare(order_id: str, req: dict) -> dict
```

Prepare an AI service order authorization without local intent checks.

**Parameters**

- `order_id`: AI service order ID as 96 lowercase hexadecimal digits.
- `req`: Request with kind and its seq, cumulative, price, deliver_by, input, or role fields; cumulative and price use decimal atom strings.

**Returns** A confirmation ID, authorization preview, and expiry in seconds.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: order_id is not 96 lowercase hexadecimal digits.

#### Wallet.authorize_confirm {#Wallet.authorize_confirm}

```python
def authorize_confirm(order_id: str, id: str) -> dict
```

Sign a prepared AI service order authorization without local intent checks.

**Parameters**

- `order_id`: AI service order ID as 96 lowercase hexadecimal digits.
- `id`: One-time confirmation ID from authorize_prepare.

**Returns** Authorization file text and the wallet preview.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: order_id is not 96 lowercase hexadecimal digits.

#### Wallet.call_prepare {#Wallet.call_prepare}

```python
def call_prepare(req: dict) -> dict
```

Prepare a contract call without local intent checks.

**Parameters**

- `req`: Wallet API call request with program, accounts, data_hex, and optional deposit, gas_limit, gas_price, fee_atoms, or from_index; amount and fee fields use decimal atoms.

**Returns** The prepared signed transaction, spent outputs, summary, and simulation information.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.deploy_prepare {#Wallet.deploy_prepare}

```python
def deploy_prepare(req: dict) -> dict
```

Prepare a contract deployment without local intent checks.

**Parameters**

- `req`: Wallet API deployment request with code_hex and optional fee_atoms as decimal atoms and from_index.

**Returns** The prepared signed transaction, spent outputs, program ID, and deposit summary.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.call_confirm {#Wallet.call_confirm}

```python
def call_confirm(id: str) -> dict
```

Confirm a prepared contract call without local intent checks.

**Parameters**

- `id`: One-time confirmation ID from call_prepare.

**Returns** The wallet confirmation response containing txid.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.deploy_confirm {#Wallet.deploy_confirm}

```python
def deploy_confirm(id: str) -> dict
```

Confirm a prepared deployment without local intent checks.

**Parameters**

- `id`: One-time confirmation ID from deploy_prepare.

**Returns** The wallet confirmation response containing txid.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_pair {#Wallet.bridge_pair}

```python
def bridge_pair(gateway: str, index: int, cap: int, ttl_secs: int | None = None) -> dict
```

Create a limited gateway signing pairing for one wallet address.

**Parameters**

- `gateway`: Gateway identity accepted by the wallet API.
- `index`: Existing wallet address derivation index.
- `cap`: Positive integer spending allowance in atoms.
- `ttl_secs`: Optional lifetime in seconds; the wallet accepts 60..2592000.

**Returns** A pairing bearer token and pairing metadata.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: cap is not a positive integer within MAX_AMOUNT.

#### Wallet.bridge_pairings {#Wallet.bridge_pairings}

```python
def bridge_pairings() -> dict
```

List active gateway signing pairings.

**Returns** A dictionary containing pairings with allowances in decimal atoms and expiry in seconds.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_unpair {#Wallet.bridge_unpair}

```python
def bridge_unpair(id: str) -> dict
```

Revoke a gateway pairing and its pending approval requests.

**Parameters**

- `id`: Pairing ID returned by the wallet.

**Returns** The wallet API revocation response.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_pending {#Wallet.bridge_pending}

```python
def bridge_pending() -> dict
```

List gateway requests awaiting approval.

**Returns** A dictionary containing pending requests, costs in decimal atoms, and ages in seconds.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_approve {#Wallet.bridge_approve}

```python
def bridge_approve(id: str, approve: bool) -> dict
```

Approve or reject a pending gateway request.

**Parameters**

- `id`: Pending request ID.
- `approve`: Truthy to approve and execute, falsy to reject.

**Returns** A result of approved, rejected, or failed, with an optional error description.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.network {#Wallet.network}

```python
def network() -> tuple[str, str]
```

Fetch and cache the wallet network identity.

**Returns** A pair of (full network name, short network name: main, test, or dev).

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The wallet reports an unrecognized network.
- `KeyError`: The wallet status omits network.

#### Wallet.send {#Wallet.send}

```python
def send(
    to: str,
    amount_atoms: int,
    fee_atoms: int | None = None,
    max_fee: int | None = None,
    approve: Callable[[dict, Checked], bool] | None = None,
) -> SentTx
```

Check and confirm a payment to a specific recipient.

The SDK decodes the transaction and checks amounts and policy ownership; it does not verify signatures or independently fetch spent outputs. Exceptions from approve propagate.

**Parameters**

- `to`: Recipient in network Bech32m form or as 64 hexadecimal digits.
- `amount_atoms`: Positive integer payment amount in atoms.
- `fee_atoms`: Optional exact requested integer transaction fee in atoms.
- `max_fee`: Optional maximum accepted integer transaction fee in atoms.
- `approve`: Optional callback (prepared, checked) -> bool; false declines confirmation.

**Returns** A SentTx with the confirmed transaction ID and local intent checks.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: An amount or address is invalid, transaction or preview checks fail, the fee exceeds max_fee, or approval is declined.
- `KeyError`: A required wallet response field is missing.

#### Wallet.call_contract {#Wallet.call_contract}

```python
def call_contract(
    program: str,
    accounts: list,
    data_hex: str,
    deposit: dict | None = None,
    gas_limit: int | None = None,
    gas_price: int | None = None,
    fee_atoms: int | None = None,
    max_fee: int | None = None,
    approve: Callable[[dict, Checked], bool] | None = None,
    from_index: int | None = None,
) -> SentTx
```

Check and confirm a contract call prepared by the wallet.

When fee_atoms is given, the verified fee must equal it; max_fee bounds the fee otherwise. Exceptions from approve propagate.

**Parameters**

- `program`: Program ID as 64 hexadecimal digits.
- `accounts`: Ordered dictionaries with id and writable fields.
- `data_hex`: Encoded instruction data as hexadecimal text.
- `deposit`: Optional {account, amount}, with a declared account index and positive integer atoms.
- `gas_limit`: Optional execution gas limit checked against the signed call.
- `gas_price`: Optional integer atoms per gas unit checked against the signed call.
- `fee_atoms`: Optional exact requested integer transaction fee in atoms.
- `max_fee`: Optional maximum accepted total integer fee in atoms.
- `approve`: Optional callback (prepared, checked) -> bool; false declines confirmation.
- `from_index`: Optional wallet address index in 0..2^32-1; checks inputs, change, and refund use that address.

**Returns** A SentTx containing the confirmed transaction and checked amounts.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The deposit or index is invalid, transaction or preview checks fail, the fee differs from fee_atoms or exceeds max_fee, or approval is declined.
- `KeyError`: Required account, deposit, or wallet response fields are missing.

#### Wallet.deploy {#Wallet.deploy}

```python
def deploy(
    code_hex: str,
    fee_atoms: int | None = None,
    max_fee: int | None = None,
    approve: Callable[[dict, Checked], bool] | None = None,
    from_index: int | None = None,
) -> SentTx
```

Check and confirm deployment of contract code.

The expected program ID is program_id(txid, 0). When fee_atoms is given, the verified fee must equal it; max_fee bounds the fee otherwise. Exceptions from approve propagate.

**Parameters**

- `code_hex`: Contract bytecode as hexadecimal text.
- `fee_atoms`: Optional exact requested integer transaction fee in atoms.
- `max_fee`: Optional maximum accepted total integer fee in atoms.
- `approve`: Optional callback (prepared, checked) -> bool; false declines confirmation.
- `from_index`: Optional wallet address index in 0..2^32-1; checks inputs, change, and refund use that address.

**Returns** A SentTx after checking the code, deposit, program ID, and wallet summary.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The index is invalid, transaction or preview checks fail, the fee differs from fee_atoms or exceeds max_fee, or approval is declined.
- `KeyError`: A required wallet response field is missing.

#### Wallet.authorize {#Wallet.authorize}

```python
def authorize(
    order_id: str,
    kind: str,
    approve: Callable[[dict, dict], bool] | None = None,
    **req: str | int,
) -> Authorized
```

Check and sign an AI service order authorization through the wallet.

Checks bind the authorization to the request and wallet signer policy; ML-DSA signatures are not verified. Exceptions from approve propagate.

**Parameters**

- `order_id`: AI service order ID as 96 lowercase hexadecimal digits.
- `kind`: receipt, batch (preauthorization), close, start, or dispute.
- `approve`: Optional callback (prepared, preview) -> bool; false declines signing.
- `**req`: Authorization fields: seq, cumulative, price, deliver_by, input, or role as required by kind; cumulative and price accept integer atoms or decimal atom strings. deliver_by is a block height; role is customer or provider.

**Returns** An Authorized containing checked file fields and the message digest for independent signature verification.

**Throws**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The kind or order ID is invalid, preview/file checks fail, the signer is not a wallet address, or approval is declined.
- `KeyError`: A required authorization or wallet response field is missing.

**Example**

```python
order = wallet.orders()["orders"][0]
authorization = wallet.authorize(
    order["order_id"], "receipt", seq=1, cumulative="1000000"
)
authorization_text = authorization.text
```

#### Wallet.from_url {#Wallet.from_url}

```python
@classmethod
def from_url(url: str, timeout: float = 60.0) -> Wallet
```

Create a client from a wallet URL containing its session token.

**Parameters**

- `url`: Wallet URL with a nonempty #token= fragment parameter; its path is discarded.
- `timeout`: HTTP timeout in seconds.

**Returns** A Wallet configured with the URL origin and token.

**Throws**

- `ValueError`: The URL is malformed or has no nonempty token fragment parameter.

## AI batch client

### BatchClient {#BatchClient}

```python
class BatchClient(JsonApi)
```

Access batch inference, pricing, and customer acceptance operations.

Request methods raise `ApiError` for HTTP errors, including rejected
redirects, `urllib.error.URLError` for connection failures, and
`TimeoutError` for socket timeouts. JSON methods also propagate
`json.JSONDecodeError` and `UnicodeDecodeError` for malformed responses.

**Example**

```python
import os
from bombyx import BatchClient

client = BatchClient(api_key=os.environ["BOMBYX_API_KEY"])
uploaded = client.upload_file("requests.jsonl")
batch = client.create_batch(uploaded["id"], max_price_atoms=100000000)
finished = client.wait_batch(batch["id"], timeout=3600)
output_jsonl, error_jsonl = client.results(finished)
```

#### BatchClient() {#BatchClient.constructor}

```python
BatchClient(
    base_url: str = 'http://127.0.0.1:8090',
    api_key: str = '',
    timeout: float = 120.0,
)
```

Configure an authenticated batch client without making a request.

**Parameters**

- `base_url`: Base HTTP URL of the OpenAI-compatible batch service.
- `api_key`: Bearer API key; an empty value still sends a Bearer header.
- `timeout`: Timeout in seconds for each HTTP operation.

**Attributes**

- `base_url`: Service URL without trailing slashes.
- `timeout`: HTTP operation timeout in seconds.

#### BatchClient.models {#BatchClient.models}

```python
def models() -> dict
```

List the models available from the service.

**Returns** The decoded model-list response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.model {#BatchClient.model}

```python
def model(id: str) -> dict
```

Fetch one model from the service.

**Parameters**

- `id`: Model identifier, escaped as one URL path segment.

**Returns** The decoded model response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.upload_file {#BatchClient.upload_file}

```python
def upload_file(
    data: bytes | str | os.PathLike,
    filename: str | None = None,
    purpose: str = 'batch',
) -> dict
```

Upload a JSONL input file as multipart form data.

**Parameters**

- `data`: Raw file bytes or a filesystem path; a string is treated as a path.
- `filename`: Upload filename; defaults to the path basename or batch.jsonl for bytes.
- `purpose`: File purpose sent to the service, normally "batch".

**Returns** The decoded uploaded-file object unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `OSError`: If a local file cannot be opened or read.

#### BatchClient.files {#BatchClient.files}

```python
def files() -> dict
```

List files stored by the service.

**Returns** The decoded file-list response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.file {#BatchClient.file}

```python
def file(id: str) -> dict
```

Fetch metadata for an uploaded file.

**Parameters**

- `id`: File identifier.

**Returns** The decoded file metadata unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.file_content {#BatchClient.file_content}

```python
def file_content(id: str) -> bytes
```

Download an uploaded or generated file as raw bytes.

**Parameters**

- `id`: File identifier.

**Returns** File content without JSON parsing or text decoding.

**Throws**

- `ApiError`: If the service rejects the request, including an unknown file.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.

#### BatchClient.quote {#BatchClient.quote}

```python
def quote(input_file_id: str) -> dict
```

Request a price quote for an uploaded batch input.

**Parameters**

- `input_file_id`: Identifier of the uploaded JSONL input file.

**Returns** The decoded quote, including its maximum price in decimal-string atoms.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.create_batch {#BatchClient.create_batch}

```python
def create_batch(
    input_file_id: str,
    metadata: dict | None = None,
    max_price_atoms: int | None = None,
    endpoint: str = '/v1/chat/completions',
    completion_window: str = '24h',
    idempotency_key: str | None = None,
) -> dict
```

Create a batch from an uploaded JSONL input file.

**Parameters**

- `input_file_id`: Identifier of the uploaded input file.
- `metadata`: Optional metadata copied into the request.
- `max_price_atoms`: Optional integer price cap in atoms; converted to BOMX text and stored in metadata.max_price, replacing any existing value.
- `endpoint`: Endpoint of the input lines: /v1/chat/completions, or /v1/bombyx/tools/<tool> for tool models such as extract-article.
- `completion_window`: Completion-window string passed to the service, normally "24h".
- `idempotency_key`: Optional Idempotency-Key header, forwarded unchanged; reuse the same key and request parameters when retrying a batch creation.

**Returns** The decoded batch response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `BombyxError`: If max_price_atoms is not an integer in 0..MAX_AMOUNT.
- `TypeError`: If metadata or the request body cannot be converted or JSON encoded.

#### BatchClient.batches {#BatchClient.batches}

```python
def batches(limit: int | None = None, after: str | None = None) -> dict
```

List batches with optional pagination.

**Parameters**

- `limit`: Requested maximum number of entries; None uses the service default.
- `after`: Batch ID cursor after which to list entries; None omits it.

**Returns** The decoded batch-list response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.batch {#BatchClient.batch}

```python
def batch(id: str) -> dict
```

Fetch the current state of a batch.

**Parameters**

- `id`: Batch identifier.

**Returns** The decoded batch response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.cancel_batch {#BatchClient.cancel_batch}

```python
def cancel_batch(id: str) -> dict
```

Request cancellation of a batch.

**Parameters**

- `id`: Batch identifier.

**Returns** The decoded batch response; cancellation may still be in progress.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.review {#BatchClient.review}

```python
def review(id: str) -> dict
```

Fetch the result preview awaiting customer acceptance.

**Parameters**

- `id`: Batch identifier with a result currently awaiting manual review.

**Returns** The decoded preview, including order, seq, receipt_cumulative, and metered; amounts are decimal strings in atoms.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.accept_batch {#BatchClient.accept_batch}

```python
def accept_batch(id: str, seen: dict) -> dict
```

Accept the exact result preview checked by the customer.

**Parameters**

- `id`: Batch identifier.
- `seen`: Previously checked review response; order, seq, receipt_cumulative, and metered are forwarded, and other fields are ignored. Amounts must remain decimal strings in atoms.

**Returns** The decoded batch response unchanged; HTTP 409 is raised as ApiError if the service reports that the preview changed.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `KeyError`: If seen lacks a required preview field.
- `TypeError`: If preview fields cannot be JSON encoded.

#### BatchClient.dispute_batch {#BatchClient.dispute_batch}

```python
def dispute_batch(id: str, seen: dict) -> dict
```

Dispute the exact result preview checked by the customer.

**Parameters**

- `id`: Batch identifier.
- `seen`: Previously checked review response; order, seq, receipt_cumulative, and metered are forwarded, and other fields are ignored. Amounts must remain decimal strings in atoms.

**Returns** The decoded batch response unchanged.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `KeyError`: If seen lacks a required preview field.
- `TypeError`: If preview fields cannot be JSON encoded.

#### BatchClient.billing {#BatchClient.billing}

```python
def billing() -> dict
```

Fetch the customer billing summary.

**Returns** The decoded billing response unchanged, with amounts as decimal strings in atoms.

**Throws**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.wait_batch {#BatchClient.wait_batch}

```python
def wait_batch(
    id: str,
    interval: float = 2.0,
    timeout: float | None = None,
    until: Callable[[dict], bool] | None = None,
) -> dict
```

Poll a batch until it reaches the requested stopping condition.

**Parameters**

- `id`: Batch identifier.
- `interval`: Seconds to sleep between unsuccessful polls.
- `timeout`: Optional polling deadline in seconds; None waits indefinitely. The deadline is checked only after a response that does not satisfy the stopping condition, so sleep and HTTP operations may overrun it.
- `until`: Optional predicate receiving each batch response. When supplied, it replaces the default completed, failed, expired, or cancelled status check; exceptions from the predicate propagate.

**Returns** The first batch response satisfying the predicate or default terminal status check, even if that response arrives after the polling deadline.

**Throws**

- `TimeoutError`: If a nonmatching response arrives at or after the polling deadline, or an HTTP operation times out.
- `ApiError`: If a batch query is rejected by the service.
- `urllib.error.URLError`: If a batch query cannot connect.
- `json.JSONDecodeError`: If a query response is not valid JSON.
- `UnicodeDecodeError`: If a query response has invalid text encoding.
- `ValueError`: If interval is negative and another poll is needed.

#### BatchClient.results {#BatchClient.results}

```python
def results(batch: dict) -> tuple[str | None, str | None]
```

Download a batch's output and error files as UTF-8 JSONL text.

**Parameters**

- `batch`: Batch response containing optional output_file_id and error_file_id.

**Returns** A pair of output and error text; each is None when its file ID is absent or false-valued. An ID that refers to a missing remote file raises an error.

**Throws**

- `ApiError`: If a requested file cannot be retrieved, including HTTP 404.
- `urllib.error.URLError`: If a file request cannot connect.
- `TimeoutError`: If a file request times out.
- `UnicodeDecodeError`: If file contents are not valid UTF-8.

### openai_client {#openai_client}

```python
def openai_client(
    base_url: str = 'http://127.0.0.1:8090',
    api_key: str = '',
    **kw: Any,
) -> openai.OpenAI
```

Create an OpenAI client configured for the Bombyx AI service API.

**Parameters**

- `base_url`: Service URL; `/v1` is appended unless already present after removing trailing slashes.
- `api_key`: Bearer API key issued by the AI service client.
- `**kw`: Additional keyword arguments forwarded to `openai.OpenAI`.

**Returns** An `openai.OpenAI` instance; no request is made by this helper.

**Throws**

- `ImportError`: If the optional openai package cannot be imported.
- `TypeError`: If additional arguments are not accepted by the OpenAI constructor.

**Example**

```python
from bombyx import openai_client
client = openai_client(api_key="your-api-key")
models = client.models.list()
print([model.id for model in models.data])
```

### EXTRACT_ARTICLE_ENDPOINT {#EXTRACT_ARTICLE_ENDPOINT}

```python
EXTRACT_ARTICLE_ENDPOINT: str = '/v1/bombyx/tools/extract-article'
```

Batch endpoint of extract-article tool lines.

### extract_article_line {#extract_article_line}

```python
def extract_article_line(
    custom_id: str,
    model: str,
    html: str,
    url: str | None = None,
    escalate: bool | None = None,
) -> str
```

Build one JSONL input line for the extract-article tool, without the trailing newline.

**Parameters**

- `custom_id`: Caller ID copied to the result line.
- `model`: Tool model name, such as webx-1.
- `html`: Page HTML.
- `url`: Optional page URL, 1..=2048 characters, used as a feature only and never fetched.
- `escalate`: Optional flag allowing the fallback model for low-confidence lines; the service defaults it to True.

**Returns** The line as compact JSON text.

**Throws**

- `BombyxError`: If custom_id, model or html is empty, or url is empty or longer than 2048 characters.

**Example**

```python
lines = [extract_article_line(f"p{i}", "webx-1", p.html, p.url) for i, p in enumerate(pages)]
f = client.upload_file(("\n".join(lines) + "\n").encode())
client.create_batch(f["id"], endpoint=EXTRACT_ARTICLE_ENDPOINT)
```

## Bytes and amounts

### BombyxError {#BombyxError}

```python
class BombyxError(ValueError)
```

Report a failed SDK format, range, or consistency check.

#### BombyxError() {#BombyxError.constructor}

```python
BombyxError(code: str, detail: str)
```

Create a validation error with a reason code and explanation.

**Parameters**

- `code`: Machine-readable reason code.
- `detail`: Human-readable explanation of the failed check.

**Attributes**

- `code`: Machine-readable reason, such as `format`, `range`, or `mismatch`. The exception text is `code: detail`.

### U64_MAX {#U64_MAX}

```python
U64_MAX: int = 18446744073709551615
```

Largest unsigned 64-bit integer, 18 446 744 073 709 551 615.

### MAX_AMOUNT {#MAX_AMOUNT}

```python
MAX_AMOUNT: int = 100000000000000000
```

Largest encoded amount, 100 000 000 000 000 000 integer atoms.

### ATOMS_PER_BOMX {#ATOMS_PER_BOMX}

```python
ATOMS_PER_BOMX: int = 100000000
```

Number of atoms in one BOMX, 100 000 000.

### format_bomx {#format_bomx}

```python
def format_bomx(atoms: int, fixed: bool = False) -> str
```

Format integer atoms as decimal BOMX without floating-point arithmetic.

One BOMX equals 100 000 000 atoms; format_bomx(150000000) returns "1.5".

**Parameters**

- `atoms`: Integer amount from zero through MAX_AMOUNT, inclusive.
- `fixed`: Whether to retain exactly eight fractional decimal places.

**Returns** BOMX text, with trailing fractional zeros removed unless fixed is True.

**Throws**

- `BombyxError`: atoms is not an integer in the supported amount range.

### from_hex {#from_hex}

```python
def from_hex(s: str, n: int | None = None, what: str = 'hex') -> bytes
```

Parse strictly lowercase, even-length hexadecimal text into bytes.

**Parameters**

- `s`: Hexadecimal text without a prefix; an empty string is permitted.
- `n`: Required decoded length in bytes, or None for any length.
- `what`: Field label included in validation errors.

**Returns** Decoded bytes.

**Throws**

- `BombyxError`: If s is not lowercase hexadecimal text or its length differs from n.

### tagged_hash {#tagged_hash}

```python
def tagged_hash(tag: str, *data: bytes) -> bytes
```

Compute a SHA-384 digest prefixed by a length-delimited domain tag.

**Parameters**

- `tag`: UTF-8 domain tag, at most 255 encoded bytes.
- `*data`: Byte chunks concatenated after the one-byte tag length and tag.

**Returns** The 48-byte digest.

**Throws**

- `BombyxError`: If the encoded tag exceeds 255 bytes.
- `TypeError`: If a data chunk is not bytes-like.

### tagged_hash32 {#tagged_hash32}

```python
def tagged_hash32(tag: str, *data: bytes) -> bytes
```

Compute a SHA-256 digest prefixed by a length-delimited domain tag.

Addresses, program IDs and program-derived account IDs use this hash.

**Parameters**

- `tag`: UTF-8 domain tag, at most 255 encoded bytes.
- `*data`: Byte chunks concatenated after the one-byte tag length and tag.

**Returns** The 32-byte digest.

**Throws**

- `BombyxError`: If the encoded tag exceeds 255 bytes.
- `TypeError`: If a data chunk is not bytes-like.

### Tag {#Tag}

```python
class Tag
```

Name the domain tags used by Bombyx hashes.

#### Tag.CHAIN_ID {#Tag.CHAIN_ID}

```python
CHAIN_ID: str = 'bombyx/v1/chain-id'
```

Network chain identifier.

#### Tag.ADDRESS {#Tag.ADDRESS}

```python
ADDRESS: str = 'bombyx/v1/address32'
```

Spend-policy address.

#### Tag.TX_ID {#Tag.TX_ID}

```python
TX_ID: str = 'bombyx/v1/tx-id'
```

Transaction identifier excluding witnesses.

#### Tag.WTX_ID {#Tag.WTX_ID}

```python
WTX_ID: str = 'bombyx/v1/wtx-id'
```

Transaction identifier including witnesses.

#### Tag.SIGHASH {#Tag.SIGHASH}

```python
SIGHASH: str = 'bombyx/v1/sighash'
```

Transaction input signature digest.

#### Tag.ORDER_ID {#Tag.ORDER_ID}

```python
ORDER_ID: str = 'bombyx/v1/order-id'
```

AI service order identifier.

#### Tag.ORDER_MSG {#Tag.ORDER_MSG}

```python
ORDER_MSG: str = 'bombyx/v1/order-msg'
```

AI service order authorization digest.

#### Tag.RECEIPT {#Tag.RECEIPT}

```python
RECEIPT: str = 'bombyx/v1/receipt'
```

Receipt commitment.

#### Tag.LOADER {#Tag.LOADER}

```python
LOADER: str = 'bombyx/v1/loader32'
```

Contract loader identifier.

#### Tag.PROGRAM_META {#Tag.PROGRAM_META}

```python
PROGRAM_META: str = 'bombyx/v1/program-meta32'
```

Program metadata account identifier.

#### Tag.PROGRAM {#Tag.PROGRAM}

```python
PROGRAM: str = 'bombyx/v1/program32'
```

Deployed program identifier.

#### Tag.PROGRAM_SALTED {#Tag.PROGRAM_SALTED}

```python
PROGRAM_SALTED: str = 'bombyx/v1/program-salted32'
```

Deterministic (salted) program identifier.

#### Tag.SYSTEM_PROGRAM {#Tag.SYSTEM_PROGRAM}

```python
SYSTEM_PROGRAM: str = 'bombyx/v1/system-program32'
```

System program identifier preset in the genesis state.

#### Tag.PDA {#Tag.PDA}

```python
PDA: str = 'bombyx/v1/pda32'
```

Program-derived account identifier.

## Binary codec

### PREV {#PREV}

```python
PREV: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct', (('txid', 'hash'), ('index', 'u16')))
)
```

Schema for a previous output's transaction ID and u16 output index.

### TERMS {#TERMS}

```python
TERMS: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct',
     (('customer', 'id'), ('provider', 'id'), ('gateway', 'id'), ('arbitrator', 'id'),
      ('budget', 'amt'), ('bond_required', 'amt'), ('dispute_deposit', 'amt'),
      ('max_penalty', 'amt'), ('challenge_blocks', 'u32'), ('review_blocks', 'u32'),
      ('arb_blocks', 'u32')))
)
```

Schema for AI service order participants, amounts, and block durations.

### LOCK {#LOCK}

```python
LOCK: tuple[str, str, dict[str, tuple[int, list]]] = (
    ('union', 'type',
     {'pay': (0, [('address', 'id')]),
      'bond': (1, [('provider', 'id'), ('order', ('opt', 'hash'))]),
      'timed': (3, [('address', 'id'), ('unlock', 'u64')]),
      'escrow': (2,
                 [('order_id', 'hash'), ('terms', TERMS), ('settled', 'amt'),
                  ('seq', 'u64'), ('penalty', 'amt'),
                  ('closing',
                   ('opt',
                    ('struct',
                     (('cumulative', 'amt'), ('seq', 'u64'), ('deadline', 'u64'))))),
                  ('pending',
                   ('opt',
                    ('struct',
                     (('seq', 'u64'), ('cumulative', 'amt'), ('price', 'amt'),
                      ('input_commitment', 'hash'), ('result_commitment', 'hash'),
                      ('review_deadline', 'u64'),
                      ('arb_deadline', ('opt', 'u64'))))))])})
)
```

Tagged schema for pay, bond, and AI service order escrow locks.

### OUTPUT {#OUTPUT}

```python
OUTPUT: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct', (('value', 'amt'), ('lock', LOCK)))
)
```

Schema for an amount in atoms and its output lock.

### AUTH {#AUTH}

```python
AUTH: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct',
     (('policy', ('bytes', 1954, 'policy')), ('signature', ('bytes', 3309, 'sig'))))
)
```

Schema for a single-key authorization's policy and signature.

### TX {#TX}

```python
TX: tuple[str, str, dict[str, tuple[int, list]]] = (
    ('union', 'kind',
     {'coinbase': (0, [('height', 'u64'), ('outputs', ('list', OUTPUT, 256))]),
      'transfer': (1, [('inputs', ('ins', 1000)), ('outputs', ('list', OUTPUT, 4000))]),
      'order': (2,
                [('escrow_in', PREV), ('bond_in', ('opt', PREV)),
                 ('action',
                  ('union', 'type',
                   {'checkpoint': (0,
                                   [('receipt',
                                     ('struct',
                                      (('seq', 'u64'), ('cumulative', 'amt'),
                                       ('auth', AUTH))))]),
                    'coop_close': (1,
                                   [('cumulative', 'amt'), ('customer', AUTH),
                                    ('provider', AUTH)]),
                    'start_close': (2,
                                    [('initiator', ('enum', ('customer', 'provider'))),
                                     ('auth', AUTH),
                                     ('receipt',
                                      ('opt',
                                       ('struct',
                                        (('seq', 'u64'), ('cumulative', 'amt'),
                                         ('auth', AUTH))))),
                                     ('anchor', 'u64')]),
                    'challenge': (3,
                                  [('receipt',
                                    ('struct',
                                     (('seq', 'u64'), ('cumulative', 'amt'),
                                      ('auth', AUTH))))]),
                    'finalize': (4, []),
                    'deliver': (5,
                                [('batch',
                                  ('struct',
                                   (('seq', 'u64'), ('cumulative', 'amt'),
                                    ('price', 'amt'), ('deliver_by', 'u64'),
                                    ('input_commitment', 'hash'), ('auth', AUTH)))),
                                 ('result_commitment', 'hash'), ('gateway', AUTH),
                                 ('receipt',
                                  ('opt',
                                   ('struct',
                                    (('seq', 'u64'), ('cumulative', 'amt'),
                                     ('auth', AUTH))))),
                                 ('anchor', 'u64')]),
                    'dispute': (6, [('auth', AUTH), ('anchor', 'u64')]),
                    'ruling': (7,
                               [('for_provider', 'bool'), ('penalty', 'amt'),
                                ('auth', AUTH)]),
                    'expire': (8, [])})),
                 ('funding', ('ins', 1000)), ('outputs', ('list', OUTPUT, 4000))]),
      'deploy': (3,
                 [('funding', ('ins', 1000)), ('code', ('bytes', 524288, None)),
                  ('salt', ('opt', ('struct', (('authority', 'id'), ('salt', 'id'))))),
                  ('outputs', ('list', OUTPUT, 4000))]),
      'call': (4,
               [('funding', ('ins', 1000)),
                ('call',
                 ('struct',
                  (('program', 'id'),
                   ('accounts',
                    ('list', ('struct', (('id', 'id'), ('writable', 'bool'))), 31)),
                   ('data', ('bytes', 16384, None)),
                   ('deposit',
                    ('opt', ('struct', (('account', 'u8'), ('amount', 'amt'))))),
                   ('gas_limit', 'u64'), ('gas_price', 'u64')))),
                ('outputs', ('list', OUTPUT, 4000))])})
)
```

Tagged schema for coinbase, transfer, order, deploy, and call bodies; version bytes and witnesses are handled by transaction helpers.

### encode {#encode}

```python
def encode(spec: str | tuple, v: object, what: str = 'value') -> bytes
```

Encode one value according to a schema, without transaction witnesses.

**Parameters**

- `spec`: A public schema constant or a supported primitive/composite schema. Primitive names include hash, u8, u16, u32, u64, amt, and bool; composite tuples describe bytes, enum, opt, list, struct, and union.
- `v`: Value matching the schema; amounts are decimal strings in atoms, u64 values are decimal strings, and hashes and bytes are lowercase hex.
- `what`: Field label included in validation errors.

**Returns** Canonical binary encoding of the value.

**Throws**

- `BombyxError`: If the value has invalid fields, encodings, ranges, or sizes, or encoding collects any signing inputs. Use `encode_tx` for those.
- `AssertionError`: If an unsupported schema reaches the schema dispatcher.

### decode {#decode}

```python
def decode(
    spec: str | tuple,
    b: bytes,
    what: str = 'value',
) -> dict | list | str | int | bool | None
```

Decode exactly one schema value and reject trailing bytes.

**Parameters**

- `spec`: A public schema constant or supported primitive/composite schema.
- `b`: Encoded value, without transaction version bytes or witnesses.
- `what`: Field label included in validation errors.

**Returns** The decoded value: mappings and lists for composites, lowercase hex for hashes and bytes, decimal strings for u64 and atom amounts, integers for smaller unsigned values, booleans, and None for absent options. Signing inputs contain previous-output references only; use `decode_tx` to decode full transactions with witnesses.

**Throws**

- `BombyxError`: If input is truncated, has trailing bytes, or contains invalid flags, tags, lengths, policies, signatures, or amount ranges.
- `AssertionError`: If an unsupported schema reaches the schema dispatcher.

## HTTP

### ApiError {#ApiError}

```python
class ApiError(Exception)
```

Report an HTTP error returned by a node or service.

#### ApiError() {#ApiError.constructor}

```python
ApiError(status: int, message: str, body: object = None)
```

Create an HTTP error carrying the response details.

**Parameters**

- `status`: HTTP response status code.
- `message`: Human-readable error message.
- `body`: Parsed response body, or None if unavailable.

**Attributes**

- `status`: HTTP status code, including redirects that the client refuses to follow.
- `message`: Error text extracted from the response, or a short response excerpt.
- `body`: Parsed JSON response, or None when the response is not valid JSON.
