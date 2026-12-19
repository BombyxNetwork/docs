# Write a token contract

Create a BRC-1 token, mint 1,000 base units, and transfer 400 to a second holder.
Keep the node and shell open for the later tutorials; they use the same mint and accounts.

## Prerequisites

- Follow [Installation](../developers/installation.md) for Reel and bombyxd v0.1.1, Git, Rust and `wasm32v1-none`.
- Start a fresh Bash session in an empty directory with curl and jq installed. Leave ports 18545 and 18575 free for the node and wallet. Tutorial 3 also needs Node.js 20.19 or later and npm.
- Run all five tutorials in order in this shell. Use local test funds only. Reel's test keys are public.

## 1. Build the token project

Copy the complete [token project](code/01-token/Cargo.toml). Its [contract](code/01-token/src/lib.rs) implements the BRC-1 token standard.

```bash
D=$(mktemp -d "${TMPDIR:-/tmp}/bombyx.XXXXXXXX")
git clone --depth 1 https://github.com/BombyxNetwork/docs "$D/docs"
cp -R "$D/docs/docs/en/tutorials/code/01-token" "$D/token"
cd "$D/token"
reel test
reel build
TW="$D/token/target/wasm32v1-none/release/tutorial_token.wasm"
bombyxd contract idl --wasm "$TW" > "$D/token.idl.json"
```

```text
test wrong_holder_returns_two_without_changing_accounts ... ok
test mint_transfer_events_and_fuel ... ok
test stale_allowance_returns_one_hundred_one ... ok
test failed_transfer_from_rolls_back_the_allowance_write ... ok
```

`reel test` builds the Wasm before running host sandbox tests. `reel build` lists the artifact and deposit. Test order can vary. Like a `reel init` project, it uses version 0.1.1 of the contract SDK from crates.io.

Minting and transfers each modify two records, so both accounts are writable.

[BRC-1 source](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs)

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

The excerpt stops before the events block. Keep using the full project you copied above.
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

Copy these functions once. Later tutorials use them to check receipts, derive addresses and read binary fields. Reserve `raw_call` for failures you want to observe on chain.

```bash
check() {
  if [ "$2" != "$3" ]; then echo "$1: got $2, expected $3" >&2; return 1; fi
  echo "  ok  $1 = $2"
}
wait_for() {
  local label=$1 end=$((SECONDS + $2))
  shift 2
  until "$@"; do
    if (( SECONDS >= end )); then echo "Timeout: $label" >&2; return 1; fi
    sleep 0.25
  done
}
stop_tutorial() {
  kill "${PIDS[@]}" 2>/dev/null || true
  wait "${PIDS[@]}" 2>/dev/null || true
  PIDS=()
  unset TUTORIAL_PASSWORD TUTORIAL_WALLET_TOKEN
}
rpc() { bombyxd rpc "${RA[@]}" "$@"; }
pda() { local program=$1; shift; bombyxd contract pda --program "$program" "$@"; }
acct() { pda "$TP" --seed text:acct --seed "id:$MINT" --seed "id:$1"; }
enc() {
  local name=$1 instruction=$2
  shift 2
  bombyxd contract encode --idl "$D/$name.idl.json" --instruction "$instruction" "${@/#/--arg=}"
}
idhex() { enc token init_account "owner=$1" | sed 's/^hex:01//'; }
included() { rpc txstatus "[\"$1\"]" | jq -e '.block != null' >/dev/null; }
raw_call() {
  local program=$1 key=$2 tx
  shift 2
  tx=$(bombyxd contract call "${RA[@]}" --program "$program" --key "$D/$key" "$@" | awk '/^txid/{print $2}')
  [ -n "$tx" ] && wait_for inclusion 60 included "$tx" && echo "$tx"
}
receipt() {
  local tx
  tx=$(rpc gettx "[\"$1\"]")
  rpc getreceipts "[\"$(jq -r .block <<<"$tx")\"]" | jq --argjson i "$(jq .index <<<"$tx")" '.[] | select(.tx == $i)'
}
hex_at() { reel --json show "$1" | jq -er ".data_hex[$(($2*2)):$((($2+$3)*2))]"; }
u64_at() {
  local hex
  hex=$(hex_at "$1" "$2" 8)
  [ "${#hex}" = 16 ] && printf '%u\n' "0x$(jq -Rr '[scan("..")] | reverse | join("")' <<<"$hex")"
}
amt() { u64_at "$1" 65; }
balance_of() { reel --json show "$1" | jq -er .balance_atoms; }
exists() { rpc getaccount "[\"$1\"]" | jq 'if . == null then 0 else 1 end'; }
min_bal() { echo $(((400 + $1) * 1000)); }
```

`dev:0` deploys the contract, controls the mint and funds the wallet in tutorial 3. `dev:1`, `dev:2` and `dev:3` send 10 BOMX each to disposable keys for Alice, Bob and Carol respectively. Both Reel and bombyxd can sign with these files. Dave starts with zero.

```bash
export XDG_CACHE_HOME="$D/cache"
P=18545
R=127.0.0.1:$P
CK="$XDG_CACHE_HOME/bombyx/reel/rpc-$P.cookie"
RA=(--rpc "$R" --rpc-cookie "$CK")
reel node --data "$D/node" >"$D/node.log" 2>&1 &
PIDS=("$!")
wait_for 'node cookie' 60 test -s "$CK"
reel --json accounts > "$D/accounts.json"
check 'funded accounts' "$(jq '[.accounts[] | select(.balance_atoms == "10000000000")] | length' "$D/accounts.json")" 10
AUTH=$(jq -er '.accounts[] | select(.key == "dev:0") | .address' "$D/accounts.json")
for key in alice bob carol dave; do bombyxd keygen --out "$D/$key" >/dev/null; done
ALICE=$(bombyxd address --key "$D/alice")
BOB=$(bombyxd address --key "$D/bob")
CAROL=$(bombyxd address --key "$D/carol")
DAVE=$(bombyxd address --key "$D/dave")
reel --key dev:1 send "$ALICE" 10 >/dev/null
reel --key dev:2 send "$BOB" 10 >/dev/null
reel --key dev:3 send "$CAROL" 10 >/dev/null
TP=$(reel --json deploy | jq -er .program)
printf 'program %s\n' "$TP"
```

```text
  ok  funded accounts = 10
program …
```

`$TP` is the deployed program ID. Reel registers the IDL in program metadata. The node data and RPC cookie stay under `$D`. Run `stop_tutorial` if you finish early.

## 3. Create the mint and holder accounts

Derive each PDA from the deployed program and the same seeds used by the contract.

```bash
MINT=$(pda "$TP" --seed text:mint --seed "id:$AUTH" --seed text:SILK)
HA=$(acct "$ALICE")
HB=$(acct "$BOB")
reel call "$TP" init_mint tag=text:SILK "authority=$AUTH" decimals=8 \
  --account "mint=$MINT" --deposit mint:min:42 >/dev/null
check 'mint tag/decimals' "$(hex_at "$MINT" 0 1)$(hex_at "$MINT" 41 1)" 4d08
for pair in "$ALICE:$HA" "$BOB:$HB"; do
  reel --key "$D/alice" call "$TP" init_account "owner=${pair%%:*}" \
    --account "mint=$MINT" --account "account=${pair#*:}" --deposit account:min:73 >/dev/null
done
```

```text
  ok  mint tag/decimals = 4d08
```

`4d08` combines the mint tag `M` and decimals `8`.
`--deposit mint:min:42` funds the mint's storage; `account:min:73` funds the second declared account in `init_account`.
The mint is read-only when creating a holder because its supply does not change.

The creation handler requires the mint authority's signature before claiming its PDA.

[BRC-1 source](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs)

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
reel call "$TP" mint_to amount=1000 --account "mint=$MINT" --account "to=$HA" >/dev/null
TX_XFER=$(reel --json --key "$D/alice" call "$TP" transfer amount=400 \
  --account "from=$HA" --account "to=$HB" | jq -er .txid)
reel --json show "$HA" | jq -c '{balance_atoms,data_len}'
check 'alice/bob/supply' "$(amt "$HA")/$(amt "$HB")/$(u64_at "$MINT" 33)" 600/400/1000
reel --json logs "$TX_XFER" | jq -r '.receipt.logs[0] | "\(.event) amount=\(.fields.amount)"'
```

```text
{"balance_atoms":"473000","data_len":73}
  ok  alice/bob/supply = 600/400/1000
transfer amount=400
```

The `data_hex` field in `reel --json show` is the serialized holder record.
`amt` reads bytes 65–72; `u64_at "$MINT" 33` reads the supply.
The resulting balances are 600 and 400 base units. Decimals affect display, not these integer quantities.

The transfer handler verifies the holder stored in the source record.

[BRC-1 source](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs)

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

Reel rejects failed simulations before submission. Use `bombyxd contract call` with an explicit fuel budget to record Bob’s unauthorized attempt on the local chain.

```bash
TX_BAD=$(raw_call "$TP" bob --account "$HA:w" --account "$HB:w" \
  --ix "$(enc token transfer amount=1)" --fuel 1000000)
check 'non-owner code' "$(receipt "$TX_BAD" | jq -r .exit_code)" 2
check 'non-owner rollback' "$(amt "$HA")/$(amt "$HB")" 600/400
```

```text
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
