# Events and IDL

`#[program]` writes an interface definition (IDL) into the Wasm module. `reel deploy` registers it on chain, so clients and explorers can encode calls and decode events.

## Emit an event

```rust
#[event]
pub struct BumpedEvent {
    pub counter: Id,
    pub value: u64,
}

emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
```

This emits the event `bumped`. Naming rules and the size limit are in [Macros and types](syntax.md#event-and-emit).

## Read events

```bash
reel logs <txid>
```

```json
{
  "event": "bumped",
  "fields": { "counter": "80e8b953…", "value": "5" },
  "program": "d2d5e054…"
}
```

Check `program` before trusting an event. Any program can emit an event with the same name.

## Generate a client

```bash
reel gen --lang ts --out counter.ts
reel gen --lang py --out counter.py
```

Each file has instruction encoders, account lists and event and error decoders:

```ts
import { encodeBump } from "./counter.ts";

encodeBump({ by: 5n });   // 01 0500000000000000
```

```python
from counter import encode_bump

encode_bump(by=5)         # 01 0500000000000000
```

The first byte is the instruction tag. Arguments follow in little-endian order.

## Next steps

- [Your first app](first-app.md)
- [IDL specification](../specs/contract-idl.md)
