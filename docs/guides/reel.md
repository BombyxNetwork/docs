# Reel 命令行

Reel 用于构建、测试和部署合约，并运行本地链。加 `--json` 时在标准输出打印一个 JSON 对象。只读查询类命令（`accounts`、`balance`、`show`、`pda`、`idl`、`logs`、`simulate` 及 `gen --idl|--program`）也可在无 `reel.toml` 的任意目录下直接运行。

## 命令

| 命令 | 用途 |
|---|---|
| `init <dir>` | 创建计数器项目（`.` 可在当前空目录初始化）。`--sdk-path` 使用本地 SDK 检出。 |
| `build` | 构建 Wasm 模块，检查大小和押金。 |
| `test [-- …]` | 构建后运行 Cargo 测试，透传后续参数。 |
| `node [--host] [--port] [--data <dir>]` | 启动本地链，附带已注资账户 `dev:0`–`dev:9`。`--host 0.0.0.0` 让回环以外也能访问 RPC，用法见 [Docker](../developers/installation.md#docker)。 |
| `accounts` | 列出测试账户。 |
| `deploy [contract]` | 部署并注册 IDL。`--no-idl` 跳过注册；`--keep-idl` 保留字节码中的 `bombyx.idl` 段；`--salt <hex>` 生成确定性程序 ID；`--fee <atoms>` 指定固定手续费。 |
| `call <program> <ix> [name=value …]` | 模拟、发送并解码回执。`--skip-preflight` 跳过前置模拟（需同时提供 `--gas`）。 |
| `simulate <program> <ix> [name=value …]` | 预览调用并解码事件与账户状态变更。`--signer <address>` 可不打开密钥。 |
| `show <id-or-alias>` | 查看程序、数据账户、别名或地址；有可用 IDL 时自动解码 `#[state]`。 |
| `pda <program> <seed> …` | 离线派生 PDA，支持项目程序名、系统程序名或 64 位十六进制 ID。 |
| `idl <program> [--raw \| --set <file> \| --clear]` | 查看程序 IDL（链上登记/字节码内嵌/本地），或登记/清除链上 IDL。 |
| `status` | 查看 `.reel/<network>/state.json` 中已记录的部署与步骤状态。 |
| `verify [contract] [--program <id-or-name>]` | 比对本地编译的 Wasm 产物与链上可执行字节码是否一致。 |
| `logs <txid> [--idl <file>]` | 解码回执中的事件（含 CPI 事件）和错误。 |
| `gen --lang ts\|py --out <file>` | 由构建产物、`--contract <name>`、`--idl <file>` 或链上 `--program <id>` 生成客户端。 |
| `run [--file <path>] [--dry-run]` | 运行[部署脚本](../developers/deployment.md)。 |
| `balance [address]` | 显示可用 BOMX。地址可以写 `dev:N`。 |
| `send <address> <amount>` | 发送 BOMX（最多 8 位小数）。地址可以写 `dev:N`。 |

## 全局选项

| 选项 | 作用 |
|---|---|
| `--network <name>` | 使用 `reel.toml` 中的网络（内置默认支持 `local`、`devnet` 与 `testnet`）。 |
| `--rpc <url>` | 覆盖网络端点。 |
| `--chain <name>` | 覆盖签名域（`devnet`、`devnet-pouw` 或 `testnet`）。 |
| `--key <key>` | 覆盖付款方。 |
| `--json` | 标准输出打印 JSON，进度写到标准错误。 |
| `--final` | 等待最终确认（可放在交易类子命令前或后）。 |
| `--restart <step>` | 为已记录的步骤签一笔新交易，见[重试](../developers/deployment.md#中断后重试)。 |
| `--reset` | 清除该网络在 `.reel/` 中的记录，不发送任何交易。 |

## 调用选项

| 选项 | 作用 |
|---|---|
| `--account name=alias_or_id` | 绑定 IDL 账户，可重复。 |
| `--deposit name:atoms` | 向账户存入押金。 |
| `--deposit name:<amount>bomx` | 按 BOMX 存入，如 `vault:0.5bomx`。 |
| `--deposit name:min:<bytes>` | 存入该大小所需的最低存储押金。 |
| `--cosigner <key>` | 增加签名者（在 `simulate` 中可直接传地址），可重复。 |
| `--gas`、`--gas-price`、`--fee` | 设置 gas 和手续费（atom）。 |
| `--skip-preflight` | 提交前跳过模拟（仅 `call`，需提供 `--gas`）。 |
| `--idl <file>` | 被调程序使用此 IDL，而非构建产物或链上 IDL。跨程序调用产生的事件用各自程序的 IDL 解码。 |

程序可以是部署名、`[programs]` 中的名字、创世系统程序（`brc1`、`multisig`、`escrow`、`airdrop`、`wbomx`）或 64 位十六进制 ID。

## `reel.toml`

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

[programs]
token = "<64-digit program ID>"

[networks.devnet.programs]
token = "<64-digit program ID>"
```

| 键 | 含义 |
|---|---|
| `chain` | 签名域：`reel node` 用 `devnet`，公共开发网用 `devnet-pouw`，测试网用 `testnet`。发送前与节点核对。 |
| `key` | `dev:N`（仅本地链）、密钥文件或 `wallet.json:<index>`。密码从终端输入，或取自 `BOMBYX_WALLET_PASSWORD`、`BOMBYX_WALLET_PASSWORD_FILE`。 |
| `explorer` | 在输出中附交易链接。 |
| `[accounts.<alias>]` | PDA：程序加有序种子。 |
| `[programs]` | 给别处部署的程序起名。`[networks.<name>.programs]` 在单个网络上覆盖。名字不能与本项目部署的程序同名。 |

种子前缀：`text:`、`short:`、`hex:`、`u8:`、`u16:`、`u32:`、`u64:`、`id:`。`id:$signer` 是付款方；`id:$<alias>` 是另一个别名或已部署的程序。

## `deploy.toml` 步骤

| 字段 | 含义 |
|---|---|
| `id` | 唯一步骤名。部署步骤的 `id` 即后续步骤使用的程序名。 |
| `deploy` | Wasm 产物名，不带扩展名。可选：`no_idl`、`keep_idl`、`salt`、`fee`。 |
| `call`、`instruction` | 之前的部署步骤、`[programs]` 条目、系统程序或 64 位程序 ID 及 IDL 指令。可选：`cosigner`、`gas`、`gas_price`、`fee`、`idl`。 |
| `send`、`amount` | 在部署脚本中向目标地址或 `dev:N` 发送十进制 BOMX。 |
| `args` | 命名参数（字符串、整数或布尔值）。大于 2⁶³−1 的整数需加引号。 |
| `accounts` | IDL 账户名 → 别名或 ID。省略的账户使用同名别名。 |
| `deposit` | `name:atoms`、`name:<amount>bomx` 或 `name:min:<bytes>`。 |
