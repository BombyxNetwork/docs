# Testing

`tests/sandbox.rs` runs the compiled Wasm in memory with the same executor as a node. No chain is needed.

```bash
reel test
```

Tests import the contract crate itself, so its `Cargo.toml` lists `rlib` next to `cdylib`. `reel build` builds only the cdylib.

## Test a rejected call

Test that a call fails for the right reason and leaves state unchanged. Add this to `tests/sandbox.rs`; `setup` comes from the template.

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

## Sandbox API

| Call | Does |
|---|---|
| `sb.deploy(&wasm!())` | Deploys this crate's Wasm and returns the program ID |
| `ix::bump(counter, 5)` | Builds an instruction: its accounts in order, then its arguments. `#[program]` generates one per instruction |
| `.deposit(id, atoms)` | Adds BOMX to one of the instruction's writable accounts |
| `sb.send(program, ix, &[signers])` | Runs the call and returns a report |
| `rep.ok()`, `rep.failure`, `fail(error)` | Result |
| `rep.events::<E>()` | Events of type `E` |
| `rep.appended` | Payments to addresses |
| `sb.state::<T>(id)` | An account decoded as the `#[state]` type `T` |
| `sb.account(&id)` | The raw account |

For a longer example, see the [token testing tutorial](../tutorials/02-testing.md).
