# 第一个应用

用 TypeScript 或 Python 读取计数器，用 Rust 发送 `bump`。先完成[快速上手](../guides/contract-quickstart.md)的部署，并保持 `reel node` 运行。

## 连接本地链

在 `counter` 目录中运行：

```bash
export COOKIE=~/Library/Caches/bombyx/reel/rpc-18545.cookie   # Linux: ~/.cache/bombyx/reel/rpc-18545.cookie
export PROGRAM=$(reel --json show counter | jq -r .id)
export COUNTER=$(reel --json show '$counter' | jq -r .id)
```

计数器账户先存 32 字节所有者，后接小端序 `u64` 计数值。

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

Rust SDK 自行签名交易。下面的程序用测试密钥 `dev:0` 把计数器加 3。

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

再运行 `node read.mjs` 或 `python read.py`，会看到 `8`。

## 下一步

- TypeScript 和 Python 应用通过钱包发送交易：[TypeScript SDK](typescript.md)、[Python SDK](python.md)
- [Rust SDK](rust.md)
- [事件与 IDL](idl.md)
