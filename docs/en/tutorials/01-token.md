# Write a token contract

Create a BRC-1 token, mint 1,000 base units, and transfer 400 to a second holder.
Later tutorials reuse this node, mint and accounts.

## Prerequisites

- [Installation](../developers/installation.md): Reel and bombyxd v0.2.0, Git, Rust and `wasm32v1-none`.
- Bash with curl and jq, and ports 18545 and 18575 free. Tutorial 3 also needs Node.js 20.19 or later and npm.
- Run all five tutorials in order in one shell.

## 1. Build the token project

Copy the [token project](code/01-token/Cargo.toml). Its [contract](code/01-token/src/lib.rs) implements BRC-1.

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

[BRC-1](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) is one `#[program]` module. Each `pub fn` is an instruction, numbered in order from 0. Account data is a `#[state]` struct:

```rust
#[state(tag = b'A')]
pub struct TokenAccount {
    pub mint: Id,
    pub owner: Id,
    pub amount: u64,
}
```

| Account | PDA seeds | Data layout |
|---|---|---|
| Mint | `mint`, authority, tag | `M`, authority:32, supply:u64, decimals:u8; 42 bytes |
| Holder | `acct`, mint, holder | `A`, mint:32, holder:32, amount:u64; 73 bytes |
| Allowance | `allow`, holder account, spender | `L`, account:32, owner:32, spender:32, amount:u64; 105 bytes |
| Metadata | `meta`, mint | `D`, mint:32, authority:32, three fixed-capacity strings; 310 bytes |

The token balance is the holder's little-endian `u64` at offset 65. The account's BOMX `balance` only pays its storage deposit.

## 2. Start a node and deploy

Helpers used by all tutorials:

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

`dev:0` deploys and controls the mint; `dev:1`–`dev:3` send 10 BOMX each to Alice, Bob and Carol. Dave starts with zero.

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

`$TP` is the program ID. Run `stop_tutorial` to stop the node.

## 3. Create the mint and holder accounts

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

`4d08` is the mint tag `M` plus decimals `8`. [`init_mint`](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) requires the authority's signature; holder creation does not, so anyone can fund a holder.

```rust
pub fn init_mint(ctx: &Ctx, accounts: &mut InitMint, tag: Bytes<32>, authority: Id, decimals: u8) -> Result {
    require!(decimals <= 18 && authority != NONE, Error::BAD_ARGUMENT);
    ctx.require_signer(&authority)?;
    accounts.mint.init(&[b"mint", &authority, &tag], Mint { authority, supply: 0, decimals })?;
    Ok(())
}
```

## 4. Mint, transfer, and read the balance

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

Alice holds 600 and Bob 400 base units; `u64_at "$MINT" 33` reads the supply. [`transfer`](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) checks its accounts before the handler runs:

```rust
#[derive(Accounts)]
pub struct Transfer {
    #[account(mut, signed_by = owner)]
    pub from: Account<TokenAccount>,
    #[account(mut, constraint = to.mint == from.mint)]
    pub to: Account<TokenAccount>,
}
```

`signed_by = owner` requires `from.owner` to have signed. Changes to `mut` accounts are saved when the handler returns `Ok`.

## 5. Reject a transfer from the wrong signer

Reel rejects failing simulations, so use `bombyxd contract call` with explicit fuel to put Bob's attempt on chain.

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

Exit code 2 is `MISSING_SIGNER`. The fee is spent; balances are unchanged.

## Next steps

- [Sandbox tests](02-testing.md)
- [Generated clients](03-events-and-clients.md)
- [BRC-1 reference](../specs/standard-contracts.md)
