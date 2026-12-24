# `Ctx`

每个处理函数都会收到 `ctx: &Ctx`。合约通过它了解这次调用：谁签了名、处在哪个区块，以及链内置的各种函数。

```rust
pub fn whoami(ctx: &Ctx) -> Result {
    require!(ctx.signer_count() > 0, Error::MISSING_SIGNER);
    ctx.set_return(&ctx.signer(0));
    Ok(())
}
```

| 方法 | 返回 |
|---|---|
| [`program_id()`](#program_id) | 本程序的 `Id` |
| [`is_signer(&id)`、`require_signer(&id)`](#签名者) | `id` 是否签名 |
| [`signer_count()`、`signer(k)`](#签名者) | 排好序的签名者 |
| [`height()`、`mining_height()`、`time()`](#区块) | 当前区块 |
| [`pda(&program, seeds)`](#pda) | 程序派生地址 |
| [`sha384(domain, data)`](#sha384) | 48 字节的 `Hash` |
| [`verify_mldsa(&pk, &msg, &sig)`](#verify_mldsa) | ML-DSA-65 签名是否有效 |
| [`set_return(data)`、`return_data(&mut buf)`](#返回数据) | 传回给调用方的数据 |
| [`emit(topic, parts)`、`log(msg)`](#事件与日志) | 事件与日志 |
| [`invoke(...)`](cross-program-calls.md) | 调用另一个程序 |
| [`account_count()`、`account(i)`](#原始账户) | 按位置取账户，不经 `#[derive(Accounts)]` |

## `program_id`

```rust
let id = ctx.pda(ctx.program_id(), &[b"note", &owner, &tag])?;
```

本程序部署后的 ID，用来派生程序自己的 PDA。

## 签名者

```rust
ctx.require_signer(&owner)?;
```

签名者是为交易付款的钱包地址，或者是调用方程序通过 `invoke` 证明过的 PDA。`id` 没有签名时，`require_signer` 返回 `MISSING_SIGNER`；`is_signer` 返回 `bool`。

要检查账户里存的所有者，而不是参数传进来的。用 `#[derive(Accounts)]` 时，一个属性就够了：

```rust
#[derive(Accounts)]
pub struct Rename {
    #[account(mut, signed_by = owner)]
    pub note: Account<Note>,
}
```

`signer_count()` 和 `signer(k)` 列出全部签名者，按字节排序并去重。`k` 越界时 `signer(k)` 会中止调用，所以先检查 `signer_count()`。

## 区块

```rust
pub fn clock(ctx: &Ctx) -> Result {
    let mut buf = [0u8; 24];
    let mut w = Writer::new(&mut buf);
    w.u64(ctx.height())?.u64(ctx.mining_height())?.u64(ctx.time())?;
    ctx.set_return(w.finish());
    Ok(())
}
```

| 方法 | 值 | 变化频率 |
|---|---|---|
| `height()` | 账本高度 | 每个账本区块，约 2 秒一次 |
| `mining_height()` | 账本中最后一个挖矿区块的高度 | 约 120 秒一次 |
| `time()` | 区块时间戳，单位秒 | 每个账本区块 |

截止时间和锁定期用 `mining_height()`。链自己的发行、奖励成熟和 AI 订单截止时间用的都是这个时钟。`time()` 由出块者设置，校验宽松，精确到分钟的场合不要用它。见[区块与最终性](../concepts/finality.md)。

## `pda`

```rust
pub fn find(ctx: &Ctx, owner: Id, tag: [u8; 4]) -> Result {
    let id = ctx.pda(ctx.program_id(), &[b"note", &owner, &tag])?;
    ctx.set_return(&id);
    Ok(())
}
```

PDA（程序派生地址）是由程序 ID 和一组种子算出的账户 ID。只有该程序能创建它、替它签名；任何人都能用同样的种子重新算出它。

- 至多 16 个种子，每个至多 32 字节。超出时返回 `BAD_ARGUMENT`。
- `Uninit::init(seeds, value)` 在这组种子的 PDA 上创建账户，所以种子也决定了调用方必须传哪个 ID：

```rust
accounts.note.init(&[b"note", &owner, &tag], note)?;
```

客户端能算出同一个 ID：在 `reel.toml` 别名里写 `seeds = ["text:note", "id:$signer", "text:todo"]`，或在[测试](testing.md)里用 `pda_of`。

## `sha384`

```rust
digest: ctx.sha384(b"note", &title),
```

带域的 SHA-384：`H(CONTRACT_HASH, len(domain) ‖ domain ‖ data)`。域至多 64 字节，用来让不同用途的哈希互不碰撞。它不是对 `data` 直接做 SHA-384，链下比较时要按同样的构造计算。

## `verify_mldsa`

```text
verify_mldsa(&self, pk: &[u8; 1952], msg: &Hash, sig: &[u8; 3309]) -> bool
```

校验对 `H(CONTRACT_SIG, 程序 ID ‖ msg)` 的 ML-DSA-65 签名。程序 ID 是被签消息的一部分，所以为某个程序或某笔交易做的签名，永远不会被另一个程序接受。公钥和签名都可以直接作为指令参数：

```rust
pub fn check(ctx: &Ctx, key: [u8; 1952], msg: Hash, sig: [u8; 3309]) -> Result {
    require!(ctx.verify_mldsa(&key, &msg, &sig), NoteError::BadSignature);
    Ok(())
}
```

## 返回数据

```rust
pub fn digest(ctx: &Ctx, accounts: &mut Read) -> Result {
    ctx.set_return(&accounts.note.digest);
    Ok(())
}
```

`set_return` 把至多 1,024 字节传回调用方。客户端从调用结果里读取；调用方程序在 `invoke` 之后立即用 `return_data` 读取。只读查询通常就是一条只设置返回数据的指令，用 `reel simulate` 预览。

## 事件与日志

```rust
emit!(ctx, CreatedEvent { note: accounts.note.id(), owner })
```

用 `emit!` 宏配合 `#[event]` 结构体，而不是直接调用 `ctx.emit`：宏会编码字段并把事件写进 IDL，客户端可以按名字解码。`ctx.log(msg)` 写入任意字节，供调试用。日志在回执里，但不属于共识，客户端不能依赖它的格式。

## 原始账户

`ctx.account(i)` 以 `Acc` 返回第 `i` 个账户；调用方传的账户不够时返回 `BAD_INSTRUCTION`。`#[derive(Accounts)]` 会替你做这件事并完成检查；只有用底层的 `instructions!` 宏时才用原始形式。见[账户](accounts.md)。
