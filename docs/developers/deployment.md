# 部署合约

在本地链上用计数器项目的 `deploy.toml` 部署程序，初始化账户并递增计数。使用相同输入再次运行，计数应保持为 5。

## 保留本地链

按[合约快速上手](../guides/contract-quickstart.md)创建一个新的计数器项目并通过测试，先不要手动部署。在项目目录打开两个终端。在第一个终端中，为本地链在项目外选一个新目录。

```bash
reel node --data ../local-chain
```

等地址表出现后，让节点保持运行。需要重启时按 Ctrl+C 停止节点，在同一目录再次运行这条命令。省略 `--data` 时，节点退出后临时链会消失。公开测试密钥只用于这条本地链。

## 预览部署计划

在第二个终端中查看本地账户，签名前核对三个步骤。网络设置和脚本格式见 [Reel 参考](../guides/reel.md)。

```bash
reel accounts
reel run --dry-run --file deploy.toml
```

预览时 Reel 编译模块，并根据接口检查参数，不提交交易。后续调用依赖部署产生的状态，因此预览会标明这些调用尚未模拟。

## 执行并核验

```bash
reel run
reel show '$counter'
```

默认的 `local` 配置使用 `dev:0` 支付部署和接口注册费用。`counter-init` 为签名者创建计数器，`counter-bump` 将数值加 5。检查各次调用的回执中是否有 `ok: true`，并确认 `bumped` 事件的 `value` 为 `5`。将事件中的计数器 ID 与 `show` 返回的账户 ID 对照。单引号让 Reel 能收到原样的账户别名。

在同一条链上用原计划再次执行 `reel run`。Reel 会复用 `.reel/local/` 保存的步骤，交易 ID 保持不变。

## 部署到公网 devnet

使用索引 0 已有余额的[钱包](../guides/wallet.md)。如果加密钱包在项目以外，修改 `networks.devnet.key` 路径。部署前在[浏览器](https://explorer.devnet.bombyx.network)核对地址和可用余额。以下命令会提交交易，并用 devnet BOMX 支付手续费和押金。

```bash
reel --network devnet balance
reel --network devnet deploy
reel --network devnet call counter init owner='$signer' --deposit counter:min:56
reel --network devnet call counter bump by=5
read -r -p 'Bump transaction ID: ' TX
reel --network devnet logs "$TX"
```

最后一条命令使用这次 bump 的交易号。公网记录与本地记录分目录保存。使用结果前请检查回执是否成功。在交易命令中添加 `--final` 可以等待最终确认。

## 中断后恢复

在为同一步骤发起其他交易之前，先用**相同的命令和输入**重跑。恢复一笔已重新签名的交易时，去掉上次的 `--restart` 参数。Reel 在广播前保存每笔签名交易。重跑时先核对原交易号，已入池的继续等待，节点查不到交易时才原样重发。超时后仍可继续对账。执行失败的链上回执也可能产生手续费。

- 妥善保管 `.reel/<network>/state.json`，其中含有可被提交的已签名交易。文件锁会阻止并发写入。
- 部署使用合约名和独立的 `.idl` 步骤。直接调用使用 `<程序>-<指令>`。付款使用 `send`。
- `reel deploy` 和 `reel run` 会跳过已完成的步骤，可以放心重跑。要在脚本中进行多次独立调用，请分别取不同的 ID。
- 上一笔交易确认后，每次执行 `reel call` 或 `reel send` 都会提交新交易。**再次执行 `reel send` 会再付一次款。**如果上一笔交易中断或超时，相同的命令会接着处理原交易。要等待最近一次已确认的调用或付款达到最终确认，加上 `--final` 重复该命令。
- 如果不确定中断的命令是否已确认，重跑前先查看 `state.json` 中的 `status`。值为 `signed` 时，重跑会继续处理同一笔交易。
- 如果部署或脚本步骤的输入改变、上一笔调用或付款尚未了结就发起不同的交易，或者节点拒绝原交易，Reel 会停止。先核对原交易状态，只有确定要授权新交易时才加 `--restart <步骤>`。重新部署会改变程序 ID 和依赖它的输入。
- 更换临时节点后，先核对网络并备份需要保留的记录。用 `reel --network local --reset` 仅清除本地网络的记录。清除记录无法撤销交易。如果链还在使用，重置可能导致重新部署或付款。
