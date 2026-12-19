# 在沙箱中测试合约

无需节点即可测试代币的状态变化。沙箱使用与节点相同的 Wasm 和执行器。

## 准备工作

- 在同一 Bash 会话中完成[代币教程](01-token.md)，并保持节点运行。

## 1. 在独立沙箱中部署 Wasm

摘自[完整测试文件](../en/tutorials/code/01-token/tests/sandbox.rs)：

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

沙箱省略 UTXO 选择、手续费和验签，签名人直接传入。

## 2. 通过合约调用初始化状态

用真实的合约调用准备测试数据，不手工拼装账户字节。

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

`Some((1, min_balance(73)))` 在指令执行前向第二个声明的账户存入押金。

```text
test mint_transfer_events_and_fuel ... ok
```

## 3. 检查余额、事件和燃料

同时核对状态和事件字节，避免余额正确却掩盖事件错误。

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

按调用上限约束燃料，不固定随编译器变化的精确值。`events` 不检查来源程序，需自行比较 `logs[i].program`。

```text
test mint_transfer_events_and_fuel ... ok
```

## 4. 验证拒绝结果和账户不变

由 Bob 签名，从 Alice 的持币账户转账。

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

精确匹配 `Failure::Exit(2)`，并比较完整账户记录，连同 BOMX 余额一起检查。

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
```

## 5. 拒绝基于过期额度的更新

先授权 300，再提交一笔仍预期旧额度为零的更新。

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

## 6. 回滚失败前的写入

`transfer_from` 先写入额度，随后因 1,001 超过余额 1,000 而返回 `INSUFFICIENT`（错误码 5）。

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

额度写入与其他变更一起回滚。

```text
test failed_transfer_from_rolls_back_the_allowance_write ... ok
```

## 下一步

- [事件和生成的客户端](03-events-and-clients.md)
- [跨程序调用](04-cross-program-calls.md)
- [合约 IDL](../specs/contract-idl.md)
