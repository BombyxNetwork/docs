# Write a token contract

Create a BRC-1 token, mint 1,000 base units, and transfer 400 to a second holder.
Keep the node and shell open for the later tutorials; they use the same mint and accounts.

## Prerequisites

- Complete the [contract quickstart prerequisites](../guides/contract-quickstart.md).
- Use Bash from the repository root, with `python3` and `jq` available.
- Keep the repository checkout in place: the projects use its Rust SDK and sandbox framework.

## 1. Replace the counter template

Create the CLI template, then replace it with the complete [token project](code/01-token/Cargo.toml).
Its [contract](code/01-token/src/lib.rs) is the standard BRC-1 token.

```bash
source docs/en/tutorials/code/session.sh
```
```bash
(cd "$ROOT/chain" && cargo build --release -p bombyxd)
"$BIN" contract new "$D/token" --chain-dir "$ROOT/chain"
stage 01-token token
"$BIN" contract test --dir "$D/token" -- -- --nocapture 2>&1 | tee "$D/token-test.log"
"$BIN" contract build --dir "$D/token"
TW="$D/token/target/wasm32v1-none/release/tutorial_token.wasm"
"$BIN" contract idl --wasm "$TW" > "$D/token.idl.json"
```

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
test mint_transfer_events_and_fuel ... ok
test stale_allowance_returns_one_hundred_one ... ok
test failed_transfer_from_rolls_back_the_allowance_write ... ok

test result: ok. 4 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.21s
```

The shared [session helper](code/session.sh) creates `$D`, selects local ports, and defines the helpers used below.
`stage` copies the project and rewrites its repository-relative dependency paths for the temporary directory.
`contract test` builds and validates Wasm before running host tests.
The first `--` belongs to the CLI; the second passes `--nocapture` through Cargo to the test runner.

Read the declarations before choosing which accounts to pass to a call.
Both minting and transfers change two account records, so both declared accounts are writable.

Source: `chain/contracts/standards/brc1/src/lib.rs`.

```rust
instructions! {
    instructions {
        0 => init_mint(mint: mut; tag: bytes(32), authority: id, decimals: u8);
        1 => init_account(mint, account: mut; owner: id);
        2 => mint_to(mint: mut, to: mut; amount: u64);
        3 => transfer(from: mut, to: mut; amount: u64);
        4 => burn(mint: mut, from: mut; amount: u64);
        5 => set_mint_authority(mint: mut; new_authority: id);
        6 => init_metadata(mint, meta: mut; name: bytes(32), symbol: bytes(10), uri: bytes(200));
        7 => update_metadata(meta: mut; name: bytes(32), symbol: bytes(10), uri: bytes(200));
        8 => set_metadata_authority(meta: mut; new_authority: id);
        9 => approve(account, allowance: mut; spender: id, expected: u64, amount: u64);
        10 => revoke(allowance: mut; refund_to: id);
        11 => transfer_from(allowance: mut, from: mut, to: mut; amount: u64);
        12 => burn_from(allowance: mut, mint: mut, from: mut; amount: u64);
        13 => close_account(account: mut; refund_to: id);
    }
```

The excerpt stops before the events block; use the complete linked source as the project file.
The macro checks declared accounts and argument encoding. Handlers check ownership, stored IDs, and authority.

| Account | PDA seeds | Data layout |
|---|---|---|
| Mint | `mint`, authority, tag | `M`, authority:32, supply:u64, decimals:u8; 42 bytes |
| Holder | `acct`, mint, holder | `A`, mint:32, holder:32, amount:u64; 73 bytes |
| Allowance | `allow`, holder account, spender | `L`, account:32, owner:32, spender:32, amount:u64; 105 bytes |
| Metadata | `meta`, mint | `D`, mint:32, authority:32, three fixed-capacity strings; 310 bytes |

The token balance is the holder record's little-endian `u64` at offset 65.
The account's BOMX `balance` pays its storage deposit; it is separate from the token quantity.
Each ID is 32 bytes, the maximum seed length, so it fits in one seed.

## 2. Start a node and deploy

Create a vote key for the node, mine the first 1,000 blocks offline so the miner has settled rewards to spend, then start the node and fund the four signers used by this series.

```bash
for k in miner auth alice bob carol dave; do "$BIN" keygen --out "$D/$k" >/dev/null; done
AUTH=$("$BIN" address --key "$D/auth")
ALICE=$("$BIN" address --key "$D/alice")
BOB=$("$BIN" address --key "$D/bob")
CAROL=$("$BIN" address --key "$D/carol")
DAVE=$("$BIN" address --key "$D/dave")
printf 'tutorial-vote-password\n' > "$D/vote.pw"
BOMBYX_WALLET_NEW_PASSWORD=tutorial-vote-password \
  "$BIN" wallet vote-key --random --out "$D/vote.json" --kdf-mem-mib 64 >/dev/null
VOTE=(--vote-keystore "$D/vote.json" --vote-password-file "$D/vote.pw")
"$BIN" --data "$D/n.redb" mine --key "$D/miner" --blocks 1000 "${VOTE[@]}" >/dev/null
"$BIN" --data "$D/n.redb" run --max-outbound 0 --listen 127.0.0.1:$((P+1)) --json-rpc "$R" \
  "${VOTE[@]}" --mine-key "$D/miner" --mine-interval-ms 200 2>"$D/n.log" &
PIDS+=("$!")
wait_for 'node up' 30 rpc getinfo
for who in "$AUTH" "$ALICE" "$BOB" "$CAROL"; do
  "$BIN" node-send "${RA[@]}" --key "$D/miner" --to "$who" --amount 10 >/dev/null
  settle
done
"$BIN" contract deploy "${RA[@]}" --key "$D/auth" --wasm "$TW" --keep-idl | tee "$D/deploy-token"
TP=$(awk '/^program/{print $2}' "$D/deploy-token")
settle
```

```text
txid 0bdd7c53ebdb0ecc1d08847536861d0c9fce03e1ed24fa546dd508cb03a9f37d47a985db34bf1a70e8fe21138ece8b06
program 912c83334b8fa818ab89ee11e710f0a1f52eaacf040adacc463fc281d4341774
fee 880330
```

`program` identifies this deployment. Save it in `$TP`; deploying identical code again produces a different ID.
`--keep-idl` retains the IDL in the deployed Wasm so consumers can read it from chain state.
`settle` waits for the transaction pool to drain before a dependent command runs.

## 3. Create the mint and holder accounts

Derive each PDA from the deployed program and the same seeds used by the contract.

```bash
MINT=$(pda "$TP" --seed text:mint --seed "id:$AUTH" --seed text:SILK)
HA=$(acct "$ALICE")
HB=$(acct "$BOB")
TX_INIT=$(call "$TP" auth --account "$MINT:w" \
  --ix "$(enc token init_mint tag=text:SILK "authority=$AUTH" decimals=8)" --deposit 0:min:42)
check 'mint tag/decimals' "$(hex_at "$MINT" 0 1)$(hex_at "$MINT" 41 1)" 4d08
for pair in "$ALICE:$HA" "$BOB:$HB"; do
  call "$TP" alice --account "$MINT" --account "${pair#*:}:w" \
    --ix "$(enc token init_account "owner=${pair%%:*}")" --deposit 1:min:73 >/dev/null
done
```

```text
  ok  mint tag/decimals = 4d08
```

`4d08` combines the mint tag `M` and decimals `8`.
`--deposit 0:min:42` funds the mint's storage; `1:min:73` funds the second declared account in `init_account`.
The mint is read-only when creating a holder because its supply does not change.

The creation handler requires the mint authority's signature before claiming its PDA.

Source: `chain/contracts/standards/brc1/src/lib.rs`.

```rust
fn init_mint(ctx: &Ctx, mint: Acc, tag: &[u8], authority: Id, decimals: u8) -> Result {
    require!(decimals <= 18 && authority != NONE, Error::BAD_ARGUMENT);
    ctx.require_signer(&authority)?;
    mint.create_pda(&[b"mint", &authority, tag], MINT_LEN)?;
    mint.write_u8(0, b'M');
    mint.write(M_AUTH, &authority);
    mint.write_u8(M_DECIMALS, decimals);
    Ok(())
}
```

The macro has already decoded the tag. The handler binds that tag to the signing authority.
Holder creation does not require the holder to sign, which lets another payer fund a holder's storage.

## 4. Mint, transfer, and read the balance

Mint into Alice's holder, then have Alice authorize the transfer to Bob.

```bash
TX_MINT=$(call "$TP" auth --account "$MINT:w" --account "$HA:w" --ix "$(enc token mint_to amount=1000)")
TX_XFER=$(call "$TP" alice --account "$HA:w" --account "$HB:w" --ix "$(enc token transfer amount=400)")
"$BIN" contract show "${RA[@]}" --id "$HA" | tee "$D/alice-show"
check 'alice/bob/supply' "$(amt "$HA")/$(amt "$HB")/$(u64_at "$MINT" 33)" 600/400/1000
"$BIN" contract logs "${RA[@]}" --txid "$TX_XFER" --idl "$D/token.idl.json" | tee "$D/transfer-logs"
check 'transfer event' "$(awk '/^  event/{print $2, $5}' "$D/transfer-logs")" 'transfer amount=400'
```

```text
id         76687b3cdc284e5cda922569cd4effb0c064e929cdc17cff9ec61d5423bad98d
owner      912c83334b8fa818ab89ee11e710f0a1f52eaacf040adacc463fc281d4341774
balance    473000
executable 0
data_len   73
data       41cd4439e285e3ae302e4626028443f1a85dafa314d64d4ff969c8b05553a795f28b31175942cc5749c72ebd2b61d527ec7b7eda7559ec1e5417690c2f51e50cee5802000000000000
  ok  alice/bob/supply = 600/400/1000
block 4863c0f96eae3d53383ab8da594369b18961df2203b9ec07df5d24f1b7537565b5d59df6a0c0816c1465707589227e29 height 1010
tx 8 ok 1 fuel 802358 appended 0 logs 1
  event transfer from=76687b3cdc284e5cda922569cd4effb0c064e929cdc17cff9ec61d5423bad98d to=767e0eeb47d2e9549c40ac8e5eb269d88d43fe03900513313af5515f768d5807 amount=400
  ok  transfer event = transfer amount=400
```

The `data` field in `contract show` is the serialized holder record.
`amt` reads bytes 65–72; `u64_at "$MINT" 33` reads the supply.
The resulting balances are 600 and 400 base units. Decimals affect display, not these integer quantities.

The transfer handler verifies the holder stored in the source record.

Source: `chain/contracts/standards/brc1/src/lib.rs`.

```rust
fn transfer(ctx: &Ctx, from: Acc, to: Acc, amount: u64) -> Result {
    let src = load_acct(ctx, from)?;
    ctx.require_signer(&src.read_id(A_OWNER))?;
    move_tokens(ctx, src, to, amount)
}
```

It then moves tokens between records of the same mint and emits `transfer`.
The event contains the two holder account IDs and the amount, rather than their owners' wallet addresses.

## 5. Reject a transfer from the wrong signer

Submit Bob's attempt with an explicit fuel budget so the CLI sends the failing call instead of stopping at simulation.

```bash
TX_BAD=$(call "$TP" bob --account "$HA:w" --account "$HB:w" --ix "$(enc token transfer amount=1)" --fuel 1000000)
logs "$TX_BAD" token | tee "$D/not-owner-logs"
check 'non-owner code' "$(receipt "$TX_BAD" | jq -r .exit_code)" 2
check 'non-owner rollback' "$(amt "$HA")/$(amt "$HB")" 600/400
```

```text
block 9c1dcb623c159ef2ab79e6a317cc566c00595231ac9fa06771ae4853b617016153d86ebb2625abae4f5123058ff81b57 height 1011
tx 8 ok 0 fuel 554078 appended 0 logs 0
  error exit code 2
  ok  non-owner code = 2
  ok  non-owner rollback = 600/400
```

Exit code 2 is `MISSING_SIGNER`; Alice's holder requires Alice's signature.
The failed call consumes its transaction fee, while holder balances remain 600 and 400.

BRC-1 also declares `RENOUNCED` as 100, `ALLOWANCE_CHANGED` as 101, and `NOT_EMPTY` as 102.
The next tutorial exercises the allowance error both in the sandbox and on this node.
Other declared operations cover burns, allowance spending, metadata, authority changes, and closing empty holders.

## Next steps

- [Sandbox tests](02-testing.md)
- [Generated clients](03-events-and-clients.md)
- [BRC-1 reference](../specs/standard-contracts.md)
