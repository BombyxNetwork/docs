# Python SDK reference

The Python SDK uses only the standard library and needs Python 3.10 or later. Import it as `bombyx`. To install it and for a guided introduction, see the [Python SDK guide](../developers/python.md).

This page is generated from the SDK source. The [TypeScript SDK reference](sdk-typescript.md) has the same sections.

## Addresses

### NETWORKS

*constant*

```python
NETWORKS: tuple
```

### NETWORK_NAME

*constant*

```python
NETWORK_NAME: dict
```

### HRP

*constant*

```python
HRP: dict
```

### POLICY_LEN

*constant*

```python
POLICY_LEN = 2594
```

### SIG_LEN

*constant*

```python
SIG_LEN = 4627
```

### chain_id

*function*

```python
def chain_id(name: str) -> bytes
```

Derive a chain identifier from its full chain name.

**Parameters**

- `name`: Exact chain name reported by the node RPC or wallet API.

**Returns** The 48-byte domain-separated hash of the UTF-8 chain name.

### network_of

*function*

```python
def network_of(name: str) -> str
```

Identify the address network class for a chain name.

**Parameters**

- `name`: Full chain name; test and dev names may include a hyphenated suffix.

**Returns** `main`, `test`, or `dev`; main requires exactly `bombyx-mainnet`.

**Raises**

- `BombyxError`: If the name does not identify a supported network class.

### address_of_policy

*function*

```python
def address_of_policy(policy: bytes) -> bytes
```

Derive the raw address of a validated single-key or threshold spending policy.

**Parameters**

- `policy`: Encoded policy bytes, including the version and signature algorithm.

**Returns** The 32-byte domain-separated hash of the policy.

**Raises**

- `BombyxError`: If the policy has an unsupported format, invalid key count or threshold, incorrect length, or non-increasing threshold keys.

### address_to_text

*function*

```python
def address_to_text(net: str, addr: bytes) -> str
```

Encode a raw address as lowercase Bech32m text for a network.

**Parameters**

- `net`: Network class: `main`, `test`, or `dev`.
- `addr`: Raw 32-byte address.

**Returns** Address text with the network prefix and checksum.

**Raises**

- `BombyxError`: If the address is not exactly 32 bytes.
- `KeyError`: If `net` is not a supported network class.

### address_from_text

*function*

```python
def address_from_text(text: str) -> tuple[str, bytes]
```

Decode and validate Bech32m address text.

**Parameters**

- `text`: Address text, entirely lowercase or entirely uppercase.

**Returns** A pair containing the network class and the raw 32-byte address.

**Raises**

- `BombyxError`: If the text has invalid characters, mixed case, length, separator, checksum, network prefix, version, or padding.

### parse_address

*function*

```python
def parse_address(s: str, net: str) -> bytes
```

Parse a raw hexadecimal address or network-matching Bech32m address text.

**Parameters**

- `s`: Exactly 64 lowercase hexadecimal digits or Bech32m address text.
- `net`: Expected network class for Bech32m input; hexadecimal input bypasses the network check.

**Returns** The raw 32-byte address.

**Raises**

- `BombyxError`: If address text is malformed or belongs to another network.

## Transactions

### OUTPUT

*constant*

```python
OUTPUT: tuple
```

### encode_tx

*function*

```python
def encode_tx(tx: dict) -> bytes
```

Encode a transaction dictionary, including all signing witnesses.

**Parameters**

- `tx`: Transaction dictionary with a `kind` of `coinbase`, `transfer`, `order`, `deploy`, or `call`; amounts are decimal strings in atoms.

**Returns** Canonical full transaction bytes, including the version byte.

**Raises**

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

### encode_stripped

*function*

```python
def encode_stripped(tx: dict) -> bytes
```

Encode the transaction prefix used for its identifier and signing digest.

**Parameters**

- `tx`: Full transaction dictionary, including structurally valid witnesses; amounts are decimal strings in atoms.

**Returns** Versioned transaction bytes with all witnesses omitted.

**Raises**

- `BombyxError`: If the full transaction, including its witnesses, fails encoding.

### decode_tx

*function*

```python
def decode_tx(b: bytes | str) -> dict
```

Decode a full transaction with strict format and size checks.

Signature validity and multisignature key-index ordering are not checked.

**Parameters**

- `b`: Full transaction bytes or lowercase hexadecimal text.

**Returns** A transaction dictionary with hexadecimal byte fields and decimal strings for unsigned 64-bit integers and amounts in atoms.

**Raises**

- `BombyxError`: If the input has invalid hex, version, flags, tags, lengths, amounts, witness format, truncated data, or trailing bytes.

### txid

*function*

```python
def txid(tx: dict) -> str
```

Compute the transaction identifier excluding witnesses.

**Parameters**

- `tx`: Full transaction dictionary, with amounts as decimal strings in atoms.

**Returns** The 48-byte transaction identifier as 96 lowercase hexadecimal characters.

**Raises**

- `BombyxError`: If the transaction or its witnesses cannot be encoded.

### wtxid

*function*

```python
def wtxid(tx: dict) -> str
```

Compute the transaction identifier including witnesses.

**Parameters**

- `tx`: Full transaction dictionary, with amounts as decimal strings in atoms.

**Returns** The 48-byte witness transaction identifier as lowercase hexadecimal text.

**Raises**

- `BombyxError`: If the transaction or its witnesses cannot be encoded.

### signed_inputs

*function*

```python
def signed_inputs(tx: dict) -> list
```

Select the transaction inputs that carry signing witnesses.

**Parameters**

- `tx`: Transaction dictionary containing `kind` and its input list.

**Returns** A new empty list for coinbase, the original `inputs` list for transfer, or the original `funding` list for other kinds; no validation is performed.

**Raises**

- `KeyError`: If kind or the selected input field is missing.

### encode_output

*function*

```python
def encode_output(o: dict) -> bytes
```

Encode a transaction output containing an amount and a lock.

**Parameters**

- `o`: Dictionary with `value` as a decimal string in atoms and `lock` as a pay, bond, or escrow lock dictionary.

**Returns** Canonical output bytes without a transaction envelope.

**Raises**

- `BombyxError`: If the output fields, lock, amount, or byte fields are invalid.

### decode_output

*function*

```python
def decode_output(b: bytes | str) -> dict
```

Decode one transaction output and reject trailing bytes.

**Parameters**

- `b`: Output bytes or lowercase hexadecimal text.

**Returns** A dictionary with `value` as a decimal string in atoms and a decoded lock.

**Raises**

- `BombyxError`: If hex, flags, lock tags, or amounts are invalid, or input is truncated or has trailing bytes.

### sighash

*function*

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

**Raises**

- `BombyxError`: If counts differ, index is invalid, or encoding fails.
- `KeyError`: If the transaction lacks kind or its signing-input field.

## Order authorizations

### MAX_AMOUNT

*constant*

```python
MAX_AMOUNT = 100000000000000000
```

### U64_MAX

*constant*

```python
U64_MAX = 18446744073709551615
```

### AUTH

*constant*

```python
AUTH: tuple
```

### PREV

*constant*

```python
PREV: tuple
```

### TERMS

*constant*

```python
TERMS: tuple
```

### AUTH_KINDS

*constant*

```python
AUTH_KINDS: tuple
```

### order_id

*function*

```python
def order_id(terms: dict, first_input: dict) -> str
```

Derive the ID of an AI service order from its terms and first funding input.

**Parameters**

- `terms`: Order terms accepted by `encode_terms`.
- `first_input`: Previous output with a 48-byte hex `txid` and integer `index` in the unsigned 16-bit range.

**Returns** The 48-byte order ID as lowercase hexadecimal.

**Raises**

- `BombyxError`: If fields are missing, unexpected, malformed, or out of range.

### encode_terms

*function*

```python
def encode_terms(t: dict) -> bytes
```

Encode the terms of an AI service order in canonical binary form.

**Parameters**

- `t`: Mapping with 32-byte hex customer, provider, gateway, and arbitrator addresses; decimal-string budget, bond_required, dispute_deposit, and max_penalty in atoms; and integer challenge_blocks, review_blocks, and arb_blocks durations in blocks.

**Returns** Encoded terms as bytes.

**Raises**

- `BombyxError`: If keys, encodings, or numeric ranges are invalid.

### decode_terms

*function*

```python
def decode_terms(b: bytes) -> dict
```

Decode AI service order terms and reject trailing bytes.

**Parameters**

- `b`: Canonical binary order terms.

**Returns** Terms mapping with lowercase hex addresses, decimal-string amounts in atoms, and integer durations in blocks.

**Raises**

- `BombyxError`: If input is truncated, has trailing bytes, or contains an amount exceeding `MAX_AMOUNT`.

### auth_message

*function*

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

**Raises**

- `BombyxError`: If kind, field names, field values, or order encoding are invalid. The chain ID length is not checked.

**Example**

```python
from bombyx import auth_message, chain_id

digest = auth_message(
    chain_id("bombyx-testnet"), "ab" * 48, "receipt",
    {"seq": "1", "cumulative": "100000000"},
)
```

### encode_auth

*function*

```python
def encode_auth(a: dict) -> bytes
```

Encode a single-key policy and signature as an order authorization.

**Parameters**

- `a`: Mapping containing only `policy` and `signature` as lowercase hex; the policy is 2 594 bytes starting with 0101 and the signature is 4 627 bytes.

**Returns** Length-prefixed policy bytes followed by length-prefixed signature bytes.

**Raises**

- `BombyxError`: If fields, hex, policy prefix, or lengths are invalid.

### decode_auth

*function*

```python
def decode_auth(b: bytes | str) -> dict
```

Decode a single-key order authorization without verifying its signature.

**Parameters**

- `b`: Binary authorization or its lowercase hexadecimal representation.

**Returns** Mapping with lowercase hex `policy` and `signature` fields.

**Raises**

- `BombyxError`: If hex, policy prefix, lengths, or binary encoding are invalid, including truncated input or trailing bytes.

### auth_signer

*function*

```python
def auth_signer(a: dict) -> str
```

Derive the address hash of an authorization's single-key policy.

**Parameters**

- `a`: Authorization mapping containing a 2 594-byte lowercase hex policy; the signature is not examined.

**Returns** The signer's 32-byte address hash as lowercase hexadecimal.

**Raises**

- `KeyError`: If `policy` is missing.
- `BombyxError`: If the policy hex, length, or prefix is invalid.

### AuthFile

*class*

```python
class AuthFile
```

Hold an AI service order authorization and the fields it authorizes.

**Parameters**

- `kind`: Authorization kind from `AUTH_KINDS`.
- `order`: Order ID as 48-byte lowercase hexadecimal.
- `fields`: Kind-specific string fields accepted by `auth_message`; amounts are decimal atoms.
- `auth`: Mapping containing lowercase hex policy and signature.

**Attributes**

- `kind`: Authorization kind; construction does not validate it.
- `order`: ID of the authorized AI service order.
- `fields`: Message fields, excluding kind, order, and auth.
- `auth`: Policy and signature associated with the message.

#### AuthFile()

```python
AuthFile(kind: str, order: str, fields: dict, auth: dict) -> None
```

#### AuthFile.format

```python
def format() -> str
```

Serialize this authorization to newline-terminated `bombyx-auth v1` text.

Fields are ordered by their UTF-8 key bytes; kind, order, and field values
are emitted without message validation.

**Returns** File contents with header, kind, order, sorted fields, and encoded auth.

**Raises**

- `BombyxError`: If the authorization policy or signature cannot be encoded.

#### AuthFile.check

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

**Raises**

- `BombyxError`: If kind, order, fields, or signer differ, or message or policy encoding is invalid.
- `KeyError`: If this authorization has no policy.

### parse_auth_file

*function*

```python
def parse_auth_file(text: str) -> AuthFile
```

Parse and validate a `bombyx-auth v1` authorization file.

**Parameters**

- `text`: File contents with the header first and one space-separated key and value per remaining line. Keys may be reordered but not repeated; LF and CRLF line endings are accepted.

**Returns** An `AuthFile` with validated fields and authorization encoding; signature validity is not checked.

**Raises**

- `BombyxError`: If the header, line format, key set, kind, values, order ID, policy, or signature encoding is invalid.

## Contracts

### min_balance

*function*

```python
def min_balance(length: int) -> int
```

Calculate the storage deposit for an account data length.

**Parameters**

- `length`: Account data length in bytes, as a nonnegative integer.

**Returns** Integer atoms equal to `(400 + length) * 1000`.

**Raises**

- `BombyxError`: length is negative or not an integer.

### deploy_deposit

*function*

```python
def deploy_deposit(code_len: int) -> int
```

Calculate the combined storage deposits for program code and its metadata.

**Parameters**

- `code_len`: Program code length in bytes, as a nonnegative integer.

**Returns** Integer atoms for the code account and a 33-byte metadata account.

**Raises**

- `BombyxError`: code_len is negative or not an integer.

### IdlType

*class*

```python
class IdlType
```

Describe an IDL value type and its encoded size constraint.

**Parameters**

- `t`: Type name: `u8`, `u16`, `u32`, `u64`, `bool`, `id`, `bytes`, or `array`; construction does not validate the name.
- `n`: Maximum byte length for `bytes` or exact byte length for `array`; ignored for other types.

**Attributes**

- `t`: IDL type name.
- `n`: Byte length constraint for `bytes` or `array`.

#### IdlType()

```python
IdlType(t: str, n: int = 0) -> None
```

#### IdlType.fixed_len

```python
def fixed_len() -> int | None
```

Return the encoded byte width when this type has a fixed size.

**Returns** The fixed byte width, or `None` for a length-prefixed `bytes` value.

**Raises**

- `KeyError`: If the type name is unsupported.

### Idl

*class*

```python
class Idl
```

Hold a contract interface description without validating constructor inputs.

**Parameters**

- `name`: Contract package name.
- `version`: Contract package version.
- `instructions`: Instruction dictionaries with `tag`, `name`, `accounts` (name, writable, signer), and `args` (name, IdlType pairs).
- `events`: Event dictionaries with `name`, hexadecimal `topic`, and `fields` (name, IdlType pairs).
- `errors`: Program error dictionaries with `name` and integer `code`.

**Attributes**

- `name`: Contract package name.
- `version`: Contract package version.
- `instructions`: Instructions and their account and argument definitions.
- `events`: Event topics and ordered field definitions.
- `errors`: Named program error codes.

#### Idl()

```python
Idl(name: str, version: str, instructions: list, events: list, errors: list) -> None
```

#### Idl.error_name

```python
def error_name(code: int) -> str | None
```

Find the first named program error with the given code.

**Parameters**

- `code`: Integer program error code to look up.

**Returns** The matching error name, or `None` when the code is absent.

### parse_idl

*function*

```python
def parse_idl(text: str) -> Idl
```

Parse and validate a version 1 contract IDL JSON document.

**Parameters**

- `text`: UTF-8 JSON text of at most 16 KiB, with the exact required keys.

**Returns** An `Idl` with validated instructions, fixed-size events, and named errors.

**Raises**

- `BombyxError`: If JSON, keys, types, names, lengths, tags, topics, error codes, or uniqueness constraints are invalid.

**Example**

```python
from bombyx import encode_instruction, parse_idl

idl = parse_idl('''{
    "bombyx_idl": 1, "name": "counter", "version": "1.0.0",
    "instructions": [{"tag": 0, "name": "increment", "accounts": [],
                      "args": [{"name": "amount", "type": "u64"}]}],
    "events": [], "errors": []
}''')
data = encode_instruction(idl, "increment", {"amount": "1"})
```

### encode_instruction

*function*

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

**Raises**

- `BombyxError`: If the instruction or argument names are unknown, arguments are missing, or a value has an invalid type, range, size, or address.

### decode_event

*function*

```python
def decode_event(idl: Idl, log: bytes) -> dict | None
```

Decode a recognized contract event log into named string values.

**Parameters**

- `idl`: Validated interface containing the event definitions.
- `log`: Raw log bytes beginning with `EVT` and an eight-byte event topic.

**Returns** A dictionary with `name` and ordered `fields` pairs. Integers are decimal strings, booleans are `true`/`false`, and other values are hex. Returns `None` for an unrecognized prefix or topic, wrong data length, or invalid boolean byte.

### loader_id

*function*

```python
def loader_id() -> str
```

Return the contract loader's 32-byte identifier as lowercase hex.

### program_meta_id

*function*

```python
def program_meta_id(program: str) -> str
```

Derive the metadata account identifier for a program.

**Parameters**

- `program`: Program identifier as 64 lowercase hexadecimal digits.

**Returns** The metadata account identifier as 64 lowercase hexadecimal digits.

**Raises**

- `BombyxError`: If the program identifier is not valid 32-byte lowercase hex.

### program_id

*function*

```python
def program_id(txid: str, index: int) -> str
```

Derive a program identifier from its deployment transaction and index.

**Parameters**

- `txid`: Deployment transaction identifier as 96 lowercase hex digits.
- `index`: Unsigned 16-bit deployment index.

**Returns** The program identifier as 64 lowercase hexadecimal digits.

**Raises**

- `BombyxError`: If the transaction identifier or index is invalid.

### encode_seeds

*function*

```python
def encode_seeds(seeds: list) -> bytes
```

Encode an ordered list of seeds with one-byte count and length prefixes.

**Parameters**

- `seeds`: Up to 16 byte sequences, each at most 32 bytes; empty seeds are valid.

**Returns** Encoded seed bytes, including the count even for an empty list.

**Raises**

- `BombyxError`: If there are too many seeds or a seed exceeds 32 bytes.

### decode_seeds

*function*

```python
def decode_seeds(b: bytes) -> list
```

Decode one complete length-prefixed seed list.

**Parameters**

- `b`: Encoded seed bytes, beginning with a one-byte seed count.

**Returns** A list of seed byte strings in encoded order.

**Raises**

- `BombyxError`: If the input is empty, truncated, has trailing bytes, contains more than 16 seeds, or contains a seed longer than 32 bytes.

### pda

*function*

```python
def pda(program: str, seeds: list) -> str
```

Derive a program-derived account identifier from ordered seeds.

**Parameters**

- `program`: Program identifier as 64 lowercase hexadecimal digits.
- `seeds`: Up to 16 byte sequences, each at most 32 bytes.

**Returns** The account identifier as 64 lowercase hexadecimal digits.

**Raises**

- `BombyxError`: If the program identifier or seed count or lengths are invalid.

## Verification

### Checked

*class*

```python
class Checked
```

Hold a decoded transaction and the accounting derived by an intent check.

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

**Attributes**

- `tx`: Decoded transaction, with encoded amounts as decimal atom strings.
- `txid`: Recomputed transaction identifier.
- `spent`: Decoded spent outputs used for the check.
- `inputs_total`: Total input value in integer atoms.
- `paid`: Integer atoms paid to the intended recipient.
- `locked`: Integer atoms reserved for contract storage deposits.
- `change`: Integer atoms returned as change.
- `change_address`: Change destination; ownership is not checked here.
- `fee`: Calculated transaction fee in integer atoms.

#### Checked()

```python
Checked(tx: dict, txid: str, spent: list, inputs_total: int, paid: int, locked: int, change: int, change_address: str | None, fee: int) -> None
```

### check_payment

*function*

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

**Raises**

- `BombyxError`: If encoding, transaction kind or identifier, supplied spent outputs, recipient total, output locks, or accounting do not match, or the calculated fee exceeds `max_fee`.
- `KeyError`: If required preparation or transaction fields are absent.

### check_call

*function*

```python
def check_call(p: dict, program: str, accounts: list, data: str, deposit: dict | None = None, fuel_limit: int | None = None, fuel_price: int | None = None, max_fee: int | None = None) -> Checked
```

Check that a prepared contract call matches the requested call and deposit.

**Parameters**

- `p`: Wallet preparation dictionary with `tx_hex`, `txid`, and ordered `spent_hex` outputs corresponding to the transaction's signed inputs.
- `program`: Expected program identifier as 64 lowercase hex digits.
- `accounts`: Ordered account dictionaries containing `id` and `writable`.
- `data`: Expected instruction bytes as hexadecimal text; case is ignored.
- `deposit`: Expected zero-based `account` index and `amount` in integer atoms, or `None` to require no deposit.
- `fuel_limit`: Expected fuel-unit limit, or `None` to leave it unchecked.
- `fuel_price`: Expected integer atoms per fuel unit, or `None` to leave it unchecked.
- `max_fee`: Maximum calculated fee in integer atoms, or `None` for no cap.

**Returns** Decoded transaction and accounting with the deposit recorded as locked; outputs may pay one change address, whose ownership is not checked.

**Raises**

- `BombyxError`: If encoding, transaction identity, supplied spent outputs, call fields, deposit, output locks, or accounting do not match, or the calculated fee exceeds `max_fee`.
- `KeyError`: If required preparation, account, or deposit fields are absent.

### check_deploy

*function*

```python
def check_deploy(p: dict, code: str, max_fee: int | None = None) -> Checked
```

Check that a prepared deployment contains the requested program code.

**Parameters**

- `p`: Wallet preparation dictionary with `tx_hex`, `txid`, and ordered `spent_hex` outputs corresponding to the transaction's signed inputs.
- `code`: Expected program bytes as hexadecimal text; case is ignored.
- `max_fee`: Maximum calculated fee in integer atoms, or `None` for no cap.

**Returns** Decoded transaction and accounting, with code and metadata storage deposits recorded as locked. Outputs may pay one change address, whose ownership is not checked.

**Raises**

- `BombyxError`: If encoding, transaction identity, supplied spent outputs, code, output locks, or accounting do not match, or the calculated fee exceeds `max_fee`.
- `KeyError`: If required preparation or transaction fields are absent.

## Node RPC

### RpcError

*class*

```python
class RpcError(Exception)
```

Represent an error returned by node RPC.

**Attributes**

- `code`: Numeric JSON-RPC error code.
- `message`: Error description from the node or local response validation.
- `data`: Optional error details.

#### RpcError()

```python
RpcError(code: int, message: str, data=None)
```

Create a node RPC error.

**Parameters**

- `code`: Numeric JSON-RPC error code.
- `message`: Human-readable description.
- `data`: Optional error details.

### read_cookie

*function*

```python
def read_cookie(path: str) -> tuple[str, str]
```

Read node RPC credentials from a UTF-8 cookie file.

**Parameters**

- `path`: File containing a username and password separated by a colon.

**Returns** A (username, password) pair with surrounding file whitespace removed.

**Raises**

- `BombyxError`: A colon, username, or password is missing.
- `OSError`: The file cannot be read.
- `UnicodeDecodeError`: The file is not UTF-8.

### NodeRpc

*class*

```python
class NodeRpc
```

Call node RPC methods and create WebSocket subscriptions.

Amounts in JSON results are decimal atom strings; 1 BOMX = 100 000 000 atoms. Convenience methods return the node result without additional validation unless stated.

**Attributes**

- `url`: Normalized HTTP endpoint with a trailing slash.
- `host`: Host used for WebSocket connections.
- `port`: TCP port used for WebSocket connections.
- `timeout`: HTTP and WebSocket connection timeout in seconds.

**Example**

```python
from bombyx import NodeRpc

rpc = NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
height = rpc.getinfo()["height"]
```

#### NodeRpc()

```python
NodeRpc(url: str, user: str | None = None, password: str | None = None, cookie_file: str | None = None, timeout: float = 30.0)
```

Configure a node RPC client without connecting.

**Parameters**

- `url`: HTTP endpoint; HTTPS is not supported.
- `user`: Optional HTTP Basic authentication username.
- `password`: Password paired with user.
- `cookie_file`: Optional credential file, mutually exclusive with user/password.
- `timeout`: HTTP and WebSocket connection timeout in seconds.

**Raises**

- `ValueError`: The URL is invalid or both credential forms are supplied.
- `BombyxError`: The cookie has missing credentials.
- `OSError`: The cookie file cannot be read.
- `UnicodeDecodeError`: The cookie file is not UTF-8.

#### NodeRpc.call

```python
def call(method: str, params: list | dict | None = None)
```

Call one node RPC method.

**Parameters**

- `method`: Method name from the Node RPC reference.
- `params`: Positional list, named dictionary, or None to omit parameters.

**Returns** The decoded JSON result, or None if the result field is absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `TypeError`: Parameters cannot be serialized as JSON.

#### NodeRpc.batch

```python
def batch(calls: list) -> list
```

Execute 1 to 50 node RPC calls in one HTTP request.

**Parameters**

- `calls`: Sequence of (method, params) pairs; params may be None.

**Returns** Results in input order; individual errors and missing replies are RpcError objects.

**Raises**

- `ValueError`: Batch size is outside 1..50, a pair is malformed, or JSON decoding fails.
- `RpcError`: The server rejects the entire batch or returns a single response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `TypeError`: Parameters cannot be serialized or the response is not iterable.

#### NodeRpc.websocket

```python
def websocket(timeout: float | None = None) -> RpcSocket
```

Open a WebSocket for node RPC calls and subscriptions.

**Parameters**

- `timeout`: Read timeout in seconds; None waits indefinitely.

**Returns** An open RpcSocket; close it when finished or use it as a context manager.

**Raises**

- `ApiError`: The server refuses the WebSocket upgrade.
- `WsClosed`: The opening handshake is invalid.
- `OSError`: Connecting or completing the handshake fails or times out.

#### NodeRpc.subscribe

```python
def subscribe(topic: str, timeout: float | None = None) -> Subscription
```

Open a dedicated WebSocket and subscribe to a topic.

**Parameters**

- `topic`: newtip, newtx, or addr:<address>.
- `timeout`: Read timeout in seconds; None waits indefinitely.

**Returns** A Subscription that closes its connection when closed.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `ApiError`: The server refuses the WebSocket upgrade.

#### NodeRpc.getinfo

```python
def getinfo()
```

Fetch node and chain status.

**Returns** Network, ledger and mining heights of the tip, the latest final ledger height, peer, and mempool status.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getpeers

```python
def getpeers()
```

Fetch peer connection information.

**Returns** The node peer list and address-book statistics.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getblockhash

```python
def getblockhash(height: int)
```

Find a best-chain block ID by height.

**Parameters**

- `height`: Integer block height.

**Returns** The hexadecimal block ID, or None if absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getseat

```python
def getseat(mining_height: int)
```

Fetch the seat of the best-chain mining block at a mining height.

**Parameters**

- `mining_height`: Integer mining height.

**Returns** The mining block ID, mining height, and status `pending`, `paid`, or `burned`; None if absent. The status is decided when the reward settles, 500 mining blocks later.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getsettlement

```python
def getsettlement(block)
```

List the seats a best-chain ledger block settles, in ascending mining height.

**Parameters**

- `block`: Best-chain ledger height or hexadecimal block ID.

**Returns** Settled seats with status, reward and fees in decimal atoms, and the outputs this block creates; None if the block is not on the best chain.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getblock

```python
def getblock(block, verbosity: int = 1)
```

Fetch an encoded block or its decoded summary.

**Parameters**

- `block`: Best-chain height or hexadecimal block ID.
- `verbosity`: 0 for hex, 1 for a summary with transaction IDs, or 2 with transactions.

**Returns** Block hex or a summary dictionary with ledger and mining heights, finality, included mining blocks, and transaction IDs (mining-block coinbases first), or None if absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getblockheader

```python
def getblockheader(block)
```

Fetch a block header.

**Parameters**

- `block`: Best-chain height or hexadecimal block ID.

**Returns** A header dictionary with chain position, finality, and encoded hex, or None if absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.gettx

```python
def gettx(txid: str)
```

Fetch a transaction from the best-chain index.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** Transaction hex, ledger and mining heights, block, position, and `final`, or None if absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.txstatus

```python
def txstatus(txid: str, hex: str | None = None)
```

Query transaction confirmation or mempool status.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.
- `hex`: Optional transaction hex used to distinguish missing from conflicted.

**Returns** A status dictionary; `confirmed` includes `height`, `final`, and `block`. Without hex an unlocated transaction is unknown.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getutxos

```python
def getutxos(address: str)
```

List unspent payment outputs for an address.

**Parameters**

- `address`: Network Bech32m address or 64 hexadecimal digits.

**Returns** Spendable output dictionaries with decimal atom amounts and mining heights; unsettled rewards are not included (see `getseat`).

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getaddresstxs

```python
def getaddresstxs(address: str, before: str | None = None, limit: int = 50)
```

Page through best-chain transactions involving an address.

**Parameters**

- `address`: Network Bech32m address or 64 hexadecimal digits.
- `before`: Previous page cursor; None starts with the newest entries.
- `limit`: Page size; the node accepts 1..100.

**Returns** A dictionary containing txs and the next cursor; excludes the mempool.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.addressesused

```python
def addressesused(addresses: list)
```

Check which addresses have best-chain payment history.

**Parameters**

- `addresses`: Sequence of 1 to 256 network Bech32m or hexadecimal addresses.

**Returns** Boolean values in input order, including True for fully spent addresses.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.sendrawtx

```python
def sendrawtx(hex: str) -> str
```

Submit a transaction and verify the transaction ID returned by the node.

**Parameters**

- `hex`: Full signed transaction encoding as hexadecimal text.

**Returns** The transaction ID as 96 lowercase hexadecimal digits.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: Transaction decoding fails or the returned transaction ID differs.

#### NodeRpc.testtx

```python
def testtx(hex: str)
```

Validate a transaction through the node without broadcasting it.

**Parameters**

- `hex`: Full signed transaction encoding as hexadecimal text.

**Returns** A dictionary with ok and either fee/size information or an error description.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.estimatefee

```python
def estimatefee(target_blocks: int = 6)
```

Request an estimated transaction fee rate.

**Parameters**

- `target_blocks`: Desired confirmation target in blocks.

**Returns** A dictionary containing atoms_per_byte and the number of sampled blocks.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getmempool

```python
def getmempool()
```

List transaction IDs in the node mempool.

**Returns** A list of hexadecimal transaction IDs.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getmempooltx

```python
def getmempooltx(txid: str)
```

Fetch an encoded transaction from the mempool.

**Parameters**

- `txid`: Transaction ID as 96 hexadecimal digits.

**Returns** Transaction hex, or None if absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getorder

```python
def getorder(order_id: str)
```

Fetch the current escrow and bond for an AI service order.

**Parameters**

- `order_id`: AI service order ID as 96 hexadecimal digits.

**Returns** Mining height, escrow, bond, and mempool-spend status; output hex is not decoded.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getordersof

```python
def getordersof(address: str)
```

List unsettled AI service orders involving an address.

**Parameters**

- `address`: Customer, provider, gateway, or arbitrator address in Bech32m or hexadecimal form.

**Returns** The tip mining height and orders with roles and escrow details.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getaccount

```python
def getaccount(id: str)
```

Fetch a contract account.

**Parameters**

- `id`: Account ID as 64 hexadecimal digits.

**Returns** Ownership, balance in decimal atoms, executable flag, and data hex, or None.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.getreceipts

```python
def getreceipts(block_id: str)
```

Fetch contract execution receipts for a best-chain block.

**Parameters**

- `block_id`: Block ID as 96 hexadecimal digits.

**Returns** Execution results and logs, or None outside the best chain.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.simulatecall

```python
def simulatecall(program: str, accounts: list, data_hex: str, fuel: int, deposit: dict | None = None, signers: list | None = None)
```

Simulate a contract call without submitting a transaction.

**Parameters**

- `program`: Program ID as 64 hexadecimal digits.
- `accounts`: Ordered dictionaries with id and writable fields.
- `data_hex`: Encoded instruction data as hexadecimal text.
- `fuel`: Maximum execution fuel units.
- `deposit`: Optional {account, amount}; account is a declared account index and amount is decimal atoms or an integer converted to text.
- `signers`: Optional signer addresses; the first is the refund address and is required for deposits.

**Returns** Execution results, logs, appended outputs, and changed accounts.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `KeyError`: deposit has no amount field.

#### NodeRpc.gettemplate

```python
def gettemplate(payee: str)
```

Request a mining template paying rewards to an address.

**Parameters**

- `payee`: Reward address in network Bech32m or hexadecimal form.

**Returns** Template ID, mining height, header hex, reward in decimal atoms, anchor, and vote key.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.submitwork

```python
def submitwork(header_hex: str, cert_version: int, cert_hex: str)
```

Submit a mined header and certificate to the node.

**Parameters**

- `header_hex`: Encoded block header in hexadecimal form.
- `cert_version`: Certificate version number.
- `cert_hex`: Encoded certificate in hexadecimal form.

**Returns** Mining block ID and result `accepted` or `already_known`; the ID is not recomputed locally.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.validateaddress

```python
def validateaddress(s: str)
```

Ask the node whether an address is valid for its network.

**Parameters**

- `s`: Address text to validate.

**Returns** A dictionary with valid and any available network, hex, or error fields.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.ban

```python
def ban(ip: str, seconds: int = 86400)
```

Ask the node to ban and disconnect an IP address.

**Parameters**

- `ip`: IP address to ban.
- `seconds`: Ban duration in seconds; the node accepts 1..315360000.

**Returns** True on success.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.unban

```python
def unban(ip: str)
```

Remove a node IP ban.

**Parameters**

- `ip`: IP address to unban.

**Returns** Whether the IP address was banned.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.listbanned

```python
def listbanned()
```

List node IP bans.

**Returns** Dictionaries containing ip and until, where until is Unix time in seconds.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### NodeRpc.stop

```python
def stop()
```

Request node shutdown.

**Returns** The node acknowledgment, normally "stopping".

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `ApiError`: The HTTP request is rejected.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

### WsClosed

*class*

```python
class WsClosed(ConnectionError)
```

Indicate a closed or invalid WebSocket connection.

**Attributes**

- `code`: WebSocket close code; 1006 indicates abnormal closure.
- `reason`: Human-readable close reason.

#### WsClosed()

```python
WsClosed(code: int, reason: str = '')
```

Create a WebSocket closure error.

**Parameters**

- `code`: WebSocket close code.
- `reason`: Optional close reason.

### RpcSocket

*class*

```python
class RpcSocket
```

Exchange node RPC requests and queue subscription events on one WebSocket.

Events received while waiting for a call are queued in arrival order.

**Attributes**

- `ws`: Underlying WebSocket transport, closed by close().

#### RpcSocket()

```python
RpcSocket(host: str, port: int, auth: str | None, connect_timeout: float = 10.0, timeout: float | None = None)
```

Connect to the node and complete the WebSocket handshake.

**Parameters**

- `host`: Node hostname or IP address.
- `port`: Node RPC TCP port.
- `auth`: Complete Authorization header value, or None.
- `connect_timeout`: Connection and handshake timeout in seconds.
- `timeout`: Subsequent read timeout in seconds; None waits indefinitely.

**Raises**

- `ApiError`: The node refuses the WebSocket upgrade.
- `WsClosed`: The opening handshake is invalid.
- `OSError`: The connection or handshake fails or times out.

#### RpcSocket.call

```python
def call(method: str, params: list | dict | None = None)
```

Call node RPC while queueing incoming subscription events.

**Parameters**

- `method`: Node RPC method name.
- `params`: Positional list, named dictionary, or None to omit parameters.

**Returns** The matching result, or None if its result field is absent.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `TypeError`: Parameters cannot be serialized as JSON.

#### RpcSocket.subscribe

```python
def subscribe(topic: str) -> Subscription
```

Subscribe to node notifications on this connection.

**Parameters**

- `topic`: newtip, newtx, or addr:<address>.

**Returns** A Subscription sharing this connection; closing it leaves the connection open.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### RpcSocket.unsubscribe

```python
def unsubscribe(subscription: str) -> bool
```

Discard queued events and request cancellation of a subscription.

**Parameters**

- `subscription`: Subscription ID returned by the node.

**Returns** Whether the node reports that the subscription existed.

**Raises**

- `RpcError`: The node rejects the request or returns a malformed RPC response.
- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### RpcSocket.next_event

```python
def next_event(subscription: str | None = None)
```

Wait for the next matching subscription event.

**Parameters**

- `subscription`: Optional subscription ID; None accepts any subscription.

**Returns** An event when an ID is supplied, otherwise a (subscription ID, event) pair.

**Raises**

- `WsClosed`: The connection closes or a WebSocket protocol check fails.
- `OSError`: Reading fails or times out.
- `ValueError`: A received message is not valid JSON.

#### RpcSocket.events

```python
def events()
```

Iterate over events from all subscriptions until the WebSocket closes.

**Returns** An iterator of (subscription ID, event) pairs; WsClosed ends iteration.

**Raises**

- `OSError`: Reading fails or times out.
- `ValueError`: A received message is not valid JSON.

#### RpcSocket.close

```python
def close()
```

Send a WebSocket close frame and close this connection.

**Returns** None; socket errors while sending the close frame are ignored.

### Subscription

*class*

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

#### Subscription()

```python
Subscription(sock: RpcSocket, id: str, topic: str)
```

Wrap an existing subscription without creating a new one.

**Parameters**

- `sock`: Connected RpcSocket.
- `id`: Node-issued subscription ID.
- `topic`: Subscription topic.

#### Subscription.close

```python
def close()
```

Unsubscribe and close the connection if this subscription owns it.

**Returns** None; node RPC, socket, and WebSocket closure errors are ignored.

**Raises**

- `ValueError`: An unsubscribe response is not valid JSON.

## Explorer

### Explorer

*class*

```python
class Explorer(JsonApi)
```

Query explorer statistics, blocks, transactions, addresses, and AI service orders.

All query methods raise `ApiError` for HTTP errors, including rejected
redirects, invalid parameters, or missing resources. Connection failures
raise `urllib.error.URLError`, socket timeouts raise `TimeoutError`,
and malformed responses raise `json.JSONDecodeError` or
`UnicodeDecodeError`. Responses are not locally schema-validated.

**Attributes**

- `base_url`: Explorer URL without trailing slashes.
- `timeout`: HTTP operation timeout in seconds.

**Example**

```python
from bombyx import Explorer

explorer = Explorer("http://127.0.0.1:8094")
latest = explorer.blocks(limit=5)
details = explorer.block(latest[0]["height"])
```

#### Explorer()

```python
Explorer(base_url: str = 'http://127.0.0.1:8094', timeout: float = 30.0)
```

Configure an explorer client without making a request.

**Parameters**

- `base_url`: Base HTTP URL of the explorer.
- `timeout`: Timeout in seconds for each HTTP operation.

#### Explorer.stats

```python
def stats()
```

Fetch chain and explorer indexing statistics.

**Returns** The decoded statistics response: indexed ledger and mining heights, the node's final height, and atom/BOMX amounts. Circulating supply excludes rewards awaiting settlement.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.blocks

```python
def blocks(before: int | None = None, limit: int | None = None)
```

List indexed ledger blocks in descending height order.

**Parameters**

- `before`: Exclusive ledger-height cursor; None starts at the latest block.
- `limit`: Requested page size; None uses the explorer default.

**Returns** The decoded list of block summaries unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.block

```python
def block(height_or_id)
```

Fetch an indexed block by height or ID.

**Parameters**

- `height_or_id`: Ledger height or 48-byte lowercase hex block ID.

**Returns** The decoded block details unchanged, including the included mining blocks and the settlement entries this block creates.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.tx

```python
def tx(txid: str)
```

Fetch transaction details from the explorer.

**Parameters**

- `txid`: Transaction ID as 48-byte lowercase hexadecimal.

**Returns** The decoded transaction details unchanged, including `final`. Coinbases and settlement entries (`kind == "settlement"`) carry a `seat` with its settlement status.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.account

```python
def account(id: str)
```

Fetch a contract account state and its indexed transaction history.

**Parameters**

- `id`: Account ID as 32-byte lowercase hexadecimal.

**Returns** The decoded account response; current state comes from the node tip and may be newer than the indexed history.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.address

```python
def address(addr: str, before: int | None = None, limit: int | None = None)
```

Fetch address balances and paginated transaction history.

**Parameters**

- `addr`: Bech32m address or 32-byte hex address hash for this network.
- `before`: Exclusive transaction block-height cursor; None starts at the latest.
- `limit`: Requested page size; the explorer may include extra entries to avoid splitting transactions at the final height.

**Returns** The decoded address response with balances in atoms and BOMX; `pending_atoms` holds rewards of included mining blocks whose seats have not settled.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.order

```python
def order(order_id: str)
```

Fetch an AI service order and its indexed events.

**Parameters**

- `order_id`: Order ID as 48-byte lowercase hexadecimal.

**Returns** The decoded order details, including escrow amounts, status, and events.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.mempool

```python
def mempool(limit: int | None = None)
```

List transactions currently reported in the node mempool.

**Parameters**

- `limit`: Requested maximum number of transactions; None uses the default.

**Returns** The decoded transaction summaries; fees are present only when available.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.supply

```python
def supply(from_height: int | None = None, to_height: int | None = None)
```

Fetch block-reward schedule segments over a mining-height range.

**Parameters**

- `from_height`: First mining height; None lets the explorer use zero.
- `to_height`: Last mining height; None uses the indexed tip's mining height, or zero before indexing.

**Returns** The decoded schedule segments, with reward amounts in atoms and BOMX.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### Explorer.search

```python
def search(q: str)
```

Resolve a block height, address, or hash through the explorer.

**Parameters**

- `q`: Search text: block height, Bech32m address, or hex ID.

**Returns** The decoded match with kind and key; an absent match raises ApiError.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

## Wallet

### ATOMS_PER_BOMX

*constant*

```python
ATOMS_PER_BOMX = 100000000
```

### format_bomx

*function*

```python
def format_bomx(atoms: int, fixed: bool = False) -> str
```

Format integer atoms as decimal BOMX without floating-point arithmetic.

One BOMX equals 100 000 000 atoms; format_bomx(150000000) returns "1.5".

**Parameters**

- `atoms`: Integer amount from zero through MAX_AMOUNT, inclusive.
- `fixed`: Whether to retain exactly eight fractional decimal places.

**Returns** BOMX text, with trailing fractional zeros removed unless fixed is True.

**Raises**

- `BombyxError`: atoms is not an integer in the supported amount range.

### SentTx

*class*

```python
class SentTx
```

Hold the result of a transaction checked and confirmed through the wallet.

**Parameters**

- `txid`: Confirmed transaction ID as 96 hexadecimal digits.
- `checked`: Locally checked transaction details with integer atom amounts.
- `prepared`: Original wallet prepare response.

**Attributes**

- `txid`: Confirmed transaction ID.
- `checked`: Checked transaction, fee, inputs, and outputs.
- `prepared`: Wallet preparation response, including its confirmation ID.

#### SentTx()

```python
SentTx(txid: str, checked: Checked, prepared: dict) -> None
```

### Authorized

*class*

```python
class Authorized
```

Hold a checked AI service order authorization and its signed message digest.

The authorization signature is not cryptographically verified by this object.

**Parameters**

- `file`: Parsed authorization file.
- `text`: Original authorization file text.
- `preview`: Wallet preview checked against the request.
- `message`: Message digest for independent ML-DSA signature verification.

**Attributes**

- `file`: Parsed authorization kind, order, fields, policy, and signature.
- `text`: Original authorization file text.
- `preview`: Checked wallet authorization preview.
- `message`: Signed message digest as bytes.

#### Authorized()

```python
Authorized(file: AuthFile, text: str, preview: dict, message: bytes) -> None
```

### Wallet

*class*

```python
class Wallet(JsonApi)
```

Use the wallet API to prepare, check, and confirm signed operations.

High-level methods check transaction contents or authorization fields before confirmation. An optional approve callback runs after those checks; a false result raises BombyxError without confirming.

**Attributes**

- `base_url`: Wallet API URL without a trailing slash.
- `timeout`: HTTP timeout in seconds.

**Example**

```python
import os
from bombyx import Wallet

wallet = Wallet("http://127.0.0.1:8091", os.environ["BOMBYX_WALLET_TOKEN"])
balance = wallet.balance()
```

#### Wallet()

```python
Wallet(base_url: str, token: str, timeout: float = 60.0)
```

Configure a wallet API client without making a request.

**Parameters**

- `base_url`: Wallet HTTP service URL.
- `token`: Wallet session bearer token.
- `timeout`: HTTP timeout in seconds.

#### Wallet.from_url

```python
@classmethod
def from_url(url: str, timeout: float = 60.0) -> Wallet
```

Create a client from a wallet URL containing its session token.

**Parameters**

- `url`: Wallet URL with a nonempty #token= fragment parameter; its path is discarded.
- `timeout`: HTTP timeout in seconds.

**Returns** A Wallet configured with the URL origin and token.

**Raises**

- `ValueError`: The URL is malformed or has no nonempty token fragment parameter.

#### Wallet.status

```python
def status()
```

Fetch wallet lock, network, and node-connection status.

**Returns** The wallet status dictionary.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.unlock

```python
def unlock(password: str)
```

Request that the wallet unlock its keys.

**Parameters**

- `password`: Wallet encryption password.

**Returns** The wallet unlock response, normally {"locked": False}.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.lock

```python
def lock()
```

Request immediate wallet locking.

**Returns** The wallet API lock response.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.balance

```python
def balance()
```

Fetch wallet balances.

**Returns** Total and per-address balance information from the wallet.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.addresses

```python
def addresses()
```

Fetch allocated wallet addresses.

**Returns** A dictionary containing addresses with their derivation indices.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.new_address

```python
def new_address()
```

Allocate a new wallet address.

**Returns** The new address and its derivation index.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.history

```python
def history()
```

Fetch the wallet transaction history.

**Returns** History from the explorer or the node, as returned by the wallet.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.send_prepare

```python
def send_prepare(to: str, amount: str, fee_atoms: int | None = None)
```

Prepare a payment without local intent checks.

Use send() to check the transaction and displayed amounts before confirmation.

**Parameters**

- `to`: Recipient address accepted by the wallet API.
- `amount`: Decimal BOMX text with at most eight fractional digits, not atoms.
- `fee_atoms`: Optional requested integer fee in atoms, converted to decimal text.

**Returns** The preparation response including the signed transaction, spent outputs, and summary.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.send_confirm

```python
def send_confirm(id: str)
```

Confirm a prepared payment without local intent checks.

**Parameters**

- `id`: One-time confirmation ID from send_prepare.

**Returns** The wallet confirmation response containing txid.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.orders

```python
def orders()
```

Fetch unfinished AI service orders involving wallet addresses.

**Returns** Order terms, roles, state, and signed records returned by the wallet.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.authorize_prepare

```python
def authorize_prepare(order_id: str, req: dict)
```

Prepare an AI service order authorization without local intent checks.

**Parameters**

- `order_id`: AI service order ID as 96 lowercase hexadecimal digits.
- `req`: Request with kind and its seq, cumulative, price, deliver_by, input, or role fields; cumulative and price use decimal atom strings.

**Returns** A confirmation ID, authorization preview, and expiry in seconds.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: order_id is not 96 lowercase hexadecimal digits.

#### Wallet.authorize_confirm

```python
def authorize_confirm(order_id: str, id: str)
```

Sign a prepared AI service order authorization without local intent checks.

**Parameters**

- `order_id`: AI service order ID as 96 lowercase hexadecimal digits.
- `id`: One-time confirmation ID from authorize_prepare.

**Returns** Authorization file text and the wallet preview.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: order_id is not 96 lowercase hexadecimal digits.

#### Wallet.call_prepare

```python
def call_prepare(req: dict)
```

Prepare a contract call without local intent checks.

**Parameters**

- `req`: Wallet API call request with program, accounts, data_hex, and optional deposit, fuel_limit, fuel_price, fee_atoms, or from_index; amount and fee fields use decimal atoms.

**Returns** The prepared signed transaction, spent outputs, summary, and simulation information.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.deploy_prepare

```python
def deploy_prepare(req: dict)
```

Prepare a contract deployment without local intent checks.

**Parameters**

- `req`: Wallet API deployment request with code_hex and optional fee_atoms as decimal atoms and from_index.

**Returns** The prepared signed transaction, spent outputs, program ID, and deposit summary.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.call_confirm

```python
def call_confirm(id: str)
```

Confirm a prepared contract call without local intent checks.

**Parameters**

- `id`: One-time confirmation ID from call_prepare.

**Returns** The wallet confirmation response containing txid.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.deploy_confirm

```python
def deploy_confirm(id: str)
```

Confirm a prepared deployment without local intent checks.

**Parameters**

- `id`: One-time confirmation ID from deploy_prepare.

**Returns** The wallet confirmation response containing txid.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_pair

```python
def bridge_pair(gateway: str, index: int, cap: int, ttl_secs: int | None = None)
```

Create a limited gateway signing pairing for one wallet address.

**Parameters**

- `gateway`: Gateway identity accepted by the wallet API.
- `index`: Existing wallet address derivation index.
- `cap`: Positive integer spending allowance in atoms.
- `ttl_secs`: Optional lifetime in seconds; the wallet accepts 60..2592000.

**Returns** A pairing bearer token and pairing metadata.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: cap is not a positive integer within MAX_AMOUNT.

#### Wallet.bridge_pairings

```python
def bridge_pairings()
```

List active gateway signing pairings.

**Returns** A dictionary containing pairings with allowances in decimal atoms and expiry in seconds.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_unpair

```python
def bridge_unpair(id: str)
```

Revoke a gateway pairing and its pending approval requests.

**Parameters**

- `id`: Pairing ID returned by the wallet.

**Returns** The wallet API revocation response.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_pending

```python
def bridge_pending()
```

List gateway requests awaiting approval.

**Returns** A dictionary containing pending requests, costs in decimal atoms, and ages in seconds.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.bridge_approve

```python
def bridge_approve(id: str, approve: bool)
```

Approve or reject a pending gateway request.

**Parameters**

- `id`: Pending request ID.
- `approve`: Truthy to approve and execute, falsy to reject.

**Returns** A result of approved, rejected, or failed, with an optional error description.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.

#### Wallet.network

```python
def network() -> tuple[str, str]
```

Fetch and cache the wallet network identity.

**Returns** A pair of (full network name, short network name: main, test, or dev).

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The wallet reports an unrecognized network.
- `KeyError`: The wallet status omits network.

#### Wallet.send

```python
def send(to: str, amount_atoms: int, fee_atoms: int | None = None, max_fee: int | None = None, approve=None) -> SentTx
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

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: An amount or address is invalid, transaction or preview checks fail, the fee exceeds max_fee, or approval is declined.
- `KeyError`: A required wallet response field is missing.

#### Wallet.call_contract

```python
def call_contract(program: str, accounts: list, data_hex: str, deposit: dict | None = None, fuel_limit: int | None = None, fuel_price: int | None = None, fee_atoms: int | None = None, max_fee: int | None = None, approve=None, from_index: int | None = None) -> SentTx
```

Check and confirm a contract call prepared by the wallet.

When fee_atoms is given, the verified fee must equal it; max_fee bounds the fee otherwise. Exceptions from approve propagate.

**Parameters**

- `program`: Program ID as 64 hexadecimal digits.
- `accounts`: Ordered dictionaries with id and writable fields.
- `data_hex`: Encoded instruction data as hexadecimal text.
- `deposit`: Optional {account, amount}, with a declared account index and positive integer atoms.
- `fuel_limit`: Optional execution fuel limit checked against the signed call.
- `fuel_price`: Optional integer atoms per fuel unit checked against the signed call.
- `fee_atoms`: Optional exact requested integer transaction fee in atoms.
- `max_fee`: Optional maximum accepted total integer fee in atoms.
- `approve`: Optional callback (prepared, checked) -> bool; false declines confirmation.
- `from_index`: Optional wallet address index in 0..2^32-1; checks inputs, change, and refund use that address.

**Returns** A SentTx containing the confirmed transaction and checked amounts.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The deposit or index is invalid, transaction or preview checks fail, the fee differs from fee_atoms or exceeds max_fee, or approval is declined.
- `KeyError`: Required account, deposit, or wallet response fields are missing.

#### Wallet.deploy

```python
def deploy(code_hex: str, fee_atoms: int | None = None, max_fee: int | None = None, approve=None, from_index: int | None = None) -> SentTx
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

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The index is invalid, transaction or preview checks fail, the fee differs from fee_atoms or exceeds max_fee, or approval is declined.
- `KeyError`: A required wallet response field is missing.

#### Wallet.authorize

```python
def authorize(order_id: str, kind: str, approve=None, **req) -> Authorized
```

Check and sign an AI service order authorization through the wallet.

Checks bind the authorization to the request and wallet signer policy; ML-DSA signatures are not verified. Exceptions from approve propagate.

**Example**

```python
order = wallet.orders()["orders"][0]
authorization = wallet.authorize(
    order["order_id"], "receipt", seq=1, cumulative="1000000"
)
authorization_text = authorization.text
```

**Parameters**

- `order_id`: AI service order ID as 96 lowercase hexadecimal digits.
- `kind`: receipt, batch (preauthorization), close, start, or dispute.
- `approve`: Optional callback (prepared, preview) -> bool; false declines signing.
- `**req`: Authorization fields: seq, cumulative, price, deliver_by, input, or role as required by kind; cumulative and price accept integer atoms or decimal atom strings. deliver_by is a block height; role is customer or provider.

**Returns** An Authorized containing checked file fields and the message digest for independent signature verification.

**Raises**

- `ApiError`: The wallet API rejects the request.
- `OSError`: The connection fails or times out.
- `ValueError`: The response is not valid JSON.
- `BombyxError`: The kind or order ID is invalid, preview/file checks fail, the signer is not a wallet address, or approval is declined.
- `KeyError`: A required authorization or wallet response field is missing.

## AI batch client

### BatchClient

*class*

```python
class BatchClient(JsonApi)
```

Access batch inference, pricing, and customer acceptance operations.

Request methods raise `ApiError` for HTTP errors, including rejected
redirects, `urllib.error.URLError` for connection failures, and
`TimeoutError` for socket timeouts. JSON methods also propagate
`json.JSONDecodeError` and `UnicodeDecodeError` for malformed responses.

**Attributes**

- `base_url`: Service URL without trailing slashes.
- `timeout`: HTTP operation timeout in seconds.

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

#### BatchClient()

```python
BatchClient(base_url: str = 'http://127.0.0.1:8090', api_key: str = '', timeout: float = 120.0)
```

Configure an authenticated batch client without making a request.

**Parameters**

- `base_url`: Base HTTP URL of the OpenAI-compatible batch service.
- `api_key`: Bearer API key; an empty value still sends a Bearer header.
- `timeout`: Timeout in seconds for each HTTP operation.

#### BatchClient.models

```python
def models()
```

List the models available from the service.

**Returns** The decoded model-list response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.model

```python
def model(id: str)
```

Fetch one model from the service.

**Parameters**

- `id`: Model identifier, escaped as one URL path segment.

**Returns** The decoded model response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.upload_file

```python
def upload_file(data: bytes | str | os.PathLike, filename: str | None = None, purpose: str = 'batch')
```

Upload a JSONL input file as multipart form data.

**Parameters**

- `data`: Raw file bytes or a filesystem path; a string is treated as a path.
- `filename`: Upload filename; defaults to the path basename or batch.jsonl for bytes.
- `purpose`: File purpose sent to the service, normally "batch".

**Returns** The decoded uploaded-file object unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `OSError`: If a local file cannot be opened or read.

#### BatchClient.files

```python
def files()
```

List files stored by the service.

**Returns** The decoded file-list response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.file

```python
def file(id: str)
```

Fetch metadata for an uploaded file.

**Parameters**

- `id`: File identifier.

**Returns** The decoded file metadata unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.file_content

```python
def file_content(id: str) -> bytes
```

Download an uploaded or generated file as raw bytes.

**Parameters**

- `id`: File identifier.

**Returns** File content without JSON parsing or text decoding.

**Raises**

- `ApiError`: If the service rejects the request, including an unknown file.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.

#### BatchClient.quote

```python
def quote(input_file_id: str)
```

Request a price quote for an uploaded batch input.

**Parameters**

- `input_file_id`: Identifier of the uploaded JSONL input file.

**Returns** The decoded quote, including its maximum price in decimal-string atoms.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.create_batch

```python
def create_batch(input_file_id: str, metadata: dict | None = None, max_price_atoms: int | None = None, endpoint: str = '/v1/chat/completions', completion_window: str = '24h', idempotency_key: str | None = None)
```

Create a batch from an uploaded JSONL input file.

**Parameters**

- `input_file_id`: Identifier of the uploaded input file.
- `metadata`: Optional metadata copied into the request.
- `max_price_atoms`: Optional integer price cap in atoms; converted to BOMX text and stored in metadata.max_price, replacing any existing value.
- `endpoint`: Inference endpoint for the batch, normally /v1/chat/completions.
- `completion_window`: Completion-window string passed to the service, normally "24h".
- `idempotency_key`: Optional Idempotency-Key header, forwarded unchanged; reuse the same key and request parameters when retrying a batch creation.

**Returns** The decoded batch response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `BombyxError`: If max_price_atoms is not an integer in 0..MAX_AMOUNT.
- `TypeError`: If metadata or the request body cannot be converted or JSON encoded.

#### BatchClient.batches

```python
def batches(limit: int | None = None, after: str | None = None)
```

List batches with optional pagination.

**Parameters**

- `limit`: Requested maximum number of entries; None uses the service default.
- `after`: Batch ID cursor after which to list entries; None omits it.

**Returns** The decoded batch-list response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.batch

```python
def batch(id: str)
```

Fetch the current state of a batch.

**Parameters**

- `id`: Batch identifier.

**Returns** The decoded batch response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.cancel_batch

```python
def cancel_batch(id: str)
```

Request cancellation of a batch.

**Parameters**

- `id`: Batch identifier.

**Returns** The decoded batch response; cancellation may still be in progress.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.review

```python
def review(id: str)
```

Fetch the result preview awaiting customer acceptance.

**Parameters**

- `id`: Batch identifier with a result currently awaiting manual review.

**Returns** The decoded preview, including order, seq, receipt_cumulative, and metered; amounts are decimal strings in atoms.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.accept_batch

```python
def accept_batch(id: str, seen: dict)
```

Accept the exact result preview checked by the customer.

**Parameters**

- `id`: Batch identifier.
- `seen`: Previously checked review response; order, seq, receipt_cumulative, and metered are forwarded, and other fields are ignored. Amounts must remain decimal strings in atoms.

**Returns** The decoded batch response unchanged; HTTP 409 is raised as ApiError if the service reports that the preview changed.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `KeyError`: If seen lacks a required preview field.
- `TypeError`: If preview fields cannot be JSON encoded.

#### BatchClient.dispute_batch

```python
def dispute_batch(id: str, seen: dict)
```

Dispute the exact result preview checked by the customer.

**Parameters**

- `id`: Batch identifier.
- `seen`: Previously checked review response; order, seq, receipt_cumulative, and metered are forwarded, and other fields are ignored. Amounts must remain decimal strings in atoms.

**Returns** The decoded batch response unchanged.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.
- `KeyError`: If seen lacks a required preview field.
- `TypeError`: If preview fields cannot be JSON encoded.

#### BatchClient.billing

```python
def billing()
```

Fetch the customer billing summary.

**Returns** The decoded billing response unchanged, with amounts as decimal strings in atoms.

**Raises**

- `ApiError`: If the service rejects the HTTP request; see the class error behavior.
- `urllib.error.URLError`: If the connection fails.
- `TimeoutError`: If the HTTP operation times out.
- `json.JSONDecodeError`: If the response is not valid JSON.
- `UnicodeDecodeError`: If the response has invalid text encoding.

#### BatchClient.wait_batch

```python
def wait_batch(id: str, interval: float = 2.0, timeout: float | None = None, until=None)
```

Poll a batch until it reaches the requested stopping condition.

**Parameters**

- `id`: Batch identifier.
- `interval`: Seconds to sleep between unsuccessful polls.
- `timeout`: Optional polling deadline in seconds; None waits indefinitely. The deadline is checked only after a response that does not satisfy the stopping condition, so sleep and HTTP operations may overrun it.
- `until`: Optional predicate receiving each batch response. When supplied, it replaces the default completed, failed, expired, or cancelled status check; exceptions from the predicate propagate.

**Returns** The first batch response satisfying the predicate or default terminal status check, even if that response arrives after the polling deadline.

**Raises**

- `TimeoutError`: If a nonmatching response arrives at or after the polling deadline, or an HTTP operation times out.
- `ApiError`: If a batch query is rejected by the service.
- `urllib.error.URLError`: If a batch query cannot connect.
- `json.JSONDecodeError`: If a query response is not valid JSON.
- `UnicodeDecodeError`: If a query response has invalid text encoding.
- `ValueError`: If interval is negative and another poll is needed.

#### BatchClient.results

```python
def results(batch: dict) -> tuple[str | None, str | None]
```

Download a batch's output and error files as UTF-8 JSONL text.

**Parameters**

- `batch`: Batch response containing optional output_file_id and error_file_id.

**Returns** A pair of output and error text; each is None when its file ID is absent or false-valued. An ID that refers to a missing remote file raises an error.

**Raises**

- `ApiError`: If a requested file cannot be retrieved, including HTTP 404.
- `urllib.error.URLError`: If a file request cannot connect.
- `TimeoutError`: If a file request times out.
- `UnicodeDecodeError`: If file contents are not valid UTF-8.

### openai_client

*function*

```python
def openai_client(base_url: str = 'http://127.0.0.1:8090', api_key: str = '', **kw)
```

Create an OpenAI client configured for the Bombyx AI service API.

**Parameters**

- `base_url`: Service URL; `/v1` is appended unless already present after removing trailing slashes.
- `api_key`: Bearer API key issued by the AI service client.
- `**kw`: Additional keyword arguments forwarded to `openai.OpenAI`.

**Returns** An `openai.OpenAI` instance; no request is made by this helper.

**Raises**

- `ImportError`: If the optional openai package cannot be imported.
- `TypeError`: If additional arguments are not accepted by the OpenAI constructor.

**Example**

```python
from bombyx import openai_client
client = openai_client(api_key="your-api-key")
models = client.models.list()
print([model.id for model in models.data])
```

## Bytes and amounts

### BombyxError

*class*

```python
class BombyxError(ValueError)
```

Report a failed SDK format, range, or consistency check.

**Attributes**

- `code`: Machine-readable reason, such as `format`, `range`, or `mismatch`. The exception text is `code: detail`.

#### BombyxError()

```python
BombyxError(code: str, detail: str)
```

Create a validation error with a reason code and explanation.

**Parameters**

- `code`: Machine-readable reason code.
- `detail`: Human-readable explanation of the failed check.

### from_hex

*function*

```python
def from_hex(s, n: int | None = None, what: str = 'hex') -> bytes
```

Parse strictly lowercase, even-length hexadecimal text into bytes.

**Parameters**

- `s`: Hexadecimal text without a prefix; an empty string is permitted.
- `n`: Required decoded length in bytes, or None for any length.
- `what`: Field label included in validation errors.

**Returns** Decoded bytes.

**Raises**

- `BombyxError`: If s is not lowercase hexadecimal text or its length differs from n.

### tagged_hash

*function*

```python
def tagged_hash(tag: str, *data: bytes) -> bytes
```

Compute a SHA-384 digest prefixed by a length-delimited domain tag.

**Parameters**

- `tag`: UTF-8 domain tag, at most 255 encoded bytes.
- `*data`: Byte chunks concatenated after the one-byte tag length and tag.

**Returns** The 48-byte digest.

**Raises**

- `BombyxError`: If the encoded tag exceeds 255 bytes.
- `TypeError`: If a data chunk is not bytes-like.

### tagged_hash32

*function*

```python
def tagged_hash32(tag: str, *data: bytes) -> bytes
```

Compute a SHA-256 digest prefixed by a length-delimited domain tag.

Addresses, program IDs and program-derived account IDs use this hash.

**Parameters**

- `tag`: UTF-8 domain tag, at most 255 encoded bytes.
- `*data`: Byte chunks concatenated after the one-byte tag length and tag.

**Returns** The 32-byte digest.

**Raises**

- `BombyxError`: If the encoded tag exceeds 255 bytes.
- `TypeError`: If a data chunk is not bytes-like.

### Tag

*class*

```python
class Tag
```

Name the domain tags used by Bombyx hashes.

**Attributes**

- `CHAIN_ID`: Network chain identifier.
- `ADDRESS`: Spend-policy address.
- `TX_ID`: Transaction identifier excluding witnesses.
- `WTX_ID`: Transaction identifier including witnesses.
- `SIGHASH`: Transaction input signature digest.
- `ORDER_ID`: AI service order identifier.
- `ORDER_MSG`: AI service order authorization digest.
- `RECEIPT`: Receipt commitment.
- `LOADER`: Contract loader identifier.
- `PROGRAM_META`: Program metadata account identifier.
- `PROGRAM`: Deployed program identifier.
- `PDA`: Program-derived account identifier.

## Binary codec

### LOCK

*constant*

```python
LOCK: tuple
```

### TX

*constant*

```python
TX: tuple
```

### encode

*function*

```python
def encode(spec, v, what: str = 'value') -> bytes
```

Encode one value according to a schema, without transaction witnesses.

**Parameters**

- `spec`: A public schema constant or a supported primitive/composite schema. Primitive names include hash, u8, u16, u32, u64, amt, and bool; composite tuples describe bytes, enum, opt, list, struct, and union.
- `v`: Value matching the schema; amounts are decimal strings in atoms, u64 values are decimal strings, and hashes and bytes are lowercase hex.
- `what`: Field label included in validation errors.

**Returns** Canonical binary encoding of the value.

**Raises**

- `BombyxError`: If the value has invalid fields, encodings, ranges, or sizes, or encoding collects any signing inputs. Use `encode_tx` for those.
- `AssertionError`: If an unsupported schema reaches the schema dispatcher.

### decode

*function*

```python
def decode(spec, b: bytes, what: str = 'value')
```

Decode exactly one schema value and reject trailing bytes.

**Parameters**

- `spec`: A public schema constant or supported primitive/composite schema.
- `b`: Encoded value, without transaction version bytes or witnesses.
- `what`: Field label included in validation errors.

**Returns** The decoded value: mappings and lists for composites, lowercase hex for hashes and bytes, decimal strings for u64 and atom amounts, integers for smaller unsigned values, booleans, and None for absent options. Signing inputs contain previous-output references only; use `decode_tx` to decode full transactions with witnesses.

**Raises**

- `BombyxError`: If input is truncated, has trailing bytes, or contains invalid flags, tags, lengths, policies, signatures, or amount ranges.
- `AssertionError`: If an unsupported schema reaches the schema dispatcher.

## HTTP

### ApiError

*class*

```python
class ApiError(Exception)
```

Report an HTTP error returned by a node or service.

**Attributes**

- `status`: HTTP status code, including redirects that the client refuses to follow.
- `message`: Error text extracted from the response, or a short response excerpt.
- `body`: Parsed JSON response, or None when the response is not valid JSON.

#### ApiError()

```python
ApiError(status: int, message: str, body=None)
```

Create an HTTP error carrying the response details.

**Parameters**

- `status`: HTTP response status code.
- `message`: Human-readable error message.
- `body`: Parsed response body, or None if unavailable.
