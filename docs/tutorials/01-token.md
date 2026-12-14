# 编写代币合约

创建 BRC-1 代币，铸造 1,000 个基本单位，再向第二名持有人转账 400 个单位。
请保持节点和当前终端会话运行，后续教程将沿用相同的铸币账户和其他账户。

## 准备工作

- 完成[合约快速入门的准备工作](../guides/contract-quickstart.md)。
- 在仓库根目录使用 Bash，确保已安装 `python3` 和 `jq`。
- 保留本地仓库，示例项目依赖其中的 Rust SDK 和沙箱测试框架。

## 1. 替换计数器模板

用 CLI 创建模板，再用完整的[代币项目](../en/tutorials/code/01-token/Cargo.toml)替换。
其中的[合约](../en/tutorials/code/01-token/src/lib.rs)实现了 BRC-1 代币标准。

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

共用的[会话脚本](../en/tutorials/code/session.sh)会创建 `$D`、选择本地端口并定义下文所用的辅助函数。
`stage` 复制项目并调整仓库相对依赖路径，以便在临时目录中使用。
`contract test` 在运行宿主机测试前会先构建并验证 Wasm。
第一个 `--` 由 CLI 处理，第二个让 Cargo 把 `--nocapture` 传给测试程序。

调用前先根据声明确定需要传入的账户。
铸造和转账都会修改两个账户的记录，因此两个账户都声明为可写。

源码位于 `chain/contracts/standards/brc1/src/lib.rs`。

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

下方节选到事件声明前为止，项目文件请使用链接中的完整源码。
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

为节点创建投票密钥，先离线挖出前 1,000 个区块，使矿工有已结算的奖励可以花费，然后启动节点，并给本系列用到的四名签名者转入资金。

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

`program` 是本次部署的标识，请保存到 `$TP`。再次部署相同代码也会产生不同的 ID。
`--keep-idl` 在已部署的 Wasm 中保留 IDL，供客户端从链上状态读取。
`settle` 会等待交易池清空，再运行依赖前一笔交易的命令。

## 3. 创建铸币账户和持币账户

根据已部署的程序和合约使用的相同种子派生各个 PDA。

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

`4d08` 由铸币标签 `M` 和小数位数 `8` 组成。
`--deposit 0:min:42` 存入铸币账户的存储押金，`1:min:73` 则为 `init_account` 声明的第二个账户提供押金。
创建持币账户时供应量不变，因此铸币账户只读。

创建处理函数在认领 PDA 前会检查铸币权限人的签名。

源码位于 `chain/contracts/standards/brc1/src/lib.rs`。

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

`contract show` 的 `data` 字段是序列化后的持币记录。
`amt` 读取第 65–72 字节，`u64_at "$MINT" 33` 读取供应量。
两人的余额分别为 600 和 400 个基本单位。小数位数只影响显示，整数数量保持不变。

转账处理函数会验证来源记录中保存的持有人。

源码位于 `chain/contracts/standards/brc1/src/lib.rs`。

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

让 Bob 尝试转账并显式指定燃料预算，这样 CLI 在模拟失败后仍会提交调用。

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

退出码 2 表示 `MISSING_SIGNER`，Alice 的持币账户需要 Alice 签名。
调用失败仍会扣除交易手续费，两人的代币余额保持在 600 和 400。

BRC-1 还声明了错误码 `RENOUNCED`（100）、`ALLOWANCE_CHANGED`（101）和 `NOT_EMPTY`（102）。
下一节会在沙箱和当前节点中分别触发授权额度错误。
其他操作包括销毁代币、使用授权额度、设置元数据、更换权限人和关闭空持币账户。

## 下一步

- [沙箱测试](02-testing.md)
- [生成客户端](03-events-and-clients.md)
- [BRC-1 参考](../specs/standard-contracts.md)
