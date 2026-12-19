# 编写代币合约

创建 BRC-1 代币，铸造 1,000 个基本单位，再向第二名持有人转账 400 个单位。
请保持节点和当前终端会话运行，后续教程将沿用相同的铸币账户和其他账户。

## 准备工作

- 按[安装指南](../developers/installation.md)安装 v0.1.1 的 Reel 和 bombyxd，准备好 Git、Rust 和 `wasm32v1-none`。
- 在空目录打开一个新的 Bash 会话，准备好 curl 和 jq，确保节点和钱包使用的本机端口 18545 和 18575 空闲。第 3 篇还需 Node.js 20.19 或更新版本及 npm。
- 五篇教程依次在同一窗口运行。只使用本地测试资金，测试账户的密钥是公开的。

## 1. 构建代币项目

复制完整的[代币项目](../en/tutorials/code/01-token/Cargo.toml)。其中的[合约](../en/tutorials/code/01-token/src/lib.rs)实现了 BRC-1 代币标准。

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

`reel test` 先构建 Wasm，再运行宿主机上的沙箱测试。`reel build` 列出产物和押金。测试顺序可能不同。项目与 `reel init` 一样从 crates.io 引用 0.1.1 版的合约 SDK。

铸造和转账都会修改两个账户的记录，因此两个账户都声明为可写。

[BRC-1 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs)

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

以上节选到事件声明前为止。继续使用刚才复制的完整项目。
宏负责检查声明的账户和参数编码。处理函数检查归属、存储的 ID 和操作权限。

| 账户 | PDA 种子 | 数据布局 |
|---|---|---|
| 铸币账户 | `mint`、权限人、标签 | `M`、权限人:32、供应量:u64、小数位数:u8，共 42 字节 |
| 持币账户 | `acct`、铸币账户、持有人 | `A`、铸币账户:32、持有人:32、数量:u64，共 73 字节 |
| 授权额度 | `allow`、持币账户、获授权人 | `L`、账户:32、所有者:32、获授权人:32、数量:u64，共 105 字节 |
| 元数据 | `meta`、铸币账户 | `D`、铸币账户:32、权限人:32、三个固定容量的字符串，共 310 字节 |

代币余额存放在持币记录偏移 65 处，以小端 `u64` 编码。
账户的 BOMX `balance` 用于存储押金，与代币数量分别记账。
每个 ID 长 32 字节，正好等于一个种子的长度上限。

## 2. 启动节点并部署

请一次复制下面的函数。后续教程会用它们检查回执、派生地址和读取二进制字段。`raw_call` 专用于需要在链上观察失败结果的调用。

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

`dev:0` 是部署者和铸币权限人，也在第 3 篇给钱包转账。`dev:1`、`dev:2`、`dev:3` 分别给 Alice、Bob、Carol 的临时密钥转入 10 BOMX。这样 Reel 和 bombyxd 都能用同一身份签名。Dave 的余额从零开始。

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

`$TP` 是本次部署的程序 ID。Reel 把 IDL 登记在程序元数据中。节点和 RPC 凭证都放在 `$D` 内。若提前结束，用 `stop_tutorial` 停止本次会话的服务。

## 3. 创建铸币账户和持币账户

根据已部署的程序和合约使用的相同种子派生各个 PDA。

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

`4d08` 由铸币标签 `M` 和小数位数 `8` 组成。
`--deposit mint:min:42` 存入铸币账户的存储押金，`account:min:73` 则为 `init_account` 声明的第二个账户提供押金。
创建持币账户时供应量不变，因此铸币账户只读。

创建处理函数在认领 PDA 前会检查铸币权限人的签名。

[BRC-1 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs)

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

宏已经解码标签，处理函数会将该标签与签名的权限人绑定。
创建持币账户无需持有人签名，因此其他人也可以代付存储押金。

## 4. 铸造、转账和查询余额

先把新代币铸造到 Alice 的持币账户，再由 Alice 授权向 Bob 转账。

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

`reel --json show` 的 `data_hex` 字段是序列化后的持币记录。
`amt` 读取第 65–72 字节，`u64_at "$MINT" 33` 读取供应量。
两人的余额分别为 600 和 400 个基本单位。小数位数只影响显示，整数数量保持不变。

转账处理函数会验证来源记录中保存的持有人。

[BRC-1 源码](https://github.com/BombyxNetwork/bombyx/blob/v0.1.1/chain/contracts/standards/brc1/src/lib.rs)

```rust
fn transfer(ctx: &Ctx, from: Acc, to: Acc, amount: u64) -> Result {
    let src = load_acct(ctx, from)?;
    ctx.require_signer(&src.read_id(A_OWNER))?;
    move_tokens(ctx, src, to, amount)
}
```

随后在同一铸币账户下的两条记录间转移代币，并发出 `transfer` 事件。
事件记录两个持币账户的 ID 和转账数量，不含所有者的钱包地址。

## 5. 拒绝签名人错误的转账

Reel 会在提交前拒绝模拟失败的调用。这里用 `bombyxd contract call` 指定燃料预算，让 Bob 的错误签名产生一笔可查回执的链上交易。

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

退出码 2 表示 `MISSING_SIGNER`，Alice 的持币账户需要 Alice 签名。
调用失败仍会扣除交易手续费，两人的代币余额保持在 600 和 400。

BRC-1 还声明了错误码 `RENOUNCED`（100）、`ALLOWANCE_CHANGED`（101）和 `NOT_EMPTY`（102）。
下一节会在沙箱和当前节点中分别触发授权额度错误。
其他操作包括销毁代币、使用授权额度、设置元数据、更换权限人和关闭空持币账户。

## 下一步

- [沙箱测试](02-testing.md)
- [生成客户端](03-events-and-clients.md)
- [BRC-1 参考](../specs/standard-contracts.md)
