# 测试

`tests/sandbox.rs` 在内存中运行编译好的 Wasm，执行器与节点相同，不需要链。

```bash
reel test
```

测试直接导入合约 crate，所以 `Cargo.toml` 在 `cdylib` 之外还列了 `rlib`。`reel build` 只构建 cdylib。

## 测试被拒绝的调用

检查调用失败的原因正确，并且状态没有改变。把下面的测试加到 `tests/sandbox.rs`，`setup` 来自模板。

```rust
#[test]
fn rejected_bump_keeps_value() {
    let (mut sb, program, alice, counter) = setup();
    assert!(sb.send(program, ix::bump(counter, 5), &[alice]).ok());

    let rep = sb.send(program, ix::bump(counter, 1), &[user(2)]);

    assert_eq!(rep.failure, fail(CounterError::NotOwner));
    assert_eq!(sb.state::<Counter>(counter), Some(Counter { owner: alice.into(), value: 5 }));
}
```

## 沙箱 API

| 调用 | 作用 |
|---|---|
| `sb.deploy(&wasm!())` | 部署本 crate 的 Wasm，返回程序 ID |
| `ix::bump(counter, 5)` | 构造指令：先按顺序传账户，再传参数。`#[program]` 为每条指令生成一个 |
| `.deposit(id, atoms)` | 向指令的某个可写账户存入 BOMX |
| `sb.send(program, ix, &[signers])` | 执行调用并返回报告 |
| `rep.ok()`、`rep.failure`、`fail(error)` | 结果 |
| `rep.events::<E>()` | 类型为 `E` 的事件 |
| `rep.appended` | 付到地址的款项 |
| `sb.state::<T>(id)` | 按 `#[state]` 类型 `T` 解码的账户 |
| `sb.account(&id)` | 原始账户 |

更完整的示例见[代币测试教程](../tutorials/02-testing.md)。
