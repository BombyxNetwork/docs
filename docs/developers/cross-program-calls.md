# 跨程序调用

程序用 `ctx.invoke` 调用另一个程序。标准托管合约就是这样转移 BRC-1 代币的：

```rust
#[derive(Accounts)]
pub struct Take {
    #[account(mut)]
    pub offer: Account<Offer>,
    #[account(address = offer.program)]
    pub token_program: Acc,
    #[account(mut)]
    pub holder: Acc,
    #[account(mut)]
    pub taker_dst: Acc,
}

fn brc1_transfer(ctx: &Ctx, token: Acc, from: Acc, to: Acc, amount: u64, signer: &[&[u8]]) -> Result {
    let mut buf = [0u8; 9];
    let mut w = Writer::new(&mut buf);
    w.u8(3)?.u64(amount)?;
    ctx.invoke(token, &[(from, true), (to, true)], w.finish(), &[signer])
}
```

```rust
ctx.invoke(program, accounts, data, pda_signers)
```

| 参数 | 含义 |
|---|---|
| `program` | 被调用的程序，必须是本次调用的账户之一 |
| `accounts` | 传给被调用方的账户，`true` 表示可写 |
| `data` | 被调用方的指令数据 |
| `pda_signers` | 种子组，每组让调用方的一个 PDA 成为签名者 |

## 以 PDA 身份签名

托管合约的代币持有账户归一个报价 PDA 所有。转出代币时，托管合约用种子为该报价签名：

```rust
let seeds: &[&[u8]] = &[b"offer", &offer.maker, &offer.tag];
brc1_transfer(ctx, token_program, holder, dst, amount, seeds)?;
```

## 规则

- 被调用方只能看到你传入的账户，拿不到调用方没有的写权限。
- 最多嵌套四层。同一程序不能在调用栈中出现两次，因此不会重入。
- 被调用方失败，整笔交易失败，无法捕获。
- 用 `ctx.return_data(&mut buf)` 读取被调用方的返回数据。
- 调用前检查被调用方的程序 ID，如 `address = offer.program`。调用者可以传入任何程序。
- 被调用方读取你修改过的 `Account<T>` 前，先调用 `account.save()`。否则修改在处理函数返回时才保存。

参见[托管合约源码](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/escrow/src/lib.rs)和[跨程序调用教程](../tutorials/04-cross-program-calls.md)。
