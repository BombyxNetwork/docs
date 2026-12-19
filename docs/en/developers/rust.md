# Rust SDK

[`bombyx`](https://crates.io/crates/bombyx) (also published as `bombyx-sdk`) signs transactions itself, so keys stay in your program.

## Install

```bash
cargo add bombyx
```

## Read the chain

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

A client refuses to connect to a node on another chain.

## Connect to a local chain

```rust
use bombyx::{Client, Network, keys};

let client = Client::local(bombyx::LOCAL_RPC, cookie, Network::Devnet)?;
let key = keys::dev(0)?;
```

`cookie` is the [`reel node` cookie file](first-app.md#connect-to-the-local-chain). `keys::dev(n)` is the funded test account `dev:n`.

## Send BOMX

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

`keys::load` opens a `bombyx-wallet` file. `send` returns once the payment is in a block.

## Call a contract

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

`call` simulates first to set the fuel limit. A failed simulation returns `Error::Rejected` with the IDL error name, and nothing is sent. `Client::deploy` deploys a module and registers its IDL.

## Next steps

- [Your first app](first-app.md)
- [API documentation](https://docs.rs/bombyx)
