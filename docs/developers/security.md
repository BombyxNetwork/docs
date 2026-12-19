# 安全检查清单

每个账户和参数都由调用者选择。程序不能升级，部署前逐项检查。

| 检查 | 做法 |
|---|---|
| 读取的账户归本程序所有 | 使用 `Account<T>`。使用原始 `Acc` 时调用 `acc.expect_owned(ctx)?` |
| PDA 是预期的那个 | `#[account(address = ctx.pda(ctx.program_id(), seeds)?)]` |
| 关联账户相互匹配 | `has_one = mint`，或 `constraint = to.mint == from.mint` |
| 签名者正确 | `signed_by = owner`，`owner` 取自账户中存储的值，而不是参数 |
| 程序账户是预期的程序 | 在 `ctx.invoke` 前使用 `#[account(address = KNOWN_ID)]` |
| 运算不会溢出 | `checked_add`、`checked_sub`、`checked_mul` |
| 事件来自你的程序 | 客户端检查事件的 `program` |
| 资金有出口 | 提供让所有者取回资金的指令，以便替换程序 |
| 已关闭的账户不能被重放 | 同一 ID 可再次创建时，记录关闭状态 |

在[沙箱](testing.md)中测试每种拒绝情况：断言确切的错误码，并确认状态没有改变。
