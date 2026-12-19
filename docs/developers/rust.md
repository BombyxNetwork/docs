# Rust SDK

使用 [`bombyx`](https://crates.io/crates/bombyx) crate 在 Rust 中连接节点、发送 BOMX、调用合约。同一个 crate 也以 `bombyx-sdk` 的名字发布。密钥留在你的程序里，由 SDK 直接签名交易。

## 安装

使用稳定版 Rust 工具链。新建应用，从 crates.io 添加依赖。

```bash
cargo new reader && cd reader
cargo add bombyx
```

## 读取链上数据

将 `src/main.rs` 替换为下面的程序。它从公共开发网读取节点高度，并从区块浏览器读取已索引的高度。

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

节点高度和浏览器高度通常相同或相差一。每个客户端只为一个网络签名，连接到其他链的节点时会直接拒绝。

## 发送 BOMX

`keys::load` 打开 `bombyx-wallet` 写入的钱包文件，并按序号选择地址。`send` 会等到付款进入区块后才返回，因此同一密钥的下一笔交易可以花费找零。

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

金额是以原子单位计的整数，类型为 `Amount`。`bomx("1.5")` 解析 BOMX 文本，1 BOMX 等于 100,000,000 原子单位。

## 调用合约

用程序的 IDL 构建调用，然后发送。每次调用都会先模拟以确定燃料上限。模拟失败时，`call` 返回 `Error::Rejected`，其中包含退出码和 IDL 中的错误名，交易不会发出。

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

`Client::deploy` 部署 WebAssembly 模块并注册其 IDL。连接 `reel node` 启动的本地链时，用 `Client::local` 和节点的 cookie 文件连接，并用 `keys::dev` 提供的公开测试密钥签名。

每个类型和方法的说明见 [API 文档](https://docs.rs/bombyx)，指令和事件的编码方式见[事件与 IDL](idl.md)。
