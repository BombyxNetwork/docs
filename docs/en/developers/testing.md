# Testing

`tests/sandbox.rs` runs the compiled Wasm in memory with the same executor as a node. No chain is needed.

```bash
reel test
```

## Test a rejected call

Test that a call fails for the right reason and leaves state unchanged. Add this to `tests/sandbox.rs`. `counter_of`, `value`, `COUNTER_LEN` and `NOT_OWNER` come from the template.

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

## Sandbox API

| Call | Does |
|---|---|
| `sb.deploy(&wasm!())` | Deploys this crate's Wasm and returns the program ID |
| `call(program, accounts, data, deposit)` | Builds a call. `w(id)` writable, `r(id)` read-only |
| `Ix::op(tag).u64(..).id(..)` | Encodes instruction data |
| `sb.call(&body, &[signers])` | Runs the call and returns a report |
| `report.ok()`, `report.failure` | Result |
| `events(&report, "name")` | Event data by name |
| `sb.account(&id)` | Account state |

For a longer example, see the [token testing tutorial](../tutorials/02-testing.md).
