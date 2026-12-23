# 类型

指令参数、账户字段和事件字段都只能是下列类型。它们按小端编码、没有填充，所以客户端不需要合约代码，也能自己构造和读取字节。

| 类型 | IDL | 字节数 | 用途 | 在 `reel call` 中 |
|---|---|---|---|---|
| `u8`、`u16`、`u32`、`u64` | 同名 | 1、2、4、8 | 金额、数量、高度 | `amount=1000` |
| `bool` | `bool` | 1 | 开关 | `public=true` |
| `Id` | `id` | 32 | 地址、账户、程序 | `owner=dev:1` |
| `Hash` | `array(48)` | 48 | SHA-384 摘要 | `digest=hex:…` |
| `[u8; N]` | `array(N)` | `N` | 定长数据，`N` ≤ 8,192 | `tag=text:todo` |
| `Bytes<N>` | `bytes(N)` | `1 + N` | 至多 `N` 字节的短文本或数据，`N` ≤ 255 | `title=text:Buy milk` |

没有有符号整数、浮点数和字符串。金额一律用 `u64` 表示的 atom：1 BOMX = 100,000,000 atom。

本页示例都出自同一个合约 `notes`。每条笔记把每种类型各存一个字段：

```rust
#[state(tag = b'N')]
pub struct Note {
    pub owner: Id,
    pub tag: [u8; 4],
    pub title: Bytes<32>,
    pub digest: Hash,
    pub public: bool,
    pub created: u64,
}
```

`Note::LEN` 为 127：类型字节 `N`，再按字段顺序依次 32 + 4 + 33 + 48 + 1 + 8 字节。

## 整数

```rust
pub created: u64,
```

```rust
created: ctx.mining_height(),
```

- 对调用方传入的值做运算，必须用 `checked_add`、`checked_sub`、`checked_mul`。普通的 `+` 在发布构建中会回绕。
- 检查失败时返回 `Error::OVERFLOW`：

```rust
let sum = a.checked_add(b).ok_or(Error::OVERFLOW)?;
```

## `bool`

```rust
pub public: bool,
```

一个字节，`0` 或 `1`。账户里这个字节是其他值时，加载会以 `WRONG_ACCOUNT` 失败。

## `Id`

```rust
pub fn create(ctx: &Ctx, accounts: &mut Create, owner: Id, tag: [u8; 4], title: Bytes<32>, public: bool) -> Result {
    ctx.require_signer(&owner)?;
```

32 字节。链上所有身份都用这一个类型：

| `Id` 可以是 | 从哪里来 |
|---|---|
| 钱包地址 | `ctx.signer(k)`，或经 `ctx.require_signer` 检查过的参数 |
| 账户 | `accounts.note.id()` |
| 程序 | `ctx.program_id()` |
| PDA | `ctx.pda(program, seeds)` |

客户端把地址显示为 `dbx1` 开头的文本，合约里则是原始的 32 字节。`reel call` 中，`id` 参数可以写地址、`dev:0` 到 `dev:9`、`$signer`（付款人），或 `reel.toml` 里的账户别名、程序名。

`Id` 参数本身什么也证明不了：任何人都能传任意 32 字节。要么用 `ctx.require_signer(&owner)` 检查，要么和账户里存的字段比较。

## `Hash`

```rust
digest: ctx.sha384(b"note", &title),
```

48 字节，是 `ctx.sha384` 的输出、`ctx.verify_mldsa` 的消息类型。它不在 prelude 里，要用 `use bombyx_contract::Hash;` 引入。IDL 中写作 `array(48)`。

## `[u8; N]`

```rust
accounts.note.init(&[b"note", &owner, &tag], note)?;
```

恰好 `N` 字节，`N` ≤ 8,192。长度固定时用它，比如上面 4 字节的 `tag`，它还是 PDA 的种子之一。调用方必须恰好传 `N` 字节；长度不对时，`reel call` 在发送前就会拒绝。

## `Bytes<N>`

```rust
pub fn rename(ctx: &Ctx, accounts: &mut Rename, title: Bytes<32>) -> Result {
    let note = &mut accounts.note;
    require!(!title.is_empty(), NoteError::EmptyTitle);
    note.title = title;
```

至多 `N` 字节，`N` ≤ 255。

| 位置 | 编码 |
|---|---|
| 参数或事件 | 一个长度字节，接着是数据 |
| 账户字段 | 固定 `1 + N` 字节：长度字节、数据，其余补零 |

`Bytes<N>` 可以当 `&[u8]` 用，`title.len()`、`title.is_empty()`、`&title` 都和切片一样。`Bytes::new(b)` 构造一个值，`b` 超过 `N` 字节时返回 `BAD_ARGUMENT`。它存的是字节，不保证是合法文本：调用方可以传任意字节，包括非法 UTF-8。

## `Error` 与 `Result`

```rust
#[error_code]
pub enum NoteError {
    EmptyTitle,
    BadSignature,
}
```

```rust
require!(!title.is_empty(), NoteError::EmptyTitle);
```

`Result` 即 `Result<(), Error>`。处理函数返回 `Err` 时整个调用失败，它做过的所有修改都会撤销。调用方根据退出码判断原因。

| 退出码 | 含义 |
|---|---|
| 1–10 | 内置错误，如 `Error::MISSING_SIGNER`（2），见[宏与类型](syntax.md#error_code) |
| 100 + `n` | 你的 `#[error_code]` 枚举的第 `n` 个变体。`EmptyTitle` 为 100 |

`require!(cond, err)` 在 `cond` 为假时返回 `err`。调用 `ctx.require_signer(&owner)?` 这类函数时，用 `?` 把错误往上传。

## 下一步

- [`Ctx`](ctx.md)：签名者、高度、PDA、哈希与返回数据。
- [宏与类型](syntax.md)：`#[program]`、`#[derive(Accounts)]`、`#[state]`、`#[event]`。
