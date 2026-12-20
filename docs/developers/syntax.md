# 宏与类型

```rust
use bombyx_contract::prelude::*;
```

## `#[program]`

```rust
#[program]
pub mod token {
    use super::*;

    pub fn transfer(ctx: &Ctx, accounts: &mut Transfer, amount: u64) -> Result { … }

    #[ix(9)]
    pub fn approve(ctx: &Ctx, accounts: &mut Approve, spender: Id, amount: u64) -> Result { … }

    fn helper() { … }
}
```

| 部分 | 规则 |
|---|---|
| 指令 | 每个 `pub fn`。其他函数为私有 |
| 标签 | 在各 `pub fn` 中的位置，从 0 开始。`#[ix(n)]` 可指定标签 |
| 处理函数 | `ctx: &Ctx`，有账户时接 `accounts: &mut T`，然后是参数 |
| 解码 | 按声明顺序解码参数，多余字节会被拒绝 |
| 构造器 | 在 Wasm 之外，`ix::transfer(from, to, amount)` 为[测试](testing.md)构造指令：先按顺序传账户，再传参数 |

## `#[derive(Accounts)]`

```rust
#[derive(Accounts)]
pub struct Transfer {
    #[account(mut, signed_by = owner)]
    pub from: Account<TokenAccount>,
    #[account(mut, constraint = to.mint == from.mint)]
    pub to: Account<TokenAccount>,
}
```

调用方按字段顺序传入账户。检查按字段顺序在处理函数之前执行。

| 字段类型 | 检查 |
|---|---|
| `Account<T>` | 账户须归本程序所有，且长度和类型字节与 `T` 一致，否则 `WRONG_ACCOUNT` |
| `Uninit<T>` | 不检查。可写。用 `.init(seeds, value)` 创建 |
| `Acc` | 不检查 |

| 约束 | 失败时返回 |
|---|---|
| `mut` | 账户不可写则 `NOT_WRITABLE` |
| `signer` | 该账户本身未签名则 `MISSING_SIGNER` |
| `signed_by = field` | `field` 中的 ID 未签名则 `MISSING_SIGNER` |
| `has_one = other` | 本账户的 `other` 字段不是账户 `other` 的 ID 则 `WRONG_ACCOUNT` |
| `address = expr` | 账户 ID 不等于 `expr` 则 `WRONG_ACCOUNT` |
| `constraint = expr` | `expr` 不为真则 `WRONG_ACCOUNT` |

在 `address` 或 `constraint` 后追加 `@ Error` 可返回其他错误。表达式可使用 `ctx` 和任意字段。

## `#[state]`

```rust
#[state(tag = b'A')]
pub struct TokenAccount {
    pub mint: Id,
    pub owner: Id,
    pub amount: u64,
}
```

数据依次为类型字节（设置了 `tag` 时）和按顺序排列的各字段，小端序，没有填充。`TokenAccount::LEN` 为 73。`#[state(trailing)]` 允许字段之后有额外字节。

## `#[event]` 与 `emit!`

```rust
#[event]
pub struct TransferEvent {
    pub from: Id,
    pub to: Id,
    pub amount: u64,
}

emit!(ctx, TransferEvent { from, to, amount })
```

事件名为结构体名去掉 `Event` 后的 snake_case 形式，最多 8 字节。`#[event(name = "xfer")]` 可指定事件名。事件数据最多 1,024 字节。

## `#[error_code]`

```rust
#[error_code]
pub enum TokenError {
    Renounced,
    NotEmpty,
}

require!(account.amount == 0, TokenError::NotEmpty);
```

变体 `n` 返回退出码 `100 + n`。在 `#[program]` 模块内声明事件和错误，它们才会进入 IDL。

内置错误：

| 代码 | 常量 |
|---|---|
| 1 | `BAD_INSTRUCTION` |
| 2 | `MISSING_SIGNER` |
| 3 | `WRONG_ACCOUNT` |
| 4 | `ALREADY_INITIALIZED` |
| 5 | `INSUFFICIENT` |
| 6 | `OVERFLOW` |
| 7 | `NOT_WRITABLE` |
| 8 | `BAD_TIMING` |
| 9 | `BAD_ARGUMENT` |
| 10 | `BUFFER_FULL` |

## 类型

| Rust 类型 | IDL | 编码 |
|---|---|---|
| `u8`、`u16`、`u32`、`u64` | 同名 | 小端序 |
| `bool` | `bool` | 一个字节，`0` 或 `1` |
| `Id` | `id` | 32 字节 |
| `[u8; N]` | `array(N)` | 恰好 `N` 字节（`N` ≤ 1,024） |
| `Bytes<N>` | `bytes(N)` | 一个长度字节，后接最多 `N` 字节（`N` ≤ 255）。在状态中始终占 `1 + N` 字节 |

## `instructions!`

更底层的宏。它生成相同的编码和 IDL，使用原始 `Acc` 句柄和字节偏移：

```rust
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

fn bump(ctx: &Ctx, counter: Acc, by: u64) -> Result { … }
```

完整格式见 [IDL 规范](../specs/contract-idl.md)。
