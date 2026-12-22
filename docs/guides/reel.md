# Reel 命令行

Reel 用于构建、测试和部署合约，并运行本地链。加 `--json` 时在标准输出打印一个 JSON 对象。

## 命令

| 命令 | 用途 |
|---|---|
| `init <dir>` | 创建计数器项目。`--sdk-path` 使用本地 SDK 检出。 |
| `build` | 构建 Wasm 模块，检查大小和押金。 |
| `test [-- …]` | 构建后运行 Cargo 测试，透传后续参数。 |
| `node [--host] [--port] [--data <dir>]` | 启动本地链，附带已注资账户 `dev:0`–`dev:9`。`--host 0.0.0.0` 让回环以外也能访问 RPC，用法见 [Docker](../developers/installation.md#docker)。 |
| `accounts` | 列出测试账户。 |
| `deploy [contract]` | 部署并注册 IDL。`--no-idl` 跳过注册。 |
| `call <program> <ix> [name=value …]` | 模拟、发送并解码回执。 |
| `simulate <program> <ix> [name=value …]` | 预览调用。`--signer <address>` 可不打开密钥。 |
| `show <id-or-alias>` | 查看账户。 |
| `logs <txid>` | 解码回执中的事件和错误。 |
| `gen --lang ts\|py --out <file>` | 由构建产物或 `--idl` 生成客户端。 |
| `run [--file <path>] [--dry-run]` | 运行[部署脚本](../developers/deployment.md)。 |
| `balance [address]` | 显示可用 BOMX。地址可以写 `dev:N`。 |
| `send <address> <amount>` | 发送 BOMX（最多 8 位小数）。地址可以写 `dev:N`。 |

## 全局选项

| 选项 | 作用 |
|---|---|
| `--network <name>` | 使用 `reel.toml` 中的网络。 |
| `--rpc <url>` | 覆盖网络端点。 |
| `--key <key>` | 覆盖付款方。 |
| `--json` | 标准输出打印 JSON，进度写到标准错误。 |
| `--final` | 等待最终确认。 |
| `--restart <step>` | 为已记录的步骤签一笔新交易，见[重试](../developers/deployment.md#中断后重试)。 |
| `--reset` | 清除该网络在 `.reel/` 中的记录，不发送任何交易。 |

## 调用选项

| 选项 | 作用 |
|---|---|
| `--account name=alias_or_id` | 绑定 IDL 账户，可重复。 |
| `--deposit name:atoms` | 向账户存入押金。 |
| `--deposit name:<amount>bomx` | 按 BOMX 存入，如 `vault:0.5bomx`。 |
| `--deposit name:min:<bytes>` | 存入该大小所需的最低存储押金。 |
| `--cosigner <key>` | 增加签名者，可重复。 |
| `--gas`、`--gas-price`、`--fee` | 设置 gas 和手续费（atom）。 |
| `--idl <file>` | 被调程序使用此 IDL，而非构建产物或链上注册的 IDL。跨程序调用产生的事件用各自程序的 IDL 解码。 |

程序可以是部署名、`[programs]` 中的名字或 64 位十六进制 ID。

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
| `chain` | 签名域：`reel node` 用 `devnet`，公共开发网用 `devnet-pouw`。发送前与节点核对。 |
| `key` | `dev:N`（仅本地链）、密钥文件或 `wallet.json:<index>`。密码从终端输入，或取自 `BOMBYX_WALLET_PASSWORD`、`BOMBYX_WALLET_PASSWORD_FILE`。 |
| `explorer` | 在输出中附交易链接。 |
| `[accounts.<alias>]` | PDA：程序加有序种子。 |
| `[programs]` | 给别处部署的程序起名。`[networks.<name>.programs]` 在单个网络上覆盖。名字不能与本项目部署的程序同名。 |

种子前缀：`text:`、`short:`、`hex:`、`u8:`、`u16:`、`u32:`、`u64:`、`id:`。`id:$signer` 是付款方；`id:$<alias>` 是另一个别名或已部署的程序。

## `deploy.toml` 步骤

| 字段 | 含义 |
|---|---|
| `id` | 唯一步骤名。部署步骤的 `id` 即后续步骤使用的程序名。 |
| `deploy` | Wasm 产物名，不带扩展名。 |
| `call`、`instruction` | 之前的部署步骤和 IDL 指令。 |
| `args` | 命名参数。大于 2⁶³−1 的整数需加引号。 |
| `accounts` | IDL 账户名 → 别名或 ID。省略的账户使用同名别名。 |
| `deposit` | `name:atoms`、`name:<amount>bomx` 或 `name:min:<bytes>`。 |
