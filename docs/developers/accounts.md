# 账户与 PDA

所有状态都存在账户里。只有账户的所有者程序能修改它的数据、取走它的 BOMX；任何程序都能往里存 BOMX。

钱包余额不是账户：钱包里的 BOMX 是未花费输出（UTXO）。见[输出与账户](../concepts/ledger.md)。

| 字段 | 含义 |
|---|---|
| ID | 32 字节 |
| 所有者 | 有权修改它的程序 |
| 余额 | BOMX，单位 atom |
| 数据 | 至多 64 KiB |
| 可执行 | 是否为程序 |

处理函数通过以下三种类型之一访问账户：

| 类型 | 用于 | 处理函数运行前检查 |
|---|---|---|
| [`Account<T>`](#accountt) | 本程序拥有、存着 `#[state]` 类型 `T` 的账户 | 所有者、长度、类型字节 |
| [`Uninit<T>`](#uninitt) | 本指令要创建的账户 | 无 |
| [`Acc`](#acc) | 其他任何账户，按原始字节读取 | 无 |

## `Account<T>`

```rust
#[derive(Accounts)]
pub struct Rename {
    #[account(mut, signed_by = owner)]
    pub note: Account<Note>,
}
```

直接读写 `T` 的字段。处理函数返回时改动会写回账户；字段要标 `mut`，否则写回会让调用失败。

```rust
let note = &mut accounts.note;
require!(!title.is_empty(), NoteError::EmptyTitle);
note.title = title;
```

| 方法 | 作用 |
|---|---|
| `id()` | 账户 ID |
| `balance()` | 余额，单位 atom |
| `save()` | 立即写入数据。在会读取此账户的 [`invoke`](cross-program-calls.md) 之前调用 |
| `close(to)` | 把全部余额转到账户 `to`，并删除本账户 |
| `close_withdraw(&address)` | 把全部余额付给一个钱包地址，并删除本账户 |
| `acc()` | 底层的 [`Acc`](#acc) |

```rust
pub fn delete(_ctx: &Ctx, accounts: &mut Delete) -> Result {
    let owner = accounts.note.owner;
    accounts.note.close_withdraw(&owner)
}
```

关闭后的 ID 可以重新创建。如果逻辑依赖“已关闭”这个状态，要另外记录。

## `Uninit<T>`

```rust
#[derive(Accounts)]
pub struct Create {
    pub note: Uninit<Note>,
}
```

```rust
accounts.note.init(&[b"note", &owner, &tag], note)?;
```

`init(seeds, value)` 在这组种子的 [PDA](#程序派生账户) 上创建大小为 `T::LEN` 的账户，返回 `Account<T>`。调用方传的 ID 不对，或者账户已经存在时，调用失败。`init_sized(seeds, value, len)` 为 `#[state(trailing)]` 类型预留 `len` ≥ `T::LEN` 字节。

## `Acc`

某个位置上账户的句柄。它什么也不检查，读之前先自己检查：

```rust
let tally = ctx.account(0)?.expect_owned(ctx)?.expect_writable()?;
tally.expect_id(&ctx.pda(ctx.program_id(), &[b"tally", &owner])?)?;
let value = tally.read_u64(0).checked_add(by).ok_or(Error::OVERFLOW)?;
tally.write_u64(0, value);
```

| 方法 | 作用 |
|---|---|
| `expect_owned(ctx)` | 不归本程序所有时返回 `WRONG_ACCOUNT` |
| `expect_writable()` | 调用方没标为可写时返回 `NOT_WRITABLE` |
| `expect_id(&id)` | ID 不是 `id` 时返回 `WRONG_ACCOUNT` |
| `id()`、`owner()`、`balance()`、`len()` | ID、所有者程序、余额、数据长度 |
| `exists()`、`is_writable()`、`is_signer()`、`is_program()` | 各项标志 |
| `read(off, &mut buf)`、`read_u8`、`read_u64`、`read_id` | 按字节偏移读数据 |
| `write(off, data)`、`write_u8`、`write_u64` | 按字节偏移写数据 |
| `resize(len)` | 改变数据长度，新增字节为零 |
| `create_pda(seeds, space)` | 创建本程序的 PDA，数据为 `space` 个零字节 |
| `transfer(to, atoms)` | 把 BOMX 转到另一个账户 |
| `withdraw(&address, atoms)` | 把 BOMX 付给钱包地址 |
| `close(to)`、`close_withdraw(&address)` | 同 `Account<T>` |

读写越界会让调用失败。写入要求账户可写且归本程序所有。用 `#[derive(Accounts)]` 时，优先用 `address = …` 这类[约束](syntax.md#deriveaccounts)代替手动检查。

## 程序派生账户

PDA 的 ID 由程序 ID 和至多 16 个、每个至多 32 字节的种子派生，没有私钥。只有它的程序能创建它、替它签名。客户端能算出同一个 ID。在 `reel.toml` 中：

```toml
[accounts.note]
program = "reference"
seeds = ["text:note", "id:$signer", "text:todo"]
```

SDK 中用 `pda(program, seeds)`。见 [`ctx.pda`](ctx.md#pda)。

## 存储押金

账户必须按大小保有最低余额：`(400 + 数据字节数) × 1,000` atom。127 字节的 `Note` 需要 0.00527 BOMX。调用方在创建账户的同一次调用里支付：

```bash
reel call reference create owner='$signer' tag=text:todo title='text:Buy milk' public=true --deposit note:min:127
```

关闭账户时押金退回。没有租金。见[限制](limits.md#storage-deposit)。

## 存入与取出 BOMX

一次调用可以往一个可写账户存入 BOMX，从签名者的输出中支付：

```bash
reel call vault deposit --deposit vault:1.5bomx
```

程序用 `withdraw` 或 `close_withdraw` 付出：地址会收到一个新输出，可以立即花费。`transfer` 在账户之间转移 BOMX。永远不要用钱包转账转到账户 ID：没有任何密钥能花它，账户余额也不会变。
