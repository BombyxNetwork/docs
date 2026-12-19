# Call another program

Swap 300 token units for 0.5 BOMX through an escrow contract that calls BRC-1, after first watching a failed call roll back.

## Prerequisites

- Complete [the preceding tutorials](03-events-and-clients.md) in the same Bash session.
- Keep Alice's 600 units, Bob's 425 units, and the token program `$TP`.

## 1. Build and deploy the escrow contract

Copy the [escrow project](code/04-cross-program-calls/Cargo.toml); its [contract](code/04-cross-program-calls/src/lib.rs) is the standard escrow swap.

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

## 2. Derive accounts and test rollback

The offer belongs to `$EP`. Its token holder belongs to BRC-1 with the offer PDA, which has no private key, as authority, so escrow must call BRC-1 to move the tokens.

```bash
ZERO=$(printf '0%.0s' {1..64})
OFFER=$(pda "$EP" --seed text:offer --seed "id:$ALICE" --seed text:x)
HOLDER=$(acct "$OFFER")
OFFER_MIN=$(min_bal 187)
HOLDER_MIN=$(min_bal 73)
```

The [CPI helper](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/escrow/src/lib.rs) can only pass accounts the parent call declared, with no extra write access.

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

Ask escrow to move 601 units while Alice holds 600. `raw_call` submits without simulating, so the failure lands on chain.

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

Code 5 is `INSUFFICIENT`. A failed CPI aborts the whole transaction: the new accounts roll back and the deposit is refunded, but the fee is paid.

## 3. Create a funded offer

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

## 4. Sign as the offer PDA and settle

In [`settle`](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/escrow/src/lib.rs), passing `&[seeds]` signs as the offer PDA, so BRC-1 releases the tokens and closes the holder.

```rust
let seeds: &[&[u8]] = &[b"offer", &offer.maker, &offer.tag];
if amount > 0 {
    brc1_transfer(ctx, token_program, holder, dst, amount, Some(seeds))?;
}
let mut b = Buf::new(BRC1_CLOSE_ACCOUNT);
b.id(&offer.maker);
ctx.invoke(token_program, &[(holder, true)], b.bytes(), &[seeds])?;
```

Bob pays 0.5 BOMX into the offer and receives the tokens.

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

The receipt logs BRC-1 `transfer`, BRC-1 `close`, then escrow `taken`; the [explorer API](../specs/explorer-api.md) decodes each with its source program's IDL. Both accounts close and their remaining balances go to Alice.

## Next steps

- [Build a multisig vault](05-multisig-vault.md)
- [Standard contracts](../specs/standard-contracts.md)
- [Explorer API](../specs/explorer-api.md)
