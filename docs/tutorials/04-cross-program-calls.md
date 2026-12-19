# 调用其他程序

通过调用 BRC-1 的托管合约，用 300 个代币基本单位兑换 0.5 BOMX。
先提交一次会失败的创建操作，观察回滚过程，再创建并结算报价。

## 准备工作

- 在同一 Bash 会话中完成[前面的教程](03-events-and-clients.md)。
- 保留 Alice 的 600 个单位、Bob 的 425 个单位和代币程序 `$TP`。

## 1. 构建并部署托管合约

复制[托管项目](../en/tutorials/code/04-cross-program-calls/Cargo.toml)，其中的[合约](../en/tutorials/code/04-cross-program-calls/src/lib.rs)实现了标准托管交换。
继续使用同一个终端会话，保留代币程序和持币账户的 ID。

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

`reel test` 构建 Wasm 并检查创建报价是否需要报价方签名。导出其中的 IDL，供下方的底层调用使用。
`reel deploy --no-idl` 跳过链上 IDL 注册。Reel 仍能使用本地 Wasm 中的 IDL。

## 2. 派生账户并测试回滚

在托管程序下派生报价账户，在 BRC-1 下派生持币账户。

```bash
ZERO=$(printf '0%.0s' {1..64})
OFFER=$(pda "$EP" --seed text:offer --seed "id:$ALICE" --seed text:x)
HOLDER=$(acct "$OFFER")
OFFER_MIN=$(min_bal 187)
HOLDER_MIN=$(min_bal 73)
```

报价账户归 `$EP` 程序所有，数据占 187 字节。
持币账户归 `$TP` 程序所有，其中记录的代币权限人是报价 PDA。
只有 BRC-1 能修改持币账户的数据，因此托管合约必须调用 BRC-1 才能转移其中的代币。
两笔存储押金共计 1,060,000 atom。

阅读 CPI 转发辅助函数，了解被调用程序可以获得的权限。

[查看 GitHub 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/escrow/src/lib.rs)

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

父调用必须已提供 `from` 和 `to`，且两者均可写。
CPI 无法加入未声明的账户，也无法将只读账户改为可写。
创建报价时，PDA 签名人列表为空，BRC-1 仍可使用交易签名人。
Alice 签署顶层托管调用，BRC-1 对照来源持币账户验证其签名。

Alice 只有 600 个单位，让托管程序尝试转移 601 个，内部的 BRC-1 转账就会拒绝。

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

执行这笔转账前，托管程序已经创建报价，并调用 BRC-1 创建了持币账户。
错误码 5 表示 `INSUFFICIENT`。两个新账户都会消失，Alice 仍有 600 个单位，押金会退回。
`reel call` 总会先模拟。这里用 `raw_call` 调用 `bombyxd contract call`，显式设置 10,000,000 的燃料上限，以便提交失败的交易并取得回执。
失败的交易仍要支付手续费。

CPI 失败会中止整个调用，当前虚拟机没有捕获错误后继续执行的分支。
状态变更和提款操作会回滚，失败前记录的诊断日志仍保留在报告中。

## 3. 创建已入金的报价

重新创建相同的报价，将数量设为 Alice 能够提供的数额。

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

Alice 的余额降到 300，托管持币账户收到 300。
报价账户保留 587,000 atom 作为存储押金，另有 473,000 atom 用于持币账户的存储。
持币账户的权限人字段等于 `$OFFER`，这个 PDA 没有私钥。

## 4. 以报价 PDA 身份签名并结算

托管程序释放代币时，使用保存的报价方和标签证明报价 PDA 的身份。

[查看 GitHub 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/escrow/src/lib.rs)

```rust
    let seeds: &[&[u8]] = &[b"offer", &maker, &tag[..tl]];
    if q > 0 {
        brc1_transfer(ctx, token_program, holder, dst, q, Some(seeds))?;
    }
    let mut b = Buf::new(BRC1_CLOSE_ACCOUNT);
    b.id(&maker);
    ctx.invoke(token_program, &[(holder, true)], b.bytes(), &[seeds])?;
    Ok(q)
}
```

本段节选自 `settle`，该函数从报价记录中读取 `maker` 和 `tag`。
传入 `&[seeds]` 后，已验证的报价 PDA 会加入被调用程序的签名人集合。
这样 BRC-1 就能确认持币账户的权限人，无需报价账户的私钥。
结算时转移全部代币，再关闭持币账户并将存储押金退回报价方。

向报价账户支付约定的 BOMX，用 Bob 的持币账户接收代币。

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

回执依次包含三条日志，分别为 BRC-1 的 `transfer`、BRC-1 的 `close` 和托管程序的 `taken`。
`log_programs` 断言会按上述顺序检查来源。
`reel logs` 解码顶层的 `taken` 事件。`$D/take.json` 中的前两条日志保留原始 `data_hex`，`program` 字段都指向来源程序 `$TP`。

[区块浏览器 API](../specs/explorer-api.md) 使用各来源程序的 IDL 解码日志，并返回 `event.program`。
本次部署需要通过浏览器的 IDL 目录提供托管程序的 IDL，才能解码 `taken`。BRC-1 已在链上保留 IDL。
获得上述 CLI 输出无需启动区块浏览器。

Bob 最终持有 725 个单位。报价账户及其持币账户的余额和数据清空后，两个账户都会删除。
持币账户的存储退款及报价账户的剩余余额以追加输出的形式支付给 Alice。

## 下一步

- [构建多签金库](05-multisig-vault.md)
- [标准合约](../specs/standard-contracts.md)
- [区块浏览器 API](../specs/explorer-api.md)
