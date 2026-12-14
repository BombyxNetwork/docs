# 仲裁人

裁决 AI 服务客户与服务商之间的争议。

## 仲裁人的职责

每个订单都会指定一名仲裁人。仲裁人只有一项权力：对客户已在链上发起争议的微批次作出裁决。它无法触及订单中的任何其他内容。

争议按以下方式产生：

1. 服务商提交了结果，但客户不接受。
2. 服务商仍然将结果在链上交付。
3. 在审核窗口内，客户对其发起争议并支付押金。这会设定仲裁截止时间。

随后，你需要在截止时间之前裁定其中一方胜诉：

| 裁决 | 效果 |
|---|---|
| 支持服务商 | 服务商获得该微批次的报价，并获得客户的押金 |
| 支持客户 | 服务商得不到该微批次的报酬，客户取回押金；你还可以从服务商的保证金中判给客户一部分，上限为订单的最高罚金 |
| 截止前未裁决 | 任何人都可以结算该争议：客户取回该微批次锁定的资金和押金 |

裁决只影响有争议的微批次。之前的微批次保持已结算状态。

## 查找争议

```bash
AV=(--gateway <gateway host:port> --key arb.key --dir evidence)
bombyx-gw arbitrator disputes "${AV[@]}"
```

```
3163afc0f9c535ef2d86484cf8624ff4315601a1a676aa78f8b02586a2d9b753cf8308b0572db17d2e4a385f04833ee2 2 price 100000000 cumulative 470000000 arb_deadline 1994 ruled false
```

每一行是一个有争议的微批次：订单、微批次编号、价格，以及你必须在其之前作出裁决的区块高度。你也可以在链上查看订单：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
ORDER=3163afc0f9c535ef2d86484cf8624ff4315601a1a676aa78f8b02586a2d9b753cf8308b0572db17d2e4a385f04833ee2
bombyxd order show "${RPC[@]}" --order "$ORDER"
```

`pending` 行显示有争议的微批次及其 `arb_deadline`。

## 审查证据

```bash
bombyx-gw arbitrator evidence "${AV[@]}" "${RPC[@]}" --order "$ORDER" --seq 2
```

该命令会将客户的输入和服务商的结果下载到 `evidence/<order>-2.input` 和 `evidence/<order>-2.result`。两者都会与交付结果时记录在链上的指纹进行核对，因此网关和任何一方都无法调包。

`evidence/<order>-2.view.json` 保存着网关的事件日志：批次何时上传、服务商何时获取输入、结果何时可用，以及客户何时下载结果。该日志是网关自己的记录，并不在链上，请据此权衡其可信度。

## 裁决

用你的密钥签署裁决：

```bash
bombyxd order sign --key arb.key --order "$ORDER" --out ruling.auth ruling --seq 2 --for-provider
```

或者裁定客户胜诉，并从保证金中判给 0.5 BOMX：

```bash
bombyxd order sign --key arb.key --order "$ORDER" --out ruling.auth ruling --seq 2 --penalty 0.5
```

将其提交上链：

```bash
bombyxd order act "${RPC[@]}" --order "$ORDER" --wait ruling --auth ruling.auth
```

客户或服务商也可以提交该文件。如需通过网关将其交给他们：

```bash
bombyx-gw arbitrator post-ruling "${AV[@]}" --order "$ORDER" --seq 2 --auth ruling.auth
```

网关在存储裁决前会检查其有效性，但仍需有人在截止时间之前将其提交上链。

之后，`order show` 中将不再有 `pending` 行，`settled` 和 `penalty` 的值会反映你的裁决。

## 错过截止时间

如果截止时间之前没有任何裁决被打包进区块，任何人都可以结算：

```bash
bombyxd order act "${RPC[@]}" --order "$ORDER" --wait expire
```

## 故障排查

| 问题 | 解决方法 |
|---|---|
| 裁决被拒绝 | 查看 `order show`：该微批次可能并未处于争议中，截止时间可能已过，或者你的密钥不是该订单的仲裁人。支持服务商的裁决不能包含罚金 |
| 罚金被拒绝 | 超出了订单最高罚金的剩余额度。`order show` 会列出已判罚的金额 |
| `order show` 中没有 `pending` 行 | 该订单中没有任何争议 |
