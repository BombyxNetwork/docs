# Test contracts in the sandbox

Test the token's state transitions without a node. The sandbox runs the same Wasm and executor as the node.

## Prerequisites

- Complete [the token tutorial](01-token.md) in the same Bash session, with its node running.

## 1. Deploy Wasm into a fresh sandbox

From [the complete test file](code/01-token/tests/sandbox.rs):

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

```bash
reel test
```

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
test mint_transfer_events_and_fuel ... ok
test stale_allowance_returns_one_hundred_one ... ok
test failed_transfer_from_rolls_back_the_allowance_write ... ok
```

The sandbox skips UTXO selection, fees and signature verification; signers are passed in directly.

## 2. Initialize state through contract calls

Build the fixture with real contract calls, not fabricated account bytes.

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

`Some((1, min_balance(73)))` deposits into the second declared account before the instruction runs.

```text
test mint_transfer_events_and_fuel ... ok
```

## 3. Assert balances, events, and fuel

Check state and event bytes together, so a correct balance cannot hide a wrong event.

```rust
fn success(rep: &Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
    assert!(rep.fuel_used > 0 && rep.fuel_used <= 10_000_000);
}
```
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

Bound fuel by the call's limit, not an exact compiler-dependent value. `events` does not check the source program; compare `logs[i].program` yourself.

```text
test mint_transfer_events_and_fuel ... ok
```

## 4. Assert rejection and unchanged accounts

Bob signs a transfer from Alice's holder.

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

Match `Failure::Exit(2)` exactly, and compare whole account records to cover BOMX balances too.

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
```

## 5. Reject stale allowance updates

Approve 300, then send an update that still expects the old allowance to be zero.

```bash
ALLOW=$(pda "$TP" --seed text:allow --seed "id:$HA" --seed "id:$BOB")
reel --key "$D/alice" call "$TP" approve "spender=$BOB" expected=0 amount=300 \
  --account "account=$HA" --account "allowance=$ALLOW" --deposit allowance:min:105 >/dev/null
TX_STALE=$(raw_call "$TP" alice --account "$HA" --account "$ALLOW:w" \
  --ix "$(enc token approve "spender=$BOB" expected=0 amount=1)" --fuel 1000000)
bombyxd contract logs "${RA[@]}" --txid "$TX_STALE" --idl "$D/token.idl.json"
check 'stale allowance code' "$(receipt "$TX_STALE" | jq -r .exit_code)" 101
check 'allowance unchanged' "$(u64_at "$ALLOW" 97)" 300
```

```text
  error exit code 101 (ALLOWANCE_CHANGED)
  ok  stale allowance code = 101
  ok  allowance unchanged = 300
```

## 6. Roll back a write made before failure

`transfer_from` writes the allowance first, then fails with `INSUFFICIENT` (code 5) because 1,001 exceeds the balance of 1,000.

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

The allowance write rolls back with everything else.

```text
test failed_transfer_from_rolls_back_the_allowance_write ... ok
```

## Next steps

- [Events and generated clients](03-events-and-clients.md)
- [Cross-program calls](04-cross-program-calls.md)
- [Contract IDL](../specs/contract-idl.md)
