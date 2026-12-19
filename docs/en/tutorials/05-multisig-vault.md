# A multisig vault

Create a two-of-three vault, deposit 5 BOMX, then propose, approve and execute a 2 BOMX withdrawal.

## Prerequisites

- Complete [the earlier tutorials](04-cross-program-calls.md) in the same Bash session.
- Keep the funded Alice, Bob, and Carol keys and Dave's receiving address.

## 1. Build the proposal-based vault

Copy the [multisig project](code/05-multisig-vault/Cargo.toml); its [contract](code/05-multisig-vault/src/lib.rs) is the standard multisig vault, where members approve in separate transactions.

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

## 2. Choose the members and threshold

`members` is a fixed 256-byte argument: three 32-byte IDs plus five zero slots. The creator is the first member and must sign.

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

`560203` is tag `V`, threshold 2 and member count 3. A member's index is its bit in the approval bitmap.

| Vault field | Byte offset | Purpose |
|---|---|---|
| Tag | 0 | Identifies a vault record |
| Threshold | 1 | Number of approvals needed |
| Member count | 2 | Number of active member slots |
| Next sequence | 3 | Distinguishes proposal PDAs |
| Tag field | 11 | Length plus 32-byte capacity |
| Members | 44 | Ordered 32-byte IDs |

## 3. Deposit BOMX

```bash
reel --key "$D/carol" call "$MP" deposit --account "vault=$VAULT" --deposit vault:500000000 >/dev/null
check 'funded vault' "$(balance_of "$VAULT")" $((VMIN + 500000000))
```

```text
  ok  funded vault = 500540000
```

## 4. Create a withdrawal proposal

Action 0 withdraws native BOMX to `to`; `expiry` is a ledger height.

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

[Proposal creation](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/multisig/src/lib.rs) advances the vault sequence and records the proposer's approval, so the bitmap starts at `01`.

```rust
let seq = vault.seq;
vault.seq = seq.checked_add(1).ok_or(Error::OVERFLOW)?;
let vid = vault.id();
let data = Proposal { vault: vid, seq, proposer, expiry, bits: bit, action, program, from, to, amount };
proposal.init(&[b"prop", &vid, &seq.to_le_bytes()], data)?;
```

## 5. Reject execution below threshold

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

[`execute`](https://github.com/BombyxNetwork/bombyx/blob/v0.3.0/chain/contracts/standards/multisig/src/lib.rs) checks the deadline and approval count before paying out.

```rust
pub fn execute(ctx: &Ctx, accounts: &mut Execute) -> Result {
    let Execute { vault, proposal } = accounts;
    require!(ctx.height() <= proposal.expiry, Error::BAD_TIMING);
    require!(count(proposal.bits, vault.n) >= vault.threshold, MultisigError::BelowThreshold);
    if proposal.action == ACT_WITHDRAW {
        vault.acc().withdraw(&proposal.to, proposal.amount)?;
```

## 6. Approve, execute, and inspect the payment

Bob approves, then any payer, here Carol, can execute.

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

Dave receives 2 BOMX as an appended output, the proposal closes and its deposit returns to Alice.

```bash
stop_tutorial
```

## Next steps

- [Standard contract reference](../specs/standard-contracts.md)
- [Cross-program calls](04-cross-program-calls.md)
- [Sandbox tests](02-testing.md)
