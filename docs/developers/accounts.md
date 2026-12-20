# 账户与 PDA

所有状态都保存在账户中。只有账户的所有者程序能修改其数据或取走其中的 BOMX，任何程序都可以向账户转入 BOMX。

钱包余额不是账户：钱包里的 BOMX 存在未花费输出（UTXO）中。参见[输出与账户](../concepts/ledger.md)。

| 字段 | 含义 |
|---|---|
| ID | 32 字节 |
| 所有者 | 有权修改该账户的程序 |
| 余额 | BOMX，以原子单位计 |
| 数据 | 最多 64 KiB |
| 可执行 | 是否为程序 |

## 程序派生账户

PDA 的 ID 由程序 ID 和最多 16 个种子（每个最多 32 字节）推导而来。PDA 没有私钥，只有其程序能创建它或为它签名。

计数器为每个所有者推导一个账户：

```rust
accounts.counter.init(&[b"counter", &owner], Counter { owner, value: 0 })?;
```

客户端推导出相同的 ID。在 `reel.toml` 中：

```toml
[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

在 SDK 中使用 `pda(program, seeds)`。

## 存储押金

账户必须按大小保留最低余额，计算公式见[存储押金](limits.md#存储押金)。40 字节的计数器需要 0.0044 BOMX。调用者在创建账户的同一次调用中支付：

```bash
reel call counter init owner='$signer' --deposit counter:min:40
```

账户关闭时押金退回，没有租金。

## 存入与取出 BOMX

调用可以把 BOMX 存入一个可写账户，由签名者的输出支付：

```bash
reel call vault deposit --deposit vault:1.5bomx
```

程序用 `withdraw` 把 BOMX 付到一个地址。该地址收到一个可以立即花费的新输出：

```rust
vault.withdraw(&owner, amount)?;
```

`transfer` 在账户之间转移 BOMX。不要用钱包转账给账户 ID：没有任何密钥能花费它，账户余额也不会变化。

## 安全读取不可信账户

账户由客户端选择传入。账户不归本程序所有或数据不是 `T` 时，`Account<T>` 以 `WRONG_ACCOUNT` 失败。其余条件用约束补充：

```rust
#[derive(Accounts)]
pub struct Bump {
    #[account(mut, address = ctx.pda(ctx.program_id(), &[b"counter", &owner.id()])?)]
    pub counter: Account<Counter>,
    pub owner: Acc,
}
```

使用原始 `Acc` 时自行检查：

```rust
acc.expect_owned(ctx)?;
acc.expect_id(&ctx.pda(ctx.program_id(), &[b"counter", &owner])?)?;
```

## 关闭账户

```rust
counter.close(destination)?;
counter.close_withdraw(&owner)?;
```

`close` 把余额转入另一个账户；`close_withdraw` 把余额支付到一个地址。

关闭后的 ID 可以再次创建。如果逻辑依赖"已关闭"状态，请另行记录。
