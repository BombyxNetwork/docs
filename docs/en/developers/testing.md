# Testing

Test both a successful write and a rejected one against the same account. The sandbox executes the compiled WebAssembly in memory, so you can inspect state after every call without starting a node.

## Set up a counter

Open `tests/sandbox.rs` in a fresh [counter project](../guides/contract-quickstart.md). The template provides `counter_of`, `value`, `COUNTER_LEN` and `NOT_OWNER`. Append this test below the existing tests.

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

## Check the outcome

The initialization sends the minimum storage balance to account slot 0. Both increments use tag `1`, identical instruction bytes and the same writable account. Only the signer changes. Checking the exact error catches a call rejected for the wrong reason. Checking the stored value catches a rejected call that still modified state.

```bash
reel test
```

All three tests should pass. The original `init_and_bump` test also checks the `bumped` event after each successful increment. For a longer exercise with multiple holders, follow the [token testing tutorial](../tutorials/02-testing.md).
