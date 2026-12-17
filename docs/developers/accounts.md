# 账户与状态

为每位用户创建地址可推导的计数器。程序拥有账户，账户中存储的用户 ID 决定谁可以递增数值。

## 推导地址

[计数器项目](../guides/contract-quickstart.md)中的 `reel.toml` 为程序派生地址（PDA）定义了一个别名。程序 ID 和按顺序排列的种子字节共同决定地址。

```toml
[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

`text:counter` 提供字符串 `counter` 的字节，`id:$signer` 提供付款人的 32 字节 ID。默认部署中，付款人也是计数器所有者。切换付款人后，推导出的地址也会变化。

## 分配存储空间

`init` 处理函数用传入的所有者 ID 构造相同的种子。第 0 至 31 字节保存该 ID，第 32 至 39 字节保存无符号计数值。存储押金由调用者提供。

```rust
pub const COUNTER_LEN: usize = 32 + 8;
const OWNER: usize = 0;
const VALUE: usize = 32;

fn init(_ctx: &Ctx, counter: Acc, owner: Id) -> Result {
    counter.create_pda(&[b"counter", &owner], COUNTER_LEN)?;
    counter.write(OWNER, &owner);
    Ok(())
}
```

## 授权写入

根据[指令声明](syntax.md)，`bump` 接收一个可写账户。它先检查所属程序和数据长度，再读取账户中保存的所有者 ID。此次调用必须有该所有者的签名。

```rust
fn bump(ctx: &Ctx, counter: Acc, by: u64) -> Result {
    counter.expect_owned(ctx)?;
    require!(counter.len() == COUNTER_LEN, Error::WRONG_ACCOUNT);
    require!(ctx.is_signer(&counter.read_id(OWNER)), NOT_OWNER);
    let value = counter.read_u64(VALUE).checked_add(by).ok_or(Error::OVERFLOW)?;
    counter.write_u64(VALUE, value);
    events::bumped(ctx, &counter.id(), value)
}
```

发生溢出时，函数在写入前返回 `Error::OVERFLOW`。调用成功时会发出包含新值的事件。[部署](deployment.md)后，在项目目录执行 `reel show '$counter'` 查看账户。可用[沙箱测试](testing.md)验证被拒绝的调用不会改变计数值。
