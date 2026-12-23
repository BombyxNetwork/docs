# 部署

## 部署合约

```bash
reel deploy
reel call counter init 'owner=$signer' --deposit counter:min:40
```

`reel deploy` 构建项目、部署 Wasm 模块并注册 IDL。工作区中有多个合约时，指定其中一个：`reel deploy counter`。

| 选项 | 作用 |
|---|---|
| `--no-idl` | 不注册 IDL。 |
| `--fee <atoms>` | 设置手续费。 |
| `--network <name>` | 部署到 `reel.toml` 中的某个网络。 |
| `--final` | 等待最终确认。 |

## 部署脚本

步骤不止一个时，在 `deploy.toml` 中按顺序列出：

```toml
[[step]]
id = "counter"
deploy = "counter"

[[step]]
id = "counter-init"
call = "counter"
instruction = "init"
args = { owner = "$signer" }
deposit = "counter:min:40"

[[step]]
id = "counter-bump"
call = "counter"
instruction = "bump"
args = { by = 5 }
```

```bash
reel run --dry-run    # 构建并检查，不发送
reel run
```

`call` 步骤引用前面的 `deploy` 步骤。`accounts = { name = "alias" }` 把 IDL 中的账户名映射到别名或 ID。`--file <path>` 运行其他脚本。全部字段见 [Reel 参考](../guides/reel.md#deploytoml-步骤)。

## 保留本地链

`reel node` 退出时会删除链数据。要保留：

```bash
reel node --data ../local-chain
```

## 部署到公共开发网

在项目目录中创建 [CLI 钱包](../guides/cli-wallet.md)：

```bash
bombyxd wallet create --file wallet.json
```

水龙头只向[钱包插件](../guides/wallet.md)发币。插件与 [CLI 钱包](../guides/cli-wallet.md)用同一组 24 个词派生出相同的地址，因此可以把 `wallet.json` 的助记词（`bombyxd wallet show-mnemonic --file wallet.json`）导入插件，也可以在插件里领取后转给 `wallet.json` 的地址 0：

1. 用插件在[水龙头](https://faucet.devnet.bombyx.network)领取。
2. 如果插件里是另一个钱包，向 `bombyxd wallet address --file wallet.json` 转 1 BOMX。

然后：

```bash
reel --network devnet balance
reel --network devnet deploy
```

Reel 会提示输入钱包密码，也可以从 `BOMBYX_WALLET_PASSWORD` 或 `BOMBYX_WALLET_PASSWORD_FILE` 读取。部署快速入门的 counter 并调用两次约花 0.07 BOMX，其中含可退还的押金。

`reel.toml` 中的 `devnet` 配置用 `wallet.json:0` 签名。测试密钥 `dev:*` 只能用于本地链。

## 中断后重试

重新运行同一条命令。Reel 在发送前把每笔签好的交易保存到 `.reel/<network>/state.json`，重试时会恢复这笔交易，而不是重新签名。

- `reel deploy` 和 `reel run` 跳过已完成的步骤。
- 上一笔确认后，`reel call` 和 `reel send` 会发送新交易。**再次运行 `reel send` 会再付一次款。**
- `--restart <step>` 为该步骤签一笔新交易。
- `--reset` 清除该网络的记录，不发送任何交易。

不要把 `.reel/` 提交到 Git，里面有签好的交易。
