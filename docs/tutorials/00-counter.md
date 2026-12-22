# 第一个合约

一步一步写出一个计数器：存一个数、修改它、只允许所有者修改、修改时通知客户端。每一步都在本地链上运行。

## 1. 创建项目

[安装 Reel](../developers/installation.md) 后：

```bash
reel init counter
cd counter
```

在第二个终端启动本地链，保持运行：

```bash
reel node
```

打印出十个有余额的测试账户 `dev:0` 到 `dev:9` 时就绪。除非传 `--key`，Reel 用 `dev:0` 签名。

`reel init` 已经把完成版的计数器写进了 `src/lib.rs`。接下来你会替换它，再一步步写回来；到第 5 步，文件又和原来一样。

## 2. 存一个数

替换 `src/lib.rs`：

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod counter {
    use super::*;

    pub fn init(_ctx: &Ctx, accounts: &mut Init, owner: Id) -> Result {
        accounts.counter.init(&[b"counter", &owner], Counter { owner, value: 0 })?;
        Ok(())
    }

    #[state]
    pub struct Counter {
        pub owner: Id,
        pub value: u64,
    }

    #[derive(Accounts)]
    pub struct Init {
        pub counter: Uninit<Counter>,
    }
}
```

| 代码 | 含义 |
|---|---|
| `no_std` | 合约以 WebAssembly 运行，不带 Rust 标准库 |
| `#[program]` | 模块里每个 `pub fn` 都是客户端可调用的指令 |
| `owner: Id` | 一个参数：32 字节的地址。见[类型](../developers/types.md) |
| `#[state]` | `Counter` 是账户数据：32 + 8 = 40 字节 |
| `Uninit<Counter>` | 这条指令会创建这个账户 |
| `init(&[b"counter", &owner], …)` | 在由这组种子派生的地址上创建它，所以每个所有者有一个计数器 |

构建、部署并调用：

```bash
reel build
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
```

`$signer` 是签名密钥，即 `dev:0`。新账户必须存有存储押金；`counter:min:40` 支付 40 字节所需的最低额 0.0044 BOMX，账户关闭时退回。

读取账户：

```bash
reel show '$counter'
```

```text
  "state": {
    "fields": {
      "owner": "d10a8708358b9d23b6b29c6274fc6f0b7e9b02bde5a5b58cea7ebc4a54c9b56f",
      "value": "0"
    },
    "type": "Counter"
  }
```

`$counter` 是 `reel.toml` 里的别名。它以签名者为所有者，算出和合约相同的地址：

```toml
[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

## 3. 修改它

在 `init` 下面加一条 `bump` 指令：

```rust
pub fn bump(_ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
    let counter = &mut accounts.counter;
    counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
    Ok(())
}
```

在 `Init` 下面加上它的账户：

```rust
#[derive(Accounts)]
pub struct Bump {
    #[account(mut)]
    pub counter: Account<Counter>,
}
```

- `Account<Counter>` 加载已有的计数器。账户不归本程序所有、或存的不是 `Counter` 时失败。
- `mut` 允许处理函数修改它。处理函数返回 `Ok` 时保存新值。
- `checked_add` 溢出时返回 `None`，调用以 `OVERFLOW` 失败，而不是回绕。

已部署的程序不能修改。部署一个新的，并在其中创建计数器：

```bash
reel --reset
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel call counter bump by=5
reel show '$counter'
```

`reel --reset` 忘掉旧的部署记录，于是 `reel deploy` 把新代码部署到新地址。`value` 现在是 `5`。

这里有个漏洞。在 `reel.toml` 里为 `dev:0` 的计数器加一个别名：

```toml
[accounts.first]
program = "counter"
seeds = ["text:counter", "id:dev:0"]
```

以 `dev:1` 的身份修改它：

```bash
reel --key dev:1 call counter bump by=100 --account counter=first
reel show first
```

调用成功，`value` 变成 `105`。没有任何代码检查谁签了名。

## 4. 只允许所有者

替换 `Bump`，并在下面加一个错误类型：

```rust
#[derive(Accounts)]
pub struct Bump {
    #[account(mut, constraint = ctx.is_signer(&counter.owner) @ CounterError::NotOwner)]
    pub counter: Account<Counter>,
}

#[error_code]
pub enum CounterError {
    NotOwner,
}
```

- `constraint = …` 在处理函数之前运行。这里要求计数器里存的所有者签了名。
- `@ CounterError::NotOwner` 是条件为假时返回的错误。
- `#[error_code]` 的变体从 100 起成为退出码。`NotOwner` 是 100。

部署后再试一次：

```bash
reel --reset
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel --key dev:1 simulate counter bump by=100 --account counter=first
```

```text
reel: Simulation failed with NOT_OWNER (exit code 100). Check arguments, accounts and signers.
```

`reel simulate` 运行调用但不发送。`reel call` 也会先模拟，所以失败的调用不会被发送，也不花钱。`dev:0` 仍然可以修改自己的计数器。

## 5. 通知客户端

客户端通过事件得知变化。在 `CounterError` 下面加一个事件：

```rust
#[event]
pub struct BumpedEvent {
    pub counter: Id,
    pub value: u64,
}
```

在 `bump` 末尾发出它，`bump` 现在要用到 `ctx`：

```rust
pub fn bump(ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
    let counter = &mut accounts.counter;
    counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
    emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
}
```

`src/lib.rs` 现在就是 `reel init` 写出的那个文件。部署并修改：

```bash
reel --reset
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel call counter bump by=5
```

回执按名字解码出事件：

```text
        "event": "bumped",
        "fields": {
          "counter": "d2d380e02a90b3f7a53a6b9e6ba40c1b28a7bf825f67380c017249a02a2feca5",
          "value": "5"
        },
```

## 6. 不用链来测试

`tests/sandbox.rs` 在内存中运行合约。这个测试就是第 3 步的漏洞，现在已经堵上：

```rust
#[test]
fn only_owner_can_bump() {
    let (mut sb, program, _, counter) = setup();
    let before = sb.state::<Counter>(counter);

    let rep = sb.send(program, ix::bump(counter, 1), &[user(2)]);

    assert_eq!(rep.failure, fail(CounterError::NotOwner));
    assert_eq!(sb.state::<Counter>(counter), before);
}
```

```bash
reel test
```

```text
test result: ok. 2 passed; 0 failed
```

## 下一步

- [编写代币合约](01-token.md)：多种账户类型，以及它们之间的转账
- [类型](../developers/types.md)、[`Ctx`](../developers/ctx.md) 和[账户](../developers/accounts.md)：上面每一行代码背后的参考
- [测试](../developers/testing.md)
