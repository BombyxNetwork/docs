# 多签

多签地址需要 n 个密钥中的 m 个签名才能花费，例如 3 选 2。它可以持有和发送 BOMX；AI 服务订单则需要单密钥地址。

以下命令使用[命令行钱包](cli-wallet.md)的密钥和这些连接选项：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

## 创建地址

各方先交换承诺，之后才公开公钥，这样任何一方都不能在看到别人的公钥后再挑选自己的公钥。请使用从未用过的密钥。以下文件都不包含秘密。

每一方生成承诺，发给其他所有人：

```bash
bombyxd wallet multisig commit --key wallet.json:0 > alice.commit
```

收齐全部承诺后，每一方公开自己的公钥。如果名单里没有你自己的承诺，该命令会拒绝执行：

```bash
COMMITMENTS=(--commitment alice.commit --commitment bob.commit --commitment carol.commit)
bombyxd wallet multisig reveal --key wallet.json:0 "${COMMITMENTS[@]}" > alice.pub
```

然后每一方都用 `reveal` 时的同一组承诺文件创建地址：

```bash
bombyxd wallet multisig create -m 2 "${COMMITMENTS[@]}" --key alice.pub --key bob.pub --key carol.pub --out policy.json
```

该命令逐个核对公钥与承诺，打印地址并写出 `policy.json`。向该地址付款前，请先与其他各方核对地址一致。承诺与密钥的顺序不影响地址。

## 花费

由一方编写一份未签名的草稿。每个签名人在签名前核对金额和收款方。收集到 m 个签名后，任何人都可以合并并广播：

```bash
bombyxd wallet multisig balance --policy policy.json "${RPC[@]}"
read -r -p "Recipient address: " RECIPIENT
bombyxd wallet multisig spend --policy policy.json "${RPC[@]}" --to "$RECIPIENT" --amount 2 --out draft.json
bombyxd wallet multisig sign --key wallet.json:0 --draft draft.json --out signed-alice.json
bombyxd wallet multisig sign --key bob.json:0 --draft draft.json --out signed-bob.json
bombyxd wallet multisig combine --draft signed-alice.json --draft signed-bob.json "${RPC[@]}"
```

如果超过 n − m 方丢失了密钥，这些币将永远无法花费。
