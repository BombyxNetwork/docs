# Python SDK

[`bombyx`](https://pypi.org/project/bombyx/) 需要 Python 3.10+，只依赖标准库。密钥留在钱包里：SDK 请[钱包服务](../reference/wallet-api.md)签名，再核对签好的交易。

## 安装

```bash
python -m pip install bombyx
```

## 读取链上数据

公共区块浏览器无需凭据。

```python
import os
from bombyx import Explorer, format_bomx

url = os.environ.get("EXPLORER_URL", "https://explorer-api.devnet.bombyx.network")
explorer = Explorer(url)
height = explorer.stats()["height"]
if height is None:
    raise RuntimeError("No indexed blocks yet")
block = explorer.block(height)
print(height, block["id"])
print(format_bomx(150_000_000))
```

金额以 atom 为单位，类型为 `int`。1 BOMX = 100,000,000 atom。

## 连接节点

```python
import bombyx as b

rpc = b.NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
print(rpc.getinfo()["height"])
for ev in rpc.subscribe("newtip"):
    print(ev["height"])
```

## 发送 BOMX

`WALLET_URL` 是[本地钱包](../reference/wallet-api.md#连接)打印的会话链接。

```python
import os
import bombyx as b

wallet = b.Wallet.from_url(os.environ["WALLET_URL"])
sent = wallet.send(os.environ["RECIPIENT"], 150_000_000, max_fee=100_000)
print(sent.txid)
```

SDK 会解码签好的交易；收款方、金额、找零或手续费与请求不符时抛出 `BombyxError`。

## 调用合约

先用 `reel gen --lang py --out counter.py` 生成编码器：

```python
import os
import bombyx as b
from counter import BUMP_ACCOUNTS, encode_bump

wallet = b.Wallet.from_url(os.environ["WALLET_URL"])
ids = {"counter": os.environ["COUNTER"]}
accounts = [{"id": ids[a["name"]], "writable": a["writable"]} for a in BUMP_ACCOUNTS]
sent = wallet.call_contract(os.environ["PROGRAM"], accounts, encode_bump(by=5).hex(), max_fee=50_000_000)
```

`from_index` 指定用钱包中的某个地址签名。`wallet.deploy(code_hex)` 部署模块。

## 读取事件

交易进块后：

```python
from counter import decode_event

tx = rpc.gettx(sent.txid)
receipt = next(r for r in rpc.getreceipts(tx["block"]) if r["tx"] == tx["index"])
events = [
    decode_event(bytes.fromhex(log))
    for log, program in zip(receipt["logs_hex"], receipt["log_programs"])
    if program == os.environ["PROGRAM"]
]
```

按程序过滤：任何合约都能发出同名事件。

## 下一步

- 用 `BatchClient` 调用 [AI 推理](inference.md)；安装 `pip install 'bombyx[openai]'` 后也可用 `b.openai_client`
- [Python SDK 参考](../reference/sdk-python.md)
