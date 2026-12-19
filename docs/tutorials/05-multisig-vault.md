# 多签金库

创建三人中需两人批准的金库，存入 5 BOMX，然后提议、批准并执行一笔 2 BOMX 的提款。

## 准备工作

- 在同一 Bash 会话中完成[前面的教程](04-cross-program-calls.md)。
- 保留已获资金的 Alice、Bob、Carol 的密钥和 Dave 的收款地址。

## 1. 构建基于提案的金库

复制[多签项目](../en/tutorials/code/05-multisig-vault/Cargo.toml)，其中的[合约](../en/tutorials/code/05-multisig-vault/src/lib.rs)实现了标准多签金库，成员可在不同交易中分别批准。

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

## 2. 选择成员和门槛

`members` 是固定 256 字节的参数：三个 32 字节 ID 加五个全零槽位。创建者是第一名成员，必须签名。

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

`560203` 表示标签 `V`、门槛 2、成员数 3。成员索引即其在批准位图中的位。

| 金库字段 | 字节偏移 | 用途 |
|---|---|---|
| 类型标签 | 0 | 标识金库记录 |
| 门槛 | 1 | 所需批准数 |
| 成员数 | 2 | 生效的成员槽位数 |
| 下一序号 | 3 | 区分提案 PDA |
| 标签字段 | 11 | 长度加 32 字节的容量 |
| 成员 | 44 | 有序的 32 字节 ID |

## 3. 存入 BOMX

```bash
reel --key "$D/carol" call "$MP" deposit --account "vault=$VAULT" --deposit vault:500000000 >/dev/null
check 'funded vault' "$(balance_of "$VAULT")" $((VMIN + 500000000))
```

```text
  ok  funded vault = 500540000
```

## 4. 创建提款提案

操作类型 0 表示向 `to` 提取原生 BOMX；`expiry` 是账本高度。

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

[创建提案](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/multisig/src/lib.rs)会推进金库序号并记录提案人的批准，因此位图初始为 `01`。

```rust
let seq = vault.seq;
vault.seq = seq.checked_add(1).ok_or(Error::OVERFLOW)?;
let vid = vault.id();
let data = Proposal { vault: vid, seq, proposer, expiry, bits: bit, action, program, from, to, amount };
proposal.init(&[b"prop", &vid, &seq.to_le_bytes()], data)?;
```

## 5. 拒绝批准数不足的执行请求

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

[`execute`](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/multisig/src/lib.rs) 在付款前检查截止高度和批准数。

```rust
pub fn execute(ctx: &Ctx, accounts: &mut Execute) -> Result {
    let Execute { vault, proposal } = accounts;
    require!(ctx.height() <= proposal.expiry, Error::BAD_TIMING);
    require!(count(proposal.bits, vault.n) >= vault.threshold, MultisigError::BelowThreshold);
    if proposal.action == ACT_WITHDRAW {
        vault.acc().withdraw(&proposal.to, proposal.amount)?;
```

## 6. 批准、执行并检查付款

Bob 批准后，任何付费人（这里是 Carol）都可以执行。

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

Dave 以追加输出收到 2 BOMX，提案关闭，押金退还给 Alice。

```bash
stop_tutorial
```

## 下一步

- [标准合约参考](../specs/standard-contracts.md)
- [跨程序调用](04-cross-program-calls.md)
- [沙箱测试](02-testing.md)
