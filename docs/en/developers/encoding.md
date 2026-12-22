# `Reader` and `Writer`

`#[program]` decodes arguments and encodes state for you. Use `Reader` and `Writer` for bytes you lay out yourself: return data, lists of any length, and programs written without `#[program]`.

```rust
pub fn clock(ctx: &Ctx) -> Result {
    let mut buf = [0u8; 24];
    let mut w = Writer::new(&mut buf);
    w.u64(ctx.height())?.u64(ctx.mining_height())?.u64(ctx.time())?;
    ctx.set_return(w.finish());
    Ok(())
}
```

The caller reads it back in the same order:

```rust
let mut r = Reader::new(&rep.return_data);
let (height, mining_height, time) = (r.u64().unwrap(), r.u64().unwrap(), r.u64().unwrap());
r.finish().unwrap();
```

Both use the same encoding as arguments and state: little-endian, no padding. See [Types](types.md).

## `Writer`

`Writer::new(&mut buf)` writes into a buffer you own. Each method returns `Result<&mut Writer>`, so calls chain with `?`.

| Method | Writes |
|---|---|
| `u8(v)`, `u16(v)`, `u32(v)`, `u64(v)` | 1, 2, 4 or 8 bytes |
| `bool(v)` | `0` or `1` |
| `id(&v)` | 32 bytes |
| `bytes(b)` | `b` as is |
| `short_bytes(b)` | A length byte, then `b`. `BAD_ARGUMENT` if `b` is over 255 bytes |
| `finish()` | The written part, as `&[u8]` |
| `len()` | Bytes written so far |

A write that does not fit returns `BUFFER_FULL` and writes nothing. Return data is at most 1,024 bytes.

## `Reader`

`Reader::new(bytes)` reads from the front. Each method returns `Result`, so reads chain with `?`.

| Method | Reads |
|---|---|
| `u8()`, `u16()`, `u32()`, `u64()` | 1, 2, 4 or 8 bytes |
| `bool()` | One byte. Any value other than `0` or `1` fails |
| `id()` | 32 bytes |
| `array::<N>()` | Exactly `N` bytes, as `[u8; N]` |
| `bytes(n)` | The next `n` bytes, as `&[u8]` |
| `short_bytes(max)` | A length byte, then that many bytes. Fails if the length is over `max` |
| `remaining()` | Bytes left |
| `finish()` | Fails unless every byte was read |

A read past the end returns `BAD_INSTRUCTION`. Always end with `finish()`: input with extra bytes is usually a malformed or forged call.

## Without `#[program]`

`entrypoint!` hands you the raw instruction data. You read the tag and arguments yourself:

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

Instruction data is at most 16 KiB, so a list like this can be much longer than an argument array. The program has no IDL: `reel call` and generated clients cannot call it by name. Tests build the bytes with `Ix`:

```rust
let rep = sum(&mut sb, program, Ix::op(0).u8(3).u64(2).u64(3).u64(5));
assert_eq!(rep.return_data, [&[3u8][..], &10u64.to_le_bytes()].concat());
```

Prefer `#[program]`. Use `entrypoint!` only for input over 1,024 bytes in one piece, such as an ML-DSA signature read with `r.array::<4627>()?`.
