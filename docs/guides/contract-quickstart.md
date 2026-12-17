# 合约快速上手

用 [Reel](reel.md) 构建一个 Rust 计数器，运行沙箱测试，再部署到本地链。调用两次后，你会看到 `bumped` 事件，计数值为 `5`。

## 环境准备

按[安装指南](../developers/installation.md)安装 Reel、Git、Rust 和 WebAssembly 编译目标。创建项目前，先检查 Reel 版本。

```bash
reel --version
```

## 创建并测试项目

在还没有 `counter` 子目录的地方打开 Bash，执行以下命令。

```bash
reel init counter
cd counter
reel test
```

首次构建会从 Git 拉取与 Reel 版本对应标签的 SDK。如果本地源码还没有对应的标签，创建项目时可用 `--sdk-path` 指向源码中的 `chain` 目录。将生成的 `Cargo.lock` 提交到项目仓库，不要提交 `.reel/`、`target/` 或钱包文件。

| 文件 | 作用 |
|---|---|
| `src/lib.rs` | `init` 为所有者创建计数器。`bump` 检查所有者签名，再累加数值并发出事件。 |
| `tests/sandbox.rs` | 一项测试验证初始化和累加，另一项验证只有所有者能累加。 |
| `reel.toml` | 配置本地 RPC 地址、签名者和派生计数器账户的种子。 |
| `deploy.toml` | 示例部署脚本。 |

Reel 会将合约编译成 WebAssembly，检查部署限制，然后在内存中运行测试。等两项沙箱测试都通过后再启动节点。

## 启动本地网络

在第二个终端运行以下命令，并保持节点运行。

```bash
reel node
```

等到终端显示账户地址表。首次启动会预挖 1,000 个块，给十个公开测试账户分配余额。后续启动会复用缓存的快照。Reel 自动读取 `http://127.0.0.1:18545` 使用的鉴权 cookie。

## 部署

回到第一个终端，在 `counter/` 目录运行以下命令。

```bash
reel accounts
reel deploy
```

每个新测试账户有 100 BOMX，分成十笔可花费的输出。只在本地链上使用这些公开的测试密钥。Reel 用 `dev:0` 部署程序并登记[接口定义（IDL）](../specs/contract-idl.md)，分别打印两笔交易的 ID，并将程序 ID 记入 `.reel/local/`，之后就可以按名称调用程序。

## 调用计数器

```bash
reel call counter init owner='$signer' --deposit counter:min:56
reel call counter bump by=5
```

保留 `$signer` 两侧的单引号，让 Reel 把它替换成签名者地址。第一个 `counter` 是程序名，`--deposit` 中的 `counter` 是可写账户名。账户地址由程序、文本 `counter` 和签名者地址派生。押金按 56 字节计算。模板实际使用 40 字节，其中所有者地址占 32 字节，计数值占 8 字节。

Reel 先模拟调用再发送交易，交易入块后还会检查回执。第二次调用应发出 `bumped` 事件，事件中的计数值为 `5`。

## 查看日志

查询 `reel logs <txid>` 时，在下面的提示处粘贴 **bump** 调用返回的交易 ID。

```bash
read -r -p 'Bump transaction ID: ' TX
reel logs "$TX"
reel show '$counter'
```

确认回执中的 `ok` 为 `true`，并核对解码后的 `bumped` 事件中的账户 ID 是否与 `show` 显示的一致。带单引号的 `'$counter'` 指定的是账户别名。即使合约执行失败，交易仍可能入块并收取手续费。

按 Ctrl-C 停止节点并移除临时链。如果希望重启后保留链状态，首次启动就用 `--data` 选择数据目录。恢复部署或在新链上重新开始的方法见[部署指南](../developers/deployment.md)。

## 生成客户端代码

在 `counter/` 目录生成 TypeScript 或 Python 辅助代码，用于编码指令、解码事件和错误。

```bash
reel gen --lang ts --out counter.ts
reel gen --lang py --out counter.py
```

输出格式与 `bombyxd contract gen` 一致。在应用中发送交易的方法见 [SDK 指南](sdk.md)。

## 部署到公网 devnet

按[公网部署步骤](../developers/deployment.md#部署到公网-devnet)选择 `devnet` 配置，该配置使用 `devnet-pouw` 签名域。在[公共开发网](public-devnet.md)上为[命令行钱包](wallet.md)的 0 号地址转入 BOMX。公网配置默认使用 `wallet.json:0`。公开测试密钥 `dev:0` 至 `dev:9` 仅能用于本机回环 RPC 和 `devnet` 签名域。

## 使用底层 `bombyxd contract` 命令

这组可选示例使用独立项目和[节点快速上手](quickstart.md#运行本地网络)中已有余额的钱包。完成其中第 1 至 6 步，第 6 步将本地 RPC 端口改为 `18912`。保持该节点运行，在新的 Bash 终端进入同一个 `bombyx/chain` 目录，其中应有 `wallet.json` 和 `node.cookie`。

```bash
export PATH="$PWD/target/release:$PATH"
RPC=(--rpc 127.0.0.1:18912 --rpc-cookie node.cookie)
bombyxd contract new raw_counter --chain-dir "$PWD"
bombyxd contract test --dir raw_counter
bombyxd contract build --dir raw_counter
WASM=raw_counter/target/wasm32v1-none/release/raw_counter.wasm
bombyxd contract idl --wasm "$WASM" > raw-counter.idl.json
```

部署 Wasm 模块。命令会打印程序 ID 和交易 ID。后续步骤在同一个 Bash 终端中执行。

```bash
DEPLOY=$(bombyxd contract deploy "${RPC[@]}" --key wallet.json:0 --wasm "$WASM")
printf '%s\n' "$DEPLOY"
PROG=$(printf '%s\n' "$DEPLOY" | awk '/^program /{print $2}')
```

**每次**部署、登记 IDL 或调用后，都在下方提示处粘贴这笔交易的 ID。只重复最后一行，直到状态变为 `confirmed`，再发送下一笔交易。

```bash
read -r -p 'Transaction ID: ' TX
bombyxd rpc "${RPC[@]}" txstatus "[\"$TX\"]"
```

部署默认移除内嵌的 IDL。用部署者的密钥从原始模块登记 IDL。

```bash
bombyxd contract idl-set "${RPC[@]}" --key wallet.json:0 --program "$PROG" --idl "$WASM"
```

派生可写账户，编码并模拟 `init`。`:w` 后缀赋予写权限。押金付给第一个传入的账户，编号为 0。

```bash
ALICE=$(bombyxd address --key wallet.json:0)
COUNTER=$(bombyxd contract pda --program "$PROG" --seed text:counter --seed "id:$ALICE")
INIT=$(bombyxd contract encode --idl raw-counter.idl.json --instruction init --arg "owner=$ALICE")
bombyxd contract simulate "${RPC[@]}" --program "$PROG" --account "$COUNTER:w" \
  --ix "$INIT" --deposit 0:min:56 --signer "$ALICE"
```

如果模拟结果为 `"ok": true`，提交调用并检查确认状态。

```bash
bombyxd contract call "${RPC[@]}" --key wallet.json:0 --program "$PROG" \
  --account "$COUNTER:w" --ix "$INIT" --deposit 0:min:56
```

累加计数值，再用新的交易 ID 执行上面的状态查询。

```bash
BUMP=$(bombyxd contract encode --idl raw-counter.idl.json --instruction bump --arg by=5)
bombyxd contract call "${RPC[@]}" --key wallet.json:0 --program "$PROG" \
  --account "$COUNTER:w" --ix "$BUMP"
```

`TX` 为已确认的 bump 交易 ID 时，检查事件与账户，再生成客户端代码。

```bash
bombyxd contract logs "${RPC[@]}" --txid "$TX" --idl raw-counter.idl.json
bombyxd contract show "${RPC[@]}" --id "$COUNTER"
bombyxd contract gen --idl raw-counter.idl.json --lang ts --out raw-counter.ts
```

## 下一步

- [合约语法](../developers/syntax.md)
- [测试计数器](../developers/testing.md)
- [用生成的客户端解码事件](../developers/idl.md)
- [智能合约教程](../tutorials/index.md)
- [合约 IDL 参考](../specs/contract-idl.md)
- [标准合约](../specs/standard-contracts.md)
