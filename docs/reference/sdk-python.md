# Python SDK 参考

Python SDK 使用标准库，需要 Python 3.10 或更高版本，以 `bombyx` 导入。安装方法见 [Python SDK 指南](../developers/python.md)，也可以查看 [TypeScript SDK 参考](sdk-typescript.md)。

## 地址

地址、程序 ID 和账户 ID 均为 32 字节。Bech32m 地址在主网上长 62 个字符，在测试网和开发网上长 63 个字符。解析地址时请核对网络、大小写和校验和。

### NETWORKS

支持的网络类别，按主网、测试网、开发网排列。

```python
NETWORKS: tuple
```

### NETWORK_NAME

网络类别对应的基础链名，测试网和开发网还可带连字符后缀。

```python
NETWORK_NAME: dict
```

### HRP

网络的 Bech32m 人类可读前缀，分别为 `bx`、`tbx` 和 `dbx`。

```python
HRP: dict
```

### POLICY_LEN

单密钥策略共 2,594 字节，包含两字节前缀 `01 01`。

```python
POLICY_LEN = 2594
```

### SIG_LEN

ML-DSA-87 签名长度为 4,627 字节。

```python
SIG_LEN = 4627
```

### chain_id

对完整链名的 UTF-8 字节进行域分离哈希，得到 48 字节的链 ID。请使用节点或钱包报告的完整名称。

```python
def chain_id(name: str) -> bytes
```

### network_of

从完整链名判断地址网络类别。

```python
def network_of(name: str) -> str
```

### address_of_policy

根据支付策略派生 32 字节地址。

```python
def address_of_policy(policy: bytes) -> bytes
```

### address_to_text

将 32 字节地址按指定网络编码为版本零的 Bech32m 文本。

```python
def address_to_text(net: str, addr: bytes) -> str
```

### address_from_text

解码 Bech32m 地址并检查所属网络。

```python
def address_from_text(text: str) -> tuple[str, bytes]
```

### parse_address

解析并验证地址，核对预期网络。

```python
def parse_address(s: str, net: str) -> bytes
```

## 交易

交易、区块和订单 ID 均为 48 字节，编码为 96 位小写十六进制字符串。金额按整数 atom 处理。

### OUTPUT

交易输出的金额和锁定条件的编码规范。

```python
OUTPUT: tuple
```

### encode_tx

编码完整交易，包含签名和见证数据。

```python
def encode_tx(tx: dict) -> bytes
```

```python
from bombyx import decode_tx, encode_tx
tx = {"kind": "coinbase", "height": "1", "outputs": [
    {"value": "100000000", "lock": {"type": "pay", "address": "11" * 32}}
]}
raw = encode_tx(tx)
assert decode_tx(raw) == tx
```

### encode_stripped

编码用于计算交易 ID 的剥离版本。

```python
def encode_stripped(tx: dict) -> bytes
```

### decode_tx

解码完整交易并拒绝尾随字节。

```python
def decode_tx(b: bytes | str) -> dict
```

### txid

计算剥离交易的 48 字节交易 ID。

```python
def txid(tx: dict) -> str
```

### wtxid

计算包含见证数据的完整交易 ID。

```python
def wtxid(tx: dict) -> str
```

### signed_inputs

返回需要签名的输入，保持原始顺序。

```python
def signed_inputs(tx: dict) -> list
```

### encode_output

将一个交易输出编码为规范字节序列。

```python
def encode_output(o: dict) -> bytes
```

### decode_output

解码一个完整的交易输出，拒绝尾随字节。

```python
def decode_output(b: bytes | str) -> dict
```

### sighash

计算指定输入的签名摘要，绑定链 ID 和按输入顺序排列的已花费输出。

```python
def sighash(chain: bytes, tx: dict, spent: list, index: int) -> bytes
```

## 订单授权

签署前要核对链、订单、角色和累计金额。解析授权文件或从策略推导地址不能代替密码学验签。详见 [AI 服务订单](../concepts/ai-orders.md)。

### MAX_AMOUNT

可编码金额上限，以 atom 表示，相当于 10 亿 BOMX。

```python
MAX_AMOUNT = 100000000000000000
```

### U64_MAX

无符号 64 位整数的最大值。

```python
U64_MAX = 18446744073709551615
```

### AUTH

单密钥授权的支付策略和签名的编码规范。

```python
AUTH: tuple
```

### PREV

已有交易输出的引用，包含交易 ID 和从零开始的输出索引的编码规范。

```python
PREV: tuple
```

### TERMS

AI 服务订单的参与方、预算、保证金和各项期限的编码规范。

```python
TERMS: tuple
```

### AUTH_KINDS

支持的 AI 服务订单授权类型列表。

```python
AUTH_KINDS: tuple
```

### order_id

根据订单条款和首个出资输出引用派生 48 字节订单 ID。

```python
def order_id(terms: dict, first_input: dict) -> str
```

### encode_terms

对 AI 服务订单条款进行规范二进制编码。

```python
def encode_terms(t: dict) -> bytes
```

### decode_terms

从完整的二进制记录解码订单条款。

```python
def decode_terms(b: bytes) -> dict
```

### auth_message

根据链 ID、订单 ID、授权类型和字段构造待签名的消息摘要。

```python
def auth_message(chain: bytes, order: str, kind: str, fields: dict) -> bytes
```

```python
from bombyx import auth_message, chain_id

digest = auth_message(
    chain_id("bombyx-testnet"), "ab" * 48, "receipt",
    {"seq": "1", "cumulative": "100000000"},
)
```

### encode_auth

编码由支付策略和签名组成的单密钥授权。

```python
def encode_auth(a: dict) -> bytes
```

### decode_auth

解码完整的单密钥授权，验签需另行完成。

```python
def decode_auth(b: bytes | str) -> dict
```

### auth_signer

从授权中公开的单密钥策略派生签名人地址。

```python
def auth_signer(a: dict) -> str
```

### AuthFile

解析后的订单授权文件，仍需验证签名。

```python
class AuthFile
```

#### AuthFile()

创建 `AuthFile` 实例。

```python
AuthFile(kind: str, order: str, fields: dict, auth: dict) -> None
```

#### AuthFile.format

按字段名排序，序列化为以换行结尾的 `bombyx-auth v1` 文本。

```python
def format() -> str
```

#### AuthFile.check

核对字段和签名人并返回消息摘要，仍需独立验证签名。

```python
def check(chain: bytes, signer: str, order: str, kind: str, fields: dict) -> bytes
```

### parse_auth_file

解析 `bombyx-auth v1` 文本并检查文件结构，支持 LF 和 CRLF 换行。

```python
def parse_auth_file(text: str) -> AuthFile
```

## 智能合约

指令参数和账户按 [IDL](../specs/contract-idl.md) 中声明的顺序编码。跨程序调用的日志可能来自不同程序。应先核对回执中同一索引处的来源程序，再用对应的 IDL 解码。

### min_balance

按账户数据字节数和固定开销计算最低余额，单位为 atom。

```python
def min_balance(length: int) -> int
```

### deploy_deposit

根据程序代码大小计算部署所需的押金。

```python
def deploy_deposit(code_len: int) -> int
```

### IdlType

合约 IDL 中指令参数和事件字段的类型。

```python
class IdlType
```

#### IdlType()

创建 `IdlType` 实例。

```python
IdlType(t: str, n: int = 0) -> None
```

#### IdlType.fixed_len

返回定长类型的字节数，变长类型返回 `None`。

```python
def fixed_len() -> int | None
```

### Idl

经过验证的合约接口，供编码指令和解码事件使用。

```python
class Idl
```

#### Idl()

创建 `Idl` 实例。

```python
Idl(name: str, version: str, instructions: list, events: list, errors: list) -> None
```

#### Idl.error_name

根据错误码查找程序声明的错误名。

```python
def error_name(code: int) -> str | None
```

### parse_idl

解析并校验第 1 版 IDL JSON。未知键、重复声明和不支持的类型都会导致解析失败。

```python
def parse_idl(text: str) -> Idl
```

```python
from bombyx import encode_instruction, parse_idl

idl = parse_idl('''{
    "bombyx_idl": 1, "name": "counter", "version": "1.0.0",
    "instructions": [{"tag": 0, "name": "increment", "accounts": [],
                      "args": [{"name": "amount", "type": "u64"}]}],
    "events": [], "errors": []
}''')
data = encode_instruction(idl, "increment", {"amount": "1"})
```

### encode_instruction

编码一个字节的指令标签，随后按 IDL 声明顺序编码参数。

```python
def encode_instruction(idl: Idl, ix: str, args: dict, network: str | None = None) -> bytes
```

### decode_event

按八字节主题和 IDL 解码 `EVT` 日志。无法解码时返回 `None`。

```python
def decode_event(idl: Idl, log: bytes) -> dict | None
```

### loader_id

派生内置合约加载器的 32 字节 ID。

```python
def loader_id() -> str
```

### program_meta_id

根据程序 ID 派生元数据账户 ID。

```python
def program_meta_id(program: str) -> str
```

### program_id

根据部署交易 ID 和索引派生 32 字节程序 ID。

```python
def program_id(txid: str, index: int) -> str
```

### encode_seeds

编码种子列表，用一个字节表示数量，并在每个种子前写入单字节长度。

```python
def encode_seeds(seeds: list) -> bytes
```

### decode_seeds

解码完整种子列表，并检查数量和长度限制。

```python
def decode_seeds(b: bytes) -> list
```

### pda

根据程序 ID 和有序种子列表派生程序派生地址（PDA）。

```python
def pda(program: str, seeds: list) -> str
```

## 交易核验

本地核验会把钱包准备的交易与调用方给出的预期操作进行比较。核对时须使用独立提供的收款地址、金额和费用上限。

### Checked

核验后解码的交易及本地计算的金额，金额以 atom 计。

```python
class Checked
```

#### Checked()

创建 `Checked` 实例。

```python
Checked(tx: dict, txid: str, spent: list, inputs_total: int, paid: int, locked: int, change: int, change_address: str | None, fee: int) -> None
```

### check_payment

核对已准备交易的收款地址、付款金额、找零和手续费。

```python
def check_payment(p: dict, to: str, amount: int, max_fee: int | None = None) -> Checked
```

### check_call

核对程序、账户顺序、可写权限、指令数据和存款，检查指定的燃料与手续费限制。

```python
def check_call(p: dict, program: str, accounts: list, data: str, deposit: dict | None = None, fuel_limit: int | None = None, fuel_price: int | None = None, max_fee: int | None = None) -> Checked
```

### check_deploy

验证部署代码及找零输出，计算并检查部署成本。

```python
def check_deploy(p: dict, code: str, max_fee: int | None = None) -> Checked
```

## 节点 RPC

位置参数使用数组，具名参数使用对象。许多查询在没有匹配项时返回空值。错误码、参数限制和请求示例见[节点 RPC 参考](node-rpc.md)。

### RpcError

节点返回的 JSON-RPC 错误，包含错误码和可选的附加信息。

```python
class RpcError(Exception)
```

#### RpcError()

创建 `RpcError` 实例。

```python
RpcError(code: int, message: str, data=None)
```

### read_cookie

从节点 cookie 文件首行读取 Basic 认证凭据。

```python
def read_cookie(path: str) -> tuple[str, str]
```

### NodeRpc

节点 RPC 客户端，可通过 HTTP 读取链上数据、提交交易，并使用 WebSocket 订阅事件。

```python
class NodeRpc
```

```python
from bombyx import NodeRpc

rpc = NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
height = rpc.getinfo()["height"]
```

#### NodeRpc()

创建 `NodeRpc` 实例。

```python
NodeRpc(url: str, user: str | None = None, password: str | None = None, cookie_file: str | None = None, timeout: float = 30.0)
```

#### NodeRpc.call

按方法名和参数发起单个 JSON-RPC 调用。

```python
def call(method: str, params: list | dict | None = None)
```

#### NodeRpc.batch

发送一批最多 50 个调用并按请求顺序返回各项结果。

```python
def batch(calls: list) -> list
```

#### NodeRpc.websocket

建立用于 RPC 调用和订阅的 WebSocket 连接。

```python
def websocket(timeout: float | None = None) -> RpcSocket
```

#### NodeRpc.subscribe

为指定主题建立独立的 WebSocket 订阅。

```python
def subscribe(topic: str, timeout: float | None = None) -> Subscription
```

#### NodeRpc.getinfo

获取节点版本、网络、链 ID、高度、链尖和内存池状态。

```python
def getinfo()
```

#### NodeRpc.getpeers

获取已连接的节点及地址簿统计。

```python
def getpeers()
```

#### NodeRpc.getblockhash

根据主链高度查找区块 ID。

```python
def getblockhash(height: int)
```

#### NodeRpc.getseat

查询主链上某个挖矿高度的挖矿块席位，返回挖矿块 ID、挖矿高度与状态 `pending`、`paid` 或 `burned`；不存在时返回 None。状态在 500 个挖矿块后奖励结算时确定。

```python
def getseat(mining_height: int)
```

#### NodeRpc.getsettlement

按挖矿高度升序列出主链上某个账本块结算的席位，含状态、奖励与手续费（十进制原子单位）以及该块生成的输出；该块不在主链上时返回 None。

```python
def getsettlement(block)
```

#### NodeRpc.getblock

按高度或 ID 读取区块。详细级别 0 返回原始字节，1 返回交易 ID，2 包含交易详情。

```python
def getblock(block, verbosity: int = 1)
```

#### NodeRpc.getblockheader

按高度或 ID 获取区块头。

```python
def getblockheader(block)
```

#### NodeRpc.gettx

按交易 ID 查询已确认的交易。

```python
def gettx(txid: str)
```

#### NodeRpc.txstatus

查询交易是否已确认、位于内存池或未知。

```python
def txstatus(txid: str, hex: str | None = None)
```

#### NodeRpc.getutxos

查询地址尚未花费的已确认输出，排除内存池中已花费的输出。

```python
def getutxos(address: str)
```

#### NodeRpc.getaddresstxs

分页读取地址的已确认交易，使用上一页的游标继续查询。

```python
def getaddresstxs(address: str, before: str | None = None, limit: int = 50)
```

#### NodeRpc.addressesused

批量检查各地址是否在主链上收过款或付过款，结果与输入顺序一致。

```python
def addressesused(addresses: list)
```

#### NodeRpc.sendrawtx

提交已签名的交易字节，成功时返回交易 ID。

```python
def sendrawtx(hex: str) -> str
```

#### NodeRpc.testtx

检查交易能否被节点接受，不将其加入内存池。

```python
def testtx(hex: str)
```

#### NodeRpc.estimatefee

根据目标区块数估算费率。

```python
def estimatefee(target_blocks: int = 6)
```

#### NodeRpc.getmempool

查询当前内存池。

```python
def getmempool()
```

#### NodeRpc.getmempooltx

按交易 ID 获取内存池中的交易。

```python
def getmempooltx(txid: str)
```

#### NodeRpc.getorder

按订单 ID 查询订单。

```python
def getorder(order_id: str)
```

#### NodeRpc.getordersof

按参与方地址查询活跃的 AI 服务订单。

```python
def getordersof(address: str)
```

#### NodeRpc.getaccount

按 32 字节账户 ID 读取合约账户。

```python
def getaccount(id: str)
```

#### NodeRpc.getreceipts

读取指定区块内的合约执行回执。

```python
def getreceipts(block_id: str)
```

#### NodeRpc.simulatecall

在节点当前状态上模拟合约调用，返回执行结果，不写入链上状态。

```python
def simulatecall(program: str, accounts: list, data_hex: str, fuel: int, deposit: dict | None = None, signers: list | None = None)
```

#### NodeRpc.gettemplate

为指定奖励地址请求挖矿模板。

```python
def gettemplate(payee: str)
```

#### NodeRpc.submitwork

提交模板 ID、随机数和证明证书。

```python
def submitwork(header_hex: str, cert_version: int, cert_hex: str)
```

#### NodeRpc.validateaddress

验证地址，返回网络类别和原始十六进制地址。

```python
def validateaddress(s: str)
```

#### NodeRpc.ban

在指定时间内禁止目标地址连接。

```python
def ban(ip: str, seconds: int = 86400)
```

#### NodeRpc.unban

解除对指定地址的连接限制。

```python
def unban(ip: str)
```

#### NodeRpc.listbanned

列出当前受限的地址。

```python
def listbanned()
```

#### NodeRpc.stop

请求节点停止运行。

```python
def stop()
```

### WsClosed

连接已关闭或 WebSocket 无效，包含关闭代码和原因。

```python
class WsClosed(ConnectionError)
```

#### WsClosed()

创建 `WsClosed` 实例。

```python
WsClosed(code: int, reason: str = '')
```

### RpcSocket

在同一 WebSocket 上发送节点 RPC 请求并接收订阅事件。

```python
class RpcSocket
```

#### RpcSocket()

创建 `RpcSocket` 实例。

```python
RpcSocket(host: str, port: int, auth: str | None, connect_timeout: float = 10.0, timeout: float | None = None)
```

#### RpcSocket.call

通过已打开的连接发送一次 RPC 请求。

```python
def call(method: str, params: list | dict | None = None)
```

#### RpcSocket.subscribe

订阅 `newtip`、`newtx` 或 `addr:<address>` 主题。

```python
def subscribe(topic: str) -> Subscription
```

#### RpcSocket.unsubscribe

丢弃队列中的事件并请求节点取消订阅。

```python
def unsubscribe(subscription: str) -> bool
```

#### RpcSocket.next_event

等待下一条匹配的订阅事件。

```python
def next_event(subscription: str | None = None)
```

#### RpcSocket.events

迭代所有订阅的事件，直到连接关闭。

```python
def events()
```

#### RpcSocket.close

关闭连接并结束待处理的调用和订阅。

```python
def close()
```

### Subscription

缓存订阅事件，供调用者迭代读取，直到订阅结束。

```python
class Subscription
```

#### Subscription()

创建 `Subscription` 实例。

```python
Subscription(sock: RpcSocket, id: str, topic: str)
```

#### Subscription.close

取消订阅，如果连接由此订阅独占则一并关闭。

```python
def close()
```

## 区块浏览器

索引高度可能落后于节点。检查响应的索引进度后再判断交易状态。字段、分页规则和查询示例见[区块浏览器 API](explorer-api.md)。

### Explorer

读取区块浏览器 HTTP API 的客户端。

```python
class Explorer(JsonApi)
```

```python
from bombyx import Explorer

explorer = Explorer("http://127.0.0.1:8094")
latest = explorer.blocks(limit=5)
details = explorer.block(latest[0]["height"])
```

#### Explorer()

创建 `Explorer` 实例。

```python
Explorer(base_url: str = 'http://127.0.0.1:8094', timeout: float = 30.0)
```

#### Explorer.stats

查询索引进度、区块高度和供应量等统计信息。

```python
def stats()
```

#### Explorer.blocks

分页列出已索引区块，`before` 不包含指定高度。

```python
def blocks(before: int | None = None, limit: int | None = None)
```

#### Explorer.block

按高度或 ID 读取已索引区块的详细信息。

```python
def block(height_or_id)
```

#### Explorer.tx

按 96 位十六进制交易 ID 读取交易详情。

```python
def tx(txid: str)
```

#### Explorer.account

按 64 位十六进制 ID 查询合约账户。

```python
def account(id: str)
```

#### Explorer.address

查询地址余额和分页交易记录。

```python
def address(addr: str, before: int | None = None, limit: int | None = None)
```

#### Explorer.order

查询指定订单的条款、状态和事件记录。

```python
def order(order_id: str)
```

#### Explorer.mempool

按可选数量上限读取待确认交易。

```python
def mempool(limit: int | None = None)
```

#### Explorer.supply

查询指定高度区间的区块奖励计划。

```python
def supply(from_height: int | None = None, to_height: int | None = None)
```

#### Explorer.search

按区块高度、ID 或地址查找对应记录。

```python
def search(q: str)
```

## 钱包

高级接口在准备与确认之间核验交易。单独调用准备和确认方法时，调用方需自行检查交易，再提交本次准备返回的 ID。钱包会话令牌应保存在本机。参见[钱包 API](wallet-api.md)。

### ATOMS_PER_BOMX

每个 BOMX 对应 100,000,000 atom。

```python
ATOMS_PER_BOMX = 100000000
```

### format_bomx

将整数 atom 金额格式化为 BOMX 十进制文本。

```python
def format_bomx(atoms: int, fixed: bool = False) -> str
```

### SentTx

经本地核验和钱包确认后的交易及相关数据。

```python
class SentTx
```

#### SentTx()

创建 `SentTx` 实例。

```python
SentTx(txid: str, checked: Checked, prepared: dict) -> None
```

### Authorized

已核对的订单授权和消息摘要，授权签名仍需独立验证。

```python
class Authorized
```

#### Authorized()

创建 `Authorized` 实例。

```python
Authorized(file: AuthFile, text: str, preview: dict, message: bytes) -> None
```

### Wallet

连接本地钱包服务，准备、核对和确认交易及订单授权。

```python
class Wallet(JsonApi)
```

```python
import os
from bombyx import Wallet

wallet = Wallet("http://127.0.0.1:8091", os.environ["BOMBYX_WALLET_TOKEN"])
balance = wallet.balance()
```

#### Wallet()

创建 `Wallet` 实例。

```python
Wallet(base_url: str, token: str, timeout: float = 60.0)
```

#### Wallet.from_url

解析 `wallet serve` 输出的本地链接，从片段中读取令牌并创建客户端。

```python
@classmethod
def from_url(url: str, timeout: float = 60.0) -> Wallet
```

#### Wallet.status

读取钱包锁定状态、网络和节点连接情况。

```python
def status()
```

#### Wallet.unlock

用口令解锁钱包。

```python
def unlock(password: str)
```

#### Wallet.lock

锁定钱包。

```python
def lock()
```

#### Wallet.balance

查询总余额和各地址余额。

```python
def balance()
```

#### Wallet.addresses

按索引列出钱包地址。

```python
def addresses()
```

#### Wallet.new_address

分配下一个收款地址并返回索引。

```python
def new_address()
```

#### Wallet.history

查询钱包交易历史，检查响应中的来源和截断标志。

```python
def history()
```

#### Wallet.send_prepare

准备付款交易，等待核对和确认。

```python
def send_prepare(to: str, amount: str, fee_atoms: int | None = None)
```

#### Wallet.send_confirm

使用准备阶段返回的 ID 确认并提交付款。

```python
def send_confirm(id: str)
```

#### Wallet.orders

列出钱包参与的订单及其角色。

```python
def orders()
```

#### Wallet.authorize_prepare

生成订单授权预览，供签署前核对。

```python
def authorize_prepare(order_id: str, req: dict)
```

#### Wallet.authorize_confirm

使用准备阶段返回的 ID 确认授权并获取签名文本。

```python
def authorize_confirm(order_id: str, id: str)
```

#### Wallet.call_prepare

准备合约调用并返回模拟和交易信息。

```python
def call_prepare(req: dict)
```

#### Wallet.deploy_prepare

根据 Wasm 代码准备合约部署。

```python
def deploy_prepare(req: dict)
```

#### Wallet.call_confirm

使用调用准备返回的 ID 确认提交。

```python
def call_confirm(id: str)
```

#### Wallet.deploy_confirm

使用部署准备返回的 ID 确认提交。

```python
def deploy_confirm(id: str)
```

#### Wallet.bridge_pair

为单个钱包地址创建受额度限制的网关配对。

```python
def bridge_pair(gateway: str, index: int, cap: int, ttl_secs: int | None = None)
```

#### Wallet.bridge_pairings

列出活跃的网关配对和可用额度。

```python
def bridge_pairings()
```

#### Wallet.bridge_unpair

撤销配对及关联的待确认请求。

```python
def bridge_unpair(id: str)
```

#### Wallet.bridge_pending

列出等待确认的网关请求及其费用和剩余时间。

```python
def bridge_pending()
```

#### Wallet.bridge_approve

批准或拒绝指定的网关请求。

```python
def bridge_approve(id: str, approve: bool)
```

#### Wallet.network

查询钱包所属网络。

```python
def network() -> tuple[str, str]
```

#### Wallet.send

准备付款，在本地核对收款人、金额、手续费等信息，确认后提交。

```python
def send(to: str, amount_atoms: int, fee_atoms: int | None = None, max_fee: int | None = None, approve=None) -> SentTx
```

#### Wallet.call_contract

准备并核对合约调用后提交。可指定出资地址索引和燃料、手续费上限。

```python
def call_contract(program: str, accounts: list, data_hex: str, deposit: dict | None = None, fuel_limit: int | None = None, fuel_price: int | None = None, fee_atoms: int | None = None, max_fee: int | None = None, approve=None, from_index: int | None = None) -> SentTx
```

#### Wallet.deploy

核对程序字节、部署成本和手续费后确认部署。

```python
def deploy(code_hex: str, fee_atoms: int | None = None, max_fee: int | None = None, approve=None, from_index: int | None = None) -> SentTx
```

#### Wallet.authorize

核对授权请求和钱包预览，确认后检查返回的授权文件。签名有效性需独立验证。

```python
def authorize(order_id: str, kind: str, approve=None, **req) -> Authorized
```

```python
order = wallet.orders()["orders"][0]
authorization = wallet.authorize(
    order["order_id"], "receipt", seq=1, cumulative="1000000"
)
authorization_text = authorization.text
```

## AI 批处理客户端

输入和结果文件采用 JSONL。手动确认时，请将已核对的预览原样传回接受或争议接口。可参考[客户指南](../guides/ai-service-customer.md)。

### BatchClient

通过兼容 OpenAI 的 API 上传输入、提交批处理任务、核对结果并查询账单。

```python
class BatchClient(JsonApi)
```

```python
import os
from bombyx import BatchClient

client = BatchClient(api_key=os.environ["BOMBYX_API_KEY"])
uploaded = client.upload_file("requests.jsonl")
batch = client.create_batch(uploaded["id"], max_price_atoms=100000000)
finished = client.wait_batch(batch["id"], timeout=3600)
output_jsonl, error_jsonl = client.results(finished)
```

#### BatchClient()

创建 `BatchClient` 实例。

```python
BatchClient(base_url: str = 'http://127.0.0.1:8090', api_key: str = '', timeout: float = 120.0)
```

#### BatchClient.models

列出可用模型。

```python
def models()
```

#### BatchClient.model

按模型 ID 获取模型信息。

```python
def model(id: str)
```

#### BatchClient.upload_file

上传输入文件并指定用途。

```python
def upload_file(data: bytes | str | os.PathLike, filename: str | None = None, purpose: str = 'batch')
```

#### BatchClient.files

分页列出文件。

```python
def files()
```

#### BatchClient.file

读取指定文件的元数据。

```python
def file(id: str)
```

#### BatchClient.file_content

下载文件内容。

```python
def file_content(id: str) -> bytes
```

#### BatchClient.quote

按输入文件获取报价，提交批次前可据此检查最高费用。

```python
def quote(input_file_id: str)
```

#### BatchClient.create_batch

创建批次并返回其 ID 和当前状态。

```python
def create_batch(input_file_id: str, metadata: dict | None = None, max_price_atoms: int | None = None, endpoint: str = '/v1/chat/completions', completion_window: str = '24h', idempotency_key: str | None = None)
```

#### BatchClient.batches

分页列出批次。

```python
def batches(limit: int | None = None, after: str | None = None)
```

#### BatchClient.batch

按 ID 查询批次当前状态。

```python
def batch(id: str)
```

#### BatchClient.cancel_batch

请求取消批次。

```python
def cancel_batch(id: str)
```

#### BatchClient.review

读取等待客户确认的微批次预览。

```python
def review(id: str)
```

#### BatchClient.accept_batch

在手动确认模式下，提交已核对的同一份预览以接受该微批次。

```python
def accept_batch(id: str, seen: dict)
```

#### BatchClient.dispute_batch

在手动确认模式下，提交已核对的同一份预览以拒绝该微批次。

```python
def dispute_batch(id: str, seen: dict)
```

#### BatchClient.billing

查询钱包、订单和批次账单。金额以十进制 atom 字符串表示。

```python
def billing()
```

#### BatchClient.wait_batch

轮询批次，直到进入最终状态或满足指定条件。

```python
def wait_batch(id: str, interval: float = 2.0, timeout: float | None = None, until=None)
```

#### BatchClient.results

下载输出和错误文件，按 UTF-8 读取 JSONL 文本。

```python
def results(batch: dict) -> tuple[str | None, str | None]
```

### openai_client

创建已配置 Bombyx AI 服务地址和密钥的 OpenAI 客户端，需安装可选的 OpenAI 依赖。

```python
def openai_client(base_url: str = 'http://127.0.0.1:8090', api_key: str = '', **kw)
```

```python
from bombyx import openai_client
client = openai_client(api_key="your-api-key")
models = client.models.list()
print([model.id for model in models.data])
```

## 字节与金额

### BombyxError

SDK 的基础错误类型，包含可供程序判断的错误码。

```python
class BombyxError(ValueError)
```

#### BombyxError()

创建 `BombyxError` 实例。

```python
BombyxError(code: str, detail: str)
```

### from_hex

将无前缀的偶数位小写十六进制字符串解析为字节，支持检查预期长度。

```python
def from_hex(s, n: int | None = None, what: str = 'hex') -> bytes
```

### tagged_hash

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-384。

```python
def tagged_hash(tag: str, *data: bytes) -> bytes
```

### tagged_hash32

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-256。

```python
def tagged_hash32(tag: str, *data: bytes) -> bytes
```

### Tag

链、地址、交易、订单和合约派生计算使用的域分离标签。

```python
class Tag
```

## 二进制编解码

### LOCK

约束交易输出花费方式的锁的编码规范。

```python
LOCK: tuple
```

### TX

交易的规范二进制结构的编码规范。

```python
TX: tuple
```

### encode

按给定规范对值进行二进制编码。

```python
def encode(spec, v, what: str = 'value') -> bytes
```

### decode

按规范解码完整输入，拒绝尾随字节。

```python
def decode(spec, b: bytes, what: str = 'value')
```

## HTTP

### ApiError

节点或服务返回的 HTTP 错误，含状态码和响应详情。

```python
class ApiError(Exception)
```

#### ApiError()

创建 `ApiError` 实例。

```python
ApiError(status: int, message: str, body=None)
```
