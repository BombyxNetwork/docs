# 编写合约测试

在同一账户上测试成功写入和被拒绝的写入。沙箱在内存中执行已编译的 WebAssembly，无需启动节点就能检查每次调用后的状态。

## 准备计数器

在新建的[计数器项目](../guides/contract-quickstart.md)中打开 `tests/sandbox.rs`。模板已提供 `counter_of`、`value`、`COUNTER_LEN` 和 `NOT_OWNER`。把下面的测试添加到现有测试之后。

```rust
#[test]
fn rejected_increment_preserves_owner_write() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).expect("deploy");
    let (alice, mallory) = (user(1), user(2));
    let counter = counter_of(&program, &alice);
    let init = call(
        program,
        vec![w(counter)],
        Ix::op(0).id(&alice.0).0,
        Some((0, min_balance(COUNTER_LEN))),
    );
    assert!(sb.call(&init, &[alice]).ok());

    let bump = call(program, vec![w(counter)], Ix::op(1).u64(5).0, None);
    let written = sb.call(&bump, &[alice]);
    assert!(written.ok());
    assert_eq!(value(&sb, &counter), 5);

    let rejected = sb.call(&bump, &[mallory]);
    assert_eq!(rejected.failure, Some(Failure::Exit(NOT_OWNER)));
    assert_eq!(value(&sb, &counter), 5);
}
```

## 核对结果

初始化调用将最低存储余额存入第 0 个账户槽。两次递增的标签都是 `1`，指令字节和可写账户也相同，只有签名者发生变化。核对具体错误码能发现调用因其他原因被拒的情况。核对保存的值能发现调用被拒后状态仍被更改的问题。

```bash
reel test
```

三项测试都应通过。原有的 `init_and_bump` 还会检查每次成功递增后的 `bumped` 事件。如需练习多个持有者之间的操作，请继续阅读[代币测试教程](../tutorials/02-testing.md)。
