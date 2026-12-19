# Rust SDK

Connect to a node, send BOMX and call contracts from Rust with the [`bombyx`](https://crates.io/crates/bombyx) crate. The same crate is also published as `bombyx-sdk`. Keys stay in your program: the SDK signs transactions itself.

## Install

Use a stable Rust toolchain. Create an application and add the crate from crates.io.

```bash
cargo new reader && cd reader
cargo add bombyx
```

## Read the chain

Replace `src/main.rs` with the following program. It reads the node’s height from the public devnet and the indexed height from the explorer.

```rust
use bombyx::{Client, Explorer};

fn main() -> bombyx::Result<()> {
    let client = Client::public_devnet()?;
    let info = client.info()?;
    println!("node {} height {}", info.network, info.height);
    let stats = Explorer::public_devnet().stats()?;
    println!("explorer height {}", stats["height"]);
    Ok(())
}
```

```bash
cargo run
```

The node height and the explorer height are usually equal or one apart. A client signs for a single network and refuses to connect to a node on another chain.

## Send BOMX

`keys::load` opens a wallet file written by `bombyx-wallet` and selects an address by index. `send` waits until the payment is in a block, so the next transaction from the same key can spend the change.

```rust
use bombyx::{Client, keys};

fn main() -> bombyx::Result<()> {
    let client = Client::public_devnet()?;
    let password = std::env::var("WALLET_PASSWORD").unwrap_or_default();
    let key = keys::load("wallet.json", 0, &password)?;
    let to = bombyx::address(&std::env::var("RECIPIENT").unwrap_or_default())?;
    let sent = client.send(&key, &to, bombyx::bomx("1.5")?)?;
    println!("confirmed at height {}", sent.height);
    Ok(())
}
```

Amounts are whole numbers of atoms in an `Amount`. `bomx("1.5")` parses BOMX text, and one BOMX is 100,000,000 atoms.

## Call a contract

Build a call from the program’s IDL, then send it. Each call is simulated first to set its fuel limit. If the simulation fails, `call` returns `Error::Rejected` with the exit code and the error name from the IDL, and nothing is sent.

```rust
use bombyx::contract::pda;
use bombyx::{Call, Client, keys};

fn main() -> bombyx::Result<()> {
    let client = Client::public_devnet()?;
    let key = keys::load("wallet.json", 0, &std::env::var("WALLET_PASSWORD").unwrap_or_default())?;
    let program = bombyx::id(&std::env::var("PROGRAM").unwrap_or_default())?;
    let idl = client.idl(&program)?.expect("the program has an IDL");
    let owner = keys::address(&key);
    let counter = pda(&program, &[b"counter", owner.0.as_bytes()])?;
    let bump = Call::builder(program, &idl, "bump").arg("by", 5u64).account("counter", counter).build()?;
    let receipt = client.call(&key, &bump)?;
    for event in receipt.events(&idl) {
        println!("{} value={}", event.name, event.field("value").unwrap_or("?"));
    }
    Ok(())
}
```

`Client::deploy` deploys a WebAssembly module and registers its IDL. For a local chain started with `reel node`, connect with `Client::local` and the node’s cookie file, and sign with the public test keys from `keys::dev`.

See the [API documentation](https://docs.rs/bombyx) for every type and method, and [Events and IDL](idl.md) for how instructions and events are encoded.
