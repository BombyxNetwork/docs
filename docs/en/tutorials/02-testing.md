# Test contracts in the sandbox

Test the token's state transitions without running a node for each assertion.
Use the same Wasm and executor as the node, then compare an allowance failure with a confirmed devnet receipt.

## Prerequisites

- Complete [the token tutorial](01-token.md) in the same Bash session.
- Keep its `$D/token` project and node running.

## 1. Deploy Wasm into a fresh sandbox

Open [the complete test file](code/01-token/tests/sandbox.rs) and use deterministic users for repeatable signing identities.

Source: `docs/en/tutorials/code/01-token/tests/sandbox.rs`.

```rust
struct Token {
    sb: Sandbox,
    program: Hash32,
    mint: Hash32,
    alice: Address,
    bob: Address,
    from: Hash32,
    to: Hash32,
}

fn holder(program: &Hash32, mint: &Hash32, owner: &Hash32) -> Hash32 {
    pda_of(program, &[b"acct", mint.as_bytes(), owner.as_bytes()])
}

fn value(sb: &Sandbox, id: &Hash32, offset: usize) -> u64 {
    u64::from_le_bytes(sb.account(id).unwrap().data[offset..offset + 8].try_into().unwrap())
}
```

`Sandbox` owns the in-memory accounts. Each test calls `setup` to get separate state.
`pda_of` takes the same seed list as the contract; each 32-byte ID is one seed.
The `value` helper reads the contract's fixed-width little-endian fields.

Run the tests with captured assertion failures visible.

```bash
"$BIN" contract test --dir "$D/token" -- -- --nocapture 2>&1 | tee "$D/sandbox-test.log"
```

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
test mint_transfer_events_and_fuel ... ok
test failed_transfer_from_rolls_back_the_allowance_write ... ok
test stale_allowance_returns_one_hundred_one ... ok

test result: ok. 4 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.28s
```

Four tests check success, signer rejection, stale allowance, and rollback after an earlier write.
Sandbox execution omits UTXO selection, fee payment, and cryptographic signature verification.
The signer slice supplies identities directly, so it cannot test wallet signing.

## 2. Initialize state through contract calls

Build the fixture by calling initialization and mint instructions, instead of inserting fabricated account bytes.

Source: `docs/en/tutorials/code/01-token/tests/sandbox.rs`.

```rust
fn setup() -> Token {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let (alice, bob) = (user(1), user(2));
    let mint = pda_of(&program, &[b"mint", alice.0.as_bytes(), b"SILK"]);
    let rep = sb.call(&call(program, vec![w(mint)], Ix::op(0).short(b"SILK").id(&alice.0).u8(8).0,
        Some((0, min_balance(42)))), &[alice]);
    success(&rep);
    let from = holder(&program, &mint, &alice.0);
    let to = holder(&program, &mint, &bob.0);
    for (owner, account) in [(alice, from), (bob, to)] {
        let rep = sb.call(&call(program, vec![r(mint), w(account)], Ix::op(1).id(&owner.0).0,
            Some((1, min_balance(73)))), &[alice]);
        success(&rep);
    }
    let rep = sb.call(&call(program, vec![w(mint), w(from)], Ix::op(2).u64(1000).0, None), &[alice]);
    success(&rep);
    let payload = [mint.as_bytes().as_slice(), from.as_bytes().as_slice(), &1000u64.to_le_bytes()].concat();
    assert_eq!(events(&rep, "mint"), vec![payload.as_slice()]);
    assert!(rep.logs.iter().all(|log| log.program == program));
    Token { sb, program, mint, alice, bob, from, to }
}
```

`wasm!()` builds this package for `wasm32v1-none`; `deploy` validates and loads those bytes.
`Some((1, min_balance(73)))` deposits into the second declared account before the instruction runs.
The mint event assertion checks the exact two IDs and the little-endian amount.
The log's `program` identifies the code that emitted it.

Result from the test run in step 1:

```text
test mint_transfer_events_and_fuel ... ok
```

## 3. Assert balances, events, and fuel

Check the resulting state and event bytes together so a correct balance cannot conceal an incorrect event.

Source: `docs/en/tutorials/code/01-token/tests/sandbox.rs`.

```rust
fn success(rep: &Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
    assert!(rep.fuel_used > 0 && rep.fuel_used <= 10_000_000);
}
```
Source: `docs/en/tutorials/code/01-token/tests/sandbox.rs`.

```rust
#[test]
fn mint_transfer_events_and_fuel() {
    let mut t = setup();
    let body = call(t.program, vec![w(t.from), w(t.to)], Ix::op(3).u64(400).0, None);
    let rep = t.sb.call(&body, &[t.alice]);
    success(&rep);
    assert!(rep.fuel_used <= body.fuel_limit);
    assert_eq!(value(&t.sb, &t.from, 65), 600);
    assert_eq!(value(&t.sb, &t.to, 65), 400);
    assert_eq!(value(&t.sb, &t.mint, 33), 1000);
    let payload = [t.from.as_bytes().as_slice(), t.to.as_bytes().as_slice(), &400u64.to_le_bytes()].concat();
    assert_eq!(events(&rep, "transfer"), vec![payload.as_slice()]);
    assert_eq!(rep.logs.len(), 1);
    assert_eq!(rep.logs[0].program, t.program);
}
```

`Report::ok()` means no execution failure. `fuel_used` measures the actual execution charge.
The test bounds fuel by the call's limit instead of pinning a compiler-dependent exact value.
`events` returns payload bytes after the event envelope; it does not check the source program for you.

Result from the test run in step 1:

```text
test mint_transfer_events_and_fuel ... ok
```

## 4. Assert rejection and unchanged accounts

Pass Bob as the only signer while trying to spend Alice's holder.

Source: `docs/en/tutorials/code/01-token/tests/sandbox.rs`.

```rust
#[test]
fn wrong_holder_returns_two_without_changing_accounts() {
    let mut t = setup();
    let before = [t.from, t.to, t.mint].map(|id| t.sb.account(&id).unwrap().clone());
    let rep = t.sb.call(&call(t.program, vec![w(t.from), w(t.to)], Ix::op(3).u64(1).0, None), &[t.bob]);
    assert_eq!(rep.failure, Some(Failure::Exit(2)));
    assert!(rep.fuel_used > 0 && rep.fuel_used <= 10_000_000);
    assert_eq!([t.from, t.to, t.mint].map(|id| t.sb.account(&id).unwrap().clone()), before);
}
```

Match `Failure::Exit(2)` directly. A generic failed result would also accept an unrelated execution error.
Compare the entire saved account records to cover both token data and BOMX balances.

Result from the test run in step 1:

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
```

## 5. Reject stale allowance updates

Create an allowance of 300, then submit an update whose expected old allowance is still zero.

```bash
ALLOW=$(pda "$TP" --seed text:allow --seed "id:$HA" --seed "id:$BOB")
call "$TP" alice --account "$HA" --account "$ALLOW:w" \
  --ix "$(enc token approve "spender=$BOB" expected=0 amount=300)" --deposit 1:min:105 >/dev/null
TX_STALE=$(call "$TP" alice --account "$HA" --account "$ALLOW:w" \
  --ix "$(enc token approve "spender=$BOB" expected=0 amount=1)" --fuel 1000000)
logs "$TX_STALE" token | tee "$D/stale-logs"
check 'stale allowance code' "$(receipt "$TX_STALE" | jq -r .exit_code)" 101
check 'allowance unchanged' "$(u64_at "$ALLOW" 97)" 300
```

```text
block a7f1c9d6754b8bf54fd80f64aebed8f44b7d3aeb12adfff4cb3c2da8bb5326b8040a4018c4d9d8b0724a4ec6d5369180 height 1013
tx 8 ok 0 fuel 558905 appended 0 logs 0
  error exit code 101 (ALLOWANCE_CHANGED)
  ok  stale allowance code = 101
  ok  allowance unchanged = 300
```

The confirmed receipt names `ALLOWANCE_CHANGED`, code 101, and the allowance remains 300.
This is the chain counterpart of `stale_allowance_returns_one_hundred_one` in the test file.
`approve` allows a new amount of zero; its comparison concerns the previous allowance.

## 6. Roll back a write made before failure

Exercise `transfer_from` with an allowance large enough to pass its first check but a source balance too small for the transfer.

Source: `docs/en/tutorials/code/01-token/tests/sandbox.rs`.

```rust
#[test]
fn failed_transfer_from_rolls_back_the_allowance_write() {
    let mut t = setup();
    let allowance = approve(&mut t, 2000);
    let ids = [allowance, t.from, t.to, t.mint];
    let before = ids.map(|id| t.sb.account(&id).unwrap().clone());
    let rep = t.sb.call(&call(t.program, vec![w(allowance), w(t.from), w(t.to)],
        Ix::op(11).u64(1001).0, None), &[t.bob]);
    assert_eq!(rep.failure, Some(Failure::Exit(5)));
    assert_eq!(ids.map(|id| t.sb.account(&id).unwrap().clone()), before);
}
```

The call requests 1,001 while the source holds 1,000, so it returns `INSUFFICIENT`, code 5.
The allowance write occurs first, but the final comparison proves that it and the account changes roll back together.
Execution logs remain diagnostic output; do not use their presence alone as proof that state committed.

Result from the test run in step 1:

```text
test failed_transfer_from_rolls_back_the_allowance_write ... ok
```

## Next steps

- [Events and generated clients](03-events-and-clients.md)
- [Cross-program calls](04-cross-program-calls.md)
- [Contract IDL](../specs/contract-idl.md)
