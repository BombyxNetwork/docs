# 多签金库

创建一个三人中需要两人批准的金库，存入 5 BOMX，并提议提取 2 BOMX。
用另一笔交易取得第二份批准，然后执行已保存的提案。

## 准备工作

- 在同一 Bash 会话中完成[前面的教程](04-cross-program-calls.md)。
- 保留已获资金的 Alice、Bob、Carol 的密钥和 Dave 的收款地址。

## 1. 构建基于提案的金库

复制[多签项目](../en/tutorials/code/05-multisig-vault/Cargo.toml)，让成员可以异步批准，无需在同一笔交易中收集全部签名。
其中的[合约](../en/tutorials/code/05-multisig-vault/src/lib.rs)实现了标准多签金库。

```bash
mkdir -p "$D/multisig"
stage 05-multisig-vault multisig
"$BIN" contract test --dir "$D/multisig" -- -- --nocapture 2>&1 | tee "$D/multisig-test.log"
"$BIN" contract build --dir "$D/multisig"
MW="$D/multisig/target/wasm32v1-none/release/tutorial_multisig.wasm"
"$BIN" contract idl --wasm "$MW" > "$D/multisig.idl.json"
"$BIN" contract deploy "${RA[@]}" --key "$D/auth" --wasm "$MW" | tee "$D/deploy-multisig"
MP=$(awk '/^program/{print $2}' "$D/deploy-multisig")
settle
```

```text
test two_of_three_withdrawal ... ok

test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.37s
…
idl stripped 2332 bytes (--keep-idl to deploy it)
txid 71542c5af1869b2ed0e399a63d805b0d6a4bf7d4062941f24d465e2526361bb2387d6664bcb747e061ab8c2bf0c11d52
program 3ad05344c3b92bd3acb324739a89c876160827f51e9354ae896665a20a8161fc
fee 686010
```

宿主机测试使用同一份 Wasm 验证创建、提案、批准和执行。
下文的节点调用还会验证实际交易签名和追加的付款输出。

## 2. 选择成员和门槛

依次编码三个 32 字节的成员 ID，再用五个全零槽位补齐固定长度为 256 字节的参数。

```bash
VAULT=$(pda "$MP" --seed text:msig --seed "id:$ALICE" --seed text:ops)
VMIN=$(min_bal 140)
MEMBERS="hex:$(idhex "$ALICE")$(idhex "$BOB")$(idhex "$CAROL")$(printf '0%.0s' {1..320})"
call "$MP" alice --account "$VAULT:w" \
  --ix "$(enc multisig create tag=text:ops threshold=2 n=3 "members=$MEMBERS")" --deposit 0:$VMIN >/dev/null
check 'vault header' "$(hex_at "$VAULT" 0 3)" 560203
```

```text
  ok  vault header = 560203
```

`560203` 分别表示金库标签 `V`、门槛 2 和成员数 3。
第一名成员是创建者，必须为创建操作签名。
金库 PDA 使用 `msig`、创建者 ID 和 `ops` 作为种子，140 字节的存储押金为 540,000 atom。

| 金库字段 | 字节偏移 | 用途 |
|---|---|---|
| 类型标签 | 0 | 标识金库记录 |
| 门槛 | 1 | 所需批准数 |
| 成员数 | 2 | 生效的成员槽位数 |
| 下一序号 | 3 | 区分提案 PDA |
| 标签字段 | 11 | 长度加 32 字节的容量 |
| 成员 | 44 | 有序的 32 字节 ID |

批准位图为每个成员索引分配一位，因此成员顺序很重要。
合约会拒绝重复成员，以及有效成员后的非零填充。

## 3. 存入 BOMX

通过 `deposit` 指令向现有金库存入资金，保留原有存储押金。

```bash
call "$MP" carol --account "$VAULT:w" --ix "$(enc multisig deposit)" --deposit 0:500000000 >/dev/null
check 'funded vault' "$(balance_of "$VAULT")" $((VMIN + 500000000))
```

```text
  ok  funded vault = 500540000
```

此时账户余额为 500,540,000 atom，包含 5 BOMX 和存储押金。
`deposit` 处理函数负责验证金库，余额在执行前由交易的存款字段增加。

## 4. 创建提款提案

首个提案使用序号零，操作类型零表示提取原生 BOMX。

```bash
PROP=$(pda "$MP" --seed text:prop --seed "id:$VAULT" --seed u64:0)
TX_PROP=$(call "$MP" alice --account "$VAULT:w" --account "$PROP:w" \
  --ix "$(enc multisig propose "proposer=$ALICE" action=0 "program=$ZERO" "from=$ZERO" "to=$DAVE" amount=200000000 expiry=100000)" \
  --deposit 1:min:187)
check 'seq/approvals' "$(u64_at "$VAULT" 3)/$(hex_at "$PROP" 81 1)" 1/01
```

```text
  ok  seq/approvals = 1/01
```

此时 `program` 和 `from` 都是全零 ID，`to` 是 Dave 的钱包地址。
`expiry` 表示账本高度。教程明确指定截止高度为 100000，该值没有默认设置。
提案占用 187 字节，需要 587,000 atom 的存储押金。

创建提案时，程序先更新金库序号，再写入提案。

源码位于 `chain/contracts/standards/multisig/src/lib.rs`。

```rust
    let seq = vault.read_u64(V_SEQ);
    vault.write_u64(V_SEQ, seq.checked_add(1).ok_or(Error::OVERFLOW)?);
    let vid = vault.id();
    proposal.create_pda(&[b"prop", &vid, &seq.to_le_bytes()], PROP_LEN)?;
    proposal.write_u8(0, b'P');
    proposal.write(P_VAULT, &vid);
    proposal.write_u64(P_SEQ, seq);
    proposal.write(P_PROPOSER, &proposer);
    proposal.write_u64(P_EXPIRY, expiry);
    proposal.write_u8(P_BITS, bit);
```

交易具有原子性，因此即使写入序号后失败，也不会消耗序号。
提案人自动投出第一票。
Alice 的成员索引为零，因此批准位图为 `01`，金库的下一序号变为 1。

## 5. 拒绝批准数不足的执行请求

只获得 Alice 的批准时尝试执行，并查看自定义错误。

```bash
TX_EARLY=$(call "$MP" carol --account "$VAULT:w" --account "$PROP:w" --ix "$(enc multisig execute)" --fuel 1000000)
logs "$TX_EARLY" multisig | tee "$D/early-logs"
check 'early execute code' "$(receipt "$TX_EARLY" | jq -r .exit_code)" 103
check 'early proposal retained' "$(exists "$PROP")" 1
check 'early vault unchanged' "$(balance_of "$VAULT")" $((VMIN + 500000000))
```

```text
block 4cb833de9c40116226b54462014b21eb3f0b3ee4567be13bd4abb2e5d940fe28834be73f422421ae72b9300e2acc4c7b height 1039
tx 8 ok 0 fuel 417301 appended 0 logs 0
  error exit code 103 (BELOW_THRESHOLD)
  ok  early execute code = 103
  ok  early proposal retained = 1
  ok  early vault unchanged = 500540000
```

错误码 103 表示 `BELOW_THRESHOLD`。
提案仍可使用，金库余额保持在 500,540,000 atom。
显式设置燃料预算，使这笔失败的交易可以提交并生成可供查看的回执。

执行处理函数会在提款前检查截止高度和批准数。

源码位于 `chain/contracts/standards/multisig/src/lib.rs`。

```rust
fn execute(ctx: &Ctx, vault: Acc, proposal: Acc) -> Result {
    let (vault, n) = load_vault(ctx, vault)?;
    let prop = load_proposal(ctx, vault, proposal)?;
    require!(ctx.height() <= prop.read_u64(P_EXPIRY), Error::BAD_TIMING);
    require!(count(prop.read_u8(P_BITS), n) >= vault.read_u8(V_THRESHOLD), BELOW_THRESHOLD);
    let (to, amount) = (prop.read_id(P_TO), prop.read_u64(P_AMOUNT));
    if prop.read_u8(P_ACTION) == ACT_WITHDRAW {
        vault.withdraw(&to, amount)?;
```

节选到代币操作分支之前为止。编译合约时请使用完整源码。
提取原生币会创建追加的付款输出，无需修改 Dave 的合约账户。

## 6. 批准、执行并检查付款

让 Bob 记录第二份批准，再由 Carol 提交执行请求。

```bash
TX_VOTE=$(call "$MP" bob --account "$VAULT" --account "$PROP:w" --ix "$(enc multisig approve "member=$BOB")")
check 'approved bitmap' "$(hex_at "$PROP" 81 1)" 03
TX_EXEC=$(call "$MP" carol --account "$VAULT:w" --account "$PROP:w" --ix "$(enc multisig execute)")
logs "$TX_EXEC" multisig | tee "$D/execute-logs"
check 'execution success' "$(receipt "$TX_EXEC" | jq -r .ok)" true
check 'dave received' "$(rpc getutxos "[\"$DAVE\"]" | jq -r '[.[].amount | tonumber] | add')" 200000000
check 'proposal closed' "$(exists "$PROP")" 0
check 'vault remaining' "$(balance_of "$VAULT")" $((VMIN + 300000000))
check 'proposal deposit refund' "$(receipt "$TX_EXEC" | jq -r '.appended[1].amount')" 587000
check 'token supply conserved' "$(u64_at "$MINT" 33)" $(($(amt "$HA") + $(amt "$HB") + $(amt "$HW")))
```

```text
  ok  approved bitmap = 03
block 118705c8ad4a3082cf9a04a8d1e8ef4885db818ae85b5a00015c8e31925cf57725296d88b83fa3dd36bf52c86b293c53 height 1041
tx 8 ok 1 fuel 661608 appended 2 logs 1
  out 2.00000000 BOMX dbx1q0tm2zzn2p8j5dagn4jm6th0xv6hy7y3f6y3et2mc5pgxz4pjdl6qzm4auz
  out 0.00587000 BOMX dbx1q3vc3wk2ze3t5n3ewh54kr4f8a3ahakn4t8kpu4qhdyxz7509pnhqtpng59
  event executed vault=f00b97709f14b70f8a6f9fbe4ef190afb719a6bc794314984ce5ada4d068f236 seq=0
  ok  execution success = true
  ok  dave received = 200000000
  ok  proposal closed = 0
  ok  vault remaining = 300540000
  ok  proposal deposit refund = 587000
  ok  token supply conserved = 1025
```

位图变为 `03`，表示成员的第零位和第一位均已置位。
最终回执向 Dave 支付 200,000,000 atom，并把提案的 587,000 atom 押金退给 Alice。
金库保留包含存储押金在内的 300,540,000 atom，提案会被删除。

批准时金库只读、提案可写，执行时两者都必须可写，以便付款和关闭提案。
批准数达到金库记录的门槛后，提交执行请求的付费人无需再投一票。

退出 Bash 时，第 01 节设置的清理函数会停止本次会话启动的进程。
验证脚本按同样的顺序运行，确认代币供应量守恒后输出 `DEVNET-TUTORIALS PASS`。

## 下一步

- [标准合约参考](../specs/standard-contracts.md)
- [跨程序调用](04-cross-program-calls.md)
- [沙箱测试](02-testing.md)
