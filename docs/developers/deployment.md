# 部署

## 部署脚本

`deploy.toml` 按顺序列出要执行的步骤：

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

`call` 步骤引用前面的 `deploy` 步骤。`accounts = { name = "alias" }` 把 IDL 中的账户名映射到别名或 ID。已完成的步骤会跳过，因此可以放心重复执行 `reel run`。

## 保留本地链

`reel node` 退出时会删除链数据。要保留：

```bash
reel node --data ../local-chain
```

## 部署到公共开发网

先从[水龙头](../guides/public-devnet.md)给 [CLI 钱包](../guides/wallet.md)的地址 0 注资，然后：

```bash
reel --network devnet balance
reel --network devnet run
```

`reel.toml` 中的 `devnet` 配置用 `wallet.json:0` 签名。测试密钥 `dev:*` 只能用于本地链。

## 中断后重试

重新运行同一条命令。Reel 在发送前把每笔签好的交易保存到 `.reel/<network>/state.json`，重试时会恢复这笔交易，而不是重新签名。

- `reel deploy` 和 `reel run` 跳过已完成的步骤。
- 上一笔确认后，`reel call` 和 `reel send` 会发送新交易。**再次运行 `reel send` 会再付一次款。**
- `--restart <step>` 为该步骤签一笔新交易。
- `--final` 等待最终确认。

不要把 `.reel/` 提交到 Git，里面有签好的交易。

全部命令和配置见 [Reel 参考](../guides/reel.md)。
