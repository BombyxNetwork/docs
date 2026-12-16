# 快速上手

用钱包加入公共开发网，或在本地构建节点、挖取测试币并转账。

## 加入公共开发网

安装[钱包](https://wallet.devnet.bombyx.network)，复制收款地址，再从[水龙头](https://faucet.devnet.bombyx.network)领取 BOMX。在[区块浏览器](https://explorer.devnet.bombyx.network)中搜索该地址。网络参数和端点见[公共开发网](public-devnet.md)。

## 运行本地网络

本地节点和公共开发网节点都使用宿主机端口 `18911`。如果已启动公共开发网节点，请先[停止该节点](public-devnet.md#连接节点)，再运行本地节点。

以下从 bombyx 仓库源码构建的 `bombyxd` 只能运行本地网络。要同步公共开发网，请[用 Docker 运行 PoUW 节点](public-devnet.md#连接节点)。

构建 Bombyx 节点，创建钱包，在本地网络上挖取测试币，并发送你的第一笔交易。整个过程约 10 分钟，大部分时间花在编译上。

### 1. 安装前置依赖

- Git
- Rust 1.85 或更高版本，通过 [rustup](https://rustup.rs) 安装

### 2. 构建节点

```bash
git clone https://github.com/BombyxNetwork/bombyx.git
cd bombyx/chain
cargo build --release -p bombyxd
export PATH="$PWD/target/release:$PATH"
```

检查是否可用：

```bash
bombyxd --help
```

### 3. 创建钱包

```bash
bombyxd wallet create --file wallet.json
```

按提示设置一个密码。随后钱包会打印 24 个单词。请按顺序抄写下来：这是恢复钱包的唯一途径。为确认你已备份，钱包会要求你回填其中两个单词。

你会看到第一个地址：

```
keystore written to wallet.json (net dev)
address dbx1qsqe9uwq56hawthxv7qwlvkprdp0h7c9smh5lcaangcdhrc7kxk2q3qvnk7
```

开发网络上的地址以 `dbx1` 开头。

### 4. 创建投票密钥

出块的节点用投票密钥为区块签名。从钱包派生一个：

```bash
bombyxd wallet vote-key --file wallet.json --out vote.json
```

先输入钱包密码，再为 `vote.json` 设置一个密码。命令会打印投票公钥：

```
vote keystore written to vote.json
0bc795b49686b142c5e3963fa24edf4db0a0c37ecc9379287fb23c8f28d33a35ccf23850b376cc6e9fe49bc966b13eed
```

如果想用一个与钱包无关的密钥，改为运行 `bombyxd wallet vote-key --random --out vote.json`。

### 5. 挖出最初的区块

区块奖励在结算后才能花费，结算发生在挣得奖励的区块之后第 500 个挖矿区块。先离线挖出前 1,000 个区块，这样一开始就有可花费的币：

```bash
bombyxd --data node.redb mine --key wallet.json:0 --blocks 1000 --vote-keystore vote.json
```

输入钱包密码和投票密钥密码。整个过程不到一分钟，每个区块打印一行，最后一行类似：

```
mining_height 1000 mined 892118626732f799ae40d4246c1406322c0eb18e85d19a4903ffb5bde9d251d708659afd80c21f5f0cd785c7e5991ec1 height 1000 id 4ad399b3e399359c13e424d114cde166df1aa6c5f9a1ee70bb873ec8954d1ef6629218fd80b238d809cb0afd2e27d4da
```

如果不想手动输入密码，可以把投票密钥密码写在一个文件的第一行，并加上 `--vote-password-file <file>`。

### 6. 启动节点

```bash
bombyxd --data node.redb run --max-outbound 0 --json-rpc 127.0.0.1:18911 \
  --vote-keystore vote.json --mine-key wallet.json:0 --mine-interval-ms 100
```

该命令会启动一个单节点开发网络并持续挖矿，每个区块的奖励都支付给你钱包的 0 号地址。再次输入两个密码。节点会在这个终端中持续运行，每出一个挖矿区块打印一行：

```
[node] json-rpc on 127.0.0.1:18911
[miner] height 1001 id 6daea874416c694abc9060b83604f62c6258a4a3c62f323c13233893c823feecd2b2e6c9b2389b0195cd934e462e2e5d seal 0.004s -> Accepted
```

链上有两种区块。矿工产出挖矿区块，奖励由挖矿区块挣得。每两秒，持有该时隙投票密钥的节点追加一个账本区块，其中包含最新的挖矿区块和等待中的交易。节点回复中的 `height` 统计账本区块，`mining_height` 统计挖矿区块。账本区块一旦最终确定，就再也不会被撤销。

### 7. 查看余额

在同一个 `bombyx/chain` 目录下打开第二个终端，运行：

```bash
export PATH="$PWD/target/release:$PATH"
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyxd wallet balance --file wallet.json "${RPC[@]}"
```

```
   0 dbx1qsqe9uwq56hawthxv7qwlvkprdp0h7c9smh5lcaangcdhrc7kxk2q3qvnk7 1240.00000000 BOMX (124 coins)
total 1240.00000000 BOMX
next_index 1
```

`node.cookie` 保存着节点为本地连接生成的密码。每个挖矿区块奖励 10 BOMX。新网络前 400 个区块的奖励不会发放，所以你的余额从其后已经结算的区块算起，并随着节点持续挖矿不断增长。

### 8. 发送交易

创建第二个地址，并向它发送 1.5 BOMX。按提示输入钱包密码，再将输出中以 `dbx1` 开头的地址粘贴到 `Recipient address:` 提示后，省略前面的序号。

```bash
bombyxd wallet address --file wallet.json --next
read -r -p "Recipient address: " RECIPIENT &&
bombyxd wallet send --file wallet.json "${RPC[@]}" --to "$RECIPIENT" --amount 1.5
```

```
txid e509b4cc4abac33d2480443a815e679b598b2913a7f94e82716ce1b526a8fa39fbff58fde84474de706b14493496f620
fee 0.00014734 BOMX size 7367 change_index 2
```

余额通常会在几秒钟内更新。再次运行 `wallet balance`。1 号地址持有 1.5 BOMX，这笔付款的找零进入了一个新地址：

```
   1 dbx1q8nwspmjnkjdduw7pyadwdsmlnjptceqp0as3nt28v23xqwxxy4nsx5zyss 1.50000000 BOMX (1 coins)
   2 dbx1qxgl58x2nm6hfrs84z20plnamuqrcn0eu6uxyj7uyxq9460lkvftqap7m8v 8.49985266 BOMX (1 coins)
```

交易入块后，`txstatus` 可以同时显示 `"status":"confirmed"` 和 `"final":false`。新建的单节点网络可能需要几分钟才会达到终局。将 `<txid>` 换成上一步返回的交易 ID，重复查询，直到看到下方示例中的 `"final":true`。

```bash
bombyxd rpc "${RPC[@]}" txstatus '["<txid>"]'
```

```
{"block":"5018f7483eeb320b719872b3c7e202f8a4291707f37ecf91c35dff3343405fe63d6e5b4ebc6eeec89773a0e480f71068","final":true,"height":1051,"status":"confirmed"}
```

要停止节点，在其终端中按 Ctrl-C。

## 下一步

- [钱包](wallet.md)：备份、浏览器钱包和多签地址
- [节点运维](node-operations.md)：连接节点并使用 JSON-RPC 接口
- [合约快速上手](contract-quickstart.md)：编写并部署智能合约
- [挖矿](mining.md)：加入矿池
- [AI 服务客户](ai-service-customer.md)：用 BOMX 购买 AI 推理服务
