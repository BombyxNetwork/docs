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
cp -R "$D/docs/docs/en/tutorials/code/05-multisig-vault" "$D/multisig"
cd "$D/multisig"
reel --json test 2>&1 | tee "$D/multisig-test.log"
MW="$PWD/target/wasm32v1-none/release/tutorial_multisig.wasm"
bombyxd contract idl --wasm "$MW" > "$D/multisig.idl.json"
MP=$(reel --json deploy --no-idl | jq -er .program)
echo "program $MP"
```

```text
test two_of_three_withdrawal ... ok
…
{"tests":"passed"}
program …
```

宿主机测试使用同一份 Wasm 验证创建、提案、批准和执行。
将 IDL 保存在本地，用它来编码提前执行的请求并解码错误。
下文的节点调用还会验证实际交易签名和追加的付款输出。

## 2. 选择成员和门槛

依次编码三个 32 字节的成员 ID，再用五个全零槽位补齐固定长度为 256 字节的参数。

```bash
VAULT=$(pda "$MP" --seed text:msig --seed "id:$ALICE" --seed text:ops)
VMIN=$(min_bal 140)
MEMBERS="hex:$(idhex "$ALICE")$(idhex "$BOB")$(idhex "$CAROL")$(printf '0%.0s' {1..320})"
reel --key "$D/alice" call "$MP" create tag=text:ops threshold=2 n=3 "members=$MEMBERS" \
  --account "vault=$VAULT" --deposit "vault:$VMIN" >/dev/null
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
reel --key "$D/carol" call "$MP" deposit --account "vault=$VAULT" --deposit vault:500000000 >/dev/null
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
reel --key "$D/alice" call "$MP" propose "proposer=$ALICE" action=0 "program=$ZERO" \
  "from=$ZERO" "to=$DAVE" amount=200000000 expiry=100000 \
  --account "vault=$VAULT" --account "proposal=$PROP" --deposit proposal:min:187 >/dev/null
check 'seq/approvals' "$(u64_at "$VAULT" 3)/$(hex_at "$PROP" 81 1)" 1/01
```

```text
  ok  seq/approvals = 1/01
```

此时 `program` 和 `from` 都是全零 ID，`to` 是 Dave 的钱包地址。
`expiry` 表示账本高度。教程明确指定截止高度为 100000，该值没有默认设置。
提案占用 187 字节，需要 587,000 atom 的存储押金。

创建提案时，程序先更新金库序号，再写入提案。

[查看 GitHub 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/multisig/src/lib.rs)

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
TX_EARLY=$(raw_call "$MP" carol --account "$VAULT:w" --account "$PROP:w" --ix "$(enc multisig execute)" --fuel 1000000)
bombyxd contract logs "${RA[@]}" --txid "$TX_EARLY" --idl "$D/multisig.idl.json"
check 'early execute code' "$(receipt "$TX_EARLY" | jq -r .exit_code)" 103
check 'early proposal retained' "$(exists "$PROP")" 1
check 'early vault unchanged' "$(balance_of "$VAULT")" $((VMIN + 500000000))
```

```text
  error exit code 103 (BELOW_THRESHOLD)
  ok  early execute code = 103
  ok  early proposal retained = 1
  ok  early vault unchanged = 500540000
```

错误码 103 表示 `BELOW_THRESHOLD`。
提案仍可使用，金库余额保持在 500,540,000 atom。
和托管示例一样，`raw_call` 用 `bombyxd contract call` 指定燃料预算并提交交易。普通的 `reel call` 会在模拟阶段停止。

执行处理函数会在提款前检查截止高度和批准数。

[查看 GitHub 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/multisig/src/lib.rs)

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
reel --key "$D/bob" call "$MP" approve "member=$BOB" \
  --account "vault=$VAULT" --account "proposal=$PROP" >/dev/null
check 'approved bitmap' "$(hex_at "$PROP" 81 1)" 03
TX_EXEC=$(reel --json --key "$D/carol" call "$MP" execute \
  --account "vault=$VAULT" --account "proposal=$PROP" | jq -er .txid)
reel --json logs "$TX_EXEC" | jq '.receipt' > "$D/execute.json"
jq -r '.outputs[] | "out \(.amount_atoms) atom \(.to)"' "$D/execute.json"
check 'execution success' "$(jq -r .ok "$D/execute.json")" true
check 'vault event' "$(jq -r '.logs[0] | "\(.event) seq=\(.fields.seq)"' "$D/execute.json")" 'executed seq=0'
check 'dave received' "$(reel --json balance "$DAVE" | jq -r .balance_atoms)" 200000000
check 'proposal closed' "$(exists "$PROP")" 0
check 'vault remaining' "$(balance_of "$VAULT")" $((VMIN + 300000000))
check 'proposal deposit refund' "$(jq -r '.outputs[1].amount_atoms' "$D/execute.json")" 587000
check 'token supply conserved' "$(u64_at "$MINT" 33)" $(($(amt "$HA") + $(amt "$HB") + $(amt "$HW")))
```

```text
  ok  approved bitmap = 03
out 200000000 atom …
out 587000 atom …
  ok  execution success = true
  ok  vault event = executed seq=0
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

停止本地节点和钱包服务。项目和回执保留在 `$D` 中。

```bash
stop_tutorial
```

## 下一步

- [标准合约参考](../specs/standard-contracts.md)
- [跨程序调用](04-cross-program-calls.md)
- [沙箱测试](02-testing.md)
