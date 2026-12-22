# `Reader` 与 `Writer`

`#[program]` 会替你解码参数、编码状态。需要自己安排字节布局时用 `Reader` 和 `Writer`：返回数据、任意长度的列表，以及不用 `#[program]` 写的程序。

```rust
pub fn clock(ctx: &Ctx) -> Result {
    let mut buf = [0u8; 24];
    let mut w = Writer::new(&mut buf);
    w.u64(ctx.height())?.u64(ctx.mining_height())?.u64(ctx.time())?;
    ctx.set_return(w.finish());
    Ok(())
}
```

调用方按同样的顺序读回：

```rust
let mut r = Reader::new(&rep.return_data);
let (height, mining_height, time) = (r.u64().unwrap(), r.u64().unwrap(), r.u64().unwrap());
r.finish().unwrap();
```

两者的编码与参数、状态相同：小端、无填充。见[类型](types.md)。

## `Writer`

`Writer::new(&mut buf)` 写入你提供的缓冲区。每个方法返回 `Result<&mut Writer>`，可以用 `?` 链式调用。

| 方法 | 写入 |
|---|---|
| `u8(v)`、`u16(v)`、`u32(v)`、`u64(v)` | 1、2、4 或 8 字节 |
| `bool(v)` | `0` 或 `1` |
| `id(&v)` | 32 字节 |
| `bytes(b)` | 原样写入 `b` |
| `short_bytes(b)` | 一个长度字节，接着是 `b`。`b` 超过 255 字节时返回 `BAD_ARGUMENT` |
| `finish()` | 已写入的部分，`&[u8]` |
| `len()` | 已写入的字节数 |

写不下时返回 `BUFFER_FULL`，并且什么也不写。返回数据至多 1,024 字节。

## `Reader`

`Reader::new(bytes)` 从头开始读。每个方法返回 `Result`，可以用 `?` 链式调用。

| 方法 | 读取 |
|---|---|
| `u8()`、`u16()`、`u32()`、`u64()` | 1、2、4 或 8 字节 |
| `bool()` | 一个字节。不是 `0` 或 `1` 时失败 |
| `id()` | 32 字节 |
| `array::<N>()` | 恰好 `N` 字节，`[u8; N]` |
| `bytes(n)` | 接下来的 `n` 字节，`&[u8]` |
| `short_bytes(max)` | 一个长度字节，接着是这么多字节。长度超过 `max` 时失败 |
| `remaining()` | 剩余字节数 |
| `finish()` | 没有读完所有字节时失败 |

读过末尾时返回 `BAD_INSTRUCTION`。最后一定要调用 `finish()`：多出字节的输入通常是格式错误或伪造的调用。

## 不用 `#[program]`

`entrypoint!` 把原始指令数据交给你，标签和参数都由你自己读：

```rust
use bombyx_contract::{Ctx, Error, Reader, Result, Writer, entrypoint};

entrypoint!(process);

fn process(ctx: &Ctx, input: &[u8]) -> Result {
    let mut r = Reader::new(input);
    match r.u8()? {
        0 => {
            let n = r.u8()?;
            let mut total: u64 = 0;
            for _ in 0..n {
                total = total.checked_add(r.u64()?).ok_or(Error::OVERFLOW)?;
            }
            r.finish()?;
            let mut buf = [0u8; 9];
            let mut w = Writer::new(&mut buf);
            w.u8(n)?.u64(total)?;
            ctx.set_return(w.finish());
            Ok(())
        }
```

指令数据至多 16 KiB，所以这样的列表可以远长于一个参数数组。这种程序没有 IDL：`reel call` 和生成的客户端无法按名字调用它。测试中用 `Ix` 构造字节：

```rust
let rep = sum(&mut sb, program, Ix::op(0).u8(3).u64(2).u64(3).u64(5));
assert_eq!(rep.return_data, [&[3u8][..], &10u64.to_le_bytes()].concat());
```

优先用 `#[program]`。只有单段输入超过 1,024 字节时才用 `entrypoint!`，比如用 `r.array::<4627>()?` 读取 ML-DSA 签名。
