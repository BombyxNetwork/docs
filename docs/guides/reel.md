# Reel 合约开发工具

Reel 用于构建 Rust 合约、运行沙箱测试和管理部署。本文介绍命令、网络配置和部署脚本格式。

## 安装

按[安装指南](../developers/installation.md)准备工具链，选择与 Reel 版本匹配的 SDK。使用本地源码时，在运行 `reel init` 时用 `--sdk-path` 指向源码的 `chain` 目录。

## 五分钟上手

跟着[合约快速上手](contract-quickstart.md)创建计数器、运行两项测试并读取 `bumped` 事件。如何编写断言和检查被拒绝的调用，见[测试指南](../developers/testing.md)。

## 项目配置

Reel 从当前目录向上查找 `reel.toml`。项目中的相对路径以该文件所在目录为准。命令行参数优先于项目设置，项目设置优先于内置默认值。用 `--network` 选择网络配置，`--rpc` 覆盖节点地址，`--key` 覆盖付款密钥。

```toml
[project]
name = "counter"
default_network = "local"

[networks.local]
rpc = "http://127.0.0.1:18545"
chain = "devnet"
key = "dev:0"

[networks.devnet]
rpc = "https://rpc.devnet.bombyx.network"
chain = "devnet-pouw"
key = "wallet.json:0"
explorer = "https://explorer.devnet.bombyx.network"

[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]
```

- 必填的 `project.name` 指定默认 Wasm 产物，默认网络为 `local`。上面两个网络都有内置默认值。自定义网络需要填写 `rpc`、`chain` 和 `key`。可选的 `explorer` 用于输出交易链接。
- `chain` 决定签名域。Reel 本地链使用 `devnet`，公网 devnet 使用 `devnet-pouw`。Reel 在提交前核对节点的链 ID。覆盖 URL 不会切换签名域。
- 本地客户端按端口在当前用户的缓存目录里查找节点 cookie。两个终端应使用相同的缓存环境。`dev:0` 到 `dev:9` 仅用于回环 RPC 且要求 `chain = "devnet"`。自己的密钥可填写文件路径或带索引的钱包路径。在终端输入密码，或使用 `BOMBYX_WALLET_PASSWORD_FILE`。不要把密码、私钥或助记词写进 TOML。
- 账户别名通过程序和有序种子数组定义程序派生地址（PDA）。种子支持 `text:`、`short:`、`hex:`、`u8:`、`u16:`、`u32:`、`u64:`、`id:`。`id:$signer` 使用付款地址，`id:$mint` 可引用本地别名或前面已部署的程序。数组 `["text:acct", "id:$mint", "id:$signer"]` 保留每段种子的边界。种子来自本地配置，IDL 不包含这些信息。

## 部署脚本

生成的 `deploy.toml` 指定待部署的程序，初始化计数器并将计数值增加五。

```toml
[[step]]
id = "counter"
deploy = "counter"

[[step]]
id = "counter-init"
call = "counter"
instruction = "init"
args = { owner = "$signer" }
deposit = "counter:min:56"

[[step]]
id = "counter-bump"
call = "counter"
instruction = "bump"
args = { by = 5 }
```

执行 `reel run --dry-run --file deploy.toml` 时，Reel 读取付款地址、构建项目并校验计划，不发送交易。使用加密钱包时可能需要输入密码。依赖前面部署步骤的调用会标记为尚未模拟。运行脚本和检查结果的步骤见[部署指南](../developers/deployment.md)。

每个 `[[step]]` 必须有唯一的 `id`。部署步骤指定不带扩展名的 Wasm 产物名，其步骤 ID 是后续调用使用的程序名。调用步骤指定前面部署的**步骤 ID** 和指令 `instruction`。`args` 中的具名参数可以是字符串或非负整数，超过 TOML 有符号整数范围的数值应加引号。可选的 `accounts` 表把 IDL 账户名映射到别名或 ID。例如 `accounts = { to = "recipient" }` 把收款账户绑定到 `to`，读写权限取自 IDL。省略的账户必须有同名别名。用 `deposit` 指定一个收取押金的账户。Reel 在首次提交前校验引用和 IDL 输入，再根据前面步骤产生的实际状态模拟每次新调用。

## 部署到公网 devnet

用 `--network devnet` 选择公网配置。提交交易前，请按[公网部署步骤](../developers/deployment.md#部署到公网-devnet)核对付款地址和余额。

## 中断后恢复

重试前查看 `.reel/<network>/state.json` 中的步骤状态。重复执行已确认的 `reel send` 可能导致重复付款。重试、等待最终确认和重置记录的步骤见[中断后恢复](../developers/deployment.md#中断后恢复)。

## 命令速查

使用 `--json` 时，标准输出只有一个 JSON 对象，进度写入标准错误。读取结果前先检查退出码。

| 命令 | 用途 |
|---|---|
| `init <dir>` | 创建计数器项目，拒绝覆盖已有目录。 |
| `build`、`test [-- …]` | 检查 Wasm 大小和押金，或先构建再把额外参数传给 Cargo 测试。 |
| `node`、`accounts` | 可用 `--port` 和 `--data` 启动本地链，或列出公开测试账户。 |
| `deploy [contract]` | 构建、部署并登记 IDL。加 `--no-idl` 跳过登记。 |
| `call <program> <instruction> [name=value …]` | 模拟、提交并解码回执。支持多次指定 `--cosigner`，也支持 `--fuel`、`--fuel-price` 和 `--fee`。 |
| `simulate <program> <instruction> [name=value …]` | 预演调用。用 `--signer` 指定地址时无需读取付款密钥。 |
| `show <id-or-name>`、`logs <txid>` | 查看账户或解码回执事件与错误。 |
| `gen --lang ts\|py --out <file>` | 从构建产物或 `--idl` 指定的文件生成客户端。 |
| `run [--file <path>] [--dry-run]` | 执行或预览有序部署脚本。 |
| `balance [address]`、`send <address> <amount>` | 查询可用余额，或用最多八位小数的 BOMX 金额转账。 |

程序可用部署名或 64 位十六进制 ID 指定。Reel 依次查找 `--idl` 指定文件、匹配的本地产物和链上登记的 [IDL](../specs/contract-idl.md)。可多次使用 `--account 名称=别名或ID` 覆盖账户。用 `--deposit 名称:原子单位数` 指定正整数押金，或用 `--deposit 名称:min:字节数` 指定存储所需的最低押金。手续费和显式押金均以原子单位计，1 BOMX 等于 100,000,000 个原子单位。
