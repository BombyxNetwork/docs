# 在沙箱中测试合约

在沙箱中测试代币状态变化，无需为每个断言启动节点。
沙箱使用与节点相同的 Wasm 和执行器，最后再用已确认的开发网回执核对授权额度错误。

## 准备工作

- 在同一个 Bash 会话中完成[代币教程](01-token.md)。
- 保留 `$D/token` 项目并保持节点运行。

## 1. 在独立沙箱中部署 Wasm

打开[完整测试文件](../en/tutorials/code/01-token/tests/sandbox.rs)，使用确定性生成的用户，让每次测试的签名身份一致。

源码位于 `docs/en/tutorials/code/01-token/tests/sandbox.rs`。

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

`Sandbox` 管理内存中的账户。每项测试都调用 `setup` 获得独立状态。
`pda_of` 使用和合约相同的种子列表，每个 32 字节的 ID 占一个种子。
`value` 读取合约中以小端编码的定长字段。

运行测试并显示断言失败时的输出。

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

四项测试分别检查成功路径、拒绝错误签名人、授权额度过期以及写入后的回滚。
沙箱执行省略 UTXO 选择、手续费支付和密码学验签。
签名人切片直接提供身份，因此无法测试钱包签名。

## 2. 通过合约调用初始化状态

通过初始化和铸造指令准备测试数据，避免手工拼装账户字节。

源码位于 `docs/en/tutorials/code/01-token/tests/sandbox.rs`。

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

`wasm!()` 为 `wasm32v1-none` 构建当前包，`deploy` 验证并加载生成的字节。
`Some((1, min_balance(73)))` 在指令执行前向第二个声明的账户存入押金。
铸造事件的断言会逐字节检查两个 ID 和以小端编码的金额。
日志中的 `program` 标明发出该日志的程序。

第 1 步中对应的测试结果如下。

```text
test mint_transfer_events_and_fuel ... ok
```

## 3. 检查余额、事件和燃料

同时核对最终状态和事件字节，避免余额正确时漏掉事件编码错误。

源码位于 `docs/en/tutorials/code/01-token/tests/sandbox.rs`。

```rust
fn success(rep: &Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
    assert!(rep.fuel_used > 0 && rep.fuel_used <= 10_000_000);
}
```
源码位于 `docs/en/tutorials/code/01-token/tests/sandbox.rs`。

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

`Report::ok()` 表示执行成功，`fuel_used` 记录实际消耗的燃料。
测试按调用上限检查燃料消耗，具体数值会随编译器变化。
`events` 返回事件封装头之后的数据字节，调用者需要自行检查来源程序。

第 1 步中对应的测试结果如下。

```text
test mint_transfer_events_and_fuel ... ok
```

## 4. 验证拒绝结果和账户不变

仅传入 Bob 作为签名人，尝试花费 Alice 持币账户中的代币。

源码位于 `docs/en/tutorials/code/01-token/tests/sandbox.rs`。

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

直接匹配 `Failure::Exit(2)`。只判断执行失败也会让无关错误通过测试。
比较完整的账户快照，同时检查代币数据和 BOMX 余额。

第 1 步中对应的测试结果如下。

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
```

## 5. 拒绝基于过期额度的更新

先设置 300 的授权额度，再提交一笔仍然预期旧额度为零的更新。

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

已确认的回执显示 `ALLOWANCE_CHANGED`，错误码为 101，授权额度仍为 300。
这对应测试文件中 `stale_allowance_returns_one_hundred_one` 的链上执行结果。
`approve` 允许把新额度设为零，比较的是更新前的额度。

## 6. 回滚失败前的写入

调用 `transfer_from`，使授权额度足以通过首次检查，但来源账户的余额不足以完成转账。

源码位于 `docs/en/tutorials/code/01-token/tests/sandbox.rs`。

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

请求转出 1,001 个单位，来源账户只有 1,000 个，因此返回 `INSUFFICIENT`，错误码为 5。
程序先写入额度，最终比较证明额度和账户变更一起回滚。
执行日志仅提供诊断信息，不能单凭日志判断状态已提交。

第 1 步中对应的测试结果如下。

```text
test failed_transfer_from_rolls_back_the_allowance_write ... ok
```

## 下一步

- [事件和生成的客户端](03-events-and-clients.md)
- [跨程序调用](04-cross-program-calls.md)
- [合约 IDL](../specs/contract-idl.md)
