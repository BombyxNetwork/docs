# 命令行钱包

用 `bombyxd wallet` 创建钱包文件、收发 BOMX 并备份。请先[安装](install.md)命令行工具；`bombyx-wallet` 是 `bombyxd wallet` 的快捷入口。

示例使用本机上的节点（例如按[节点运维](node-operations.md)启动的节点），以及以下连接选项：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
```

## 钱包的工作方式

- 一个钱包就是一个文件，例如 `wallet.json`。其中保存着 24 个单词的助记词，并用你的密码加密。
- 每个地址都由助记词派生。地址按 0、1、2……编号，相同的助记词和 BIP39 额外口令（如有）总是生成相同的地址。
- 密钥只在 `bombyxd` 进程内部解密。节点只会收到地址查询和已签名的交易。
- 签名使用 ML-DSA，这是一种后量子签名方案。
- 钱包文件区分网络类别。本地网络和公共开发网都使用 `dev` 类别，但签署交易时必须使用与目标链匹配的程序。从 [bombyx 仓库](https://github.com/BombyxNetwork/bombyx)构建的 `bombyxd` 只能为本地网络签名。在公共开发网上请用 `reel --network devnet send` 转账，参见[在公共开发网上转账](#在公共开发网上转账)。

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
fee 0.00010818 BOMX size 5409 change_index 1
```

钱包可以从其任意地址付款，并把找零发送到你的一个新地址（`change_index`）。手续费默认为每字节 2 atom；设置 `--fee <atoms>` 可以修改。1 BOMX = 100,000,000 atom。

## 在公共开发网上转账

在 [Reel](reel.md) 项目中，Reel 直接通过公网 RPC 签名并发送，无需自建节点：

```bash
reel --network devnet send <address> 0.1
```

不用 Reel 时，公共开发网交易用 PoUW 节点镜像中的 `bombyxd-pouw` 签名。等你的[公共开发网节点](node-operations.md#连接公共开发网)同步完成后，在存放 `wallet.json` 的目录中运行以下命令。`wallet send` 会改写钱包文件，因此要以可写方式挂载整个目录。

```bash
NODE=/bombyx/chain/pouw-node/target/release/bombyxd-pouw
IMAGE=$(docker inspect --format '{{.Config.Image}}' bombyx-devnet)
read -r -p "Recipient address: " RECIPIENT &&
docker run --rm -it --network container:bombyx-devnet --user "$(id -u):$(id -g)" \
  -v "$PWD:/w" -v "$HOME/.bombyx/devnet-pouw:/data" \
  --entrypoint "$NODE" "$IMAGE" wallet send --file /w/wallet.json \
  --rpc 127.0.0.1:18911 --rpc-cookie /data/node.cookie \
  --to "$RECIPIENT" --amount 0.1
```

在[区块浏览器](https://explorer.devnet.bombyx.network)中搜索返回的 `txid`。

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

## 本地网页钱包

在同一台电脑的浏览器中打开钱包文件：

```bash
bombyxd wallet serve --file wallet.json "${RPC[@]}"
```

```
http://127.0.0.1:8091/#token=7b31cfa7…
```

打开打印出的链接并输入密码。在浏览器中，你可以发送 BOMX、查看历史记录、调用合约，以及签署 AI 服务订单。

- 链接中包含会话令牌。任何拿到该链接的人都能使用已解锁的钱包，因此请勿分享。
- 钱包只监听 `127.0.0.1`，无操作 15 分钟后会自动锁定。可通过 `--idle-lock-mins <minutes>` 修改；`0` 表示从不锁定。
- 如需从区块浏览器显示交易历史，添加 `--explorer <ip:port>`。不加时，历史记录来自节点，最多显示 50 笔交易。

如果要在一台绝不应保存密钥的电脑上查看余额，可以使用只读文件。它只包含地址，无法签名。

```bash
bombyxd wallet export-addresses --file wallet.json --count 20 > watch.json
bombyxd wallet serve --watch watch.json "${RPC[@]}"
```

应用程序可以通过 HTTP API 使用本地网页钱包。参见[钱包 API 参考](../specs/wallet-api.md)以及 [TypeScript](../developers/typescript.md)、[Python](../developers/python.md) SDK。

## 脚本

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
| `node is on network bombyx-devnet-pouw (chain_id 43ba…), but this binary signs for bombyx-devnet (chain_id e578…); use the bombyxd build for bombyx-devnet-pouw` | [用 `bombyxd-pouw` 转账](#在公共开发网上转账) |
| `backup check failed; keystore not written` | 重新运行 `create`。它会显示一组新的助记词 |
| 浏览器显示 401 | 重启后会话令牌已变化。打开新的链接 |
| 浏览器显示 423 | 钱包已自动锁定。输入密码 |
