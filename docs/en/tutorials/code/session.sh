set -euo pipefail
ROOT="$PWD"
BIN="$ROOT/chain/target/release/bombyxd"
D="$(mktemp -d)"
P=$((20700 + RANDOM % 400))
R=127.0.0.1:$((P+11))
CK="$D/n.cookie"
RA=(--rpc "$R" --rpc-cookie "$CK")
PIDS=()
cleanup() {
  for pid in ${PIDS[@]+"${PIDS[@]}"}; do kill "$pid" 2>/dev/null || true; done
  for pid in ${PIDS[@]+"${PIDS[@]}"}; do wait "$pid" 2>/dev/null || true; done
  echo "logs kept in $D"
}
trap cleanup EXIT
rpc() { "$BIN" rpc "${RA[@]}" "$@"; }
check() { if [ "$2" = "$3" ]; then echo "  ok  $1 = $2"; else echo "FAIL $1: got $2, want $3"; exit 1; fi; }
wait_for() {
  local what=$1 secs=$2; shift 2
  for _ in $(seq $((secs * 4))); do "$@" && return 0; sleep 0.25; done
  echo "TIMEOUT: $what"; exit 1
}
mempool_empty() { [ "$(rpc getmempool)" = '[]' ]; }
settle() { sleep 0.3; wait_for 'mempool drained' 60 mempool_empty; }
stage() {
  cp -R "$ROOT/docs/en/tutorials/code/$1/." "$D/$2/"
  python3 - "$D/$2/Cargo.toml" "$ROOT" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
s = p.read_text().replace('../../../../../chain/', sys.argv[2] + '/chain/')
p.write_text(s)
PY
}
pda() { "$BIN" contract pda --program "$1" "${@:2}"; }
enc() { local n=$1 i=$2; shift 2; "$BIN" contract encode --idl "$D/$n.idl.json" --instruction "$i" "${@/#/--arg=}"; }
call() {
  local p=$1 k=$2 tx; shift 2
  tx=$("$BIN" contract call "${RA[@]}" --program "$p" --key "$D/$k" "$@" | awk '/^txid/{print $2}')
  [ -n "$tx" ] || return 1
  settle
  echo "$tx"
}
show() { "$BIN" contract show "${RA[@]}" --id "$1"; }
u64_at() { show "$1" | awk '/^data /{print $2}' | python3 -c "import sys;d=bytes.fromhex(sys.stdin.read().strip());print(int.from_bytes(d[$2:$2+8],'little'))"; }
hex_at() { show "$1" | awk '/^data /{print $2}' | python3 -c "import sys;d=bytes.fromhex(sys.stdin.read().strip());print(d[$2:$2+$3].hex())"; }
amt() { u64_at "$1" 65; }
balance_of() { show "$1" | awk '/^balance/{print $2}'; }
exists() { show "$1" 2>/dev/null | grep -c '^owner' || true; }
min_bal() { echo $(((400 + $1) * 1000)); }
idhex() { enc token init_account "owner=$1" | sed 's/^hex:01//'; }
acct() { pda "$TP" --seed text:acct --seed "id:$MINT" --seed "id:$1"; }
receipt() {
  rpc gettx "[\"$1\"]" > "$D/tx.json"
  rpc getreceipts "[\"$(jq -r .block "$D/tx.json")\"]" | jq --argjson i "$(jq .index "$D/tx.json")" '.[] | select(.tx == $i)'
}
logs() { "$BIN" contract logs "${RA[@]}" --txid "$1" --idl "$D/$2.idl.json"; }
