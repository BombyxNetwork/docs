# 合约 IDL

SDK 宏 `#[program]` 和 `instructions!` 生成这种格式；`bombyxd contract idl / encode / gen` 读取它。

IDL 只描述**链外**约定（客户端如何编码指令、传哪些账户、如何解码事件与错误码），不属于共识：执行器忽略 wasm 自定义段，改 IDL 不影响任何已部署程序的执行。

## 1. 存放

| 项 | 规定 |
|---|---|
| 位置 | wasm 自定义段，段名 `bombyx.idl`；内容为 §3 的 UTF-8 JSON，无 BOM、无结尾换行 |
| 个数 | 至多 1 个；多于 1 个视为无效 IDL |
| 长度 | 内容 ≤ 16 KiB |
| 生成 | `#[program]` 或 `instructions!` 在编译期写入，同时导出 `pub const IDL: &str`（内容相同） |
| 上链 | `bombyxd contract deploy` 默认**去掉**该段再部署：执行器每次调用按代码总字节收装载费（28 fuel/字节），部署押金也按字节计。`--keep-idl` 保留，使浏览器可直接从程序账户读出 IDL。部署之后也可以登记 IDL（§8） |

去掉自定义段只删除 id = 0 且名字为 `bombyx.idl` 的段，其余字节原样保留。

## 2. 宏语法

`#[program]` 生成的 IDL 与下面的 `instructions!` 声明相同：每个 `pub fn` 是一条指令，账户取自其 `#[derive(Accounts)]` 结构体（`mut` 和 `signer` 作为标注），参数取自其形参，事件取自 `#[event]` 结构体，错误取自 `#[error_code]` 变体，并以 SCREAMING_SNAKE_CASE 命名。见[宏与类型](../developers/syntax.md)。

```rust
bombyx_contract::instructions! {
    instructions {
        0 => init_mint(mint: mut; tag: bytes(32), authority: id, decimals: u8);
        3 => transfer(from: mut, to: mut; amount: u64);
    }
    events {                       // 可省略
        transfer(from: id, to: id, amount: u64);
    }
    errors {                       // 可省略
        NOT_AUTHORITY = 0;         // 错误码 = 100 + 0
    }
}

fn init_mint(ctx: &Ctx, mint: Acc, tag: &[u8], authority: Id, decimals: u8) -> Result { … }
fn transfer(ctx: &Ctx, from: Acc, to: Acc, amount: u64) -> Result { … }
```

- 每条指令：`标签 => 名字(账户列表; 参数列表)`。账户列表与参数列表都可为空（`f(; x: u8)`、`f(a)`、`f()`）。
- 处理函数由合约实现，签名为 `fn 名字(ctx: &Ctx, 账户…: Acc, 参数…) -> Result`，参数的 Rust 类型见 §4。
- 账户标注：`mut`（要求本帧可写，否则 `NOT_WRITABLE`=7）、`signer`（要求账户 ID 是签名者，否则 `MISSING_SIGNER`=2）；可同时写 `mut signer`。
- 宏生成的分派顺序：读标签 → 按顺序解码全部参数 → 拒绝尾随字节 → 检查账户个数 ≥ 声明数 → 按顺序检查每个账户的标注 → 调用处理函数。标签未知、参数无法解码、尾随字节、账户个数不够均返回 `BAD_INSTRUCTION`=1。传入多于声明的账户是允许的，处理函数可用 `ctx.account(i)` 读取。
- 宏在 `wasm32` 上生成 `entrypoint`；合约不得再写 `entrypoint!`，否则因重复定义而编译失败。
- 事件：生成 `events::名字(ctx: &Ctx, 字段…) -> Result`，发出一条日志 `EVT ‖ 主题:8 ‖ 字段编码`（§5）。
- 错误：生成 `pub const 名字: Error = Error::custom(n)`。
- 编译期检查（违反即编译失败）：标签不重复；指令名、事件名、错误名、错误码各不重复；同一指令内账户名与参数名不重复；名字匹配 `[A-Za-z_][A-Za-z0-9_]*` 且 ≤ 64 字节；事件名 ≤ 8 字节；事件字段只能是定长类型；`bytes(N)` 要求 1 ≤ N ≤ 255，`array(N)` 要求 1 ≤ N ≤ 1024；IDL 总长 ≤ 16 KiB。

## 3. JSON 格式

规范形式：键按下表顺序，无空白，整数为十进制 JSON 数字。

```text
{"bombyx_idl":2,"name":N,"version":V,"instructions":[I…],"accounts":[S…],"events":[E…],"errors":[R…]}
I = {"tag":t,"name":n,"accounts":[{"name":a,"writable":bool,"signer":bool}…],"args":[F…]}
S = {"name":n,"tag":t|null,"trailing":bool,"fields":[F…]}
E = {"name":n,"topic":"<16 位十六进制>","fields":[F…]}
F = {"name":f,"type":T}
R = {"name":n,"code":c}
```

| 字段 | 说明 |
|---|---|
| `bombyx_idl` | 格式版本，当前 2。版本 1 没有 `accounts` 键。读取方接受 1 和 2，拒绝其他版本 |
| `name` / `version` | 合约 crate 的 `CARGO_PKG_NAME` / `CARGO_PKG_VERSION`（字符集 `[A-Za-z0-9._+-]`） |
| `instructions` | 按宏中书写顺序；`tag` 为 0–255 |
| `accounts` | `#[state]` 账户数据布局：先列出各指令 `Account<T>` / `Uninit<T>` 用到的状态，再列 `#[program]` 模块内声明的 `#[state]`，同名只出现一次。`tag` 为类型字节或 `null`；`trailing` 允许字段后有多余字节。`instructions!` 写 `[]` |
| `topic` | 事件主题 8 字节的十六进制（名字 ASCII 补 0） |
| `errors.code` | 实际返回码（≥ 100）。SDK 内置错误码 1–10 不列出，见 §6 |

读取方须拒绝：缺键或多键、类型不符、§2 的任一约束不满足。

## 4. 类型与编码

指令数据 = `标签:u8 ‖ 参数1 ‖ 参数2 ‖ …`，不允许尾随字节。

| IDL 类型 | 编码 | 处理函数参数类型 | 事件字段参数类型 |
|---|---|---|---|
| `u8` `u16` `u32` `u64` | 小端定长 | `u8` … `u64` | 同左 |
| `bool` | 1 字节，0 或 1（其他值 → `BAD_INSTRUCTION`） | `bool` | `bool` |
| `id` | 32 字节（账户 / 程序 / 地址 ID） | `Id` | `&Id` |
| `bytes(N)` | `len:u8 ‖ 字节`，len ≤ N（超出 → `BAD_INSTRUCTION`） | `&[u8]` | 不允许 |
| `array(N)` | N 字节原样 | `[u8; N]` | `&[u8; N]` |

### 账户数据

账户数据 = `tag:u8`（非 `null` 时）`‖ 字段1 ‖ 字段2 ‖ …`，小端，无长度前缀。`bytes(N)` 固定占 `1 + N` 字节：长度字节加补零的值。长度恰好相等（或 `trailing` 时更长）且首字节等于 `tag` 即匹配。解码方取唯一匹配的带 tag 布局；没有带 tag 的匹配时，须恰好一个无 tag 布局匹配，否则不解码。

## 5. 事件

日志 = `"EVT" ‖ 主题:8 ‖ 字段1 ‖ 字段2 ‖ …`，字段编码同 §4，总数据 ≤ 1 KiB（`MAX_EVENT_DATA`）。日志不进共识承诺；解码方按前缀与主题识别，长度不符即视为非本 IDL 事件。

## 6. SDK 内置错误码

| 码 | 名字 | 含义 |
|---|---|---|
| 1 | `BAD_INSTRUCTION` | 指令无法解析、账户个数不够 |
| 2 | `MISSING_SIGNER` | 缺少要求的签名者 |
| 3 | `WRONG_ACCOUNT` | 账户不属于本程序或不是预期账户 |
| 4 | `ALREADY_INITIALIZED` | 账户已初始化 |
| 5 | `INSUFFICIENT` | 余额或数量不足 |
| 6 | `OVERFLOW` | 算术溢出 |
| 7 | `NOT_WRITABLE` | 账户不可写 |
| 8 | `BAD_TIMING` | 时机不对 |
| 9 | `BAD_ARGUMENT` | 参数取值不合法 |
| 10 | `BUFFER_FULL` | 缓冲区或事件数据超限 |
| ≥ 100 | 程序自定义 | 见 IDL `errors` |

## 7. 测试向量

示例代币合约的 IDL 全文见 `chain/contracts/examples/token/token.idl.json`。

## 8. 链上登记

部署程序时会同时创建它的**元数据账户**，其中保存一个权限人和一份 IDL。权限人最初是部署交易第一个输入的出资地址，IDL 最初为空。

| 项 | 规定 |
|---|---|
| 账户 ID | `SHA-256(len(tag):u8 ‖ tag ‖ program_id)`，其中 `tag = "bombyx/v1/program-meta32"`；所有者为加载器 |
| 账户数据 | `has_authority:u8 ‖ authority:32 ‖ idl`。`has_authority` 只能为 0 或 1；为 0 时 `authority` 是 32 个零字节 |
| 设置 IDL | 调用加载器，数据为 `0x00 ‖ program_id:32 ‖ idl`。`idl` 为空表示清除登记 |
| 设置权限人 | 调用加载器，数据为 `0x01 ‖ program_id:32 ‖ 0x01 ‖ new_authority:32`；放弃权限为 `0x01 ‖ program_id:32 ‖ 0x00`，此后登记的 IDL 永远不能再改 |
| 调用形式 | 恰好声明一个账户：元数据账户，可写。如有存入，只能存入该账户。权限人必须签名 |
| 存储押金 | 余额须达到新数据长度所需的最低值，超出部分付给签名的权限人 |
| 长度 | IDL 最长 16,351 字节，因为指令数据上限为 16 KiB |

链不检查 IDL 的内容，由读取方检查。`bombyxd contract idl-set` 与 `bombyxd contract authority` 会构造这些调用。

读取方按以下顺序查找 IDL：登记的 IDL、部署代码中的 `bombyx.idl` 段、读取方自有的来源。登记的 IDL 无效时视为错误，不再查找下一个来源。
