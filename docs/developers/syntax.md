# 合约语法

用 `instructions!` 声明 Rust 合约的指令、参数、事件和自定义错误。宏会根据同一份声明生成指令分发器和接口定义（IDL）。

## 声明指令

打开 [Reel 计数器项目](../guides/contract-quickstart.md)中的 `src/lib.rs`。模板在 WebAssembly 上使用 `no_std`，在宿主机测试时使用标准库。宏会生成 WebAssembly 入口函数。

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::{Acc, Ctx, Error, Id, Result, instructions, require};

instructions! {
    instructions {
        0 => init(counter: mut; owner: id);
        1 => bump(counter: mut; by: u64);
    }
    events {
        bumped(counter: id, value: u64);
    }
    errors {
        NOT_OWNER = 0;
    }
}
```

每条指令使用一个不重复的单字节标签，取值为 0 至 255。分号前列出账户，分号后列出编码参数。`mut` 要求账户可写，`signer` 检查账户 ID 是否在签名者列表中。`mut signer` 同时要求这两项条件。

## 匹配参数类型

分发器先读取标签，再按声明顺序解码参数。多余的尾部字节会导致调用失败。处理函数首先接收 `&Ctx`，然后依次接收每个声明账户的 `Acc` 和解码后的参数。

| 声明 | 编码方式 | Rust 类型 |
|---|---|---|
| `u8`、`u16`、`u32`、`u64` | 小端无符号整数 | 对应的无符号整数 |
| `bool` | 一个字节，值为 0 或 1 | `bool` |
| `id` | 32 字节 | `Id` |
| `bytes(N)` | 一个长度字节，后接最多 `N` 字节，`N` 为 1 至 255 | `&[u8]` |
| `array(N)` | 固定 `N` 字节，`N` 为 1 至 1,024 | `[u8; N]` |

## 对应事件和错误

事件名最多占八个字节，事件字段宽度固定。这里的 `bumped` 记录计数器 ID 和新值。自定义错误的返回码为 100 加上所分配的编号，因此 `NOT_OWNER = 0` 对应退出码 `100`。

对应的 `init` 和 `bump` 处理函数见[账户与状态](accounts.md)，回执解码方法见[事件与 IDL](idl.md)。
