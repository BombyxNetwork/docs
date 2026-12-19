# 钱包

创建钱包，收发 BOMX，备份钱包，并在浏览器中使用它。

## 钱包扩展

在 Chrome 网上应用店打开 [Bombyx Wallet](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip)，点击“添加至 Chrome”。安装完成后，钱包会自动打开设置页面。

- 选择“创建新钱包”，钱包会生成 24 个助记词。请按顺序抄写并离线保管，再按提示输入指定位置的单词，核对备份。
- 要恢复已有钱包，请选择“导入钱包”，在设置页面按顺序输入 24 个助记词。

接下来，设置一个密码，用于在此设备上解锁钱包。在其他设备上恢复钱包时，需要用到助记词。

### 账户与转账

你可以用同一组助记词添加多个账户，并分别为它们命名。选择一个账户，即可查看该账户的 BOMX 余额和持有的 BRC-1 代币。

- 收款时，点击“接收”，将账户地址或二维码发给付款方。
- 转账时，点击“发送”，选择 BOMX 或代币，输入收款地址和金额。确认前请核对完整的收款地址、金额和网络手续费。如果收款方还没有该代币的账户，钱包会先为其创建账户。
- 打开“活动”可查看最近的转账和合约调用。你也可以在[区块浏览器](https://explorer.devnet.bombyx.network)中按交易 ID 查询交易。

### 网站连接与安全设置

当[水龙头](https://faucet.devnet.bombyx.network)等网站请求连接时，选择一个账户。网站只能看到你所选账户的地址。每次签名、付款和合约调用都需要你单独批准。批准合约调用前，请查看模拟结果中代币余额的变化。钱包会拦截模拟失败的调用。

在“设置”中打开“已连接网站”，可以查看或断开网站连接。在“自动锁定”中设置多长时间无操作后锁定钱包。如需更换密码，选择“修改密码”，输入当前密码和新密码。

选择“重置钱包”前，请确认已备份全部 24 个助记词。重置会从此浏览器中删除加密钱包、账户和网站连接。资产仍在链上，用助记词重新导入钱包即可恢复访问。

## 本地命令行

示例假定已有一个正在运行的节点（如[快速上手](quickstart.md)中所示），并使用以下连接选项：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

从 [bombyx 仓库](https://github.com/BombyxNetwork/bombyx)构建的 `bombyxd` 只能为本地网络签署交易。要在公共开发网上转账，请按[用命令行转账](public-devnet.md#用命令行转账)使用 PoUW 节点镜像中的 `bombyxd-pouw`。

## 钱包的工作方式

- 一个钱包就是一个文件，例如 `wallet.json`。其中保存着 24 个单词的助记词，并用你的密码加密。
- 每个地址都由助记词派生。地址按 0、1、2……编号，相同的助记词和 BIP39 额外口令（如有）总是生成相同的地址。
- 密钥只在 `bombyxd` 进程内部解密。节点只会收到地址查询和已签名的交易。
- 签名使用 ML-DSA，这是一种后量子签名方案。
- 钱包文件区分网络类别。本地网络和公共开发网都使用 `dev` 类别，但签署交易时必须使用与目标链匹配的程序。

## 创建钱包

```bash
bombyxd wallet create --file wallet.json
```

设置一个密码。钱包会一次性打印 24 个单词。请按顺序抄写，并离线保管。随后它会要求你输入其中两个单词以检查备份，然后打印 0 号地址：

```
keystore written to wallet.json (net dev)
address dbx1q25a7yhvsdef4hq49hu6rp05wmktxj73wa7a5nzwlnclxr888n7lswdv3t2
```

| 选项 | 作用 |
|---|---|
| `--bip39-passphrase` | 设置 BIP39 额外口令后，恢复资金需要 24 个助记词和这个口令。忘记口令就无法仅凭助记词恢复资金 |
| `--kdf-mem-mib <MiB>` | 用于保护密码的内存大小（64–4096，默认 256）。数值越大，解锁越慢，攻击也越困难 |

## 收款

```bash
bombyxd wallet address --file wallet.json
bombyxd wallet address --file wallet.json --next
bombyxd wallet list --file wallet.json
```

`wallet address` 默认显示 0 号地址。`--next` 返回当前 `next_index` 对应的地址，再将序号加一。刚创建且尚未扫描的钱包从 0 开始，因此第一次运行 `--next` 可能仍会显示 0 号地址。用 `wallet list` 查看已分配的地址。

`wallet address --next` 会要求输入钱包密码，并将更新后的序号写回 `wallet.json`。脚本用命令替换（`$(…)`）获取地址时，请先设置 `BOMBYX_WALLET_PASSWORD`。如果没有交互式终端可供输入密码，脚本可能得到空字符串。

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

再次显示助记词，或修改密码：

```bash
bombyxd wallet show-mnemonic --file wallet.json
bombyxd wallet passwd --file wallet.json
```

从助记词将钱包恢复到一个新文件：

```bash
bombyxd wallet restore --file restored.json "${RPC[@]}"
```

如果创建钱包时用了 `--bip39-passphrase`，恢复时也要加上该选项并输入原来的额外口令。钱包还会要求输入 24 个单词并设置新密码。提供连接选项时，它会扫描链上数据，找出你用过的每个地址，然后打印余额。

<a id="browser-wallet"></a>
## 浏览器钱包

### 将网站接入钱包扩展

钱包扩展在 HTTPS 页面、`http://localhost` 和 `http://127.0.0.1` 上提供 `window.bombyx`。每个方法都返回一个 Promise。同一页面请等待当前请求结束后再发起下一次请求。等待用户批准的请求会在 5 分钟后过期。

| 方法 | 作用 |
|---|---|
| `connect()` | 网站首次连接时，请用户选择一个账户并返回该账户的地址。 |
| `getAddress()` | 返回已连接账户的地址。如果网站未连接，钱包会拒绝请求。 |
| `getNetwork()` | 返回钱包当前的网络名称。 |
| `disconnect()` | 断开网站连接。如果网站此前已连接，则返回 `true`。 |
| `signMessage(text)` | 请求用户签署消息，返回包含网站来源、网络和地址的签名证明。 |
| `signTransaction({to, amountAtoms, network?})` | 返回已签名的付款交易，不提交到网络。 |
| `sendTransaction({to, amountAtoms, network?})` | 签署并提交付款交易，然后返回网络、地址和 `txid`。 |
| `signContractCall(call)` | 返回已签名的合约调用交易，不提交到网络。 |
| `sendContractCall(call)` | 签署并提交合约调用交易，然后返回网络、地址和 `txid`。 |
| `on("disconnect", fn)`、`off("disconnect", fn)` | 注册或移除断开连接事件的监听器。用户断开网站连接、重置钱包或移除已连接的账户时，都会触发该事件。 |

每次请求签名或提交交易都需要用户批准。`amountAtoms` 是以 atom 为单位的正整数，用十进制字符串表示。例如，`"100000000"` 表示 1 BOMX。如果传入 `network`，其值必须与钱包当前的网络一致。

合约调用的参数为 `{program, accounts: [{id, writable}], data, deposit?, fuelLimit?, network?}`。程序 ID 和每个账户 ID 均为 64 位小写十六进制字符串，指令数据也用小写十六进制表示。`deposit: {account, amountAtoms}` 中的 `account` 是 `accounts` 数组的下标。`fuelLimit` 使用十进制字符串，省略时由钱包自动估算。

### 在浏览器中打开本地钱包

如果你使用命令行钱包，可以用以下命令启动本地网页界面。

```bash
bombyxd wallet serve --file wallet.json "${RPC[@]}"
```

```
http://127.0.0.1:8091/#token=7b31cfa7…
```

在同一台电脑的浏览器中打开打印出的链接，并输入密码。在浏览器中，你可以发送 BOMX、查看历史记录、调用合约，以及签署 AI 服务订单。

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

应用程序可以通过 HTTP API 访问本地钱包。参见[钱包 API 参考](../specs/wallet-api.md)以及 [TypeScript](../developers/typescript.md)、[Python](../developers/python.md) SDK。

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

命令通常会在终端中询问密码。脚本可以改为设置以下环境变量：

| 变量 | 用途 |
|---|---|
| `BOMBYX_WALLET_PASSWORD` 或 `BOMBYX_WALLET_PASSWORD_FILE` | 密码 |
| `BOMBYX_WALLET_MNEMONIC` | `restore` 使用的助记词 |
| `BOMBYX_WALLET_BIP39_PASSPHRASE` | 通过 `--bip39-passphrase` 设置的额外口令 |
| `BOMBYX_WALLET_NEW_PASSWORD` | `passwd` 使用的新密码 |

在 `wallet create` 后添加 `--yes` 可跳过备份检查。其他命令接受 `--key wallet.json:<index>`，用钱包地址签名。

## 故障排查

| 消息 | 解决方法 |
|---|---|
| `<file> already exists; refusing to overwrite` | 换一个文件名 |
| `keystore is for the … network class, this node is …` | 该钱包属于其他网络 |
| `node is on network bombyx-devnet-pouw (chain_id 43ba…), but this binary signs for bombyx-devnet (chain_id e578…); use the bombyxd build for bombyx-devnet-pouw` | 请按[用命令行转账](public-devnet.md#用命令行转账)使用 PoUW 镜像中的 `bombyxd-pouw` 签署公共开发网交易 |
| `backup check failed; keystore not written` | 重新运行 `create`。它会显示一组新的助记词 |
| 浏览器显示 401 | 重启后会话令牌已变化。打开新的链接 |
| 浏览器显示 423 | 钱包已自动锁定。输入密码 |
