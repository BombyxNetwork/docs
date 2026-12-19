# Your first app

Read the counter from TypeScript or Python, and send `bump` from Rust. Start from a deployed [quickstart](../guides/contract-quickstart.md) project with `reel node` running.

## Connect to the local chain

Run these in the `counter` directory:

```bash
export COOKIE=~/Library/Caches/bombyx/reel/rpc-18545.cookie   # Linux: ~/.cache/bombyx/reel/rpc-18545.cookie
export PROGRAM=$(reel --json show counter | jq -r .id)
export COUNTER=$(reel --json show '$counter' | jq -r .id)
```

The counter stores a 32-byte owner followed by the value as a little-endian `u64`.

## TypeScript

```bash
npm install @bombyx/sdk
```

```js title="read.mjs"
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18545", process.env.COOKIE);
const account = await rpc.getAccount(process.env.COUNTER);
const data = Buffer.from(account.data_hex, "hex");
console.log(`value ${data.readBigUInt64LE(32)}`);
```

```bash
node read.mjs
```

## Python

```bash
pip install bombyx
```

```python title="read.py"
import os
from bombyx import NodeRpc

rpc = NodeRpc("http://127.0.0.1:18545", cookie_file=os.environ["COOKIE"])
data = bytes.fromhex(rpc.getaccount(os.environ["COUNTER"])["data_hex"])
print("value", int.from_bytes(data[32:40], "little"))
```

```bash
python read.py
```

## Rust

The Rust SDK signs transactions itself. This program bumps the counter by 3 with the `dev:0` test key.

```bash
cargo new counter-app && cd counter-app
cargo add bombyx
```

```rust title="src/main.rs"
use bombyx::contract::pda;
use bombyx::{Call, Client, Network, keys};

fn main() -> bombyx::Result<()> {
    let cookie = std::env::var("COOKIE").expect("set COOKIE");
    let client = Client::local(bombyx::LOCAL_RPC, cookie, Network::Devnet)?;
    let program = bombyx::id(&std::env::var("PROGRAM").expect("set PROGRAM"))?;
    let idl = client.idl(&program)?.expect("registered IDL");

    let key = keys::dev(0)?;
    let counter = pda(&program, &[b"counter", keys::address(&key).0.as_bytes()])?;
    let bump = Call::builder(program, &idl, "bump").arg("by", 3u64).account("counter", counter).build()?;
    let receipt = client.call(&key, &bump)?;
    for event in receipt.events(&idl) {
        println!("{} value={}", event.name, event.field("value").unwrap_or("?"));
    }
    Ok(())
}
```

```bash
cargo run
```

```text
bumped value=8
```

Run `node read.mjs` or `python read.py` again to see `8`.

## Next steps

- TypeScript and Python apps send transactions through a wallet: [TypeScript SDK](typescript.md), [Python SDK](python.md)
- [Rust SDK](rust.md)
- [Events and IDL](idl.md)
