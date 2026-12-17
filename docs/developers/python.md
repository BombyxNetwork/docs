# Python SDK

在脚本或笔记本中读取区块，并将整数原子数转换为 BOMX 金额。Python SDK 只需标准库即可完成这些操作。

## 从源码安装

准备好 Git 和 Python 3.10 或更高版本，在空目录中打开 Bash。创建虚拟环境，以可编辑模式安装 [Python 包](https://github.com/BombyxNetwork/sdk/tree/main/python)。

```bash
git clone https://github.com/BombyxNetwork/sdk.git
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e sdk/python
```

## 读取最新已索引区块

将示例保存为 `latest.py`，与 `sdk` 目录放在同一级。公共区块浏览器无需凭据。如需连接本地索引器，请把 `EXPLORER_URL` 设为不带 `/api` 的服务根地址。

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

在激活虚拟环境的终端运行脚本。

```bash
python latest.py
```

首行应显示账本高度和区块 ID，下一行显示 `1.5`。计算时以整数原子数保存金额，显示时再转换。1 BOMX 等于 100,000,000 个原子。

## 处理缺失数据

客户端返回解码后的 JSON。索引器尚无区块时，高度为 `None`。查询不存在的区块会抛出 `ApiError`，重试前请用当前索引高度核对请求的高度。

方法签名见 [Python 参考](../reference/sdk-python.md)。钱包和批处理操作见 [SDK 指南](../guides/sdk.md)。
