# 程序结构

Bombyx 程序是编译为 WebAssembly 的 Rust crate。程序本身不保存状态，而是读写[账户](../developers/accounts.md)。下面是 `reel init` 生成的完整 `src/lib.rs`：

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

    pub fn bump(ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
        let counter = &mut accounts.counter;
        counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
        emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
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

    #[derive(Accounts)]
    pub struct Bump {
        #[account(mut, constraint = ctx.is_signer(&counter.owner) @ CounterError::NotOwner)]
        pub counter: Account<Counter>,
    }

    #[event]
    pub struct BumpedEvent {
        pub counter: Id,
        pub value: u64,
    }

    #[error_code]
    pub enum CounterError {
        NotOwner,
    }
}
```

## 指令

`#[program]` 模块中的每个 `pub fn` 都是一条指令，按顺序从 0 编号。其他函数是私有辅助函数。

处理函数依次接收 `ctx: &Ctx`、指令的账户，然后是参数。返回 `Err` 即失败。失败的调用不改变任何状态。

## 账户

`#[derive(Accounts)]` 按顺序列出指令需要的账户。这些账户在处理函数运行前完成检查。`Account<T>` 是归本程序所有、保存 `T` 的账户，对它的修改在处理函数返回时保存。字段类型和 `#[account(...)]` 约束见[宏与类型](../developers/syntax.md#deriveaccounts)。

## 状态、事件与错误

- `#[state]` 把结构体变为账户数据。字段按顺序存储，没有填充。
- `#[event]` 结构体通过 `emit!` 发出。事件名称和大小见[宏与类型](../developers/syntax.md#event-与-emit)。
- `#[error_code]` 变体对应退出码，见[错误码](../developers/syntax.md#error_code)。

## 规则

- 程序不能升级。请预留出口，例如把资金转到新程序的指令。
- 没有浮点、线程和随机数。整数运算用 checked 版本。
- 每次调用要么全部成功，要么全部回滚，包括[对其他程序的调用](../developers/cross-program-calls.md)。

## 下一步

- [类型](../developers/types.md)
- [`Ctx`](../developers/ctx.md)
- [账户与 PDA](../developers/accounts.md)
- [测试](../developers/testing.md)
- [安全检查清单](../developers/security.md)
