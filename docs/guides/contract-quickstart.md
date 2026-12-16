# 合约快速上手

用 Rust 编写智能合约，测试它，将其部署到本地网络，并调用它。

Bombyx 合约编译为 WebAssembly。与 Solana 程序类似，合约本身不保存数据：它读写调用方传入的账户。

## 环境准备

按照[快速上手](quickstart.md)构建 `bombyxd`，然后添加 WebAssembly 编译目标：

```bash
rustup target add wasm32v1-none
```

## 创建项目

```bash
bombyxd contract new counter
```

该命令会创建一个计数器合约：

| 文件 | 内容 |
|---|---|
| `src/lib.rs` | 合约本身：`init` 指令为某个所有者创建计数器，`bump` 指令为其累加并发出 `bumped` 事件 |
| `tests/sandbox.rs` | 在本地沙箱中运行合约的测试 |
| `Cargo.toml` | 项目设置，已针对较小的代码体积进行优化 |

该项目依赖你的 Bombyx 检出目录中的 SDK。如果你把 `bombyxd` 移到了别处，请传入 `--chain-dir <path to bombyx>/chain`。

## 测试

```bash
bombyxd contract test --dir counter
```

该命令会构建合约，检查链是否会接受它，并运行 `cargo test`。沙箱运行与节点相同的执行代码，但没有手续费和签名，因此测试速度很快。

测试示例如下：

```rust
use bombyx_contract_test::*;

let mut sb = Sandbox::new();
let program = sb.deploy(&wasm!()).unwrap();
let rep = sb.call(&call(program, vec![w(counter)], Ix::op(1).u64(5).0, None), &[user(1)]);
assert!(rep.ok(), "{:?}", rep.failure);
```

| 辅助函数 | 作用 |
|---|---|
| `Sandbox::new()`、`deploy`、`call`、`account` | 在内存中部署、调用和查看账户 |
| `wasm!()` | 构建当前项目并返回其代码 |
| `call(program, accounts, data, deposit)` | 描述一次调用 |
| `w(id)`、`r(id)` | 以可写或只读方式传入账户 |
| `Ix::op(n).u64(…).id(…)` | 编码指令数据 |
| `user(i)` | 一个测试签名者 |
| `pda_of(program, seeds)` | 程序派生账户的地址 |
| `events(&report, "name")` | 以某个名称发出的事件 |
| `min_balance(len)` | `len` 字节的账户所需的押金 |

[教程](../tutorials/index.md)深入介绍了 SDK 和测试。

## 启动本地网络

合约示例使用端口 `18912`，可以与公共开发网节点同时运行。

```bash
bombyxd keygen --out miner
bombyxd keygen --out alice
bombyxd wallet vote-key --random --out vote.json
bombyxd --data dev.redb mine --key miner --blocks 1000 --vote-keystore vote.json
bombyxd --data dev.redb run --json-rpc 127.0.0.1:18912 \
  --vote-keystore vote.json --mine-key miner --mine-interval-ms 200
```

`wallet vote-key` 会让你为投票密钥设置密码，后两条命令会要求输入该密码。挖矿奖励在挣得后第 500 个挖矿区块才能花费，所以先在启动节点前离线挖出前 1,000 个区块。

在第二个终端中，给 alice 转一些 BOMX：

```bash
RPC=(--rpc 127.0.0.1:18912 --rpc-cookie dev.cookie)
bombyxd node-send "${RPC[@]}" --key miner --to "$(bombyxd address --key alice)" --amount 10
```

## 部署

```bash
bombyxd contract build --dir counter
DEPLOY=$(bombyxd contract deploy "${RPC[@]}" --key alice --wasm counter/target/wasm32v1-none/release/counter.wasm)
printf '%s\n' "$DEPLOY"
PROG=$(printf '%s\n' "$DEPLOY" | awk '/^program /{print $2}')
```

```
idl stripped 501 bytes (--keep-idl to deploy it)
txid ac3d9c74ba88a348e6ee5d8a8e9ebd7b20ff43c0c3f407845091fb2153869eb1362bad32b090616ee34fe42a56ba1319
program bae1527a2efae8ef54eb62d2faa3c3c4fc0b073ee9629e500d7fb71a7eea1585
fee 407330
```

命令将本次部署的程序 ID 保存到 `PROG`。等待部署交易入块后再继续。部署时会移除内嵌的 IDL 以节省手续费。将它发布到链上，钱包和浏览器就能解码你的合约：

```bash
bombyxd contract idl-set "${RPC[@]}" --key alice --program $PROG \
  --idl counter/target/wasm32v1-none/release/counter.wasm
```

和部署后一样，等 `idl-set` 交易入块后再调用合约。将 `<txid>` 换成 `idl-set` 返回的交易 ID，查询 `txstatus`，看到 `"status":"confirmed"` 后再继续。否则 alice 可能还不能花费找零。

```bash
bombyxd rpc "${RPC[@]}" txstatus '["<txid>"]'
```

只有部署者可以发布 IDL。再次运行可替换 IDL；使用 `bombyxd contract authority` 可将此权利转给其他地址或放弃。

## 调用

合约通过内嵌在代码中的 IDL 描述其指令。将其提取出来以编码调用：

```bash
bombyxd contract idl --wasm counter/target/wasm32v1-none/release/counter.wasm > counter.idl.json
```

计数器存放在一个由程序和所有者地址派生的账户中。计算它的地址并编码 `init`：

```bash
ALICE=$(bombyxd address --key alice)
COUNTER=$(bombyxd contract pda --program $PROG --seed text:counter --seed id:$ALICE)
INIT=$(bombyxd contract encode --idl counter.idl.json --instruction init --arg owner=$ALICE)
```

先试运行这次调用，而不实际发送：

```bash
bombyxd contract simulate "${RPC[@]}" --program $PROG --account $COUNTER:w --ix $INIT \
  --deposit 0:min:56 --signer $ALICE
```

然后发送：

```bash
bombyxd contract call "${RPC[@]}" --key alice --program $PROG --account $COUNTER:w --ix $INIT --deposit 0:min:56
```

- `--account <ID>:w` 传入一个账户；`:w` 表示可写。账户按传入顺序编号。
- `--deposit 0:min:56` 为 0 号账户支付 56 字节的存储押金。每个新账户都需要押金，在创建它的交易中支付。
- `call` 会先进行模拟以设定燃料上限，并且不会发送注定失败的调用。

## 查看日志

```bash
BUMP=$(bombyxd contract encode --idl counter.idl.json --instruction bump --arg by=5)
TX=$(bombyxd contract call "${RPC[@]}" --key alice --program $PROG --account $COUNTER:w --ix $BUMP | awk '/^txid/{print $2}')
bombyxd contract logs "${RPC[@]}" --txid $TX --idl counter.idl.json
```

```
block 9f8708caa074fd4df23fda1f3154fdacf53bfcc01543038414c347575255d4d1eed5d143e3cf51ff5eb1e13071f937f2 height 1421
tx 1 ok 1 fuel 333551 appended 0 logs 1
  event bumped counter=838f7efcd6a540c92e46634bc03e3db66b0e6d3d532f48976b7316ba587b8eb1 value=5
```

失败的调用仍会被打包进区块：它支付手续费，但不做任何更改。借助 IDL，日志会按名称显示错误：

```
block bdca9cba9b54e328ddcf48ba0189d51b1fe92bb1cb6701e3ecb60bd0970702929c1b1d9bfa6345be282ef947f3cb926b height 1429
tx 1 ok 0 fuel 210396 appended 0 logs 0
  error exit code 100 (NOT_OWNER)
```

使用 `bombyxd contract show "${RPC[@]}" --id $COUNTER` 查看账户。

<a id="generate-client-code"></a>
## 生成客户端代码

```bash
bombyxd contract gen --idl counter.idl.json --lang ts --out counter.ts
```

使用 `--lang py` 生成 Python 代码。生成的文件负责编码指令、解码事件和错误。使用 [SDK](sdk.md) 或 `bombyxd contract call` 发送调用。

## 下一步

- [教程](../tutorials/index.md)：代币、测试、事件、跨程序调用和多签金库
- [合约 IDL 参考](../specs/contract-idl.md)
- [标准合约](../specs/standard-contracts.md)：代币、多签金库和托管
