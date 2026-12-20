# 事件与 IDL

`#[program]` 把接口定义（IDL）写入 Wasm 模块。`reel deploy` 把它登记到链上，客户端和浏览器据此编码调用、解码事件。

## 发出事件

```rust
#[event]
pub struct BumpedEvent {
    pub counter: Id,
    pub value: u64,
}

emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
```

这会发出事件 `bumped`。命名规则和大小上限见[宏与类型](syntax.md#event-与-emit)。

## 读取事件

```bash
reel logs <txid>
```

```json
{
  "event": "bumped",
  "fields": { "counter": "80e8b953…", "value": "5" },
  "program": "d2d5e054…"
}
```

信任事件前先检查 `program`。任何程序都能发出同名事件。

## 生成客户端

```bash
reel gen --lang ts --out counter.ts
reel gen --lang py --out counter.py
```

生成的文件包含指令编码函数、账户列表，以及事件和错误解码函数：

```ts
import { encodeBump } from "./counter.ts";

encodeBump({ by: 5n });   // 01 0500000000000000
```

```python
from counter import encode_bump

encode_bump(by=5)         # 01 0500000000000000
```

第一个字节是指令标签，参数按小端序跟在后面。

## 下一步

- [第一个应用](first-app.md)
- [IDL 规范](../specs/contract-idl.md)
