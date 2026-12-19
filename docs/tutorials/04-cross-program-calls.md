# 调用其他程序

先观察一次失败调用的回滚，再通过调用 BRC-1 的托管合约，用 300 个代币单位兑换 0.5 BOMX。

## 准备工作

- 在同一 Bash 会话中完成[前面的教程](03-events-and-clients.md)。
- 保留 Alice 的 600 个单位、Bob 的 425 个单位和代币程序 `$TP`。

## 1. 构建并部署托管合约

复制[托管项目](../en/tutorials/code/04-cross-program-calls/Cargo.toml)，其中的[合约](../en/tutorials/code/04-cross-program-calls/src/lib.rs)实现了标准托管交换。

```bash
cp -R "$D/docs/docs/en/tutorials/code/04-cross-program-calls" "$D/escrow"
cd "$D/escrow"
reel --json test 2>&1 | tee "$D/escrow-test.log"
EW="$PWD/target/wasm32v1-none/release/tutorial_escrow.wasm"
bombyxd contract idl --wasm "$EW" > "$D/escrow.idl.json"
EP=$(reel --json deploy --no-idl | jq -er .program)
echo "program $EP"
```

```text
test create_requires_maker_and_refunds_deposit ... ok
…
{"tests":"passed"}
program …
```

## 2. 派生账户并测试回滚

报价账户归 `$EP` 所有。持币账户归 BRC-1 所有，权限人是没有私钥的报价 PDA，因此托管合约必须调用 BRC-1 才能转移代币。

```bash
ZERO=$(printf '0%.0s' {1..64})
OFFER=$(pda "$EP" --seed text:offer --seed "id:$ALICE" --seed text:x)
HOLDER=$(acct "$OFFER")
OFFER_MIN=$(min_bal 187)
HOLDER_MIN=$(min_bal 73)
```

[CPI 辅助函数](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/escrow/src/lib.rs)只能传递父调用已声明的账户，也不能增加写权限。

```rust
fn brc1_transfer(ctx: &Ctx, program: Acc, from: Acc, to: Acc, amount: u64, signer: Option<&[&[u8]]>) -> Result {
    let mut b = Buf::new(BRC1_TRANSFER);
    b.u64(amount);
    match signer {
        Some(s) => ctx.invoke(program, &[(from, true), (to, true)], b.bytes(), &[s]),
        None => ctx.invoke(program, &[(from, true), (to, true)], b.bytes(), &[]),
    }
}
```

Alice 只有 600 个单位，让托管合约转移 601 个。`raw_call` 不做模拟直接提交，失败会上链。

```bash
TX_CPI_BAD=$(raw_call "$EP" alice --fuel 10000000 \
  --account "$OFFER:w" --account "$TP" --account "$MINT" --account "$HOLDER:w" --account "$HA:w" \
  --ix "$(enc escrow create tag=text:x "maker=$ALICE" give_amount=601 want_kind=0 "want_mint=$ZERO" want_amount=50000000 expiry=0)" \
  --deposit 0:$((OFFER_MIN + HOLDER_MIN)))
bombyxd contract logs "${RA[@]}" --txid "$TX_CPI_BAD" --idl "$D/escrow.idl.json"
check 'CPI failure ok' "$(receipt "$TX_CPI_BAD" | jq -r .ok)" false
check 'CPI failure code' "$(receipt "$TX_CPI_BAD" | jq -r .exit_code)" 5
check 'CPI rollback offer/holder' "$(exists "$OFFER")/$(exists "$HOLDER")" 0/0
check 'CPI rollback alice' "$(amt "$HA")" 600
check 'CPI deposit refund' "$(receipt "$TX_CPI_BAD" | jq -r '.appended[0].amount')" $((OFFER_MIN + HOLDER_MIN))
```

```text
  error exit code 5
  out 0.01060000 BOMX …
  ok  CPI failure ok = false
  ok  CPI failure code = 5
  ok  CPI rollback offer/holder = 0/0
  ok  CPI rollback alice = 600
  ok  CPI deposit refund = 1060000
```

错误码 5 表示 `INSUFFICIENT`。CPI 失败会中止整笔交易：新账户回滚、押金退回，但手续费照付。

## 3. 创建已入金的报价

```bash
reel --key "$D/alice" call "$EP" create tag=text:x "maker=$ALICE" give_amount=300 \
  want_kind=0 "want_mint=$ZERO" want_amount=50000000 expiry=0 \
  --account "offer=$OFFER" --account "token_program=$TP" --account "give_mint=$MINT" \
  --account "holder=$HOLDER" --account "maker_src=$HA" --deposit "offer:$((OFFER_MIN + HOLDER_MIN))" >/dev/null
check 'escrow alice/holder' "$(amt "$HA")/$(amt "$HOLDER")" 300/300
check 'holder authority is offer' "$(hex_at "$HOLDER" 33 32)" "$OFFER"
```

```text
  ok  escrow alice/holder = 300/300
  ok  holder authority is offer = …
```

## 4. 以报价 PDA 身份签名并结算

在 [`settle`](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/escrow/src/lib.rs) 中传入 `&[seeds]` 即以报价 PDA 身份签名，BRC-1 因此释放代币并关闭持币账户。

```rust
let seeds: &[&[u8]] = &[b"offer", &offer.maker, &offer.tag];
if amount > 0 {
    brc1_transfer(ctx, token_program, holder, dst, amount, Some(seeds))?;
}
let mut b = Buf::new(BRC1_CLOSE_ACCOUNT);
b.id(&offer.maker);
ctx.invoke(token_program, &[(holder, true)], b.bytes(), &[seeds])?;
```

Bob 向报价账户支付 0.5 BOMX 并接收代币。

```bash
TX_TAKE=$(reel --json --key "$D/bob" call "$EP" take \
  --account "offer=$OFFER" --account "token_program=$TP" --account "holder=$HOLDER" \
  --account "taker_dst=$HB" --deposit offer:50000000 | jq -er .txid)
reel --json logs "$TX_TAKE" | jq '.receipt' > "$D/take.json"
jq -r '.outputs[] | "out \(.amount_atoms) atom \(.to)"' "$D/take.json"
check 'take success' "$(jq -r .ok "$D/take.json")" true
check 'escrow alice/bob' "$(amt "$HA")/$(amt "$HB")" 300/725
check 'offer/holder closed' "$(exists "$OFFER")/$(exists "$HOLDER")" 0/0
check 'CPI log programs' "$(receipt "$TX_TAKE" | jq -c .log_programs)" "[\"$TP\",\"$TP\",\"$EP\"]"
check 'CLI CPI source labels' "$(jq --arg token "$TP" '[.logs[] | select(.program == $token)] | length' "$D/take.json")" 2
check 'take event' "$(jq -r '.logs[2] | "\(.event) amount=\(.fields.amount)"' "$D/take.json")" 'taken amount=300'
```

```text
out 473000 atom …
out 50587000 atom …
  ok  take success = true
  ok  escrow alice/bob = 300/725
  ok  offer/holder closed = 0/0
  ok  CPI log programs = …
  ok  CLI CPI source labels = 2
  ok  take event = taken amount=300
```

回执依次记录 BRC-1 的 `transfer`、BRC-1 的 `close` 和托管合约的 `taken`；[区块浏览器 API](../specs/explorer-api.md) 用各来源程序的 IDL 解码。两个账户均被关闭，剩余余额付给 Alice。

## 下一步

- [构建多签金库](05-multisig-vault.md)
- [标准合约](../specs/standard-contracts.md)
- [区块浏览器 API](../specs/explorer-api.md)
