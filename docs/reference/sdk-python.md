# Python SDK 参考

Python SDK 使用标准库，需要 Python 3.10 或更高版本，以 `bombyx` 导入。安装方法见 [Python SDK 指南](../developers/python.md)，也可以查看 [TypeScript SDK 参考](sdk-typescript.md)。

## 地址

### NETWORKS {#NETWORKS}

```python
NETWORKS: tuple[str, ...] = ('main', 'test', 'dev')
```

支持的网络类别，按主网、测试网、开发网排列。

### NETWORK_NAME {#NETWORK_NAME}

```python
NETWORK_NAME: dict[str, str] = (
    {'main': 'bombyx-mainnet', 'test': 'bombyx-testnet', 'dev': 'bombyx-devnet'}
)
```

网络类别对应的基础链名，测试网和开发网还可带连字符后缀。

### HRP {#HRP}

```python
HRP: dict[str, str] = {'main': 'bx', 'test': 'tbx', 'dev': 'dbx'}
```

网络的 Bech32m 人类可读前缀，分别为 `bx`、`tbx` 和 `dbx`。

### POLICY_LEN {#POLICY_LEN}

```python
POLICY_LEN: int = 1954
```

单密钥策略共 1,954 字节，包含两字节前缀 `01 03`。

### SIG_LEN {#SIG_LEN}

```python
SIG_LEN: int = 3309
```

ML-DSA-65 签名长度为 3,309 字节。

### chain_id {#chain_id}

```python
def chain_id(name: str) -> bytes
```

对完整链名的 UTF-8 字节进行域分离哈希，得到 48 字节的链 ID。请使用节点或钱包报告的完整名称。

**参数**

- `name`: 节点 RPC 或钱包 API 返回的完整链名。

**返回值** 对链名的 UTF-8 字节做域分离哈希，得到 48 字节结果。

### network_of {#network_of}

```python
def network_of(name: str) -> str
```

从完整链名判断地址网络类别。

**参数**

- `name`: 完整链名。测试网和开发网名称可以带连字符后缀。

**返回值** `main`、`test` 或 `dev`。主网名称必须是 `bombyx-mainnet`。

**异常**

- `BombyxError`: 链名无法对应到支持的网络。

### address_of_policy {#address_of_policy}

```python
def address_of_policy(policy: bytes) -> bytes
```

根据支付策略派生 32 字节地址。

**参数**

- `policy`: 策略编码字节，包含版本和签名算法。

**返回值** 策略的 32 字节域分离哈希。

**异常**

- `BombyxError`: 策略格式、密钥数量、阈值或长度无效，或阈值策略中的密钥未严格递增排列。

### address_to_text {#address_to_text}

```python
def address_to_text(net: str, addr: bytes) -> str
```

将 32 字节地址按指定网络编码为版本零的 Bech32m 文本。

**参数**

- `net`: 网络类别，取 `main`、`test` 或 `dev`。
- `addr`: 32 字节原始地址。

**返回值** 带网络前缀和校验和的地址文本。

**异常**

- `BombyxError`: 地址长度不等于 32 字节。
- `KeyError`: 不支持 `net` 指定的网络。

### address_from_text {#address_from_text}

```python
def address_from_text(text: str) -> tuple[str, bytes]
```

解码 Bech32m 地址并检查所属网络。

**参数**

- `text`: 全小写或全大写的地址文本。

**返回值** 由网络类别和 32 字节原始地址组成的二元组。

**异常**

- `BombyxError`: 地址大小写混用，或字符、长度、分隔符、校验和、网络前缀、版本、填充无效。

### parse_address {#parse_address}

```python
def parse_address(s: str, net: str) -> bytes
```

解析十六进制或 Bech32m 地址。仅对 Bech32m 文本核对网络。

**参数**

- `s`: 64 位小写十六进制串或 Bech32m 地址文本。
- `net`: Bech32m 地址应属的网络类别。十六进制输入跳过网络检查。

**返回值** 32 字节原始地址。

**异常**

- `BombyxError`: 地址格式错误或网络不符。

## 交易

### encode_tx {#encode_tx}

```python
def encode_tx(tx: dict) -> bytes
```

编码完整交易，包含签名和见证数据。

**参数**

- `tx`: 交易字典。`kind` 取 `coinbase`、`transfer`、`order`、`deploy` 或 `call`，金额以原子为单位，使用十进制字符串。

**返回值** 包含版本字节的完整交易规范编码。

**异常**

- `BombyxError`: 字段、取值范围、见证格式或大小限制不符合要求。

**示例**

```python
from bombyx import decode_tx, encode_tx
tx = {"kind": "coinbase", "height": "1", "outputs": [
    {"value": "100000000", "lock": {"type": "pay", "address": "11" * 32}}
]}
raw = encode_tx(tx)
assert decode_tx(raw) == tx
```

### encode_stripped {#encode_stripped}

```python
def encode_stripped(tx: dict) -> bytes
```

编码用于计算交易 ID 的剥离版本。

**参数**

- `tx`: 含有效见证结构的完整交易字典，金额为十进制原子数字符串。

**返回值** 带版本号且已移除全部见证的交易字节。

**异常**

- `BombyxError`: 完整交易或其见证编码失败。

### decode_tx {#decode_tx}

```python
def decode_tx(b: bytes | str) -> dict
```

解码完整交易并拒绝尾随字节。

**参数**

- `b`: 完整交易字节或小写十六进制串。

**返回值** 交易字典。字节字段使用十六进制，64 位无符号整数和原子金额使用十进制字符串。

**异常**

- `BombyxError`: 十六进制、版本、标志、标签、长度、金额或见证格式无效，或输入被截断、含多余字节。

### txid {#txid}

```python
def txid(tx: dict) -> str
```

计算剥离交易的 48 字节交易 ID。

**参数**

- `tx`: 完整交易字典，金额为十进制原子数字符串。

**返回值** 48 字节交易 ID，编码为 96 位小写十六进制串。

**异常**

- `BombyxError`: 交易或见证无法编码。

### wtxid {#wtxid}

```python
def wtxid(tx: dict) -> str
```

计算包含见证数据的完整交易 ID。

**参数**

- `tx`: 完整交易字典，金额为十进制原子数字符串。

**返回值** 48 字节见证交易 ID 的小写十六进制形式。

**异常**

- `BombyxError`: 交易或见证无法编码。

### signed_inputs {#signed_inputs}

```python
def signed_inputs(tx: dict) -> list
```

返回需要签名的输入，保持原始顺序。

**参数**

- `tx`: 包含 `kind` 和输入列表的交易字典。

**返回值** 出块奖励交易返回新空列表，转账返回原 `inputs`，其他交易返回原 `funding`。不做校验。

**异常**

- `KeyError`: 缺少 `kind` 或对应输入字段。

### encode_output {#encode_output}

```python
def encode_output(o: dict) -> bytes
```

将一个交易输出编码为规范字节序列。

**参数**

- `o`: 输出字典。`value` 为十进制原子数字符串，`lock` 为支付、保证金或托管锁字典。

**返回值** 不带交易外层结构的输出规范编码。

**异常**

- `BombyxError`: 输出字段、锁、金额或字节字段无效。

### decode_output {#decode_output}

```python
def decode_output(b: bytes | str) -> dict
```

解码一个完整的交易输出，拒绝尾随字节。

**参数**

- `b`: 输出字节或小写十六进制串。

**返回值** 包含十进制原子数字符串 `value` 和解码后锁的字典。

**异常**

- `BombyxError`: 十六进制、标志、锁标签或金额无效，或输入被截断、含多余字节。

### sighash {#sighash}

```python
def sighash(chain: bytes, tx: dict, spent: list, index: int) -> bytes
```

计算指定输入的签名摘要，绑定链 ID 和按输入顺序排列的已花费输出。

**参数**

- `chain`: 链 ID 字节，通常为 `chain_id` 返回的 48 字节。此处不检查长度。
- `tx`: 完整交易字典，金额为十进制原子数字符串。
- `spent`: 按待签名输入排序的已花费输出字典列表，每个输入对应一个输出，金额为十进制原子数字符串。
- `index`: 待签名输入的索引，从零开始。

**返回值** 绑定链、剥离见证后的交易、全部已花费输出及输入索引的 48 字节摘要。

**异常**

- `BombyxError`: 数量不符、索引无效或编码失败。
- `KeyError`: 交易缺少 `kind` 或待签名输入字段。

## 订单授权

### order_id {#order_id}

```python
def order_id(terms: dict, first_input: dict) -> str
```

根据订单条款和首个出资输出引用派生 48 字节订单 ID。

**参数**

- `terms`: `encode_terms` 接受的订单条款。
- `first_input`: 前序输出，包含 48 字节十六进制 `txid` 和 16 位无符号整数 `index`。

**返回值** 48 字节订单 ID 的小写十六进制形式。

**异常**

- `BombyxError`: 字段缺失、多余、格式错误或越界。

### encode_terms {#encode_terms}

```python
def encode_terms(t: dict) -> bytes
```

对 AI 服务订单条款进行规范二进制编码。

**参数**

- `t`: 条款字典。`customer`、`provider`、`gateway`、`arbitrator` 为 32 字节十六进制地址，`budget`、`bond_required`、`dispute_deposit`、`max_penalty` 为十进制原子数字符串，`challenge_blocks`、`review_blocks`、`arb_blocks` 为整数区块数。

**返回值** 编码后的条款字节。

**异常**

- `BombyxError`: 键、编码或数值范围无效。

### decode_terms {#decode_terms}

```python
def decode_terms(b: bytes) -> dict
```

从完整的二进制记录解码订单条款。

**参数**

- `b`: 订单条款的规范二进制编码。

**返回值** 条款字典，地址为小写十六进制串，金额为十进制原子数字符串，时长为整数区块数。

**异常**

- `BombyxError`: 输入被截断、含多余字节，或金额超过 `MAX_AMOUNT`。

### AUTH_KINDS {#AUTH_KINDS}

```python
AUTH_KINDS: tuple[str, ...] = (
    ('receipt', 'batch', 'close', 'start', 'avail', 'dispute', 'ruling')
)
```

支持的 AI 服务订单授权类型列表。

### auth_message {#auth_message}

```python
def auth_message(chain: bytes, order: str, kind: str, fields: dict) -> bytes
```

根据链 ID、订单 ID、授权类型和字段构造待签名的消息摘要。

**参数**

- `chain`: 链 ID 字节，通常为 `chain_id` 返回的 48 字节。
- `order`: 48 字节小写十六进制订单 ID。
- `kind`: `AUTH_KINDS` 中的一种。
- `fields`: 各类授权所需的字符串字段。`receipt` 需 seq、cumulative，`batch` 需 seq、cumulative、price、deliver_by、input，`close` 需 cumulative，`start` 需 party，`avail` 需 seq、result，`dispute` 需 seq，`ruling` 需 seq、for_provider、penalty。金额为十进制原子数，seq 为无符号十进制序号，deliver_by 为十进制区块高度，input 和 result 为 48 字节十六进制承诺，for_provider 为 "0" 或 "1"，party 为 "customer" 或 "provider"。`start` 的 party 只校验，不计入摘要。

**返回值** 可供签名的域分离消息摘要字节。

**异常**

- `BombyxError`: 类型、字段名、字段值或订单编码无效。此处不检查链 ID 长度。

**示例**

```python
from bombyx import auth_message, chain_id

digest = auth_message(
    chain_id("bombyx-testnet"), "ab" * 48, "receipt",
    {"seq": "1", "cumulative": "100000000"},
)
```

### encode_auth {#encode_auth}

```python
def encode_auth(a: dict) -> bytes
```

编码由支付策略和签名组成的单密钥授权。

**参数**

- `a`: 只含小写十六进制 `policy` 和 `signature` 的字典。策略以 0103 开头，长 1954 字节，签名长 3309 字节。

**返回值** 带长度前缀的策略字节，随后是带长度前缀的签名字节。

**异常**

- `BombyxError`: 字段、十六进制、策略前缀或长度无效。

### decode_auth {#decode_auth}

```python
def decode_auth(b: bytes | str) -> dict
```

解码完整的单密钥授权，验签需另行完成。

**参数**

- `b`: 二进制授权或其小写十六进制形式。

**返回值** 包含小写十六进制 `policy` 和 `signature` 的字典。

**异常**

- `BombyxError`: 十六进制、策略前缀、长度或二进制编码无效，包括截断或多余字节。

### auth_signer {#auth_signer}

```python
def auth_signer(a: dict) -> str
```

从授权中公开的单密钥策略派生签名人地址。

**参数**

- `a`: 含 1954 字节小写十六进制策略的授权字典。此处不检查签名。

**返回值** 签名者 32 字节地址哈希的小写十六进制形式。

**异常**

- `KeyError`: 缺少 `policy`。
- `BombyxError`: 策略的十六进制、长度或前缀无效。

### AuthFile {#AuthFile}

```python
AuthFile(kind: str, order: str, fields: dict, auth: dict)
```

解析后的订单授权文件，仍需验证签名。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `kind` | `str` | 授权类型，构造时不校验。 |
| `order` | `str` | 获授权的 AI 服务订单 ID。 |
| `fields` | `dict` | 不含 kind、order 和 auth 的消息字段。 |
| `auth` | `dict` | 与消息关联的策略和签名。 |

**参数**

- `kind`: `AUTH_KINDS` 中的授权类型。
- `order`: 48 字节小写十六进制订单 ID。
- `fields`: `auth_message` 接受的该类型字符串字段，金额为十进制原子数。
- `auth`: 含小写十六进制策略和签名的字典。

#### AuthFile.format {#AuthFile.format}

```python
def format() -> str
```

按字段名排序，序列化为以换行结尾的 `bombyx-auth v1` 文本。

**返回值** 含文件头、类型、订单、排序后的字段和授权编码的文件文本。

**异常**

- `BombyxError`: 无法编码授权策略或签名。

#### AuthFile.check {#AuthFile.check}

```python
def check(chain: bytes, signer: str, order: str, kind: str, fields: dict) -> bytes
```

核对字段和签名人并返回消息摘要，仍需独立验证签名。

**参数**

- `chain`: 计算摘要使用的链 ID 字节。
- `signer`: 预期签名者的 32 字节小写十六进制地址哈希。
- `order`: 预期的 48 字节小写十六进制订单 ID。
- `kind`: 预期的授权类型。
- `fields`: 该类型预期的字符串字段，金额为十进制原子数。

**返回值** 供独立验签的 48 字节摘要。

**异常**

- `BombyxError`: 类型、订单、字段或签名者不符，或消息、策略编码无效。
- `KeyError`: 授权缺少策略。

### parse_auth_file {#parse_auth_file}

```python
def parse_auth_file(text: str) -> AuthFile
```

解析 `bombyx-auth v1` 文本并检查文件结构，支持 LF 和 CRLF 换行。

**参数**

- `text`: 首行为文件头，后续每行一对以空格分隔的键值。键可重排但不可重复，支持 LF 和 CRLF 换行。

**返回值** 字段和授权编码已校验的 `AuthFile`，尚未验签。

**异常**

- `BombyxError`: 文件头、行格式、键集合、类型、值、订单 ID、策略或签名编码无效。

## 智能合约

### min_balance {#min_balance}

```python
def min_balance(length: int) -> int
```

按账户数据字节数和固定开销计算最低余额，单位为 atom。

**参数**

- `length`: 账户数据字节数，取非负整数。

**返回值** 整数原子数，等于 `(400 + length) * 1000`。

**异常**

- `BombyxError`: `length` 为负数或非整数。

### deploy_deposit {#deploy_deposit}

```python
def deploy_deposit(code_len: int) -> int
```

根据程序代码大小计算部署所需的押金。

**参数**

- `code_len`: 程序代码字节数，取非负整数。

**返回值** 代码账户和 33 字节元数据账户的存储押金总额，单位为原子。

**异常**

- `BombyxError`: `code_len` 为负数或非整数。

### IdlType {#IdlType}

```python
IdlType(t: str, n: int = 0)
```

合约 IDL 中指令参数和事件字段的类型。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `t` | `str` | IDL 类型名。 |
| `n` | `int` | `bytes` 或 `array` 的字节长度约束。 |

**参数**

- `t`: 类型名可取 `u8`、`u16`、`u32`、`u64`、`bool`、`id`、`bytes` 或 `array`，构造时不校验。
- `n`: `bytes` 的最大字节数或 `array` 的固定字节数，其他类型忽略此项。

#### IdlType.fixed_len {#IdlType.fixed_len}

```python
def fixed_len() -> int | None
```

返回定长类型的字节数，变长类型返回 `None`。

**返回值** 固定字节数。带长度前缀的 `bytes` 返回 `None`。

**异常**

- `KeyError`: 不支持该类型名。

### Idl {#Idl}

```python
Idl(
    name: str,
    version: str,
    instructions: list,
    events: list,
    errors: list,
    accounts: list = field(default_factory=list),
)
```

合约接口及其指令、事件和错误定义。直接构造时不校验输入。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `str` | 合约包名。 |
| `version` | `str` | 合约包版本。 |
| `instructions` | `list` | 指令及其账户和参数定义。 |
| `events` | `list` | 事件主题及有序字段定义。 |
| `errors` | `list` | 有名称的程序错误码。 |
| `accounts` | `list` | 通过 `#[state]` 声明的账户数据布局。 |

**参数**

- `name`: 合约包名。
- `version`: 合约包版本。
- `instructions`: 指令字典列表，每项含 `tag`、`name`、`accounts`（名称、可写、签名者）和 `args`（名称与 IdlType 对）。
- `events`: 事件字典列表，每项含 `name`、十六进制 `topic` 和 `fields`（名称与 IdlType 对）。
- `errors`: 程序错误字典列表，每项含 `name` 和整数 `code`。
- `accounts`: 状态字典列表，每项含 `name`、`tag`（整数或 None）、`trailing` 和 `fields`（名称与 IdlType 对）。格式 1 为空列表。

#### Idl.error_name {#Idl.error_name}

```python
def error_name(code: int) -> str | None
```

根据错误码查找程序声明的错误名。

**参数**

- `code`: 待查的整数程序错误码。

**返回值** 匹配的错误名，找不到则返回 `None`。

### parse_idl {#parse_idl}

```python
def parse_idl(text: str) -> Idl
```

解析并校验格式 1 或 2 的 IDL JSON。未知键、重复声明和不支持的类型都会导致解析失败。

**参数**

- `text`: 不超过 16 KiB 的 UTF-8 JSON 文本，键须与要求完全一致。

**返回值** 已校验指令、固定大小事件和具名错误的 `Idl`。

**异常**

- `BombyxError`: JSON、键、类型、名称、长度、标签、主题、错误码或唯一性约束无效。

**示例**

```python
from bombyx import encode_instruction, parse_idl

idl = parse_idl('''{
    "bombyx_idl": 2, "name": "counter", "version": "1.0.0",
    "instructions": [{"tag": 0, "name": "increment", "accounts": [],
                      "args": [{"name": "amount", "type": "u64"}]}],
    "accounts": [], "events": [], "errors": []
}''')
data = encode_instruction(idl, "increment", {"amount": "1"})
```

### encode_instruction {#encode_instruction}

```python
def encode_instruction(idl: Idl, ix: str, args: dict, network: str | None = None) -> bytes
```

编码一个字节的指令标签，随后按 IDL 声明顺序编码参数。

**参数**

- `idl`: 已校验的合约接口。
- `ix`: 指令名。
- `args`: 与参数名精确匹配的字典。整数可用整数值或规范十进制串，布尔值可用布尔类型或 `true`、`false` 字符串，字节可用 bytes、bytearray 或带 `hex:`、`text:` 前缀的字符串。ID 可用 32 字节、64 位十六进制串，或搭配 `network` 的地址文本。
- `network`: 使用地址文本作为 ID 参数时预期的网络类别。

**返回值** 以单字节标签开头的指令数据。

**异常**

- `BombyxError`: 指令或参数名未知，缺少参数，或参数类型、范围、大小、地址无效。

### decode_account {#decode_account}

```python
def decode_account(idl: Idl, data: bytes) -> dict | None
```

按匹配的 IDL 状态布局解码账户数据。类型字节匹配的唯一带标签布局优先；否则必须恰有一个无标签布局与长度匹配。返回状态名 `name` 和有序字段 `fields`，无法唯一匹配时返回 `None`。

**参数**

- `idl`: 含账户布局且已校验的接口。
- `data`: 原始账户数据。

**返回值** 含状态 `name` 和有序 `fields` 键值对的字典。整数为十进制串，布尔值为 `true` 或 `false`，ID 和数组为十六进制，字节带 `text:` 或 `hex:` 前缀。无法唯一匹配布局时返回 `None`。

### decode_event {#decode_event}

```python
def decode_event(idl: Idl, log: bytes) -> dict | None
```

按八字节主题和 IDL 解码 `EVT` 日志。无法解码时返回 `None`。

**参数**

- `idl`: 含事件定义且已校验的接口。
- `log`: 以 `EVT` 及 8 字节事件主题开头的原始日志字节。

**返回值** 含 `name` 和有序 `fields` 键值对的字典。整数为十进制串，布尔值为 `true` 或 `false`，其他值为十六进制。前缀或主题无法识别、长度不符或布尔字节无效时返回 `None`。

### loader_id {#loader_id}

```python
def loader_id() -> str
```

派生内置合约加载器的 32 字节 ID。

### program_meta_id {#program_meta_id}

```python
def program_meta_id(program: str) -> str
```

根据程序 ID 派生元数据账户 ID。

**参数**

- `program`: 64 位小写十六进制程序 ID。

**返回值** 64 位小写十六进制元数据账户 ID。

**异常**

- `BombyxError`: 程序 ID 不是有效的 32 字节小写十六进制串。

### program_id {#program_id}

```python
def program_id(txid: str, index: int) -> str
```

根据部署交易 ID 和索引派生 32 字节程序 ID。

**参数**

- `txid`: 96 位小写十六进制部署交易 ID。
- `index`: 16 位无符号部署索引。

**返回值** 64 位小写十六进制程序 ID。

**异常**

- `BombyxError`: 交易 ID 或索引无效。

### salted_program_id {#salted_program_id}

```python
def salted_program_id(authority: str, salt: str, code: bytes) -> str
```

派生加盐部署的程序 ID；在所有网络上相同。

**参数**

- `authority`: 部署者地址哈希，64 位小写十六进制。
- `salt`: 32 字节盐值，64 位小写十六进制。
- `code`: 部署的 WebAssembly 代码。

**返回值** 程序 ID，64 位小写十六进制。

**异常**

- `BombyxError`: authority 或 salt 无效时抛出。

### system_program_id {#system_program_id}

```python
def system_program_id(name: str) -> str
```

派生创世状态中预置的系统程序的 ID。

**参数**

- `name`: 系统程序名称。

**返回值** 程序 ID，64 位小写十六进制。

### SYSTEM_PROGRAMS {#SYSTEM_PROGRAMS}

```python
SYSTEM_PROGRAMS: dict[str, str] = (
    {'brc1': '219e270215571df4e34537b6ac6dbe878d0089864d55dc039de92e6790c89a1b',
     'multisig': 'b0ba78821855e2a0bab52c550de94bc008cf8ba60c4ec098c69d7205ae42c333',
     'escrow': 'f13698677daa5b3b9c68d2b0974677648981bbe5a9eb396134d6dea8e3bcae67',
     'airdrop': '67eb3bd7f4df4c895801b80e972a850ec65c657372bb7092dffc14bfba77c8c1',
     'wbomx': '35a45e1d124b4799269eb8bada34c0251756758c2158856a4554c85d64ce258d'}
)
```

创世状态预置的系统程序 ID，按名称索引：BRC-1 代币、多签金库、托管报价、Merkle 空投与 Wrapped BOMX。

### encode_seeds {#encode_seeds}

```python
def encode_seeds(seeds: list) -> bytes
```

编码种子列表，用一个字节表示数量，并在每个种子前写入单字节长度。

**参数**

- `seeds`: 最多 16 个字节序列，每个不超过 32 字节，允许空种子。

**返回值** 含种子数量的编码字节，空列表也保留数量。

**异常**

- `BombyxError`: 种子过多或有种子超过 32 字节。

### decode_seeds {#decode_seeds}

```python
def decode_seeds(b: bytes) -> list
```

解码完整种子列表，并检查数量和长度限制。

**参数**

- `b`: 以单字节种子数量开头的编码字节。

**返回值** 按编码顺序排列的种子字节串列表。

**异常**

- `BombyxError`: 输入为空、被截断、含多余字节，或种子超过 16 个、单个超过 32 字节。

### pda {#pda}

```python
def pda(program: str, seeds: list) -> str
```

根据程序 ID 和有序种子列表派生程序派生地址（PDA）。

**参数**

- `program`: 64 位小写十六进制程序 ID。
- `seeds`: 最多 16 个字节序列，每个不超过 32 字节。

**返回值** 64 位小写十六进制账户 ID。

**异常**

- `BombyxError`: 程序 ID、种子数量或种子长度无效。

## 交易核验

### Checked {#Checked}

```python
Checked(
    tx: dict,
    txid: str,
    spent: list,
    inputs_total: int,
    paid: int,
    locked: int,
    change: int,
    change_address: str | None,
    fee: int,
)
```

核验后解码的交易及本地计算的金额，金额以 atom 计。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `tx` | `dict` | 解码后的交易，金额为十进制原子数字符串。 |
| `txid` | `str` | 重新计算的交易 ID。 |
| `spent` | `list` | 核验所用的已花费输出解码结果。 |
| `inputs_total` | `int` | 输入总额，单位为原子。 |
| `paid` | `int` | 向指定收款人支付的原子数。 |
| `locked` | `int` | 为合约存储押金预留的原子数。 |
| `change` | `int` | 作为找零返还的原子数。 |
| `change_address` | `str \| None` | 找零地址，此处不核验归属。 |
| `fee` | `int` | 计算所得的交易手续费，单位为原子。 |

**参数**

- `tx`: 解码后的交易字典。
- `txid`: 重新计算的交易 ID，使用小写十六进制。
- `spent`: 钱包 API 提供的已花费输出解码结果。
- `inputs_total`: 所提供输入的总额，单位为原子。
- `paid`: 收款人所得原子总数。合约核验时为零。
- `locked`: 合约押金原子数。支付核验时为零。
- `change`: 找零输出总额，单位为原子。
- `change_address`: 原始十六进制找零地址，无找零时为 `None`。
- `fee`: 输入总额减去输出和押金，单位为原子。

### check_payment {#check_payment}

```python
def check_payment(p: dict, to: str, amount: int, max_fee: int | None = None) -> Checked
```

核对已准备交易的收款地址、付款金额、找零和手续费。

**参数**

- `p`: 钱包预备交易字典，含 `tx_hex`、`txid` 和按待签名输入顺序排列的 `spent_hex`。
- `to`: 收款人原始地址，使用 64 位小写十六进制。
- `amount`: 准确付款金额，单位为原子。
- `max_fee`: 手续费上限，单位为原子。`None` 表示不限。

**返回值** 解码后的交易及收支明细。其他输出只能转到一个找零地址，此处不核验其归属。

**异常**

- `BombyxError`: 编码、交易类型或 ID、已花费输出、收款总额、输出锁或收支不符，或手续费超过 `max_fee`。
- `KeyError`: 缺少预备交易响应或交易必需字段。

### check_call {#check_call}

```python
def check_call(
    p: dict,
    program: str,
    accounts: list,
    data: str,
    deposit: dict | None = None,
    gas_limit: int | None = None,
    gas_price: int | None = None,
    max_fee: int | None = None,
) -> Checked
```

核对程序、账户顺序、可写权限、指令数据和存款，检查指定的 gas 与手续费限制。

**参数**

- `p`: 钱包预备交易字典，含 `tx_hex`、`txid` 和按待签名输入顺序排列的 `spent_hex`。
- `program`: 预期的 64 位小写十六进制程序 ID。
- `accounts`: 按顺序排列的账户字典，每项含 `id` 和 `writable`。
- `data`: 预期指令字节的十六进制串，忽略大小写。
- `deposit`: 预期押金的 `account` 索引（从零开始）和 `amount` 原子数，传 `None` 要求无押金。
- `gas_limit`: 预期 gas 上限，传 `None` 跳过核验。
- `gas_price`: 预期每单位 gas 的原子数，传 `None` 跳过核验。
- `max_fee`: 手续费上限，单位为原子。`None` 表示不限。

**返回值** 解码后的交易及收支明细，押金计入锁定额。输出只能转到一个找零地址，此处不核验其归属。

**异常**

- `BombyxError`: 编码、交易标识、已花费输出、调用字段、押金、输出锁或收支不符，或手续费超过 `max_fee`。
- `KeyError`: 缺少预备交易响应、账户或押金必需字段。

### check_deploy {#check_deploy}

```python
def check_deploy(p: dict, code: str, max_fee: int | None = None) -> Checked
```

验证部署代码及找零输出，计算并检查部署成本。

**参数**

- `p`: 钱包预备交易字典，含 `tx_hex`、`txid` 和按待签名输入顺序排列的 `spent_hex`。
- `code`: 预期程序字节的十六进制串，忽略大小写。
- `max_fee`: 手续费上限，单位为原子。`None` 表示不限。

**返回值** 解码后的交易及收支明细，代码和元数据的存储押金计入锁定额。输出只能转到一个找零地址，此处不核验其归属。

**异常**

- `BombyxError`: 编码、交易标识、已花费输出、代码、输出锁或收支不符，或手续费超过 `max_fee`。
- `KeyError`: 缺少预备交易响应或交易必需字段。

## 节点 RPC

### RpcError {#RpcError}

```python
class RpcError(Exception)
```

节点返回的 JSON-RPC 错误，包含错误码和可选的附加信息。

#### RpcError() {#RpcError.constructor}

```python
RpcError(code: int, message: str, data: object = None)
```

创建 `RpcError` 实例。

**参数**

- `code`: JSON-RPC 数字错误码。
- `message`: 可读的错误说明。
- `data`: 可选的错误详情。

**属性**

- `code`: JSON-RPC 数字错误码。
- `message`: 节点返回或本地响应校验产生的错误说明。
- `data`: 可选的错误详情。

### read_cookie {#read_cookie}

```python
def read_cookie(path: str) -> tuple[str, str]
```

从 UTF-8 cookie 文件读取节点 RPC 凭据。

**参数**

- `path`: 包含以冒号分隔的用户名和密码的文件。

**返回值** 去除文件首尾空白后得到的用户名和密码二元组。

**异常**

- `BombyxError`: 缺少冒号、用户名或密码。
- `OSError`: 无法读取文件。
- `UnicodeDecodeError`: 文件未使用 UTF-8 编码。

### local_node_cookie {#local_node_cookie}

```python
def local_node_cookie(port: int = 18545) -> str
```

返回 `reel node` 为指定 RPC 端口写入的 cookie 文件路径。

**参数**

- `port`: 本地节点的 RPC 端口，`reel node` 使用 18545。

**返回值** 若 `$XDG_CACHE_HOME` 是绝对路径，返回 `$XDG_CACHE_HOME/bombyx/reel/rpc-<port>.cookie`。否则在 macOS 上以 `~/Library/Caches` 为根目录，其他平台以 `~/.cache` 为根目录。

### local_node {#local_node}

```python
def local_node(port: int = 18545, timeout: float = 30.0) -> NodeRpc
```

为 `reel node` 启动的本地开发网创建客户端。

**参数**

- `port`: 本地节点的 RPC 端口，`reel node` 使用 18545。
- `timeout`: HTTP 和 WebSocket 连接超时秒数。

**返回值** 使用节点 cookie 认证的 `http://127.0.0.1:<port>` 客户端。创建时不访问节点。

**异常**

- `FileNotFoundError`: 指定端口没有 `reel node` 的 cookie。
- `BombyxError`: cookie 格式错误。

**示例**

```python
from bombyx import local_node

height = local_node().getinfo()["height"]
```

### NodeRpc {#NodeRpc}

```python
class NodeRpc
```

节点 RPC 客户端，可通过 HTTP 读取链上数据、提交交易，并使用 WebSocket 订阅事件。

**示例**

```python
from bombyx import NodeRpc

rpc = NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
height = rpc.getinfo()["height"]
```

#### NodeRpc() {#NodeRpc.constructor}

```python
NodeRpc(
    url: str,
    user: str | None = None,
    password: str | None = None,
    cookie_file: str | None = None,
    timeout: float = 30.0,
)
```

创建 `NodeRpc` 实例。

**参数**

- `url`: HTTP 或 HTTPS 端点。
- `user`: 可选的 HTTP Basic 认证用户名。
- `password`: 与用户名配对的密码。
- `cookie_file`: 可选的凭据文件，与用户名和密码互斥。
- `timeout`: HTTP 和 WebSocket 连接超时秒数。

**异常**

- `ValueError`: URL 无效或同时提供两种凭据。
- `BombyxError`: cookie 缺少凭据。
- `OSError`: 无法读取 cookie 文件。
- `UnicodeDecodeError`: cookie 文件未使用 UTF-8 编码。

**属性**

- `url`: 规范化后的 HTTP 端点，以斜杠结尾。
- `tls`: 连接是否使用 TLS。
- `host`: WebSocket 连接使用的主机。
- `port`: WebSocket 连接使用的 TCP 端口。
- `timeout`: HTTP 和 WebSocket 连接超时秒数。

#### NodeRpc.call {#NodeRpc.call}

```python
def call(method: str, params: list | dict | None = None) -> object
```

按方法名和参数发起单个 JSON-RPC 调用。

**参数**

- `method`: 节点 RPC 参考中的方法名。
- `params`: 位置参数列表或具名参数字典，传 None 省略参数。

**返回值** 解码后的 JSON 结果，缺少结果字段时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `TypeError`: 参数无法序列化为 JSON。

#### NodeRpc.batch {#NodeRpc.batch}

```python
def batch(calls: list) -> list
```

发送一批最多 50 个调用并按请求顺序返回各项结果。

**参数**

- `calls`: `(method, params)` 二元组序列，params 可为 None。

**返回值** 按输入顺序排列的结果，单项错误和缺失的响应以 RpcError 表示。

**异常**

- `ValueError`: 批量大小超出 1 至 50，二元组格式错误或 JSON 解码失败。
- `RpcError`: 服务端拒绝整批请求或只返回单个响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `TypeError`: 参数无法序列化或响应不可迭代。

#### NodeRpc.websocket {#NodeRpc.websocket}

```python
def websocket(timeout: float | None = None) -> RpcSocket
```

建立用于 RPC 调用和订阅的 WebSocket 连接。

**参数**

- `timeout`: 读取超时秒数，None 表示无限等待。

**返回值** 已连接的 RpcSocket，用完后请关闭或使用上下文管理器。

**异常**

- `ApiError`: 服务端拒绝升级到 WebSocket。
- `WsClosed`: 初始握手无效。
- `OSError`: 连接或握手失败、超时。

#### NodeRpc.subscribe {#NodeRpc.subscribe}

```python
def subscribe(topic: str, timeout: float | None = None) -> Subscription
```

为指定主题建立独立的 WebSocket 订阅。

**参数**

- `topic`: `newtip`、`newtx` 或 `addr:<address>`。
- `timeout`: 读取超时秒数，None 表示无限等待。

**返回值** 关闭时一并关闭连接的 Subscription。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `WsClosed`: 连接关闭或 WebSocket 协议校验失败。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `ApiError`: 服务端拒绝升级到 WebSocket。

#### NodeRpc.getinfo {#NodeRpc.getinfo}

```python
def getinfo() -> dict
```

获取节点版本、网络、链 ID、高度、链尖和内存池状态。

**返回值** 网络、链尖的账本高度和挖矿高度、最新已最终确认的账本高度、对等节点及内存池状态。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getpeers {#NodeRpc.getpeers}

```python
def getpeers() -> dict
```

获取已连接的节点及地址簿统计。

**返回值** 对等节点列表和地址簿统计。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getblockhash {#NodeRpc.getblockhash}

```python
def getblockhash(height: int) -> str | None
```

根据主链高度查找区块 ID。

**参数**

- `height`: 区块高度，取整数。

**返回值** 十六进制区块 ID，不存在时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getseat {#NodeRpc.getseat}

```python
def getseat(mining_height: int) -> dict | None
```

按挖矿高度查询主链上的挖矿区块席位。

**参数**

- `mining_height`: 挖矿高度，取整数。

**返回值** 挖矿区块 ID、挖矿高度及状态（`pending`、`paid` 或 `burned`），不存在时返回 None。状态在 500 个挖矿区块后结算奖励时确定。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getsettlement {#NodeRpc.getsettlement}

```python
def getsettlement(block: int | str) -> list[dict] | None
```

按挖矿高度升序列出主链上指定账本区块结算的席位。

**参数**

- `block`: 最佳链账本高度或十六进制区块 ID。

**返回值** 已结算席位的状态、奖励和费用（十进制原子数）以及该区块创建的输出。区块不在最佳链上时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getblock {#NodeRpc.getblock}

```python
def getblock(block: int | str, verbosity: int = 1) -> str | dict | None
```

按高度或 ID 读取区块。

**参数**

- `block`: 最佳链高度或十六进制区块 ID。
- `verbosity`: 0 返回十六进制，1 返回含交易 ID 的摘要，2 包含完整交易。

**返回值** 区块十六进制串，或包含账本与挖矿高度、最终性、所含挖矿区块及交易 ID 的摘要字典。挖矿区块的出块奖励交易排在最前，区块不存在时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getblockheader {#NodeRpc.getblockheader}

```python
def getblockheader(block: int | str) -> dict | None
```

按高度或 ID 获取区块头。

**参数**

- `block`: 最佳链高度或十六进制区块 ID。

**返回值** 含链上位置、最终性和十六进制编码的区块头字典，不存在时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.gettx {#NodeRpc.gettx}

```python
def gettx(txid: str) -> dict | None
```

按交易 ID 查询已确认的交易。

**参数**

- `txid`: 96 位十六进制交易 ID。

**返回值** 交易十六进制串、账本和挖矿高度、区块、位置及 `final`，不存在时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.txstatus {#NodeRpc.txstatus}

```python
def txstatus(txid: str, hex: str | None = None) -> dict
```

查询交易是否已确认、位于内存池或未知。

**参数**

- `txid`: 96 位十六进制交易 ID。
- `hex`: 可选的交易十六进制串，用于区分交易缺失和冲突。

**返回值** 状态字典。`confirmed` 包含 `height`、`final` 和 `block`。未传交易十六进制串且查不到交易时状态为未知。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getutxos {#NodeRpc.getutxos}

```python
def getutxos(address: str, timed: bool = False) -> list[dict]
```

查询地址尚未花费的已确认输出，排除内存池中已花费的输出。

**参数**

- `address`: 当前网络的 Bech32m 地址或 64 位十六进制串。
- `timed`: 同时列出已到解锁高度的锁定输出，这类输出带 `unlock`。

**返回值** 可花费输出字典列表，含十进制原子数和挖矿高度，不含未结算奖励（见 `getseat`）。锁定输出被花费时的锁为带 `unlock` 的锁定锁。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getpolicy {#NodeRpc.getpolicy}

```python
def getpolicy(address: str) -> dict | None
```

读取地址在最佳链上登记的花费策略。

登记后的地址再次花费时可用引用见证。

**参数**

- `address`: 当前网络的 Bech32m 地址或 64 位十六进制串。

**返回值** `{"policy": hex, "height": int}`，地址尚未花费过时为 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getaddresstxs {#NodeRpc.getaddresstxs}

```python
def getaddresstxs(address: str, before: str | None = None, limit: int = 50) -> dict
```

分页读取地址的已确认交易，使用上一页的游标继续查询。

**参数**

- `address`: 当前网络的 Bech32m 地址或 64 位十六进制串。
- `before`: 上一页游标，None 表示从最新记录开始。
- `limit`: 每页条数，节点接受 1 至 100。

**返回值** 含 txs 和下一页游标的字典，不含内存池交易。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.addressesused {#NodeRpc.addressesused}

```python
def addressesused(addresses: list) -> list[bool]
```

批量检查各地址是否在主链上收过款或付过款，结果与输入顺序一致。

**参数**

- `addresses`: 1 至 256 个网络 Bech32m 或十六进制地址。

**返回值** 按输入顺序排列的布尔值。已全部花费的地址也返回 True。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.sendrawtx {#NodeRpc.sendrawtx}

```python
def sendrawtx(hex: str) -> str
```

提交已签名的交易字节，成功时返回交易 ID。

**参数**

- `hex`: 完整已签名交易的十六进制编码。

**返回值** 96 位小写十六进制交易 ID。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: 交易解码失败或返回的交易 ID 不一致。

#### NodeRpc.testtx {#NodeRpc.testtx}

```python
def testtx(hex: str) -> dict
```

检查交易能否被节点接受，不将其加入内存池。

**参数**

- `hex`: 完整已签名交易的十六进制编码。

**返回值** 含 ok 和手续费、大小信息或错误说明的字典。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.estimatefee {#NodeRpc.estimatefee}

```python
def estimatefee(target_blocks: int = 6) -> dict
```

根据目标区块数估算费率。

**参数**

- `target_blocks`: 目标确认区块数。

**返回值** 含 atoms_per_byte 和采样区块数的字典。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getmempool {#NodeRpc.getmempool}

```python
def getmempool() -> list[str]
```

查询当前内存池。

**返回值** 十六进制交易 ID 列表。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getmempooltx {#NodeRpc.getmempooltx}

```python
def getmempooltx(txid: str) -> str | None
```

按交易 ID 获取内存池中的交易。

**参数**

- `txid`: 96 位十六进制交易 ID。

**返回值** 交易十六进制串，不存在时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getorder {#NodeRpc.getorder}

```python
def getorder(order_id: str) -> dict
```

按订单 ID 查询订单。

**参数**

- `order_id`: 96 位十六进制 AI 服务订单 ID。

**返回值** 挖矿高度、托管、保证金及内存池花费状态，输出保留十六进制形式。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getordersof {#NodeRpc.getordersof}

```python
def getordersof(address: str) -> dict
```

按参与方地址查询活跃的 AI 服务订单。

**参数**

- `address`: 客户、服务提供方、网关或仲裁方的 Bech32m 或十六进制地址。

**返回值** 链尖挖矿高度和含角色、托管详情的订单。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.getaccount {#NodeRpc.getaccount}

```python
def getaccount(id: str) -> dict | None
```

按 32 字节账户 ID 读取合约账户。

**参数**

- `id`: 64 位十六进制账户 ID。

**返回值** 归属、余额（十进制原子数）、可执行标志及数据十六进制串，或 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.program_idl {#NodeRpc.program_idl}

```python
def program_idl(program: str) -> Idl | None
```

读取程序注册的 IDL，未注册时返回 `None`。

**参数**

- `program`: 64 位十六进制程序 ID。

**返回值** 解析后的 Idl，程序未注册 IDL 时返回 None。

**异常**

- `BombyxError`: 已注册的 IDL 无效。

#### NodeRpc.fetch_account {#NodeRpc.fetch_account}

```python
def fetch_account(id: str, idl: Idl | None = None) -> dict | None
```

读取账户并用所属程序的 IDL 解码数据。

**参数**

- `id`: 64 位十六进制账户 ID。
- `idl`: 解码使用的 Idl，默认使用所有者注册的 IDL。

**返回值** `getaccount` 的结果，`state` 为解码数据（无匹配布局时为 None）。账户不存在时返回 None。

**示例**

```python
counter = rpc.fetch_account(counter_id)
print(counter["state"]["fields"])  # [["owner", "…"], ["value", "5"]]
```

#### NodeRpc.getreceipts {#NodeRpc.getreceipts}

```python
def getreceipts(block_id: str) -> list[dict] | None
```

读取指定区块内的合约执行回执。

**参数**

- `block_id`: 96 位十六进制区块 ID。

**返回值** 执行结果和日志，区块不在最佳链上时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.simulatecall {#NodeRpc.simulatecall}

```python
def simulatecall(
    program: str,
    accounts: list,
    data_hex: str,
    gas: int,
    deposit: dict | None = None,
    signers: list | None = None,
) -> dict
```

在节点当前状态上模拟合约调用，返回执行结果，不写入链上状态。

**参数**

- `program`: 64 位十六进制程序 ID。
- `accounts`: 按顺序排列的字典，每项含 id 和 writable。
- `data_hex`: 指令数据的十六进制编码。
- `gas`: 执行 gas 上限。
- `deposit`: 可选的 `{account, amount}`。account 是已声明的账户索引，amount 是十进制原子数字符串或将转为文本的整数。
- `signers`: 可选的签名者地址。首个地址接收退款，有押金时必填。

**返回值** 执行结果、日志、追加的输出及发生变化的账户。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `KeyError`: deposit 缺少 amount 字段。

#### NodeRpc.gettemplate {#NodeRpc.gettemplate}

```python
def gettemplate(payee: str) -> dict
```

为指定奖励地址请求挖矿模板。

**参数**

- `payee`: 当前网络的 Bech32m 或十六进制奖励地址。

**返回值** 模板 ID、挖矿高度、区块头十六进制串、奖励（十进制原子数）、锚点和投票密钥。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.submitwork {#NodeRpc.submitwork}

```python
def submitwork(header_hex: str, cert_version: int, cert_hex: str) -> dict
```

提交模板 ID、随机数和证明证书。

**参数**

- `header_hex`: 区块头的十六进制编码。
- `cert_version`: 证书版本号。
- `cert_hex`: 证书的十六进制编码。

**返回值** 挖矿区块 ID 和结果 `accepted` 或 `already_known`。本地不重新计算 ID。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.validateaddress {#NodeRpc.validateaddress}

```python
def validateaddress(s: str) -> dict
```

验证地址，返回网络类别和原始十六进制地址。

**参数**

- `s`: 待校验的地址文本。

**返回值** 含 valid 及可用的 network、hex 或 error 字段的字典。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.ban {#NodeRpc.ban}

```python
def ban(ip: str, seconds: int = 86400) -> bool
```

在指定时间内禁止目标地址连接。

**参数**

- `ip`: 要封禁的 IP 地址。
- `seconds`: 封禁秒数，节点接受 1 至 315360000。

**返回值** 成功时返回 True。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.unban {#NodeRpc.unban}

```python
def unban(ip: str) -> bool
```

解除对指定地址的连接限制。

**参数**

- `ip`: 要解除封禁的 IP 地址。

**返回值** 此 IP 地址此前是否被封禁。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.listbanned {#NodeRpc.listbanned}

```python
def listbanned() -> list[dict]
```

列出当前受限的地址。

**返回值** 含 ip 和 until 的字典列表，until 为以秒计的 Unix 时间戳。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### NodeRpc.stop {#NodeRpc.stop}

```python
def stop() -> str
```

请求节点停止运行。

**返回值** 节点确认消息，通常为 "stopping"。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `ApiError`: HTTP 请求被拒绝。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

### WsClosed {#WsClosed}

```python
class WsClosed(ConnectionError)
```

连接已关闭或 WebSocket 无效，包含关闭代码和原因。

#### WsClosed() {#WsClosed.constructor}

```python
WsClosed(code: int, reason: str = '')
```

创建 `WsClosed` 实例。

**参数**

- `code`: WebSocket 关闭码。
- `reason`: 可选的关闭原因。

**属性**

- `code`: WebSocket 关闭码，1006 表示异常关闭。
- `reason`: 可读的关闭原因。

### RpcSocket {#RpcSocket}

```python
class RpcSocket
```

在同一 WebSocket 上发送节点 RPC 请求并接收订阅事件。

#### RpcSocket() {#RpcSocket.constructor}

```python
RpcSocket(
    host: str,
    port: int,
    auth: str | None,
    connect_timeout: float = 10.0,
    timeout: float | None = None,
    tls: bool = False,
)
```

创建 `RpcSocket` 实例。

**参数**

- `host`: 节点主机名或 IP 地址。
- `port`: 节点 RPC 的 TCP 端口。
- `auth`: 完整的 Authorization 请求头值，或 None。
- `connect_timeout`: 连接和握手超时秒数。
- `timeout`: 后续读取的超时秒数，None 表示无限等待。
- `tls`: 使用 TLS（wss）连接。

**异常**

- `ApiError`: 节点拒绝升级到 WebSocket。
- `WsClosed`: 初始握手无效。
- `OSError`: 连接或握手失败、超时。

**属性**

- `ws`: 底层 WebSocket 连接，由 `close()` 关闭。

#### RpcSocket.call {#RpcSocket.call}

```python
def call(method: str, params: list | dict | None = None) -> object
```

通过已打开的连接发送一次 RPC 请求。

**参数**

- `method`: 节点 RPC 方法名。
- `params`: 位置参数列表或具名参数字典，传 None 省略参数。

**返回值** 匹配的结果，缺少结果字段时返回 None。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `WsClosed`: 连接关闭或 WebSocket 协议校验失败。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `TypeError`: 参数无法序列化为 JSON。

#### RpcSocket.subscribe {#RpcSocket.subscribe}

```python
def subscribe(topic: str) -> Subscription
```

订阅 `newtip`、`newtx` 或 `addr:<address>` 主题。

**参数**

- `topic`: `newtip`、`newtx` 或 `addr:<address>`。

**返回值** 共用此连接的 Subscription。关闭订阅后连接保持打开。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `WsClosed`: 连接关闭或 WebSocket 协议校验失败。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### RpcSocket.unsubscribe {#RpcSocket.unsubscribe}

```python
def unsubscribe(subscription: str) -> bool
```

丢弃队列中的事件并请求节点取消订阅。

**参数**

- `subscription`: 节点返回的订阅 ID。

**返回值** 节点是否报告该订阅原本存在。

**异常**

- `RpcError`: 节点拒绝请求或返回格式错误的 RPC 响应。
- `WsClosed`: 连接关闭或 WebSocket 协议校验失败。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### RpcSocket.next_event {#RpcSocket.next_event}

```python
def next_event(subscription: str | None = None) -> dict | tuple[str, dict]
```

等待下一条匹配的订阅事件。

**参数**

- `subscription`: 可选的订阅 ID，None 接收任意订阅的事件。

**返回值** 指定 ID 时返回事件，否则返回（订阅 ID，事件）二元组。

**异常**

- `WsClosed`: 连接关闭或 WebSocket 协议校验失败。
- `OSError`: 读取失败或超时。
- `ValueError`: 收到的消息不是有效的 JSON。

#### RpcSocket.events {#RpcSocket.events}

```python
def events() -> Iterator[tuple[str, dict]]
```

迭代所有订阅的事件，直到连接关闭。

**返回值** （订阅 ID，事件）二元组的迭代器，遇到 WsClosed 时结束。

**异常**

- `OSError`: 读取失败或超时。
- `ValueError`: 收到的消息不是有效的 JSON。

#### RpcSocket.close {#RpcSocket.close}

```python
def close() -> None
```

关闭连接并结束待处理的调用和订阅。

**返回值** None。忽略发送关闭帧时的套接字错误。

### Subscription {#Subscription}

```python
class Subscription
```

逐个读取订阅事件。WebSocket 关闭时结束迭代。

**属性**

- `sock`: 承载此订阅的 RpcSocket。
- `id`: 节点分配的订阅 ID。
- `topic`: 订阅主题。
- `owns_socket`: `close()` 是否同时关闭 sock，初始为 False。

#### Subscription.close {#Subscription.close}

```python
def close() -> None
```

取消订阅，如果连接由此订阅独占则一并关闭。

**返回值** None。忽略节点 RPC、套接字和 WebSocket 关闭错误。

**异常**

- `ValueError`: 取消订阅的响应不是有效的 JSON。

## 区块浏览器

### Explorer {#Explorer}

```python
class Explorer(JsonApi)
```

读取区块浏览器 HTTP API 的客户端。

**示例**

```python
from bombyx import Explorer

explorer = Explorer("http://127.0.0.1:8094")
latest = explorer.blocks(limit=5)
details = explorer.block(latest[0]["height"])
```

#### Explorer() {#Explorer.constructor}

```python
Explorer(base_url: str = 'http://127.0.0.1:8094', timeout: float = 30.0)
```

创建 `Explorer` 实例。

**参数**

- `base_url`: 区块浏览器的 HTTP 基础 URL。
- `timeout`: 每次 HTTP 操作的超时秒数。

**属性**

- `base_url`: 去掉末尾斜杠的区块浏览器 URL。
- `timeout`: HTTP 操作超时秒数。

#### Explorer.stats {#Explorer.stats}

```python
def stats() -> dict
```

查询索引进度、区块高度和供应量等统计信息。

**返回值** 解码后的统计数据，含已索引的账本和挖矿高度、节点最终确认高度、原子数及 BOMX 金额。流通量不含待结算奖励。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.blocks {#Explorer.blocks}

```python
def blocks(before: int | None = None, limit: int | None = None) -> list[dict]
```

分页列出已索引区块，`before` 不包含指定高度。

**参数**

- `before`: 不含边界的账本高度游标，None 从最新区块开始。
- `limit`: 请求的每页条数，None 使用区块浏览器默认值。

**返回值** 解码后的区块摘要列表。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.block {#Explorer.block}

```python
def block(height_or_id: int | str) -> dict
```

按高度或 ID 读取已索引区块的详细信息。

**参数**

- `height_or_id`: 账本高度或 48 字节小写十六进制区块 ID。

**返回值** 解码后的区块详情，含所收录的挖矿区块和本区块创建的结算记录。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.tx {#Explorer.tx}

```python
def tx(txid: str) -> dict
```

按 96 位十六进制交易 ID 读取交易详情。

**参数**

- `txid`: 48 字节小写十六进制交易 ID。

**返回值** 解码后的交易详情，含 `final`。出块奖励交易和结算记录（`kind == "settlement"`）带有表示结算状态的 `seat`。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.account {#Explorer.account}

```python
def account(id: str) -> dict
```

按 64 位十六进制 ID 查询合约账户。

**参数**

- `id`: 32 字节小写十六进制账户 ID。

**返回值** 解码后的账户响应。当前状态取自节点链尖，可能比已索引历史更新。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.address {#Explorer.address}

```python
def address(addr: str, before: int | None = None, limit: int | None = None) -> dict
```

查询地址余额和分页交易记录。

**参数**

- `addr`: 当前网络的 Bech32m 地址或 32 字节十六进制地址哈希。
- `before`: 不含边界的交易区块高度游标，None 从最新记录开始。
- `limit`: 请求的每页条数。为避免拆分最后一个高度的交易，区块浏览器可能返回更多记录。

**返回值** 解码后的地址响应，含以原子和 BOMX 表示的余额。`pending_atoms` 为已收录但席位尚未结算的挖矿区块奖励。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.order {#Explorer.order}

```python
def order(order_id: str) -> dict
```

查询指定订单的条款、状态和事件记录。

**参数**

- `order_id`: 48 字节小写十六进制订单 ID。

**返回值** 解码后的订单详情，含托管金额、状态及事件。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.mempool {#Explorer.mempool}

```python
def mempool(limit: int | None = None) -> list[dict]
```

按可选数量上限读取待确认交易。

**参数**

- `limit`: 请求的最大交易数，None 使用默认值。

**返回值** 解码后的交易摘要，手续费仅在可用时提供。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.supply {#Explorer.supply}

```python
def supply(from_height: int | None = None, to_height: int | None = None) -> list[dict]
```

查询指定高度区间的区块奖励计划。

**参数**

- `from_height`: 起始挖矿高度，None 使用零。
- `to_height`: 结束挖矿高度，None 使用已索引链尖的挖矿高度，尚未索引时为零。

**返回值** 解码后的奖励计划区间，金额以原子和 BOMX 表示。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### Explorer.search {#Explorer.search}

```python
def search(q: str) -> dict
```

按区块高度、ID 或地址查找对应记录。

**参数**

- `q`: 搜索文本，可为区块高度、Bech32m 地址或十六进制 ID。

**返回值** 含 kind 和 key 的解码结果，无匹配项时抛出 ApiError。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

## 钱包

### SentTx {#SentTx}

```python
SentTx(txid: str, checked: Checked, prepared: dict)
```

经本地核验和钱包确认后的交易及相关数据。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `txid` | `str` | 已确认的交易 ID。 |
| `checked` | `Checked` | 已核验的交易、手续费、输入和输出。 |
| `prepared` | `dict` | 钱包预备交易响应，含确认 ID。 |

**参数**

- `txid`: 已确认的 96 位十六进制交易 ID。
- `checked`: 本地核验的交易详情，金额为整数原子数。
- `prepared`: 钱包原始预备交易响应。

### Authorized {#Authorized}

```python
Authorized(file: AuthFile, text: str, preview: dict, message: bytes)
```

已核对的订单授权和消息摘要，授权签名仍需独立验证。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `file` | `AuthFile` | 解析后的授权类型、订单、字段、策略和签名。 |
| `text` | `str` | 原始授权文件文本。 |
| `preview` | `dict` | 已核验的钱包授权预览。 |
| `message` | `bytes` | 已签名的消息摘要字节。 |

**参数**

- `file`: 解析后的授权文件。
- `text`: 原始授权文件文本。
- `preview`: 已与请求核对的钱包预览。
- `message`: 供独立验证 ML-DSA 签名的消息摘要。

### Wallet {#Wallet}

```python
class Wallet(JsonApi)
```

连接本地钱包服务，准备、核对和确认交易及订单授权。

**示例**

```python
import os
from bombyx import Wallet

wallet = Wallet("http://127.0.0.1:8091", os.environ["BOMBYX_WALLET_TOKEN"])
balance = wallet.balance()
```

#### Wallet() {#Wallet.constructor}

```python
Wallet(base_url: str, token: str, timeout: float = 60.0)
```

创建 `Wallet` 实例。

**参数**

- `base_url`: 钱包 HTTP 服务 URL。
- `token`: 钱包会话的 Bearer 令牌。
- `timeout`: HTTP 超时秒数。

**属性**

- `base_url`: 去掉末尾斜杠的钱包 API URL。
- `timeout`: HTTP 超时秒数。

#### Wallet.status {#Wallet.status}

```python
def status() -> dict
```

读取钱包锁定状态、网络和节点连接情况。

**返回值** 钱包状态字典。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.unlock {#Wallet.unlock}

```python
def unlock(password: str) -> dict
```

用口令解锁钱包。

**参数**

- `password`: 钱包加密密码。

**返回值** 钱包解锁响应，通常为 `{"locked": False}`。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.lock {#Wallet.lock}

```python
def lock() -> dict
```

锁定钱包。

**返回值** 钱包 API 锁定响应。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.balance {#Wallet.balance}

```python
def balance() -> dict
```

查询总余额和各地址余额。

**返回值** 钱包总余额和各地址余额。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.addresses {#Wallet.addresses}

```python
def addresses() -> dict
```

按索引列出钱包地址。

**返回值** 含地址及其派生索引的字典。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.new_address {#Wallet.new_address}

```python
def new_address() -> dict
```

分配下一个收款地址并返回索引。

**返回值** 新地址及其派生索引。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.history {#Wallet.history}

```python
def history() -> dict
```

查询钱包交易历史，检查响应中的来源和截断标志。

**返回值** 钱包返回的区块浏览器或节点历史记录。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.send_prepare {#Wallet.send_prepare}

```python
def send_prepare(to: str, amount: str, fee_atoms: int | None = None) -> dict
```

准备付款交易，等待核对和确认。

**参数**

- `to`: 钱包 API 接受的收款地址。
- `amount`: 以 BOMX 为单位的十进制文本，最多八位小数。
- `fee_atoms`: 可选的指定手续费，整数原子数，将转为十进制文本。

**返回值** 预备交易响应，含已签名交易、已花费输出和摘要。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.send_confirm {#Wallet.send_confirm}

```python
def send_confirm(id: str) -> dict
```

使用准备阶段返回的 ID 确认并提交付款。

**参数**

- `id`: `send_prepare` 返回的一次性确认 ID。

**返回值** 含 txid 的钱包确认响应。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.orders {#Wallet.orders}

```python
def orders() -> dict
```

列出钱包参与的订单及其角色。

**返回值** 钱包返回的订单条款、角色、状态和签名记录。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.authorize_prepare {#Wallet.authorize_prepare}

```python
def authorize_prepare(order_id: str, req: dict) -> dict
```

生成订单授权预览，供签署前核对。

**参数**

- `order_id`: 96 位小写十六进制 AI 服务订单 ID。
- `req`: 包含 kind 及相应 seq、cumulative、price、deliver_by、input 或 role 字段的请求。cumulative 和 price 使用十进制原子数字符串。

**返回值** 确认 ID、授权预览及有效秒数。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: order_id 不符合 96 位小写十六进制格式。

#### Wallet.authorize_confirm {#Wallet.authorize_confirm}

```python
def authorize_confirm(order_id: str, id: str) -> dict
```

使用准备阶段返回的 ID 确认授权并获取签名文本。

**参数**

- `order_id`: 96 位小写十六进制 AI 服务订单 ID。
- `id`: `authorize_prepare` 返回的一次性确认 ID。

**返回值** 授权文件文本和钱包预览。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: order_id 不符合 96 位小写十六进制格式。

#### Wallet.call_prepare {#Wallet.call_prepare}

```python
def call_prepare(req: dict) -> dict
```

准备合约调用并返回模拟和交易信息。

**参数**

- `req`: 钱包 API 调用请求，含 program、accounts、data_hex，可选 deposit、gas_limit、gas_price、fee_atoms 或 from_index。金额和费用使用十进制原子数。

**返回值** 预备的已签名交易、已花费输出、摘要和模拟结果。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.deploy_prepare {#Wallet.deploy_prepare}

```python
def deploy_prepare(req: dict) -> dict
```

根据 Wasm 代码准备合约部署。

**参数**

- `req`: 钱包 API 部署请求，含 code_hex，可选 fee_atoms（十进制原子数）和 from_index。

**返回值** 预备的已签名交易、已花费输出、程序 ID 和押金摘要。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.call_confirm {#Wallet.call_confirm}

```python
def call_confirm(id: str) -> dict
```

使用调用准备返回的 ID 确认提交。

**参数**

- `id`: `call_prepare` 返回的一次性确认 ID。

**返回值** 含 txid 的钱包确认响应。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.deploy_confirm {#Wallet.deploy_confirm}

```python
def deploy_confirm(id: str) -> dict
```

使用部署准备返回的 ID 确认提交。

**参数**

- `id`: `deploy_prepare` 返回的一次性确认 ID。

**返回值** 含 txid 的钱包确认响应。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.bridge_pair {#Wallet.bridge_pair}

```python
def bridge_pair(gateway: str, index: int, cap: int, ttl_secs: int | None = None) -> dict
```

为单个钱包地址创建受额度限制的网关配对。

**参数**

- `gateway`: 钱包 API 接受的网关身份。
- `index`: 已有钱包地址的派生索引。
- `cap`: 正整数消费限额，单位为原子。
- `ttl_secs`: 可选的有效秒数，钱包接受 60 至 2592000。

**返回值** 配对的 Bearer 令牌及元数据。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: cap 不是 `MAX_AMOUNT` 以内的正整数。

#### Wallet.bridge_pairings {#Wallet.bridge_pairings}

```python
def bridge_pairings() -> dict
```

列出活跃的网关配对和可用额度。

**返回值** 含配对记录的字典，限额为十进制原子数，有效期以秒计。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.bridge_unpair {#Wallet.bridge_unpair}

```python
def bridge_unpair(id: str) -> dict
```

撤销配对及关联的待确认请求。

**参数**

- `id`: 钱包返回的配对 ID。

**返回值** 钱包 API 的撤销响应。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.bridge_pending {#Wallet.bridge_pending}

```python
def bridge_pending() -> dict
```

列出等待确认的网关请求及其费用和剩余时间。

**返回值** 含待处理请求的字典，费用为十进制原子数，等待时长以秒计。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.bridge_approve {#Wallet.bridge_approve}

```python
def bridge_approve(id: str, approve: bool) -> dict
```

批准或拒绝指定的网关请求。

**参数**

- `id`: 待处理请求 ID。
- `approve`: 真值表示批准并执行，假值表示拒绝。

**返回值** 结果为 approved、rejected 或 failed，可能附带错误说明。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。

#### Wallet.network {#Wallet.network}

```python
def network() -> tuple[str, str]
```

查询钱包所属网络。

**返回值** 由网络全名和简称（main、test 或 dev）组成的二元组。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: 钱包报告无法识别的网络。
- `KeyError`: 钱包状态缺少 network。

#### Wallet.send {#Wallet.send}

```python
def send(
    to: str,
    amount_atoms: int,
    fee_atoms: int | None = None,
    max_fee: int | None = None,
    approve: Callable[[dict, Checked], bool] | None = None,
) -> SentTx
```

在本地核对收款人、金额、手续费及策略归属后确认付款。SDK 不验签，也不独立查询已花费输出。

**参数**

- `to`: 当前网络的 Bech32m 收款地址或 64 位十六进制串。
- `amount_atoms`: 正整数付款金额，单位为原子。
- `fee_atoms`: 可选的精确交易手续费，单位为原子。
- `max_fee`: 可选的交易手续费上限，单位为原子。
- `approve`: 可选回调 `(prepared, checked) -> bool`，返回假值则拒绝确认。

**返回值** 含已确认交易 ID 和本地意图核验结果的 SentTx。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: 金额或地址无效、交易或预览核验失败、手续费超过 max_fee，或用户拒绝确认。
- `KeyError`: 缺少必要的钱包响应字段。

#### Wallet.call_contract {#Wallet.call_contract}

```python
def call_contract(
    program: str,
    accounts: list,
    data_hex: str,
    deposit: dict | None = None,
    gas_limit: int | None = None,
    gas_price: int | None = None,
    fee_atoms: int | None = None,
    max_fee: int | None = None,
    approve: Callable[[dict, Checked], bool] | None = None,
    from_index: int | None = None,
) -> SentTx
```

核对合约调用后确认提交。如指定 fee_atoms，手续费须完全一致，否则按 max_fee 限制。

**参数**

- `program`: 64 位十六进制程序 ID。
- `accounts`: 按顺序排列的字典，每项含 id 和 writable。
- `data_hex`: 指令数据的十六进制编码。
- `deposit`: 可选的 `{account, amount}`，指定已声明的账户索引及正整数原子数。
- `gas_limit`: 可选的执行 gas 上限，与已签名调用核对。
- `gas_price`: 可选的每单位 gas 原子数，与已签名调用核对。
- `fee_atoms`: 可选的精确交易手续费，单位为原子。
- `max_fee`: 可选的总手续费上限，单位为原子。
- `approve`: 可选回调 `(prepared, checked) -> bool`，返回假值则拒绝确认。
- `from_index`: 可选的钱包地址索引，范围为 0 至 2³²−1。核验输入、找零及退款是否均使用该地址。

**返回值** 含已确认交易和核验金额的 SentTx。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: 押金或索引无效、交易或预览核验失败、手续费不等于 fee_atoms 或超过 max_fee，或用户拒绝确认。
- `KeyError`: 缺少必要的账户、押金或钱包响应字段。

#### Wallet.deploy {#Wallet.deploy}

```python
def deploy(
    code_hex: str,
    fee_atoms: int | None = None,
    max_fee: int | None = None,
    approve: Callable[[dict, Checked], bool] | None = None,
    from_index: int | None = None,
) -> SentTx
```

核对程序字节、部署押金、程序 ID 和手续费后确认部署。如指定 fee_atoms，手续费须完全一致，否则按 max_fee 限制。

**参数**

- `code_hex`: 合约字节码的十六进制串。
- `fee_atoms`: 可选的精确交易手续费，单位为原子。
- `max_fee`: 可选的总手续费上限，单位为原子。
- `approve`: 可选回调 `(prepared, checked) -> bool`，返回假值则拒绝确认。
- `from_index`: 可选的钱包地址索引，范围为 0 至 2³²−1。核验输入、找零及退款是否均使用该地址。

**返回值** 核验代码、押金、程序 ID 和钱包摘要后得到的 SentTx。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: 索引无效、交易或预览核验失败、手续费不等于 fee_atoms 或超过 max_fee，或用户拒绝确认。
- `KeyError`: 缺少必要的钱包响应字段。

#### Wallet.authorize {#Wallet.authorize}

```python
def authorize(
    order_id: str,
    kind: str,
    approve: Callable[[dict, dict], bool] | None = None,
    **req: str | int,
) -> Authorized
```

核对授权请求和钱包预览，确认后检查返回的授权文件。签名有效性需独立验证。

**参数**

- `order_id`: 96 位小写十六进制 AI 服务订单 ID。
- `kind`: receipt、batch（预授权）、close、start 或 dispute。
- `approve`: 可选回调 `(prepared, preview) -> bool`，返回假值则拒绝签名。
- `**req`: 根据 kind 提供 seq、cumulative、price、deliver_by、input 或 role。cumulative 和 price 接受整数原子数或十进制原子数字符串，deliver_by 是区块高度，role 取 customer 或 provider。

**返回值** 含已核验文件字段和消息摘要的 Authorized，摘要可供独立验签。

**异常**

- `ApiError`: 钱包 API 拒绝请求。
- `OSError`: 连接失败或超时。
- `ValueError`: 响应不是有效的 JSON。
- `BombyxError`: 类型或订单 ID 无效、预览或文件核验失败、签名者不属于钱包，或用户拒绝签名。
- `KeyError`: 缺少必要的授权或钱包响应字段。

**示例**

```python
order = wallet.orders()["orders"][0]
authorization = wallet.authorize(
    order["order_id"], "receipt", seq=1, cumulative="1000000"
)
authorization_text = authorization.text
```

#### Wallet.from_url {#Wallet.from_url}

```python
@classmethod
def from_url(url: str, timeout: float = 60.0) -> Wallet
```

解析 `wallet serve` 输出的本地链接，从片段中读取令牌并创建客户端。

**参数**

- `url`: 含非空 `#token=` 片段参数的钱包 URL，忽略路径。
- `timeout`: HTTP 超时秒数。

**返回值** 使用该 URL 的源和令牌配置的 Wallet。

**异常**

- `ValueError`: URL 格式错误或缺少非空 token 片段参数。

## AI 批处理客户端

### BatchClient {#BatchClient}

```python
class BatchClient(JsonApi)
```

通过兼容 OpenAI 的 API 上传输入、提交批处理任务、核对结果并查询账单。

**示例**

```python
import os
from bombyx import BatchClient

client = BatchClient(api_key=os.environ["BOMBYX_API_KEY"])
uploaded = client.upload_file("requests.jsonl")
batch = client.create_batch(uploaded["id"], max_price_atoms=100000000)
finished = client.wait_batch(batch["id"], timeout=3600)
output_jsonl, error_jsonl = client.results(finished)
```

#### BatchClient() {#BatchClient.constructor}

```python
BatchClient(
    base_url: str = 'http://127.0.0.1:8090',
    api_key: str = '',
    timeout: float = 120.0,
)
```

创建 `BatchClient` 实例。

**参数**

- `base_url`: 兼容 OpenAI 的批处理服务 HTTP 基础 URL。
- `api_key`: Bearer API 密钥，即使为空仍发送 Bearer 请求头。
- `timeout`: 每次 HTTP 操作的超时秒数。

**属性**

- `base_url`: 去掉末尾斜杠的服务 URL。
- `timeout`: HTTP 操作超时秒数。

#### BatchClient.models {#BatchClient.models}

```python
def models() -> dict
```

列出可用模型。

**返回值** 解码后的模型列表响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.model {#BatchClient.model}

```python
def model(id: str) -> dict
```

按模型 ID 获取模型信息。

**参数**

- `id`: 模型 ID，按单个 URL 路径段转义。

**返回值** 解码后的模型响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.upload_file {#BatchClient.upload_file}

```python
def upload_file(
    data: bytes | str | os.PathLike,
    filename: str | None = None,
    purpose: str = 'batch',
) -> dict
```

上传输入文件并指定用途。

**参数**

- `data`: 文件原始字节或文件系统路径。字符串按路径处理。
- `filename`: 上传文件名，默认取路径末尾文件名，字节输入默认为 batch.jsonl。
- `purpose`: 发送给服务的文件用途，通常为 "batch"。

**返回值** 解码后的已上传文件对象。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。
- `OSError`: 无法打开或读取本地文件。

#### BatchClient.files {#BatchClient.files}

```python
def files() -> dict
```

分页列出文件。

**返回值** 解码后的文件列表响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.file {#BatchClient.file}

```python
def file(id: str) -> dict
```

读取指定文件的元数据。

**参数**

- `id`: 文件 ID。

**返回值** 解码后的文件元数据。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.file_content {#BatchClient.file_content}

```python
def file_content(id: str) -> bytes
```

下载文件内容。

**参数**

- `id`: 文件 ID。

**返回值** 文件原始内容，不做 JSON 解析或文本解码。

**异常**

- `ApiError`: 服务拒绝请求，包括文件不存在的情况。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。

#### BatchClient.quote {#BatchClient.quote}

```python
def quote(input_file_id: str) -> dict
```

按输入文件获取报价，提交批次前可据此检查最高费用。

**参数**

- `input_file_id`: 已上传的 JSONL 输入文件 ID。

**返回值** 解码后的报价，含以十进制原子数字符串表示的最高价。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.create_batch {#BatchClient.create_batch}

```python
def create_batch(
    input_file_id: str,
    metadata: dict | None = None,
    max_price_atoms: int | None = None,
    endpoint: str = '/v1/chat/completions',
    completion_window: str = '24h',
    idempotency_key: str | None = None,
) -> dict
```

创建批次并返回其 ID 和当前状态。

**参数**

- `input_file_id`: 已上传的输入文件 ID。
- `metadata`: 可选的元数据，将复制到请求中。
- `max_price_atoms`: 可选的整数原子数价格上限。转换为 BOMX 文本并写入 metadata.max_price，覆盖原有值。
- `endpoint`: 批处理推理端点，通常为 `/v1/chat/completions`。
- `completion_window`: 传给服务的完成窗口字符串，通常为 "24h"。
- `idempotency_key`: 可选的 Idempotency-Key 请求头，原样转发。重试创建批次时复用相同的键和请求参数。

**返回值** 解码后的批次响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。
- `BombyxError`: max_price_atoms 不是 0 至 MAX_AMOUNT 范围内的整数。
- `TypeError`: 元数据或请求体无法转换或编码为 JSON。

#### BatchClient.batches {#BatchClient.batches}

```python
def batches(limit: int | None = None, after: str | None = None) -> dict
```

分页列出批次。

**参数**

- `limit`: 请求的最大条数，None 使用服务默认值。
- `after`: 从该批次 ID 游标之后开始列出，None 省略游标。

**返回值** 解码后的批次列表响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.batch {#BatchClient.batch}

```python
def batch(id: str) -> dict
```

按 ID 查询批次当前状态。

**参数**

- `id`: 批次 ID。

**返回值** 解码后的批次响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.cancel_batch {#BatchClient.cancel_batch}

```python
def cancel_batch(id: str) -> dict
```

请求取消批次。

**参数**

- `id`: 批次 ID。

**返回值** 解码后的批次响应，取消操作可能仍在进行。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.review {#BatchClient.review}

```python
def review(id: str) -> dict
```

读取等待客户确认的微批次预览。

**参数**

- `id`: 结果正等待人工复核的批次 ID。

**返回值** 解码后的预览，含 order、seq、receipt_cumulative、metered，金额为十进制原子数字符串。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.accept_batch {#BatchClient.accept_batch}

```python
def accept_batch(id: str, seen: dict) -> dict
```

在手动确认模式下，提交已核对的同一份预览以接受该微批次。

**参数**

- `id`: 批次 ID。
- `seen`: 已核验的复核响应。仅转发 order、seq、receipt_cumulative 和 metered，金额须保持为十进制原子数字符串。

**返回值** 解码后的批次响应。若服务报告预览已变更，则抛出 HTTP 409 对应的 ApiError。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。
- `KeyError`: seen 缺少必要的预览字段。
- `TypeError`: 预览字段无法编码为 JSON。

#### BatchClient.dispute_batch {#BatchClient.dispute_batch}

```python
def dispute_batch(id: str, seen: dict) -> dict
```

在手动确认模式下，提交已核对的同一份预览以拒绝该微批次。

**参数**

- `id`: 批次 ID。
- `seen`: 已核验的复核响应。仅转发 order、seq、receipt_cumulative 和 metered，金额须保持为十进制原子数字符串。

**返回值** 解码后的批次响应。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。
- `KeyError`: seen 缺少必要的预览字段。
- `TypeError`: 预览字段无法编码为 JSON。

#### BatchClient.billing {#BatchClient.billing}

```python
def billing() -> dict
```

查询钱包、订单和批次账单。金额以十进制 atom 字符串表示。

**返回值** 解码后的账单响应，金额为十进制原子数字符串。

**异常**

- `ApiError`: 服务拒绝 HTTP 请求，详见类的错误说明。
- `urllib.error.URLError`: 连接失败。
- `TimeoutError`: HTTP 操作超时。
- `json.JSONDecodeError`: 响应不是有效的 JSON。
- `UnicodeDecodeError`: 响应文本编码无效。

#### BatchClient.wait_batch {#BatchClient.wait_batch}

```python
def wait_batch(
    id: str,
    interval: float = 2.0,
    timeout: float | None = None,
    until: Callable[[dict], bool] | None = None,
) -> dict
```

轮询批次，直到进入最终状态或满足指定条件。

**参数**

- `id`: 批次 ID。
- `interval`: 轮询未满足条件时到下次查询前的等待秒数。
- `timeout`: 可选的轮询时限（秒），None 表示无限等待。只在响应未满足停止条件后检查时限，等待和 HTTP 操作可能超时限。
- `until`: 可选的判断函数，接收每次批次响应，替代默认的 completed、failed、expired 或 cancelled 状态判断。函数抛出的异常向上传递。

**返回值** 首个满足判断函数或默认终止状态的批次响应，即使它在轮询时限后到达。

**异常**

- `TimeoutError`: 达到轮询时限时仍未满足条件，或 HTTP 操作超时。
- `ApiError`: 服务拒绝批次查询。
- `urllib.error.URLError`: 批次查询无法连接。
- `json.JSONDecodeError`: 查询响应不是有效的 JSON。
- `UnicodeDecodeError`: 查询响应文本编码无效。
- `ValueError`: interval 为负数且仍需再次轮询。

#### BatchClient.results {#BatchClient.results}

```python
def results(batch: dict) -> tuple[str | None, str | None]
```

下载输出和错误文件，按 UTF-8 读取 JSONL 文本。

**参数**

- `batch`: 可含 output_file_id 和 error_file_id 的批次响应。

**返回值** 输出和错误文本的二元组。对应文件 ID 缺失或为假值时该项为 None，ID 指向不存在的远端文件时抛出异常。

**异常**

- `ApiError`: 无法获取所请求的文件，包括 HTTP 404。
- `urllib.error.URLError`: 文件请求无法连接。
- `TimeoutError`: 文件请求超时。
- `UnicodeDecodeError`: 文件内容不是有效的 UTF-8。

### openai_client {#openai_client}

```python
def openai_client(
    base_url: str = 'http://127.0.0.1:8090',
    api_key: str = '',
    **kw: Any,
) -> openai.OpenAI
```

创建已配置 Bombyx AI 服务地址和密钥的 OpenAI 客户端，需安装可选的 OpenAI 依赖。

**参数**

- `base_url`: 服务 URL。去掉末尾斜杠后，若末尾没有 `/v1` 则自动追加。
- `api_key`: AI 服务客户端签发的 Bearer API 密钥。
- `**kw`: 转发给 `openai.OpenAI` 的额外关键字参数。

**返回值** `openai.OpenAI` 实例，创建时不发请求。

**异常**

- `ImportError`: 无法导入可选的 openai 包。
- `TypeError`: OpenAI 构造器不接受所传的额外参数。

**示例**

```python
from bombyx import openai_client
client = openai_client(api_key="your-api-key")
models = client.models.list()
print([model.id for model in models.data])
```

### EXTRACT_ARTICLE_ENDPOINT {#EXTRACT_ARTICLE_ENDPOINT}

```python
EXTRACT_ARTICLE_ENDPOINT: str = '/v1/bombyx/tools/extract-article'
```

extract-article 工具行的批次 endpoint。

### extract_article_line {#extract_article_line}

```python
def extract_article_line(
    custom_id: str,
    model: str,
    html: str,
    url: str | None = None,
    escalate: bool | None = None,
) -> str
```

构造一行 extract-article 工具的 JSONL 输入，不含末尾换行。

**参数**

- `custom_id`: 复制到结果行的调用方 ID。
- `model`: 工具模型名，例如 webx-1。
- `html`: 页面 HTML。
- `url`: 可选页面 URL，1..=2048 个字符，仅作特征，不会被访问。
- `escalate`: 可选标志，允许低置信度行交给兜底模型；服务端缺省为 True。

**返回值** 紧凑 JSON 文本形式的行。

**异常**

- `BombyxError`: custom_id、model 或 html 为空，或 url 为空或超过 2048 个字符。

**示例**

```python
lines = [extract_article_line(f"p{i}", "webx-1", p.html, p.url) for i, p in enumerate(pages)]
f = client.upload_file(("\n".join(lines) + "\n").encode())
client.create_batch(f["id"], endpoint=EXTRACT_ARTICLE_ENDPOINT)
```

## 字节与金额

### BombyxError {#BombyxError}

```python
class BombyxError(ValueError)
```

SDK 的基础错误类型，包含可供程序判断的错误码。

#### BombyxError() {#BombyxError.constructor}

```python
BombyxError(code: str, detail: str)
```

创建 `BombyxError` 实例。

**参数**

- `code`: 机器可读的原因码。
- `detail`: 核验失败的可读说明。

**属性**

- `code`: 机器可读的原因码，如 `format`、`range` 或 `mismatch`，异常文本为 `code: detail`。

### U64_MAX {#U64_MAX}

```python
U64_MAX: int = 18446744073709551615
```

无符号 64 位整数的最大值。

### MAX_AMOUNT {#MAX_AMOUNT}

```python
MAX_AMOUNT: int = 100000000000000000
```

可编码金额上限，以 atom 表示，相当于 10 亿 BOMX。

### ATOMS_PER_BOMX {#ATOMS_PER_BOMX}

```python
ATOMS_PER_BOMX: int = 100000000
```

每个 BOMX 对应 100,000,000 atom。

### format_bomx {#format_bomx}

```python
def format_bomx(atoms: int, fixed: bool = False) -> str
```

将整数 atom 金额格式化为 BOMX 十进制文本。

**参数**

- `atoms`: 从 0 到 MAX_AMOUNT 的整数金额，含上下界。
- `fixed`: 是否固定保留八位小数。

**返回值** BOMX 文本。除非 fixed 为 True，否则去掉小数末尾的零。

**异常**

- `BombyxError`: atoms 不是支持范围内的整数。

### from_hex {#from_hex}

```python
def from_hex(s: str, n: int | None = None, what: str = 'hex') -> bytes
```

将无前缀的偶数位小写十六进制字符串解析为字节，支持检查预期长度。

**参数**

- `s`: 无前缀的十六进制串，允许空串。
- `n`: 要求的解码字节数，None 表示长度不限。
- `what`: 校验错误中显示的字段名。

**返回值** 解码后的字节。

**异常**

- `BombyxError`: s 不是小写十六进制串或解码长度与 n 不符。

### tagged_hash {#tagged_hash}

```python
def tagged_hash(tag: str, *data: bytes) -> bytes
```

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-384。

**参数**

- `tag`: UTF-8 域标签，编码后最多 255 字节。
- `*data`: 拼接到单字节标签长度及标签之后的数据块。

**返回值** 48 字节摘要。

**异常**

- `BombyxError`: 编码后的标签超过 255 字节。
- `TypeError`: 数据块不是类字节对象。

### tagged_hash32 {#tagged_hash32}

```python
def tagged_hash32(tag: str, *data: bytes) -> bytes
```

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-256。

**参数**

- `tag`: UTF-8 域标签，编码后最多 255 字节。
- `*data`: 拼接到单字节标签长度及标签之后的数据块。

**返回值** 32 字节摘要。

**异常**

- `BombyxError`: 编码后的标签超过 255 字节。
- `TypeError`: 数据块不是类字节对象。

### Tag {#Tag}

```python
class Tag
```

链、地址、交易、订单和合约派生计算使用的域分离标签。

#### Tag.CHAIN_ID {#Tag.CHAIN_ID}

```python
CHAIN_ID: str = 'bombyx/v1/chain-id'
```

网络链 ID。

#### Tag.ADDRESS {#Tag.ADDRESS}

```python
ADDRESS: str = 'bombyx/v1/address32'
```

花费策略地址。

#### Tag.TX_ID {#Tag.TX_ID}

```python
TX_ID: str = 'bombyx/v1/tx-id'
```

不含见证的交易 ID。

#### Tag.WTX_ID {#Tag.WTX_ID}

```python
WTX_ID: str = 'bombyx/v1/wtx-id'
```

包含见证的交易 ID。

#### Tag.SIGHASH {#Tag.SIGHASH}

```python
SIGHASH: str = 'bombyx/v1/sighash'
```

交易输入签名摘要。

#### Tag.ORDER_ID {#Tag.ORDER_ID}

```python
ORDER_ID: str = 'bombyx/v1/order-id'
```

AI 服务订单 ID。

#### Tag.ORDER_MSG {#Tag.ORDER_MSG}

```python
ORDER_MSG: str = 'bombyx/v1/order-msg'
```

AI 服务订单授权摘要。

#### Tag.RECEIPT {#Tag.RECEIPT}

```python
RECEIPT: str = 'bombyx/v1/receipt'
```

收据承诺。

#### Tag.LOADER {#Tag.LOADER}

```python
LOADER: str = 'bombyx/v1/loader32'
```

合约加载器 ID。

#### Tag.PROGRAM_META {#Tag.PROGRAM_META}

```python
PROGRAM_META: str = 'bombyx/v1/program-meta32'
```

程序元数据账户 ID。

#### Tag.PROGRAM {#Tag.PROGRAM}

```python
PROGRAM: str = 'bombyx/v1/program32'
```

已部署程序 ID。

#### Tag.PROGRAM_SALTED {#Tag.PROGRAM_SALTED}

```python
PROGRAM_SALTED: str = 'bombyx/v1/program-salted32'
```

确定性（加盐）程序 ID。

#### Tag.SYSTEM_PROGRAM {#Tag.SYSTEM_PROGRAM}

```python
SYSTEM_PROGRAM: str = 'bombyx/v1/system-program32'
```

创世状态预置的系统程序 ID。

#### Tag.PDA {#Tag.PDA}

```python
PDA: str = 'bombyx/v1/pda32'
```

程序派生账户 ID。

## 二进制编解码

### PREV {#PREV}

```python
PREV: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct', (('txid', 'hash'), ('index', 'u16')))
)
```

已有交易输出的引用，包含交易 ID 和从零开始的输出索引的编码规范。

### TERMS {#TERMS}

```python
TERMS: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct',
     (('customer', 'id'), ('provider', 'id'), ('gateway', 'id'), ('arbitrator', 'id'),
      ('budget', 'amt'), ('bond_required', 'amt'), ('dispute_deposit', 'amt'),
      ('max_penalty', 'amt'), ('challenge_blocks', 'u32'), ('review_blocks', 'u32'),
      ('arb_blocks', 'u32')))
)
```

AI 服务订单的参与方、预算、保证金和各项期限的编码规范。

### LOCK {#LOCK}

```python
LOCK: tuple[str, str, dict[str, tuple[int, list]]] = (
    ('union', 'type',
     {'pay': (0, [('address', 'id')]),
      'bond': (1, [('provider', 'id'), ('order', ('opt', 'hash'))]),
      'timed': (3, [('address', 'id'), ('unlock', 'u64')]),
      'escrow': (2,
                 [('order_id', 'hash'), ('terms', TERMS), ('settled', 'amt'),
                  ('seq', 'u64'), ('penalty', 'amt'),
                  ('closing',
                   ('opt',
                    ('struct',
                     (('cumulative', 'amt'), ('seq', 'u64'), ('deadline', 'u64'))))),
                  ('pending',
                   ('opt',
                    ('struct',
                     (('seq', 'u64'), ('cumulative', 'amt'), ('price', 'amt'),
                      ('input_commitment', 'hash'), ('result_commitment', 'hash'),
                      ('review_deadline', 'u64'),
                      ('arb_deadline', ('opt', 'u64'))))))])})
)
```

约束交易输出花费方式的锁的编码规范。

### OUTPUT {#OUTPUT}

```python
OUTPUT: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct', (('value', 'amt'), ('lock', LOCK)))
)
```

交易输出的金额和锁定条件的编码规范。

### AUTH {#AUTH}

```python
AUTH: tuple[str, tuple[tuple[str, object], ...]] = (
    ('struct',
     (('policy', ('bytes', 1954, 'policy')), ('signature', ('bytes', 3309, 'sig'))))
)
```

单密钥授权的支付策略和签名的编码规范。

### TX {#TX}

```python
TX: tuple[str, str, dict[str, tuple[int, list]]] = (
    ('union', 'kind',
     {'coinbase': (0, [('height', 'u64'), ('outputs', ('list', OUTPUT, 256))]),
      'transfer': (1, [('inputs', ('ins', 1000)), ('outputs', ('list', OUTPUT, 4000))]),
      'order': (2,
                [('escrow_in', PREV), ('bond_in', ('opt', PREV)),
                 ('action',
                  ('union', 'type',
                   {'checkpoint': (0,
                                   [('receipt',
                                     ('struct',
                                      (('seq', 'u64'), ('cumulative', 'amt'),
                                       ('auth', AUTH))))]),
                    'coop_close': (1,
                                   [('cumulative', 'amt'), ('customer', AUTH),
                                    ('provider', AUTH)]),
                    'start_close': (2,
                                    [('initiator', ('enum', ('customer', 'provider'))),
                                     ('auth', AUTH),
                                     ('receipt',
                                      ('opt',
                                       ('struct',
                                        (('seq', 'u64'), ('cumulative', 'amt'),
                                         ('auth', AUTH))))),
                                     ('anchor', 'u64')]),
                    'challenge': (3,
                                  [('receipt',
                                    ('struct',
                                     (('seq', 'u64'), ('cumulative', 'amt'),
                                      ('auth', AUTH))))]),
                    'finalize': (4, []),
                    'deliver': (5,
                                [('batch',
                                  ('struct',
                                   (('seq', 'u64'), ('cumulative', 'amt'),
                                    ('price', 'amt'), ('deliver_by', 'u64'),
                                    ('input_commitment', 'hash'), ('auth', AUTH)))),
                                 ('result_commitment', 'hash'), ('gateway', AUTH),
                                 ('receipt',
                                  ('opt',
                                   ('struct',
                                    (('seq', 'u64'), ('cumulative', 'amt'),
                                     ('auth', AUTH))))),
                                 ('anchor', 'u64')]),
                    'dispute': (6, [('auth', AUTH), ('anchor', 'u64')]),
                    'ruling': (7,
                               [('for_provider', 'bool'), ('penalty', 'amt'),
                                ('auth', AUTH)]),
                    'expire': (8, [])})),
                 ('funding', ('ins', 1000)), ('outputs', ('list', OUTPUT, 4000))]),
      'deploy': (3,
                 [('funding', ('ins', 1000)), ('code', ('bytes', 524288, None)),
                  ('salt', ('opt', ('struct', (('authority', 'id'), ('salt', 'id'))))),
                  ('outputs', ('list', OUTPUT, 4000))]),
      'call': (4,
               [('funding', ('ins', 1000)),
                ('call',
                 ('struct',
                  (('program', 'id'),
                   ('accounts',
                    ('list', ('struct', (('id', 'id'), ('writable', 'bool'))), 31)),
                   ('data', ('bytes', 16384, None)),
                   ('deposit',
                    ('opt', ('struct', (('account', 'u8'), ('amount', 'amt'))))),
                   ('gas_limit', 'u64'), ('gas_price', 'u64')))),
                ('outputs', ('list', OUTPUT, 4000))])})
)
```

交易的规范二进制结构的编码规范。

### encode {#encode}

```python
def encode(spec: str | tuple, v: object, what: str = 'value') -> bytes
```

按给定规范对值进行二进制编码。

**参数**

- `spec`: 公开编码规范常量或支持的基本、复合规范。基本类型包括 hash、u8、u16、u32、u64、amt、bool，复合元组可描述 bytes、enum、opt、list、struct、union。
- `v`: 与规范匹配的值。金额为十进制原子数字符串，u64 为十进制字符串，哈希和字节为小写十六进制。
- `what`: 校验错误中显示的字段名。

**返回值** 该值的规范二进制编码。

**异常**

- `BombyxError`: 字段、编码、范围或大小无效，或编码时遇到待签名输入。含待签名输入时请用 `encode_tx`。
- `AssertionError`: 编码器遇到不支持的规范。

### decode {#decode}

```python
def decode(
    spec: str | tuple,
    b: bytes,
    what: str = 'value',
) -> dict | list | str | int | bool | None
```

按规范解码完整输入，拒绝尾随字节。

**参数**

- `spec`: 公开编码规范常量或支持的基本、复合规范。
- `b`: 编码后的值，不含交易版本字节或见证。
- `what`: 校验错误中显示的字段名。

**返回值** 复合值解码为字典和列表，哈希和字节为小写十六进制，u64 和金额为十进制串，较小的无符号数为整数，布尔值保留布尔类型，缺省可选值为 None。待签名输入仅含前序输出引用，解码含见证的完整交易请用 `decode_tx`。

**异常**

- `BombyxError`: 输入被截断、含多余字节，或标志、标签、长度、策略、签名、金额范围无效。
- `AssertionError`: 编码器遇到不支持的规范。

## HTTP

### ApiError {#ApiError}

```python
class ApiError(Exception)
```

节点或服务返回的 HTTP 错误，含状态码和响应详情。

#### ApiError() {#ApiError.constructor}

```python
ApiError(status: int, message: str, body: object = None)
```

创建 `ApiError` 实例。

**参数**

- `status`: HTTP 响应状态码。
- `message`: 可读的错误消息。
- `body`: 解析后的响应体，不可用时为 None。

**属性**

- `status`: HTTP 状态码，含客户端拒绝跟随的重定向。
- `message`: 从响应中提取的错误文本或响应片段。
- `body`: 解析后的 JSON 响应，响应不是有效 JSON 时为 None。
