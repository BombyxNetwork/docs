# Call another program

Exchange 300 token base units for 0.5 BOMX through an escrow contract that calls BRC-1.
First submit a failing creation to observe rollback, then create and settle the offer.

## Prerequisites

- Complete [the preceding tutorials](03-events-and-clients.md) in the same Bash session.
- Keep Alice's 600 units, Bob's 425 units, and the token program `$TP`.

## 1. Build and deploy the escrow contract

Copy the [escrow project](code/04-cross-program-calls/Cargo.toml): its [contract](code/04-cross-program-calls/src/lib.rs) is the standard escrow swap.
Stay in the same shell so that the token program and holder IDs are still available.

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

`reel test` builds the Wasm and checks that the maker must sign. Export its IDL for the low-level call below.
`reel deploy --no-idl` skips on-chain IDL registration. Reel can still use the IDL in the local Wasm.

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

[Source on GitHub](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/escrow/src/lib.rs)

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

Before that transfer, escrow has already created the offer and called BRC-1 to create its holder.
Code 5 is `INSUFFICIENT`. Both newly created accounts disappear, Alice keeps 600 units, and the deposit is refunded.
`reel call` always simulates first. Here `raw_call` runs `bombyxd contract call` with a 10,000,000 fuel limit to submit the failing transaction and obtain a receipt.
The failed transaction still pays its fee.

A CPI failure aborts the whole call; this VM does not provide a catch-and-continue branch.
State and withdrawals roll back. Diagnostic logs recorded before a failure remain in the report.

## 3. Create a funded offer

Create the same offer again with a quantity Alice can supply.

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

Alice's balance falls to 300 and the escrow holder receives 300.
The offer retains 587,000 atom for its own storage; 473,000 atom funds the holder's storage.
The holder's authority field equals `$OFFER`, which has no private key.

## 4. Sign as the offer PDA and settle

Use the saved maker and tag to prove the offer's PDA when escrow releases tokens.

[Source on GitHub](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/escrow/src/lib.rs)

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

The receipt includes three logs: BRC-1 `transfer`, BRC-1 `close`, then escrow `taken`.
The `log_programs` assertion checks their sources in that order.
`reel logs` decodes the top-level `taken` event. The first two entries in `$D/take.json` contain raw `data_hex` and label `$TP` as their source in `program`.

The [explorer API](../specs/explorer-api.md) decodes each log using its source program's IDL and includes `event.program`.
For this deployment, provide the escrow IDL through the explorer's IDL directory to decode `taken`; BRC-1 retained its IDL on chain.
The CLI output above does not require starting an explorer.

Bob ends with 725 units. Both the offer and its holder are deleted after their balances and data are cleared.
The holder's storage refund and the offer's remaining balance go to Alice as appended outputs.

## Next steps

- [Build a multisig vault](05-multisig-vault.md)
- [Standard contracts](../specs/standard-contracts.md)
- [Explorer API](../specs/explorer-api.md)
