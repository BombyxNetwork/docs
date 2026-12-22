# Rust SDK

[`bombyx`](https://crates.io/crates/bombyx)（也以 `bombyx-sdk` 发布）自己签名交易，密钥留在你的程序里。

## 安装

```bash
cargo add bombyx
```

## 读取链上数据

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

客户端拒绝连接其他链的节点。

## 连接本地链

```rust
use bombyx::{Client, Network, keys};

let client = Client::local(bombyx::LOCAL_RPC, cookie, Network::Devnet)?;
let key = keys::dev(0)?;
```

`cookie` 是 [`reel node` 的 cookie 文件](first-app.md#连接本地链)。`keys::dev(n)` 是已注资的测试账户 `dev:n`。

## 发送 BOMX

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

`keys::load` 打开 `bombyx-wallet` 钱包文件。`send` 在付款进块后返回。

## 调用合约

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

`call` 先模拟以确定 gas 上限；模拟失败时返回带 IDL 错误名的 `Error::Rejected`，不发送交易。`Client::deploy` 部署模块并注册 IDL。

## 下一步

- [第一个应用](first-app.md)
- [API 文档](https://docs.rs/bombyx)
