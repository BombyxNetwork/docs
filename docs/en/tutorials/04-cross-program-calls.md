# Call another program

Exchange 300 token base units for 0.5 BOMX through an escrow contract that calls BRC-1.
First submit a failing creation to observe rollback, then create and settle the offer.

## Prerequisites

- Complete [the preceding tutorials](03-events-and-clients.md) in the same Bash session.
- Keep Alice's 600 units, Bob's 425 units, and the token program `$TP`.

## 1. Build and deploy the escrow contract

Copy the [escrow project](code/04-cross-program-calls/Cargo.toml): its [contract](code/04-cross-program-calls/src/lib.rs) is the standard escrow swap.
Comments are removed and `no_std` is conditional for host tests.

```bash
mkdir -p "$D/escrow"
stage 04-cross-program-calls escrow
"$BIN" contract test --dir "$D/escrow" -- -- --nocapture 2>&1 | tee "$D/escrow-test.log"
"$BIN" contract build --dir "$D/escrow"
EW="$D/escrow/target/wasm32v1-none/release/tutorial_escrow.wasm"
"$BIN" contract idl --wasm "$EW" > "$D/escrow.idl.json"
"$BIN" contract deploy "${RA[@]}" --key "$D/auth" --wasm "$EW" | tee "$D/deploy-escrow"
EP=$(awk '/^program/{print $2}' "$D/deploy-escrow")
settle
```

```text
test create_requires_maker_and_refunds_deposit ... ok

test result: ok. 1 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.13s
…
idl stripped 1613 bytes (--keep-idl to deploy it)
txid fe8e8dd5cdec0459f37dd50e82ad775d8f82aaee242aee37c91072c95abc84c315a2297d3494022b5594803e08bdc8d7
program e4690ef62ede066e8a7b81a2f40adb41f0972bb7c353499d9791abe3c67622fc
fee 649570
```

`contract test` checks the copied project before deployment.
The escrow's Wasm omits its IDL on chain by default; the exported local JSON still decodes its top-level events in `contract logs`.

## 2. Derive accounts and test rollback

Derive the offer under the escrow program and the token holder under BRC-1.

```bash
ZERO=$(printf '0%.0s' {1..64})
OFFER=$(pda "$EP" --seed text:offer --seed "id:$ALICE" --seed text:x)
HOLDER=$(acct "$OFFER")
OFFER_MIN=$(min_bal 187)
HOLDER_MIN=$(min_bal 73)
```

The offer's owner program is `$EP`, and its data uses 187 bytes.
The holder's owner program is `$TP`, but its stored token authority is the offer PDA.
Only BRC-1 can write the holder's data. Escrow must call BRC-1 to move those tokens.
The two storage deposits total 1,060,000 atom.

Read the CPI forwarding helper to see which permissions the callee receives.

Source: `chain/contracts/standards/escrow/src/lib.rs`.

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

`from` and `to` must already be available and writable in the parent call.
The CPI cannot introduce an undeclared account or turn a read-only account into a writable one.
During creation, the empty PDA signer list leaves the transaction signers available to BRC-1.
Alice signs the top-level escrow call, and BRC-1 checks her signature against the source holder.

Ask escrow to move 601 units even though Alice holds 600; the inner BRC-1 transfer will reject it.

```bash
TX_CPI_BAD=$(call "$EP" alice --fuel 10000000 \
  --account "$OFFER:w" --account "$TP" --account "$MINT" --account "$HOLDER:w" --account "$HA:w" \
  --ix "$(enc escrow create tag=text:x "maker=$ALICE" give_amount=601 want_kind=0 "want_mint=$ZERO" want_amount=50000000 expiry=0)" \
  --deposit 0:$((OFFER_MIN + HOLDER_MIN)))
logs "$TX_CPI_BAD" escrow | tee "$D/cpi-failed-logs"
check 'CPI failure ok' "$(receipt "$TX_CPI_BAD" | jq -r .ok)" false
check 'CPI failure code' "$(receipt "$TX_CPI_BAD" | jq -r .exit_code)" 5
check 'CPI rollback offer/holder' "$(exists "$OFFER")/$(exists "$HOLDER")" 0/0
check 'CPI rollback alice' "$(amt "$HA")" 600
check 'CPI deposit refund' "$(receipt "$TX_CPI_BAD" | jq -r '.appended[0].amount')" $((OFFER_MIN + HOLDER_MIN))
```

```text
block 95fbb0163116c3f555af1546b11698ed7c3fbeeda1db8743598915929012ea98bc9e25fd13bb94e9038aad31e1fc04a6 height 1026
tx 8 ok 0 fuel 1069356 appended 1 logs 0
  error exit code 5
  out 0.01060000 BOMX dbx1q3vc3wk2ze3t5n3ewh54kr4f8a3ahakn4t8kpu4qhdyxz7509pnhqtpng59
  ok  CPI failure ok = false
  ok  CPI failure code = 5
  ok  CPI rollback offer/holder = 0/0
  ok  CPI rollback alice = 600
  ok  CPI deposit refund = 1060000
```

Before that transfer, escrow has already created the offer and called BRC-1 to create its holder.
Code 5 is `INSUFFICIENT`. Both newly created accounts disappear, Alice keeps 600 units, and the deposit is refunded.
The 10,000,000 fuel limit permits submitting this failing path without the CLI's automatic simulation blocking it.
The failed transaction still pays its fee.

A CPI failure aborts the whole call; this VM does not provide a catch-and-continue branch.
State and withdrawals roll back. Diagnostic logs recorded before a failure remain in the report.

## 3. Create a funded offer

Create the same offer again with a quantity Alice can supply.

```bash
TX_OFFER=$(call "$EP" alice --fuel 10000000 \
  --account "$OFFER:w" --account "$TP" --account "$MINT" --account "$HOLDER:w" --account "$HA:w" \
  --ix "$(enc escrow create tag=text:x "maker=$ALICE" give_amount=300 want_kind=0 "want_mint=$ZERO" want_amount=50000000 expiry=0)" \
  --deposit 0:$((OFFER_MIN + HOLDER_MIN)))
check 'escrow alice/holder' "$(amt "$HA")/$(amt "$HOLDER")" 300/300
check 'holder authority is offer' "$(hex_at "$HOLDER" 33 32)" "$OFFER"
```

```text
  ok  escrow alice/holder = 300/300
  ok  holder authority is offer = 78937c2ca945cc64b32fb233274b980d1798357ac6f599d8ac42427626d802e2
```

Alice's balance falls to 300 and the escrow holder receives 300.
The offer retains 587,000 atom for its own storage; 473,000 atom funds the holder's storage.
The holder's authority field equals `$OFFER`, which has no private key.

## 4. Sign as the offer PDA and settle

Use the saved maker and tag to prove the offer's PDA when escrow releases tokens.

Source: `chain/contracts/standards/escrow/src/lib.rs`.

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

This excerpt is from `settle`, which reads `maker` and `tag` from the offer record.
Passing `&[seeds]` adds the escrow program's proved offer PDA to the callee's signer set.
BRC-1 therefore accepts the holder's authority without an offer private key.
The settlement uses the holder's entire token balance, then closes it and refunds its storage to the maker.

Pay the requested BOMX into the offer and receive tokens in Bob's holder.

```bash
TX_TAKE=$(call "$EP" bob --fuel 10000000 --account "$OFFER:w" --account "$TP" --account "$HOLDER:w" --account "$HB:w" \
  --ix "$(enc escrow take)" --deposit 0:50000000)
logs "$TX_TAKE" escrow | tee "$D/take-logs"
check 'take success' "$(receipt "$TX_TAKE" | jq -r .ok)" true
check 'escrow alice/bob' "$(amt "$HA")/$(amt "$HB")" 300/725
check 'offer/holder closed' "$(exists "$OFFER")/$(exists "$HOLDER")" 0/0
check 'CPI log programs' "$(receipt "$TX_TAKE" | jq -c .log_programs)" "[\"$TP\",\"$TP\",\"$EP\"]"
check 'CLI CPI source labels' "$(grep -c "from $TP" "$D/take-logs")" 2
check 'take event' "$(awk '/^  event/{print $2, $5}' "$D/take-logs")" 'taken amount=300'
```

```text
block 87ce8efdaf62e86b11bfa463b2ddb87044a3bb77322365ce6892b33fce53138909b1644dbcdbe11ed23f7c20580102bf height 1028
tx 8 ok 1 fuel 1431841 appended 2 logs 3
  out 0.00473000 BOMX dbx1q3vc3wk2ze3t5n3ewh54kr4f8a3ahakn4t8kpu4qhdyxz7509pnhqtpng59
  out 0.50587000 BOMX dbx1q3vc3wk2ze3t5n3ewh54kr4f8a3ahakn4t8kpu4qhdyxz7509pnhqtpng59
  log hex:4556547472616e7366657266e63bd439bcee0cfc78250d282415d9c837c41bd24310c0b0c2241aa4af8923767e0eeb47d2e9549c40ac8e5eb269d88d43fe03900513313af5515f768d58072c01000000000000 from 912c83334b8fa818ab89ee11e710f0a1f52eaacf040adacc463fc281d4341774
  log hex:455654636c6f736500000066e63bd439bcee0cfc78250d282415d9c837c41bd24310c0b0c2241aa4af8923 from 912c83334b8fa818ab89ee11e710f0a1f52eaacf040adacc463fc281d4341774
  event taken offer=78937c2ca945cc64b32fb233274b980d1798357ac6f599d8ac42427626d802e2 taker_dst=767e0eeb47d2e9549c40ac8e5eb269d88d43fe03900513313af5515f768d5807 amount=300
  ok  take success = true
  ok  escrow alice/bob = 300/725
  ok  offer/holder closed = 0/0
  ok  CPI log programs = ["912c83334b8fa818ab89ee11e710f0a1f52eaacf040adacc463fc281d4341774","912c83334b8fa818ab89ee11e710f0a1f52eaacf040adacc463fc281d4341774","e4690ef62ede066e8a7b81a2f40adb41f0972bb7c353499d9791abe3c67622fc"]
  ok  CLI CPI source labels = 2
  ok  take event = taken amount=300
```

The receipt includes three logs: BRC-1 `transfer`, BRC-1 `close`, then escrow `taken`.
The `log_programs` assertion checks their sources in that order.
`contract logs --idl` decodes only the top-level program with the supplied IDL; its two CPI lines end with `from $TP`.

The [explorer API](../specs/explorer-api.md) decodes each log using its source program's IDL and includes `event.program`.
For this deployment, provide the escrow IDL through the explorer's IDL directory to decode `taken`; BRC-1 retained its IDL on chain.
The CLI output above does not require starting an explorer.

Bob ends with 725 units. Both the offer and its holder are deleted after their balances and data are cleared.
The holder's storage refund and the offer's remaining balance go to Alice as appended outputs.

## Next steps

- [Build a multisig vault](05-multisig-vault.md)
- [Standard contracts](../specs/standard-contracts.md)
- [Explorer API](../specs/explorer-api.md)
