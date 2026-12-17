# Events and IDL

Use the counter’s interface definition (IDL) to inspect a receipt and generate matching TypeScript and Python encoders.

## Read a counter event

The [instruction macro](syntax.md) generates `events::bumped` from the event declaration. The [handler](accounts.md) emits the counter ID and the updated value after the write. Check the emitting program ID before interpreting a log, since another program can use the same event name.

Keep the [quickstart](../guides/contract-quickstart.md) node running. In Bash, open the counter directory and paste the transaction ID from the `bump` call when prompted.

```bash
read -r -p 'Bump transaction ID: ' TX
reel logs "$TX"
```

Check `ok` first. On success, find the `bumped` event and compare its `counter` and `value` fields with the account. The event payload contains the 32-byte counter ID followed by the eight-byte little-endian value.

## Generate clients

Run both commands in the built counter project. Each generated file includes instruction encoders, account requirements and helpers to decode events and errors.

```bash
reel gen --lang ts --out counter.ts
reel gen --lang py --out counter.py
```

## Compare the instruction bytes

Save this file as `encode.mts` beside `counter.ts`. With Node.js 22.13, run `node --experimental-strip-types encode.mts`.

```ts
import { encodeBump } from "./counter.ts";

console.log(Buffer.from(encodeBump({ by: 5n })).toString("hex"));
```

Save this file as `encode.py` beside `counter.py` and run `python3 encode.py`.

```python
from counter import encode_bump

print(encode_bump(by=5).hex())
```

Both print `010500000000000000`. The first byte selects `bump`. The next eight encode `5` in little-endian order. Encoding alone sends no transaction. For the wire format, see the [IDL specification](../specs/contract-idl.md). To send a call and decode the result, follow the [events tutorial](../tutorials/03-events-and-clients.md).
