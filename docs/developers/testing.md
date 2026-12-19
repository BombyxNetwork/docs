# 测试

`tests/sandbox.rs` 在内存中运行编译好的 Wasm，执行器与节点相同，不需要链。

```bash
reel test
```

## 测试被拒绝的调用

检查调用失败的原因正确，并且状态没有改变。把下面的测试加到 `tests/sandbox.rs`。`counter_of`、`value`、`COUNTER_LEN` 和 `NOT_OWNER` 来自模板。

```rust
#[test]
fn rejected_bump_keeps_value() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).expect("deploy");
    let (alice, mallory) = (user(1), user(2));
    let counter = counter_of(&program, &alice);

    let init = call(program, vec![w(counter)], Ix::op(0).id(&alice.0).0, Some((0, min_balance(COUNTER_LEN))));
    assert!(sb.call(&init, &[alice]).ok());

    let bump = call(program, vec![w(counter)], Ix::op(1).u64(5).0, None);
    assert!(sb.call(&bump, &[alice]).ok());

    let rejected = sb.call(&bump, &[mallory]);
    assert_eq!(rejected.failure, Some(Failure::Exit(NOT_OWNER)));
    assert_eq!(value(&sb, &counter), 5);
}
```

## 沙箱 API

| 调用 | 作用 |
|---|---|
| `sb.deploy(&wasm!())` | 部署本 crate 的 Wasm，返回程序 ID |
| `call(program, accounts, data, deposit)` | 构造调用。`w(id)` 可写，`r(id)` 只读 |
| `Ix::op(tag).u64(..).id(..)` | 编码指令数据 |
| `sb.call(&body, &[signers])` | 执行调用并返回报告 |
| `report.ok()`、`report.failure` | 结果 |
| `events(&report, "name")` | 按名称取事件数据 |
| `sb.account(&id)` | 账户状态 |

更长的例子见[代币测试教程](../tutorials/02-testing.md)。
