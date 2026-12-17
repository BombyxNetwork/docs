# 事件与 IDL

使用计数器的接口定义（IDL）查看回执，并生成编码结果一致的 TypeScript 和 Python 客户端。

## 读取计数器事件

[指令宏](syntax.md)根据事件声明生成 `events::bumped`。[处理函数](accounts.md)在写入后发出计数器 ID 和新值。不同程序可以使用相同的事件名，解读日志前请先核对发出事件的程序 ID。

保持[快速上手](../guides/contract-quickstart.md)中的节点运行。在计数器目录打开 Bash，按提示粘贴 `bump` 调用的交易 ID。

```bash
read -r -p 'Bump transaction ID: ' TX
reel logs "$TX"
```

先检查 `ok`。执行成功后，找到 `bumped` 事件，将其 `counter` 和 `value` 字段与账户对照。事件载荷由 32 字节的计数器 ID 和紧随其后的 8 字节小端数值组成。

## 生成客户端

在已构建的计数器项目中执行以下两条命令。每个生成文件都包含指令编码器、账户要求，以及解码事件和错误的辅助函数。

```bash
reel gen --lang ts --out counter.ts
reel gen --lang py --out counter.py
```

## 对照指令字节

将以下示例保存为 `encode.mts`，放在 `counter.ts` 旁边。使用 Node.js 22.13 时执行 `node --experimental-strip-types encode.mts`。

```ts
import { encodeBump } from "./counter.ts";

console.log(Buffer.from(encodeBump({ by: 5n })).toString("hex"));
```

将以下示例保存为 `encode.py`，放在 `counter.py` 旁边，执行 `python3 encode.py`。

```python
from counter import encode_bump

print(encode_bump(by=5).hex())
```

两段程序都会输出 `010500000000000000`。首字节选择 `bump`，后八个字节按小端顺序编码 `5`。单独编码不会提交交易。字节格式详见 [IDL 规范](../specs/contract-idl.md)。发送调用并解码结果的方法见[事件教程](../tutorials/03-events-and-clients.md)。
