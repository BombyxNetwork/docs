# AI 服务商

为客户运行 AI 模型来赚取 BOMX。本指南介绍如何运行网关、运行服务商、接受订单以及获得报酬。

## 工作方式

服务商使用两个程序，都包含在 `bombyx-gw` 中：

| 程序 | 作用 |
|---|---|
| 网关（`bombyx-gw serve`） | 存储客户的输入和你的结果，并签署每个结果已可用的确认。它不持有任何资金 |
| 服务商（`bombyx-gw provider work`） | 接受订单，在每个微批次上运行你的模型，并提交结果 |

接受订单时，你用自己的资金锁定一笔保证金并支付开单费。客户则将预算锁定在托管中。客户每接受一个结果，就会按实测费用签署回执。你可以随时在链上结算这些回执，订单关闭时保证金退还给你。

发往网关的所有请求都使用 ML-DSA 签名，并通过加密的 ML-KEM 通道发送。

## 准备工作

- 一个正在运行的节点及其连接信息。参见[节点运维](node-operations.md)。
- 一个服务商密钥。自建网关时还需要网关密钥。服务商密钥需要有可花费的 BOMX，用于保证金和开单费。
- 一条模型命令，它读取 OpenAI Batch 请求行并输出响应行。参见[你的模型命令](#你的模型命令)。

构建这些程序：

```bash
cd chain && cargo build --release -p bombyx-gateway
export PATH="$PWD/target/release:$PATH"
```

## 使用公共网关

公共网关地址为 `gateway.devnet.bombyx.network:18470`，提供 `qwen3.5-0.8b`、`qwen3.5-2b` 和 `qwen3.5-4b`。安装 `bombyx-worker` 和挖矿模块 `bombyx_native`。把要服务的每个模型放进以模型名命名的目录：Hugging Face 权重取[模型目录](https://gateway.devnet.bombyx.network/v1/info)中的版本，目录中的 manifest 保存为 `manifest.json`：

```bash
CATALOG=https://gateway.devnet.bombyx.network/v1
ID=$(curl -s $CATALOG/info | jq -r '.models[] | select(.name == "qwen3.5-2b") | .manifest')
curl -s $CATALOG/models/$ID/manifest > qwen3.5-2b/manifest.json
```

从存放服务商密钥和挖矿密钥的目录运行。每个模型给一个 `--manifest`；网关只会给你派这些模型的任务。

```bash
GATEWAY=gateway.devnet.bombyx.network:18470
POOL=pool.devnet.bombyx.network:18460
bombyx-gw provider work --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d \
  --manifest qwen3.5-2b/manifest.json \
  --cmd "bombyx-worker run --model \"\$BOMBYX_MODEL_DIR\" --pool $POOL --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --key miner.key --worker rig-a"
```

在[服务商面板](https://provider.devnet.bombyx.network)查询自己的地址。上面的命令保留手动接单。若需自动接单，请先查看下文的策略，使用 `--arbitrator` 指定信任的仲裁人。官方仲裁人地址见[网络信息](public-devnet.md#官方服务)。

### 在 Mac 上运行

Apple 芯片的 Mac 原生运行 worker，用 Metal 在 GPU 上挖矿。需要 Python 3.11 或更高版本、[Rust](https://rustup.rs/) 和 Xcode 命令行工具。

```bash
git clone --recurse-submodules https://github.com/BombyxNetwork/mining.git
cd mining
python3 -m venv ~/.bombyx-worker
source ~/.bombyx-worker/bin/activate
pip install ./worker
worker/macos/build-native.sh
```

首次构建需要几分钟，最后输出 `bombyx_native True`。在同一个终端里运行 `bombyx-gw provider work`。worker 的统计中会显示 `"device": "metal:…"`；设置 `BOMBYX_DEVICE=cpu` 可改用 CPU 挖矿。

Mac 一边运行模型一边生成证书，每个证书约需 25 秒，矿池会因任务已过期拒绝很多份额。如果信任矿池，可在 `bombyx-worker` 命令中加 `--plain-shares`，由矿池生成证书。见[明文份额](mining.md#明文份额)。

### 在 NVIDIA GPU 上运行

CUDA 镜像支持 GTX 10 系列及更新的 NVIDIA 显卡。需要 580 或更高版本的驱动、Docker 和 [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html)。

```bash
IMG=ghcr.io/bombyxnetwork/bombyx-worker:cuda
docker pull $IMG
bombyx-gw provider work --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d \
  --manifest qwen3.5-2b/manifest.json \
  --cmd "docker run --rm -i --gpus all -v \"\$BOMBYX_MODEL_DIR:/model:ro\" -v \"$PWD/miner.key:/miner.key:ro\" $IMG \
    python3 -m bombyx_worker run --model /model --pool $POOL --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --key /miner.key --worker rig-a"
```

worker 的统计中会显示 `"device": "cuda:…"`。RTX 4090 运行 `qwen3.5-2b`、每批 16 条请求时，边挖矿边生成约每秒 150 个 token。每个证书用 8 个 CPU 线程约需 13 秒，可用 `--prove-threads` 调整。

## 自建网关

### 描述你的模型

每个模型由一份清单（manifest）和一个分词器（tokenizer）描述：清单设定价格，分词器定义 token 的计数方式。客户的桥接使用同样的文件来核对被收取的费用。

要试用系统，可以创建一个将输入转为大写后原样返回的玩具模型：

```bash
bombyx-gw dev-model --dir model --price-in 5000000000 --price-out 1250000000
```

```
manifest 494b4bb33d2ebbb39103cc47257d1a1009e4d86c6c692ca7afdc12b609f162beaa5bdf15977bf35ce9cb5ecc72169e6c
```

该命令为名为 `toy-1` 的模型写入 `model/manifest.json` 和 `model/tokenizer.json`。价格以每 1,000 个 token 多少 atom 计；1 BOMX = 100,000,000 atom。[定价参考](../specs/service-pricing.md)介绍了清单格式以及用量的计量方式。

### 运行网关

```bash
bombyxd keygen --out gw.key
bombyx-gw serve --data gw.d --key gw.key --rpc 127.0.0.1:18911 --rpc-cookie node.cookie \
  --listen 127.0.0.1:23123 --manifest model/manifest.json --tokenizer model/tokenizer.json
```

| 选项 | 含义 |
|---|---|
| `--data <directory>` | 网关存储输入、结果及其索引的位置 |
| `--key <key>` | 网关密钥。客户会在订单中指定其地址 |
| `--listen <ip:port>` | 供服务商和客户连接的地址 |
| `--manifest`、`--tokenizer` | 每个模型一对。多个模型时重复指定 |
| `--retain-days <N>` | N 天后删除已完成批次的输入和结果。默认永久保留 |
| `--plaintext` | 未加密的 HTTP，用于在回环地址或私有网络上测试。此时客户端使用 `plain://host:port` |

将网关的 `host:port`、你的服务商地址以及你接受的仲裁人告知客户。

### 在自建网关上运行服务商

```bash
bombyx-gw provider work --gateway 127.0.0.1:23123 --key prov.key --dir prov.d \
  --cmd "bombyx-gw dev-echo" --workers 2 \
  --auto-accept --rpc 127.0.0.1:18911 --rpc-cookie node.cookie \
  --arbitrator <arbitrator address> --max-budget 10 --max-bond-ratio 500 --max-bond-total 6
```

服务商会报告每一步：

```
accepted 3e9726fc0f1fd76754ef67deac551ca3349a72cfb1270554d507097aa6d2d6a7ea75ffa651a85398df224ea3d06940d7 budget 800000000 bond 200000000
done 3e9726fc0f1fd76754ef67deac551ca3349a72cfb1270554d507097aa6d2d6a7ea75ffa651a85398df224ea3d06940d7 1 avail_after 377
```

| 选项 | 默认值 | 含义 |
|---|---|---|
| `--cmd <command>` | 必填 | 你的模型命令 |
| `--manifest <file>` | 网关的全部模型 | 你服务的一个模型。每个模型重复一次 |
| `--workers <N>` | `1` | 同时运行的微批次数，例如每个 GPU 一个 |
| `--dir <directory>` | `.` | 已签名的订单和回执。请保留该目录：获得报酬时需要它 |
| `--heartbeat-secs <seconds>` | `30` | 向网关报告在线状态的频率 |
| `--once` | 关闭 | 完成当前工作后退出 |

<a id="your-model-command"></a>
## 你的模型命令

每个 worker 都用 `sh -c` 运行你的命令。微批次以 JSONL 形式从 stdin 传入，每行一个 OpenAI Batch 请求。请为每个请求向 stdout 写一行 OpenAI Batch 响应，顺序相同，`custom_id` 也相同。`bombyx-gw dev-echo` 是一个最简示例。

你的命令可以读取以下环境变量：

| 变量 | 含义 |
|---|---|
| `BOMBYX_WORKER` | worker 编号，从 0 开始。可据此选择 GPU |
| `BOMBYX_ORDER`、`BOMBYX_SEQ` | 订单 ID 和微批次编号 |
| `BOMBYX_MANIFEST` | 该微批次所用模型的 manifest ID |
| `BOMBYX_MODEL`、`BOMBYX_MODEL_DIR` | 该模型的名称，以及其 `--manifest` 文件所在目录 |
| `BOMBYX_PLAIN_SHARES` | 如果客户要求不向矿池透露其数据，则为 `forbid`；否则为 `allow` |

如果网关拒绝某个结果，它会报告原因。失败的微批次不会重试。

### 接单时挖矿

把 `bombyx-worker run` 设为模型命令后，服务商可以利用推理中的整数矩阵乘法挖矿。工作进程从标准输入读取微批次，逐行输出网关所需的结果。

```bash
--cmd "bombyx-worker run --model \"\$BOMBYX_MODEL_DIR\" \
  --pool $POOL --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --key /data/miner.key --worker rig-a \
  --hold-lock /data/mining.lock"
```

如果希望没有订单时也继续挖矿，请在同一台机器上用同一个锁文件运行矿工：

```bash
bombyx-miner --pool pool.devnet.bombyx.network:18460 --pool-id dbx1qg9mffcy8fe3m3xena7y74t9d6fsyj2jgkm8646ekr5s82n4h2zfq7atx7d --worker rig-a --yield-to /data/mining.lock
```

微批次运行期间，worker 持有锁，矿工暂停；批次完成后，矿工自动恢复。两者使用同一个密钥，因此矿池会把全部份额记到同一个地址。worker 从模型目录中的 `manifest.json` 读取输出上限。

## 选择要接受的订单

使用 `--auto-accept` 时，服务商只接受同时满足以下所有条件的订单：

| 规则 | 选项 |
|---|---|
| 仲裁人是你信任的。仲裁人可以将你的部分保证金判给客户 | `--arbitrator <address>`，可重复指定 |
| 预算不超过你的上限 | `--max-budget <BOMX>` |
| 保证金占预算的比例不超过此值，以千分之一计 | `--max-bond-ratio <0–1000>` |
| 你在所有未关闭订单中的保证金加上本单，不超过你的上限 | `--max-bond-total <BOMX>` |

被跳过的提议会连同原因记录在日志中。它们仍然有效，你可以手动接受。

如需改为手动接受订单，请去掉 `--auto-accept`：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyx-gw provider proposals --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d
bombyxd-pouw order accept "${RPC[@]}" --key prov.key --draft prov.d/<order>.proposal --out <order>.accepted
bombyx-gw provider post-accepted --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --order <order> --draft <order>.accepted
```

`order accept` 会显示条款，加入你的保证金，支付开单费并签名。随后由客户提交订单。

## 获得报酬

客户在接受结果时会在链下签署回执。获取最新的回执并结算：

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
bombyx-gw provider fetch-receipt --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d --order <order> --seq <n>
bombyxd-pouw order act "${RPC[@]}" --order <order> --wait checkpoint --receipt prov.d/<order>-<n>.receipt
```

检查点（checkpoint）会为迄今已接受的全部内容向你付款，并保持订单开启。要结束订单：

- **与客户共同关闭**：双方签署最终金额，然后由任意一方提交。

  ```bash
  bombyxd-pouw order sign --key prov.key --order <order> --out provider.auth close --cumulative <BOMX>
  bombyxd-pouw order act "${RPC[@]}" --order <order> --wait coop-close --customer customer.auth --provider provider.auth
  ```

- **单方关闭**：用你最新的回执发起关闭，等待挑战窗口结束，然后完成结算。

  ```bash
  bombyxd-pouw order sign --key prov.key --order <order> --out start.auth start --party provider
  bombyxd-pouw order act "${RPC[@]}" --order <order> --wait start-close --auth start.auth --receipt prov.d/<order>-<n>.receipt
  bombyxd-pouw order act "${RPC[@]}" --order <order> --wait finalize
  ```

每笔付款都会被拆分：2% 给矿工，1% 给开发基金，其余归你。订单关闭时，你的保证金会被退还。

如果客户发起关闭时报的金额低于你最新的回执，带 `--rpc` 运行的 `provider work` 会在挑战窗口内自动提出挑战。

`--wait` 会等待该操作被打包进区块，如果在此之前过期，则会重新提交。

## 客户不接受时

每个微批次都有交付截止时间。如果客户既不接受也不拒绝你的结果，你可以自行在链上交付：

```bash
bombyx-gw provider fetch-avail   --network bombyx-devnet-pouw --gateway "$GATEWAY" --key prov.key --dir prov.d --order <order> --seq <n>
bombyxd-pouw order act "${RPC[@]}" --order <order> --wait deliver \
  --batch prov.d/<order>-<n>.batch --avail prov.d/<order>-<n>.avail
```

网关只在一个短暂的宽限期之后才会发放可用性确认（`avail`），宽限期在服务商输出中显示为 `avail_after`；对于客户已接受的结果，网关永远不会发放。交付必须在截止时间之前被打包进区块。如果之前某个微批次有尚未结算的回执，可添加 `--receipt` 在同一笔交易中一并结算。

交付之后，客户可以在审核窗口内缴纳押金发起争议。之后：

- 如果无人发起争议，窗口结束后任何人都可以运行 `bombyxd-pouw order act … --wait expire`，按报价向你付款。
- 如果仲裁人裁定你胜诉，你将获得报酬以及客户的押金。
- 如果仲裁人裁定客户胜诉，你的部分保证金（上限为订单的最高罚金）将归客户所有。

如果你错过了交付截止时间，客户可以关闭订单并取回未用完的预算。你的保证金仍会退还。

## 自建服务商控制台

服务商控制台显示你的收入以及你的网关上在线的服务商。它通过一个本地状态服务读取这些信息，该服务使用你的服务商密钥签署请求：

```bash
bombyx-gw provider status-serve --gateway 127.0.0.1:23123 --key prov.key --dir pstatus --listen 127.0.0.1:8093
```

该服务只监听回环地址，并在 `pstatus/status.token` 中创建访问令牌。启动服务商控制台时，设置 `PROVIDER_STATUS_URL=http://127.0.0.1:8093`，并将 `PROVIDER_STATUS_TOKEN` 设为该令牌。该服务只读取数据，从不更改网关上的任何内容。

## 故障排查

| 消息 | 解决方法 |
|---|---|
| `skip proposal …: arbitrator … is not on the --arbitrator list` | 订单指定了一个你未列出的仲裁人 |
| `skip proposal …: budget … exceeds --max-budget …` 等 | 订单超出了你的限额。提高限额，或请客户修改条款 |
| 接受订单时资金不足 | 保证金和费用来自服务商密钥。为其充值。挖矿奖励在挣得后第 500 个挖矿区块结算，之后才能花费 |
| 网关拒绝了结果 | 你的命令输出与输入未能逐行对应。与 `bombyx-gw dev-echo` 进行比较 |
| `fetch-avail` 返回 403 | 宽限期未过，或客户已经接受。改用回执结算 |
| `--workers must be 1..=<limit>` | worker 数量超过了网关的上限 |
| 网关启动时因网络问题退出 | 节点运行的是其他网络 |
