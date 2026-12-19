# 编写代币合约

创建 BRC-1 代币，铸造 1,000 个基本单位，再向第二名持有人转账 400 个。
后续教程沿用此节点、铸币账户和其他账户。

## 准备工作

- [安装指南](../developers/installation.md)：v0.2.0 的 Reel 和 bombyxd、Git、Rust 及 `wasm32v1-none`。
- Bash、curl 和 jq，本机端口 18545 和 18575 空闲。第 3 篇还需 Node.js 20.19 或更新版本及 npm。
- 五篇教程在同一终端依次运行。

## 1. 构建代币项目

复制[代币项目](../en/tutorials/code/01-token/Cargo.toml)，其中的[合约](../en/tutorials/code/01-token/src/lib.rs)实现了 BRC-1。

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

[BRC-1](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) 是一个 `#[program]` 模块。每个 `pub fn` 是一条指令，按顺序从 0 编号。账户数据是一个 `#[state]` 结构体：

```rust
#[state(tag = b'A')]
pub struct TokenAccount {
    pub mint: Id,
    pub owner: Id,
    pub amount: u64,
}
```

| 账户 | PDA 种子 | 数据布局 |
|---|---|---|
| 铸币账户 | `mint`、权限人、标签 | `M`、权限人:32、供应量:u64、小数位数:u8，共 42 字节 |
| 持币账户 | `acct`、铸币账户、持有人 | `A`、铸币账户:32、持有人:32、数量:u64，共 73 字节 |
| 授权额度 | `allow`、持币账户、获授权人 | `L`、账户:32、所有者:32、获授权人:32、数量:u64，共 105 字节 |
| 元数据 | `meta`、铸币账户 | `D`、铸币账户:32、权限人:32、三个固定容量的字符串，共 310 字节 |

代币余额是持币记录偏移 65 处的小端 `u64`。账户的 BOMX `balance` 仅用于存储押金。

## 2. 启动节点并部署

所有教程共用的辅助函数：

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

`dev:0` 负责部署并持有铸币权限；`dev:1`–`dev:3` 分别给 Alice、Bob、Carol 转入 10 BOMX。Dave 余额为零。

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

`$TP` 是程序 ID。用 `stop_tutorial` 停止节点。

## 3. 创建铸币账户和持币账户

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

`4d08` 由铸币标签 `M` 和小数位数 `8` 组成。[`init_mint`](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) 要求权限人签名；创建持币账户无需签名，任何人都可代付押金。

```rust
pub fn init_mint(ctx: &Ctx, accounts: &mut InitMint, tag: Bytes<32>, authority: Id, decimals: u8) -> Result {
    require!(decimals <= 18 && authority != NONE, Error::BAD_ARGUMENT);
    ctx.require_signer(&authority)?;
    accounts.mint.init(&[b"mint", &authority, &tag], Mint { authority, supply: 0, decimals })?;
    Ok(())
}
```

## 4. 铸造、转账和查询余额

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

Alice 持有 600、Bob 持有 400 个基本单位；`u64_at "$MINT" 33` 读取供应量。[`transfer`](https://github.com/BombyxNetwork/bombyx/blob/v0.2.0/chain/contracts/standards/brc1/src/lib.rs) 在处理函数运行前检查其账户：

```rust
#[derive(Accounts)]
pub struct Transfer {
    #[account(mut, signed_by = owner)]
    pub from: Account<TokenAccount>,
    #[account(mut, constraint = to.mint == from.mint)]
    pub to: Account<TokenAccount>,
}
```

`signed_by = owner` 要求 `from.owner` 已签名。处理函数返回 `Ok` 时，`mut` 账户的修改会被保存。

## 5. 拒绝签名人错误的转账

Reel 会拒绝模拟失败的调用，因此用 `bombyxd contract call` 指定燃料，让 Bob 的尝试上链。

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

退出码 2 即 `MISSING_SIGNER`。手续费照扣，余额不变。

## 下一步

- [沙箱测试](02-testing.md)
- [生成客户端](03-events-and-clients.md)
- [BRC-1 参考](../specs/standard-contracts.md)
