# 钱包

创建钱包，收发 BOMX，备份钱包，并在浏览器中使用它。

示例假定已有一个正在运行的节点（如[快速上手](quickstart.md)中所示），并使用以下连接选项：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

## 钱包的工作方式

- 一个钱包就是一个文件，例如 `wallet.json`。其中保存着 24 个单词的助记词，并用你的口令加密。
- 每个地址都由助记词派生。地址按 0、1、2……编号，同一组助记词总是生成相同的地址。
- 密钥只在 `bombyxd` 进程内部解密。节点只会收到地址查询和已签名的交易。
- 签名使用 ML-DSA，这是一种后量子签名方案。
- 一个钱包只属于一个网络。devnet 钱包会拒绝与其他网络上的节点协同工作。

## 创建钱包

```bash
bombyxd wallet create --file wallet.json
```

设置一个口令。钱包会一次性打印 24 个单词。请按顺序抄写，并离线保管。随后它会要求你输入其中两个单词以检查备份，然后打印 0 号地址：

```
keystore written to wallet.json (net dev)
address dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2
```

| 选项 | 作用 |
|---|---|
| `--bip39-passphrase` | 为助记词附加一个额外口令。缺少它，仅凭 24 个单词无法恢复你的资金 |
| `--kdf-mem-mib <MiB>` | 用于保护口令的内存大小（64–4096，默认 256）。数值越大，解锁越慢，攻击也越困难 |

## 收款

```bash
bombyxd wallet address --file wallet.json             # address 0
bombyxd wallet address --file wallet.json --next      # a new address
bombyxd wallet list --file wallet.json                # all addresses you have created
```

如果希望区分不同的付款，可以为每个付款方使用一个新地址。

## 查看余额

```bash
bombyxd wallet balance --file wallet.json "${RPC[@]}"
```

```
   0 dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2 2.00000000 BOMX (1 coins)
total 2.00000000 BOMX
next_index 1
```

该命令会列出持有币的地址。它也能找到发往你在其他设备上创建的地址的付款。

## 发送

```bash
read -r -p "Recipient address: " RECIPIENT
bombyxd wallet send --file wallet.json "${RPC[@]}" --to "$RECIPIENT" --amount 0.5
```

```
txid b6ebd255066df97de9e1079b7ad1fa00730e8549fe205af69a072bd2fc5b3a84bbdb5999394b5af13e03d9a998bcfb82
fee 0.00014734 BOMX size 7367 change_index 1
```

钱包可以从其任意地址付款，并把找零发送到你的一个新地址（`change_index`）。手续费默认为每字节 2 atom；设置 `--fee <atoms>` 可以修改。1 BOMX = 100,000,000 atom。

## 备份与恢复

再次显示助记词，或修改口令：

```bash
bombyxd wallet show-mnemonic --file wallet.json
bombyxd wallet passwd --file wallet.json
```

从助记词将钱包恢复到一个新文件：

```bash
bombyxd wallet restore --file restored.json "${RPC[@]}"
```

钱包会要求输入 24 个单词和一个新口令。提供连接选项时，它会扫描链上数据，找出你用过的每个地址，然后打印余额。

<a id="browser-wallet"></a>
## 浏览器钱包

```bash
bombyxd wallet serve --file wallet.json "${RPC[@]}"
```

```
http://127.0.0.1:8091/#token=7b31cfa7…
```

在同一台电脑的浏览器中打开打印出的链接，并输入口令。在浏览器中，你可以发送 BOMX、查看历史记录、调用合约，以及签署 AI 服务订单。

- 链接中包含会话令牌。任何拿到该链接的人都能使用已解锁的钱包，因此请勿分享。
- 钱包只监听 `127.0.0.1`，无操作 15 分钟后会自动锁定。可通过 `--idle-lock-mins <minutes>` 修改；`0` 表示从不锁定。
- 如需从区块浏览器显示交易历史，添加 `--explorer <ip:port>`。不加时，历史记录来自节点，最多显示 50 笔交易。

### 只读钱包

如果要在一台绝不应保存密钥的电脑上查看余额，可以导出你的地址：

```bash
bombyxd wallet export-addresses --file wallet.json --count 20 > watch.json
bombyxd wallet serve --watch watch.json "${RPC[@]}"
```

只读文件只包含地址，无法签名。

应用程序可以通过 HTTP API 操控浏览器钱包。参见[钱包 API 参考](../specs/wallet-api.md)和 [SDK 指南](sdk.md)。

## 多签地址

多签地址需要 n 个密钥中的 m 个签名才能花费，例如 3 选 2。它可以持有和发送 BOMX；AI 服务订单则需要单密钥地址。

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

花费时，由一方编写一份未签名的草稿。每个签名人在签名前核对金额和收款方。收集到 m 个签名后，任何人都可以合并并广播：

```bash
bombyxd wallet multisig balance --policy policy.json "${RPC[@]}"
read -r -p "Recipient address: " RECIPIENT
bombyxd wallet multisig spend --policy policy.json "${RPC[@]}" --to "$RECIPIENT" --amount 2 --out draft.json
bombyxd wallet multisig sign --key wallet.json:0 --draft draft.json --out signed-alice.json
bombyxd wallet multisig sign --key bob.json:0 --draft draft.json --out signed-bob.json
bombyxd wallet multisig combine --draft signed-alice.json --draft signed-bob.json "${RPC[@]}"
```

如果超过 n − m 方丢失了密钥，这些币将永远无法花费。

## 在脚本中使用钱包

命令通常会在终端中询问口令。脚本可以改为设置以下环境变量：

| 变量 | 用途 |
|---|---|
| `BOMBYX_WALLET_PASSWORD` 或 `BOMBYX_WALLET_PASSWORD_FILE` | 口令 |
| `BOMBYX_WALLET_MNEMONIC` | `restore` 使用的助记词 |
| `BOMBYX_WALLET_BIP39_PASSPHRASE` | 通过 `--bip39-passphrase` 设置的额外口令 |
| `BOMBYX_WALLET_NEW_PASSWORD` | `passwd` 使用的新口令 |

在 `wallet create` 后添加 `--yes` 可跳过备份检查。其他命令接受 `--key wallet.json:<index>`，用钱包地址签名。

## 故障排查

| 消息 | 解决方法 |
|---|---|
| `<file> already exists; refusing to overwrite` | 换一个文件名 |
| `keystore is for the … network class, this node is …` | 该钱包属于其他网络 |
| `backup check failed; keystore not written` | 重新运行 `create`。它会显示一组新的助记词 |
| 浏览器显示 401 | 重启后会话令牌已变化。打开新的链接 |
| 浏览器显示 423 | 钱包已自动锁定。输入口令 |
