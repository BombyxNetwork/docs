# A multisig vault

Create a two-of-three vault, deposit 5 BOMX, and propose a 2 BOMX withdrawal.
Collect a second approval in a separate transaction, then execute the stored proposal.

## Prerequisites

- Complete [the earlier tutorials](04-cross-program-calls.md) in the same Bash session.
- Keep the funded Alice, Bob, and Carol keys and Dave's receiving address.

## 1. Build the proposal-based vault

Copy the [multisig project](code/05-multisig-vault/Cargo.toml) to use asynchronous approvals instead of collecting all signatures in one transaction.
Its [contract](code/05-multisig-vault/src/lib.rs) is the standard multisig vault.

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

The host test checks creation, proposal, approval, and execution against the same Wasm.
Keep the IDL locally to encode the early execution attempt and decode its error.
The node calls below exercise real transaction signing and appended payment outputs.

## 2. Choose the members and threshold

Encode three 32-byte member IDs, then pad the fixed 256-byte argument with five zero slots.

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

`560203` is the vault tag `V`, threshold 2, and member count 3.
The first member is the creator and must sign creation.
The vault PDA uses `msig`, the creator ID, and `ops`; the storage deposit is 540,000 atom for 140 bytes.

| Vault field | Byte offset | Purpose |
|---|---|---|
| Tag | 0 | Identifies a vault record |
| Threshold | 1 | Number of approvals needed |
| Member count | 2 | Number of active member slots |
| Next sequence | 3 | Distinguishes proposal PDAs |
| Tag field | 11 | Length plus 32-byte capacity |
| Members | 44 | Ordered 32-byte IDs |

The members are ordered because approvals use one bit per member index.
The contract rejects duplicate members and nonzero padding after the active members.

## 3. Deposit BOMX

Fund the existing vault through the `deposit` instruction, leaving its storage deposit intact.

```bash
reel --key "$D/carol" call "$MP" deposit --account "vault=$VAULT" --deposit vault:500000000 >/dev/null
check 'funded vault' "$(balance_of "$VAULT")" $((VMIN + 500000000))
```

```text
  ok  funded vault = 500540000
```

The account balance becomes 500,540,000 atom: 5 BOMX plus storage.
The `deposit` handler validates the vault; the transaction's deposit field performs the balance increase before execution.

## 4. Create a withdrawal proposal

Use sequence zero for the first proposal and select action zero for a native BOMX withdrawal.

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

For this action, `program` and `from` are zero IDs; `to` is Dave's wallet address.
`expiry` is a ledger height. The supplied 100000 is the tutorial's explicit deadline, not a default.
The proposal occupies 187 bytes and requires 587,000 atom of storage funding.

The proposal creation path consumes the vault sequence before writing the proposal.

[Source on GitHub](https://github.com/BombyxNetwork/bombyx/blob/v0.1.0/chain/contracts/standards/multisig/src/lib.rs)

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

The transaction is atomic, so a failure after the sequence write does not consume a sequence number.
The proposer automatically contributes the first approval.
For Alice at member index zero, the stored bitmap is `01`, and the vault's next sequence becomes 1.

## 5. Reject execution below threshold

Attempt execution with only Alice's approval and inspect the custom error.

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

Code 103 is `BELOW_THRESHOLD`.
The proposal remains available and the vault balance stays at 500,540,000 atom.
As in the escrow example, `raw_call` uses `bombyxd contract call` with an explicit fuel budget. A normal `reel call` would stop at simulation.

The execution handler checks the deadline and approval count before withdrawing.

[Source on GitHub](https://github.com/BombyxNetwork/bombyx/blob/v0.1.0/chain/contracts/standards/multisig/src/lib.rs)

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

This excerpt stops at the token-action branch; use the complete source file for a compilable contract.
The native withdrawal creates an appended payment output rather than editing Dave's contract account.

## 6. Approve, execute, and inspect the payment

Have Bob record the second approval, then let Carol submit execution.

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

The bitmap changes to `03`, meaning member bits zero and one are set.
The final receipt pays Dave 200,000,000 atom and refunds the proposal's 587,000 atom to Alice.
The vault keeps 300,540,000 atom, including its storage deposit, and the proposal is deleted.

Approval needs a read-only vault and a writable proposal; execution needs both writable to spend and close them.
Once approvals satisfy the stored threshold, the execution handler does not require another member vote from the submitting payer.

Stop the local node and wallet service. The projects and receipts remain in `$D`.

```bash
stop_tutorial
```

## Next steps

- [Standard contract reference](../specs/standard-contracts.md)
- [Cross-program calls](04-cross-program-calls.md)
- [Sandbox tests](02-testing.md)
