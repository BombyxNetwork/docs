# TypeScript SDK 参考

TypeScript SDK 可在浏览器和 Node.js 20 及以上版本运行。从 `@bombyx/sdk` 导入主模块，从 `@bombyx/sdk/node` 导入文件读取辅助函数。安装方法见 [TypeScript SDK 指南](../developers/typescript.md)，也可以查看 [Python SDK 参考](sdk-python.md)。

## 地址

地址、程序 ID 和账户 ID 均为 32 字节。Bech32m 地址在主网上长 62 个字符，在测试网和开发网上长 63 个字符。解析地址时请核对网络、大小写和校验和。

### Network

地址所属的网络类别，取值为主网、测试网或开发网。

```ts
type Network = "main" | "test" | "dev";
```

### NETWORKS

支持的网络类别，按主网、测试网、开发网排列。

```ts
const NETWORKS: readonly Network[];
```

### NETWORK_NAME

网络类别对应的基础链名，测试网和开发网还可带连字符后缀。

```ts
const NETWORK_NAME: Record<Network, string>;
```

### HRP

网络的 Bech32m 人类可读前缀，分别为 `bx`、`tbx` 和 `dbx`。

```ts
const HRP: Record<Network, string>;
```

### PUBKEY_LEN

ML-DSA-87 公钥长度为 2,592 字节。

```ts
const PUBKEY_LEN = 2592;
```

### POLICY_LEN

单密钥策略共 2,594 字节，包含两字节前缀 `01 01`。

```ts
const POLICY_LEN: number;
```

### SIG_LEN

ML-DSA-87 签名长度为 4,627 字节。

```ts
const SIG_LEN = 4627;
```

### chainId

对完整链名的 UTF-8 字节进行域分离哈希，得到 48 字节的链 ID。请使用节点或钱包报告的完整名称。

```ts
const chainId: (name: string) => Uint8Array;
```

### networkOf

从完整链名判断地址网络类别。

```ts
function networkOf(name: string): Network;
```

### checkPolicy

检查单密钥策略的字节数和 `01 01` 前缀，格式错误时抛出异常。

```ts
function checkPolicy(policy: Uint8Array, what?: string): void;
```

### MAX_KEYS

门槛支付策略最多容纳 7 把公钥。

```ts
const MAX_KEYS = 7;
```

### MAX_POLICY_LEN

支付策略编码允许的最大字节数。

```ts
const MAX_POLICY_LEN: number;
```

### checkSpendPolicy

检查单密钥或门槛支付策略的结构和编码。

```ts
function checkSpendPolicy(p: Uint8Array, what?: string): {
    m: number;
    n: number;
} | null;
```

### addressOfPolicy

根据支付策略派生 32 字节地址。

```ts
function addressOfPolicy(policy: Uint8Array): Uint8Array;
```

### addressToText

将 32 字节地址按指定网络编码为版本零的 Bech32m 文本。

```ts
function addressToText(net: Network, addr: Uint8Array): string;
```

### addressFromText

校验版本零的 Bech32m 地址，返回识别出的网络及 32 字节原始地址。允许全大写或全小写，拒绝混用大小写。

```ts
function addressFromText(text: string): {
    network: Network;
    address: Uint8Array;
};
```

### parseAddress

接受指定网络的 Bech32m 文本或 64 位小写十六进制地址，返回 32 字节原始地址。

```ts
function parseAddress(s: string, net: Network): Uint8Array;
```

## 交易

交易、区块和订单 ID 均为 48 字节，编码为 96 位小写十六进制字符串。金额按整数 atom 处理。

### Hex48

48 字节值的小写十六进制表示，共 96 个字符，用于交易、区块和订单 ID。

```ts
type Hex48 = string;
```

### Hex32

32 字节值的小写十六进制表示，共 64 个字符，用于地址、账户和程序 ID。

```ts
type Hex32 = string;
```

### U64

无符号 64 位整数的规范十进制字符串。金额以 atom 计，1 BOMX 等于 100,000,000 atom。

```ts
type U64 = string;
```

### Prev

已有交易输出的引用，包含交易 ID 和从零开始的输出索引。

```ts
interface Prev {
    txid: Hex48;
    index: number;
}
```

### Input

花费已有输出时使用的输入，包含支付策略及对应签名。

```ts
type Input = Prev & ({
    policy: string;
    signature: string;
} | {
    policy: string;
    sigs: {
        key_index: number;
        signature: string;
    }[];
});
```

### Auth

单密钥授权的支付策略和签名。

```ts
interface Auth {
    policy: string;
    signature: string;
}
```

### Terms

AI 服务订单的参与方、预算、保证金和各项期限。

```ts
interface Terms {
    customer: Hex32;
    provider: Hex32;
    gateway: Hex32;
    arbitrator: Hex32;
    budget: U64;
    bond_required: U64;
    dispute_deposit: U64;
    max_penalty: U64;
    challenge_blocks: number;
    review_blocks: number;
    arb_blocks: number;
}
```

### Lock

约束交易输出花费方式的锁。

```ts
type Lock = {
    type: "pay";
    address: Hex32;
} | {
    type: "bond";
    provider: Hex32;
    order: Hex48 | null;
} | {
    type: "escrow";
    order_id: Hex48;
    terms: Terms;
    settled: U64;
    seq: U64;
    penalty: U64;
    closing: {
        cumulative: U64;
        seq: U64;
        deadline: U64;
    } | null;
    pending: {
        seq: U64;
        cumulative: U64;
        price: U64;
        input_commitment: Hex48;
        result_commitment: Hex48;
        review_deadline: U64;
        arb_deadline: U64 | null;
    } | null;
};
```

### Output

交易输出的金额和锁定条件。

```ts
interface Output {
    value: U64;
    lock: Lock;
}
```

### Receipt

客户签署的回执，授权按订单序号和累计金额结算。

```ts
interface Receipt {
    seq: U64;
    cumulative: U64;
    auth: Auth;
}
```

### Action

订单状态变更操作及其授权信息。

```ts
type Action = {
    type: "checkpoint";
    receipt: Receipt;
} | {
    type: "coop_close";
    cumulative: U64;
    customer: Auth;
    provider: Auth;
} | {
    type: "start_close";
    initiator: "customer" | "provider";
    auth: Auth;
    receipt: Receipt | null;
    anchor: U64;
} | {
    type: "challenge";
    receipt: Receipt;
} | {
    type: "finalize";
} | {
    type: "deliver";
    batch: {
        seq: U64;
        cumulative: U64;
        price: U64;
        deliver_by: U64;
        input_commitment: Hex48;
        auth: Auth;
    };
    result_commitment: Hex48;
    gateway: Auth;
    receipt: Receipt | null;
    anchor: U64;
} | {
    type: "dispute";
    auth: Auth;
    anchor: U64;
} | {
    type: "ruling";
    for_provider: boolean;
    penalty: U64;
    auth: Auth;
} | {
    type: "expire";
};
```

### Call

合约调用的程序、账户、指令数据、存款和燃料参数。

```ts
interface Call {
    program: Hex32;
    accounts: {
        id: Hex32;
        writable: boolean;
    }[];
    data: string;
    deposit: {
        account: number;
        amount: U64;
    } | null;
    fuel_limit: U64;
    fuel_price: U64;
}
```

### Tx

交易的规范二进制结构。

```ts
type Tx = {
    kind: "coinbase";
    height: U64;
    outputs: Output[];
} | {
    kind: "transfer";
    inputs: Input[];
    outputs: Output[];
} | {
    kind: "order";
    escrow_in: Prev;
    bond_in: Prev | null;
    action: Action;
    funding: Input[];
    outputs: Output[];
} | {
    kind: "deploy";
    funding: Input[];
    code: string;
    outputs: Output[];
} | {
    kind: "call";
    funding: Input[];
    call: Call;
    outputs: Output[];
};
```

### encodeTx

编码完整交易，包含签名和见证数据。

```ts
import { encodeTx, decodeTx, type Tx } from "@bombyx/sdk";

function serializeSignedTransfer(tx: Extract<Tx, { kind: "transfer" }>) {
  const bytes = encodeTx(tx);
  console.log(decodeTx(bytes).kind); // "transfer"
  return bytes;
}
```

```ts
const encodeTx: (tx: Tx) => Uint8Array;
```

### encodeStripped

编码用于计算交易 ID 的剥离版本。

```ts
const encodeStripped: (tx: Tx) => Uint8Array;
```

### decodeTx

解码完整交易并拒绝尾随字节。

```ts
function decodeTx(bytes: Uint8Array | string): Tx;
```

### txid

计算剥离交易的 48 字节交易 ID。

```ts
const txid: (tx: Tx) => Hex48;
```

### wtxid

计算包含见证数据的完整交易 ID。

```ts
const wtxid: (tx: Tx) => Hex48;
```

### signedInputs

返回需要签名的输入，保持原始顺序。

```ts
function signedInputs(tx: Tx): Input[];
```

### encodeOutput

将一个交易输出编码为规范字节序列。

```ts
const encodeOutput: (o: Output) => Uint8Array;
```

### decodeOutput

解码一个完整的交易输出，拒绝尾随字节。

```ts
const decodeOutput: (b: Uint8Array | string) => Output;
```

### sighash

计算指定输入的签名摘要，绑定链 ID 和按输入顺序排列的已花费输出。

```ts
function sighash(chainId: Uint8Array, tx: Tx, spent: Output[], index: number): Uint8Array;
```

## 订单授权

签署前要核对链、订单、角色和累计金额。解析授权文件或从策略推导地址不能代替密码学验签。详见 [AI 服务订单](../concepts/ai-orders.md)。

### orderId

根据订单条款和首个出资输出引用派生 48 字节订单 ID。

```ts
function orderId(terms: Terms, firstInput: Prev): Hex48;
```

### encodeTerms

对 AI 服务订单条款进行规范二进制编码。

```ts
const encodeTerms: (t: Terms) => Uint8Array;
```

### decodeTerms

从完整的二进制记录解码订单条款。

```ts
const decodeTerms: (b: Uint8Array) => Terms;
```

### AuthKind

授权类型，涵盖回执、批次预授权、关闭、开始关闭、可用性证明、争议和仲裁。

```ts
type AuthKind = "receipt" | "batch" | "close" | "start" | "avail" | "dispute" | "ruling";
```

### AUTH_KINDS

支持的 AI 服务订单授权类型列表。

```ts
const AUTH_KINDS: AuthKind[];
```

### AuthFields

不同授权类型所需的具名字段。

```ts
type AuthFields = Record<string, string>;
```

### authMessage

根据链 ID、订单 ID、授权类型和字段构造待签名的消息摘要。

```ts
import { authMessage, chainId, toHex } from "@bombyx/sdk";
const order = "12".repeat(48);
const digest = authMessage(chainId("bombyx-mainnet"), order, "receipt", {
  seq: "1", cumulative: "100000000",
});
console.log(toHex(digest));
```

```ts
function authMessage(chainId: Uint8Array, order: Hex48, kind: AuthKind, fields: AuthFields): Uint8Array;
```

### encodeAuth

编码由支付策略和签名组成的单密钥授权。

```ts
const encodeAuth: (a: Auth) => Uint8Array;
```

### decodeAuth

解码完整的单密钥授权，验签需另行完成。

```ts
const decodeAuth: (b: Uint8Array | string) => Auth;
```

### authSigner

从授权中公开的单密钥策略派生签名人地址。

```ts
const authSigner: (a: Auth) => Hex32;
```

### AuthFile

解析后的订单授权文件，仍需验证签名。

```ts
interface AuthFile {
    kind: AuthKind;
    order: Hex48;
    fields: AuthFields;
    auth: Auth;
}
```

### parseAuthFile

解析 `bombyx-auth v1` 文本并检查文件结构，支持 LF 和 CRLF 换行。

```ts
function parseAuthFile(text: string): AuthFile;
```

### formatAuthFile

按字段名排序并生成以换行结尾的授权文本。

```ts
function formatAuthFile(f: AuthFile): string;
```

### checkAuthFile

核对预期签名人、订单、类型和全部字段，返回待验证的摘要。此操作不验证签名。

```ts
function checkAuthFile(f: AuthFile, chainId: Uint8Array, signer: Hex32, order: Hex48, kind: AuthKind, fields: AuthFields): Uint8Array;
```

## 智能合约

指令参数和账户按 [IDL](../specs/contract-idl.md) 中声明的顺序编码。跨程序调用的日志可能来自不同程序。应先核对回执中同一索引处的来源程序，再用对应的 IDL 解码。

### MAX_SEEDS

派生一个账户时允许的最大种子数。

```ts
const MAX_SEEDS = 16;
```

### MAX_SEED_LEN

单个种子允许的最大长度，单位为字节。

```ts
const MAX_SEED_LEN = 32;
```

### ACCOUNT_OVERHEAD_BYTES

计算存储押金时每个账户的固定字节开销。

```ts
const ACCOUNT_OVERHEAD_BYTES = 400n;
```

### STORAGE_ATOMS_PER_BYTE

每字节存储押金所需的 atom 数。

```ts
const STORAGE_ATOMS_PER_BYTE = 1000n;
```

### minBalance

按账户数据字节数和固定开销计算最低余额，单位为 atom。

```ts
const minBalance: (len: number) => bigint;
```

### PROGRAM_META_HEADER

程序元数据头长 33 字节，计入部署押金。

```ts
const PROGRAM_META_HEADER = 33;
```

### deployDeposit

根据程序代码大小计算部署所需的押金。

```ts
const deployDeposit: (codeLen: number) => bigint;
```

### IdlType

合约 IDL 中指令参数和事件字段的类型。

```ts
type IdlType = {
    t: "u8" | "u16" | "u32" | "u64" | "bool" | "id";
} | {
    t: "bytes";
    n: number;
} | {
    t: "array";
    n: number;
};
```

### IdlField

字段名及其编码类型。

```ts
interface IdlField {
    name: string;
    type: IdlType;
}
```

### IdlInstruction

指令的标签、账户要求和参数顺序。

```ts
interface IdlInstruction {
    tag: number;
    name: string;
    accounts: {
        name: string;
        writable: boolean;
        signer: boolean;
    }[];
    args: IdlField[];
}
```

### IdlEvent

使用八字节主题标识的定长事件。

```ts
interface IdlEvent {
    name: string;
    topic: string;
    fields: IdlField[];
}
```

### Idl

经过验证的合约接口，供编码指令和解码事件使用。

```ts
interface Idl {
    name: string;
    version: string;
    instructions: IdlInstruction[];
    events: IdlEvent[];
    errors: {
        name: string;
        code: number;
    }[];
}
```

### fixedLen

返回定长类型的字节数，变长的 `bytes` 返回 `null`。

```ts
function fixedLen(ty: IdlType): number | null;
```

### parseIdl

解析并校验第 1 版 IDL JSON。未知键、重复声明和不支持的类型都会导致解析失败。

```ts
import { parseIdl, encodeInstruction, toHex } from "@bombyx/sdk";
const idl = parseIdl(JSON.stringify({
  bombyx_idl: 1, name: "counter", version: "1.0.0",
  instructions: [{ tag: 0, name: "increment", accounts: [],
    args: [{ name: "amount", type: "u64" }] }],
  events: [], errors: [],
}));
console.log(toHex(encodeInstruction(idl, "increment", { amount: "1" })));
```

```ts
function parseIdl(json: string): Idl;
```

### ArgValue

编码前的指令参数，整数文本应使用规范无符号十进制格式。

```ts
type ArgValue = string | bigint | number | boolean | Uint8Array;
```

### EncodeOptions

编码指令时用于解析地址文本的选项。

```ts
interface EncodeOptions {
    network?: Network;
}
```

### encodeInstruction

编码一个字节的指令标签，随后按 IDL 声明顺序编码参数。

```ts
function encodeInstruction(idl: Idl, ix: string, args: Record<string, ArgValue>, opts?: EncodeOptions): Uint8Array;
```

### DecodedEvent

已识别事件的名称和按声明顺序排列的文本字段。

```ts
interface DecodedEvent {
    name: string;
    fields: [
        string,
        string
    ][];
}
```

### decodeEvent

按八字节主题和 IDL 解码 `EVT` 日志。前缀、主题、长度或布尔编码无效时返回 `null`。

```ts
function decodeEvent(idl: Idl, log: Uint8Array): DecodedEvent | null;
```

### errorName

根据数值错误码查找合约声明的自定义错误名。

```ts
const errorName: (idl: Idl, code: number) => string | null;
```

### loaderId

派生内置合约加载器的 32 字节 ID。

```ts
const loaderId: () => Hex32;
```

### programMetaId

根据程序 ID 派生元数据账户 ID。

```ts
const programMetaId: (program: Hex32) => Hex32;
```

### programId

根据部署交易 ID 和索引派生 32 字节程序 ID。

```ts
const programId: (txid: Hex48, index: number) => Hex32;
```

### encodeSeeds

编码种子列表，用一个字节表示数量，并在每个种子前写入单字节长度。

```ts
function encodeSeeds(seeds: Uint8Array[]): Uint8Array;
```

### decodeSeeds

解码完整种子列表，并检查数量和长度限制。

```ts
function decodeSeeds(b: Uint8Array): Uint8Array[];
```

### pda

根据程序 ID 和有序种子列表派生程序派生地址（PDA）。

```ts
function pda(program: Hex32, seeds: Uint8Array[]): Hex32;
```

## 交易核验

本地核验会把钱包准备的交易与调用方给出的预期操作进行比较。核对时须使用独立提供的收款地址、金额和费用上限。

### Prepared

钱包准备的交易以及各签名输入声称花费的输出。

```ts
interface Prepared {
    tx_hex: string;
    spent_hex: string[];
    txid: Hex48;
}
```

### Checked

核验后解码的交易及本地计算的金额，金额以 atom 计。

```ts
interface Checked {
    tx: Tx;
    txid: Hex48;
    spent: Output[];
    inputsTotal: bigint;
    paid: bigint;
    locked: bigint;
    change: bigint;
    changeAddress: Hex32 | null;
    fee: bigint;
}
```

### PaymentIntent

预期收款人、精确的付款金额和可选的手续费上限。

```ts
interface PaymentIntent {
    to: Hex32;
    amount: bigint;
    maxFee?: bigint;
}
```

### checkPayment

核对已准备交易的收款地址、付款金额、找零和手续费。

```ts
function checkPayment(p: Prepared, intent: PaymentIntent): Checked;
```

### CallIntent

预期的合约调用、存款及可选的燃料和手续费限制。

```ts
interface CallIntent {
    program: Hex32;
    accounts: {
        id: Hex32;
        writable: boolean;
    }[];
    data: string;
    deposit?: {
        account: number;
        amount: bigint;
    } | null;
    fuel_limit?: bigint;
    fuel_price?: bigint;
    maxFee?: bigint;
}
```

### checkCall

核对程序、账户顺序、可写权限、指令数据和存款，检查指定的燃料与手续费限制。

```ts
function checkCall(p: Prepared, intent: CallIntent): Checked;
```

### DeployIntent

预期部署的程序代码和可选的手续费上限。

```ts
interface DeployIntent {
    code: string;
    maxFee?: bigint;
}
```

### checkDeploy

验证部署代码及找零输出，计算并检查部署成本。

```ts
function checkDeploy(p: Prepared, intent: DeployIntent): Checked;
```

## 节点 RPC

位置参数使用数组，具名参数使用对象。许多查询在没有匹配项时返回空值。错误码、参数限制和请求示例见[节点 RPC 参考](node-rpc.md)。

### RpcError

节点返回的 JSON-RPC 错误，包含错误码和可选的附加信息。

```ts
class RpcError extends Error
```

#### RpcError.code

节点返回的数值错误码。

```ts
readonly code: number;
```

#### RpcError.data

节点返回的可选错误详情。

```ts
readonly data: unknown;
```

#### RpcError.constructor

使用错误码、消息和附加数据创建 RPC 异常。

```ts
constructor(code: number, message: string, data?: unknown);
```

### RpcCode

节点 RPC 的已知错误码。

```ts
const RpcCode: {
    readonly PARSE: -32700;
    readonly INVALID_REQUEST: -32600;
    readonly METHOD_NOT_FOUND: -32601;
    readonly INVALID_PARAMS: -32602;
    readonly INTERNAL: -32603;
    readonly TX_REJECTED: -32001;
    readonly WORK_REJECTED: -32002;
    readonly STALE_TEMPLATE: -32003;
    readonly WS_ONLY: -32004;
    readonly TOO_MANY_SUBSCRIPTIONS: -32005;
    readonly SIMULATION_BUSY: -32006;
};
```

### MAX_BATCH

一次批处理最多接受 50 个节点 RPC 调用。

```ts
const MAX_BATCH = 50;
```

### Params

RPC 调用的位置参数或具名参数。

```ts
type Params = Json[] | {
    [k: string]: Json;
};
```

### RpcCall

批处理中的单个方法和参数。

```ts
interface RpcCall {
    method: string;
    params?: Params;
}
```

### BatchResult

单个批处理响应的结果或错误。

```ts
type BatchResult<T = unknown> = {
    ok: true;
    result: T;
} | {
    ok: false;
    error: RpcError;
};
```

### BlockRef

通过区块高度或 96 位十六进制区块 ID 指定区块。

```ts
type BlockRef = number | Hex48;
```

### NodeInfo

节点的网络、链 ID、区块高度、链尖和内存池信息。

```ts
interface NodeInfo {
    network: string;
    chain_id: Hex48;
    height: number;
    mining_height: number;
    final_height: number;
    tip: Hex48;
    state_root: Hex48;
    peers: number;
    mempool: {
        txs: number;
        bytes: number;
    };
    orphans: number;
    version: string;
}
```

### PeersInfo

节点连接、地址簿及出站连接信息。

```ts
interface PeersInfo {
    book: {
        new: number;
        tried: number;
    };
    auto_outbound: number;
    peers: {
        id: number;
        addr: string;
        kind: "in" | "out" | "static";
        best_height: number;
    }[];
}
```

### HeaderFields

账本块头字段，不含区块在链上的位置。

```ts
interface HeaderFields {
    version: number;
    chain_id: Hex48;
    slot: number;
    time: number | null;
    parent: Hex48;
    mined_root: Hex48;
    tx_root: Hex48;
    state_root: Hex48;
    leader_key: Hex48;
    final_epochs: number;
    aux_root: Hex48;
    hex: string;
}
```

### BlockPlace

区块在链上的位置：账本高度、挖矿高度、是否在主链、是否已最终确认。

```ts
interface BlockPlace {
    id: Hex48;
    height: number;
    mining_height: number;
    active: boolean;
    final: boolean;
}
```

### BlockHeader

解码后的区块头及其在链上的位置。

```ts
type BlockHeader = BlockPlace & HeaderFields;
```

### MinedEntry

账本块收录的挖矿块。

```ts
interface MinedEntry {
    id: Hex48;
    height: number;
    coinbase: Hex48;
}
```

### BlockSummary

各种区块查询结果共有的区块元数据。

```ts
interface BlockSummary extends BlockPlace {
    size: number;
    header: HeaderFields;
    mined: MinedEntry[];
    aux: {
        votes: number;
        evidence: number;
        final_proof: boolean;
    };
}
```

### BlockV1

详细级别 1 的区块，列出交易 ID。

```ts
type BlockV1 = BlockSummary & {
    txids: Hex48[];
};
```

### BlockV2

详细级别 2 的区块，包含交易的详细信息。

```ts
type BlockV2 = BlockSummary & {
    txs: {
        txid: Hex48;
        hex: string;
    }[];
};
```

### TxInfo

已确认交易的编码、所在区块、位置和确认数。

```ts
interface TxInfo {
    hex: string;
    height: number;
    mining_height: number;
    block: Hex48;
    index: number;
    final: boolean;
}
```

### TxStatus

交易在当前链和内存池中的状态。

```ts
type TxStatus = {
    status: "mempool";
} | {
    status: "confirmed";
    height: number;
    final: boolean;
    block: Hex48 | null;
} | {
    status: "missing";
} | {
    status: "conflicted";
} | {
    status: "unknown";
};
```

### Utxo

未花费交易输出及当前是否可花费。

```ts
interface Utxo {
    txid: Hex48;
    index: number;
    amount: U64;
    mining_height: number;
    coinbase: boolean;
}
```

### SeatStatus

挖矿块席位的结算状态。

```ts
type SeatStatus = "pending" | "paid" | "burned";
```

### SeatInfo

主链上某个挖矿高度的挖矿块席位。

```ts
interface SeatInfo {
    mblock_id: Hex48;
    mining_height: number;
    status: SeatStatus;
}
```

### Settlement

账本块结算的一个席位及其生成的输出。

```ts
interface Settlement {
    mining_height: number;
    mblock_id: Hex48;
    status: "paid" | "burned";
    reward: U64;
    fees: U64;
    outputs: OutRef[];
}
```

### AddressTxs

指定地址的已确认交易分页结果。

```ts
interface AddressTxs {
    txs: {
        txid: Hex48;
        height: number;
        index: number;
    }[];
    next: string | null;
}
```

### TestTxResult

交易预检查结果，拒绝时包含原因。

```ts
type TestTxResult = {
    ok: true;
    txid: Hex48;
    fee: U64;
    size: number;
} | {
    ok: false;
    txid: Hex48;
    error: string;
};
```

### FeeEstimate

指定目标区块数对应的手续费估算。

```ts
interface FeeEstimate {
    atoms_per_byte: U64 | number;
    blocks: number;
}
```

### OutRef

交易 ID 与输出索引组成的输出引用。

```ts
interface OutRef {
    txid: Hex48;
    index: number;
    amount: U64;
    txout_hex: string;
}
```

### OrderInfo

订单条款、当前托管资金和结算状态。

```ts
interface OrderInfo {
    mining_height: number;
    escrow: OutRef | null;
    bond: OutRef | null;
    escrow_spent_in_mempool: boolean;
}
```

### Role

地址在订单中承担的角色。

```ts
type Role = "customer" | "provider" | "gateway" | "arbitrator";
```

### OrdersOf

地址相关的活跃订单及查询高度。

```ts
interface OrdersOf {
    mining_height: number;
    orders: {
        order_id: Hex48;
        roles: Role[];
        escrow: OutRef;
        escrow_spent_in_mempool: boolean;
    }[];
}
```

### AccountState

合约账户的归属、余额、可执行状态和数据。

```ts
interface AccountState {
    owner: Hex32;
    balance: U64;
    executable: boolean;
    data_hex: string;
}
```

### AccountInfo

查询合约账户时返回的状态与标识。

```ts
type AccountInfo = AccountState & {
    id: Hex32;
};
```

### ContractReceipt

合约执行结果、燃料消耗、日志和追加输出。

```ts
interface ContractReceipt {
    tx: number;
    ok: boolean;
    fuel_used: number;
    exit_code: number;
    error: string | null;
    return_hex: string;
    appended: {
        index: number;
        amount: U64;
        txout_hex: string;
    }[];
    logs_hex: string[];
    log_programs: Hex32[];
}
```

### SimulateArgs

模拟调用的程序、账户、数据、签名人和燃料预算。

```ts
interface SimulateArgs {
    program: Hex32;
    accounts: {
        id: Hex32;
        writable: boolean;
    }[];
    data_hex: string;
    fuel: number;
    deposit?: {
        account: number;
        amount: U64;
    };
    signers?: string[];
}
```

### SimulateResult

模拟执行结果、账户变动、日志和资源消耗。

```ts
interface SimulateResult {
    tip: Hex48;
    height: number;
    ok: boolean;
    fuel_used: number;
    exit_code: number;
    error: string | null;
    return_hex: string;
    logs_hex: string[];
    log_programs: Hex32[];
    appended: {
        amount: U64;
        txout_hex: string;
    }[];
    changed_accounts: {
        id: Hex32;
        account: AccountState | null;
    }[];
}
```

### Template

挖矿模板及提交工作时使用的模板 ID。

```ts
interface Template {
    id: Hex48;
    height: number;
    header_hex: string;
    reward: U64;
    anchor: Hex48;
    vote_key: Hex48;
}
```

### SubmitResult

节点处理挖矿结果后的响应。

```ts
interface SubmitResult {
    block_id: Hex48;
    result: "accepted" | "already_known";
}
```

### AddressValidation

地址有效性、网络类别及原始十六进制地址。

```ts
interface AddressValidation {
    valid: boolean;
    network?: string;
    hex?: Hex32;
    error?: string;
}
```

### RpcOptions

节点连接地址、认证与传输选项。

```ts
interface RpcOptions {
    url: string;
    user: string;
    password: string;
    fetch?: Fetch;
}
```

### NodeRpc

节点 RPC 客户端，可通过 HTTP 读取链上数据、提交交易，并使用 WebSocket 订阅事件。

```ts
class NodeRpc
```

```ts
import { NodeRpc } from "@bombyx/sdk";
const rpc = new NodeRpc({
  url: "http://127.0.0.1:18911/",
  user: process.env.BOMBYX_RPC_USER!,
  password: process.env.BOMBYX_RPC_PASSWORD!,
});
const info = await rpc.getInfo();
console.log(info.height, info.tip);
```

#### NodeRpc.url

当前客户端使用的节点 RPC 地址。

```ts
readonly url: string;
```

#### NodeRpc.constructor

使用节点地址和可选认证配置创建客户端。

```ts
constructor(o: RpcOptions);
```

#### NodeRpc.authorization

返回 WebSocket 升级时所需的 Basic 认证请求头值，请勿在日志中记录。

```ts
get authorization(): string;
```

#### NodeRpc.call

按方法名和参数发起单个 JSON-RPC 调用。

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

#### NodeRpc.batch

发送一批最多 50 个调用并按请求顺序返回各项结果。

```ts
batch(calls: RpcCall[]): Promise<BatchResult[]>;
```

#### NodeRpc.getInfo

获取节点版本、网络、链 ID、高度、链尖和内存池状态。

```ts
getInfo(): Promise<NodeInfo>;
```

#### NodeRpc.getPeers

获取已连接的节点及地址簿统计。

```ts
getPeers(): Promise<PeersInfo>;
```

#### NodeRpc.getBlockHash

根据主链高度查找区块 ID。

```ts
getBlockHash(height: number): Promise<Hex48 | null>;
```

#### NodeRpc.getSeat

读取主链上某个挖矿高度的挖矿块席位；该高度没有挖矿块时返回 null。状态在 500 个挖矿块后奖励结算时确定。

```ts
getSeat(miningHeight: number): Promise<SeatInfo | null>;
```

#### NodeRpc.getSettlement

按挖矿高度升序列出主链上某个账本块结算的席位及其生成的输出；该块不在主链上时返回 null。

```ts
getSettlement(block: BlockRef): Promise<Settlement[] | null>;
```

#### NodeRpc.getBlock

按高度或 ID 读取区块。详细级别 0 返回原始字节，1 返回交易 ID，2 包含交易详情。

```ts
getBlock(block: BlockRef, verbosity: 0): Promise<string | null>;
```

```ts
getBlock(block: BlockRef, verbosity?: 1): Promise<BlockV1 | null>;
```

```ts
getBlock(block: BlockRef, verbosity: 2): Promise<BlockV2 | null>;
```

#### NodeRpc.getBlockHeader

按高度或 ID 获取区块头。

```ts
getBlockHeader(block: BlockRef): Promise<BlockHeader | null>;
```

#### NodeRpc.getTx

按交易 ID 查询已确认的交易。

```ts
getTx(txid: Hex48): Promise<TxInfo | null>;
```

#### NodeRpc.txStatus

查询交易是否已确认、位于内存池或未知。

```ts
txStatus(txid: Hex48, hex?: string): Promise<TxStatus>;
```

#### NodeRpc.getUtxos

查询地址尚未花费的已确认输出，排除内存池中已花费的输出。

```ts
getUtxos(address: string): Promise<Utxo[]>;
```

#### NodeRpc.getAddressTxs

分页读取地址的已确认交易，使用上一页的游标继续查询。

```ts
getAddressTxs(address: string, opts?: {
    before?: string;
    limit?: number;
}): Promise<AddressTxs>;
```

#### NodeRpc.addressesUsed

批量检查各地址是否在主链上收过款或付过款，结果与输入顺序一致。

```ts
addressesUsed(addresses: string[]): Promise<boolean[]>;
```

#### NodeRpc.sendRawTx

提交已签名的交易字节，成功时返回交易 ID。

```ts
sendRawTx(hex: string): Promise<Hex48>;
```

#### NodeRpc.testTx

检查交易能否被节点接受，不将其加入内存池。

```ts
testTx(hex: string): Promise<TestTxResult>;
```

#### NodeRpc.estimateFee

根据目标区块数估算费率。

```ts
estimateFee(targetBlocks?: number): Promise<FeeEstimate>;
```

#### NodeRpc.getMempool

查询当前内存池。

```ts
getMempool(): Promise<Hex48[]>;
```

#### NodeRpc.getMempoolTx

按交易 ID 获取内存池中的交易。

```ts
getMempoolTx(txid: Hex48): Promise<string | null>;
```

#### NodeRpc.getOrder

按订单 ID 查询订单。

```ts
getOrder(orderId: Hex48): Promise<OrderInfo>;
```

#### NodeRpc.getOrdersOf

按参与方地址查询活跃的 AI 服务订单。

```ts
getOrdersOf(address: string): Promise<OrdersOf>;
```

#### NodeRpc.getAccount

按 32 字节账户 ID 读取合约账户。

```ts
getAccount(id: Hex32): Promise<AccountInfo | null>;
```

#### NodeRpc.getReceipts

读取指定区块内的合约执行回执。

```ts
getReceipts(blockId: Hex48): Promise<ContractReceipt[] | null>;
```

#### NodeRpc.simulateCall

在节点当前状态上模拟合约调用，返回执行结果，不写入链上状态。

```ts
simulateCall(a: SimulateArgs): Promise<SimulateResult>;
```

#### NodeRpc.getTemplate

为指定奖励地址请求挖矿模板。

```ts
getTemplate(payee: string): Promise<Template>;
```

#### NodeRpc.submitWork

提交模板 ID、随机数和证明证书。

```ts
submitWork(headerHex: string, certVersion: number, certHex: string): Promise<SubmitResult>;
```

#### NodeRpc.validateAddress

验证地址，返回网络类别和原始十六进制地址。

```ts
validateAddress(str: string): Promise<AddressValidation>;
```

#### NodeRpc.ban

在指定时间内禁止目标地址连接。

```ts
ban(ip: string, seconds?: number): Promise<true>;
```

#### NodeRpc.unban

解除对指定地址的连接限制。

```ts
unban(ip: string): Promise<boolean>;
```

#### NodeRpc.listBanned

列出当前受限的地址。

```ts
listBanned(): Promise<{
    ip: string;
    until: number;
}[]>;
```

#### NodeRpc.stop

请求节点停止运行。

```ts
stop(): Promise<"stopping">;
```

#### NodeRpc.socket

打开用于调用 RPC 和接收订阅通知的 WebSocket。

```ts
socket(opts?: SocketOptions): Promise<RpcSocket>;
```

### TipEvent

链尖变化事件，包含区块 ID、高度和断开的区块数。

```ts
interface TipEvent {
    id: Hex48;
    height: number;
    mining_height: number;
    disconnected: number;
}
```

### TxEvent

交易通知，包含交易 ID。

```ts
interface TxEvent {
    txid: Hex48;
}
```

### AddrEvent

地址活动通知，交易确认后包含区块高度。

```ts
interface AddrEvent {
    txid: Hex48;
    height?: number;
}
```

### WebSocketLike

RPC 客户端所需的 WebSocket 操作。

```ts
interface WebSocketLike {
    readonly readyState: number;
    send(data: string): void;
    close(code?: number, reason?: string): void;
    addEventListener(type: "open" | "message" | "close" | "error", fn: (ev: {
        data?: unknown;
        code?: number;
        reason?: string;
    }) => void): void;
}
```

### SocketOptions

创建已认证 WebSocket 的可选工厂配置。

```ts
interface SocketOptions {
    connect?: (url: string, authorization: string) => WebSocketLike;
}
```

### Subscription

缓存订阅事件，供调用者迭代读取，直到订阅结束。

```ts
class Subscription<T> implements AsyncIterable<T>
```

#### Subscription.id

节点分配的订阅 ID。

```ts
readonly id: string;
```

#### Subscription.topic

订阅的 RPC 主题。

```ts
readonly topic: string;
```

#### Subscription.constructor

创建隶属于当前 RPC 连接的订阅。

```ts
constructor(id: string, topic: string, sock: RpcSocket);
```

#### Subscription.push

把事件加入队列或交给等待中的迭代器，订阅结束后停止接收。

```ts
push(v: T): void;
```

#### Subscription.end

在本地结束订阅并通知等待中的迭代器。

```ts
end(): void;
```

#### Subscription.forEach

按先后顺序对每条事件运行回调。

```ts
forEach(fn: (v: T) => void | Promise<void>): Promise<void>;
```

#### Subscription.unsubscribe

结束本地投递，并请求节点取消订阅。

```ts
unsubscribe(): Promise<boolean>;
```

#### Subscription.[Symbol.asyncIterator]

依次读取队列中已有和新到达的事件。

```ts
[Symbol.asyncIterator](): AsyncIterator<T>;
```

### RpcSocket

在同一 WebSocket 上发送节点 RPC 请求并接收订阅事件。

```ts
class RpcSocket
```

#### RpcSocket.closed

连接关闭后返回关闭代码和原因。

```ts
readonly closed: Promise<{
    code: number;
    reason: string;
}>;
```

#### RpcSocket.connect

建立连接并安装响应及事件处理器。

```ts
static connect(url: string, authorization: string, opts?: SocketOptions): Promise<RpcSocket>;
```

#### RpcSocket.call

通过已打开的连接发送一次 RPC 请求。

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

#### RpcSocket.subscribe

订阅 `newtip`、`newtx` 或 `addr:<address>` 主题。

```ts
subscribe<T = unknown>(topic: string): Promise<Subscription<T>>;
```

#### RpcSocket.subscribeTips

订阅链尖更新。

```ts
subscribeTips(): Promise<Subscription<TipEvent>>;
```

#### RpcSocket.subscribeTxs

订阅交易通知。

```ts
subscribeTxs(): Promise<Subscription<TxEvent>>;
```

#### RpcSocket.subscribeAddress

订阅与指定地址有关的活动。

```ts
subscribeAddress(address: string): Promise<Subscription<AddrEvent>>;
```

#### RpcSocket.forget

移除本地订阅并向节点请求取消。

```ts
forget(id: string): Promise<boolean>;
```

#### RpcSocket.close

关闭连接并结束待处理的调用和订阅。

```ts
close(): Promise<void>;
```

## 区块浏览器

索引高度可能落后于节点。检查响应的索引进度后再判断交易状态。字段、分页规则和查询示例见[区块浏览器 API](explorer-api.md)。

### ExplorerStats

浏览器的索引进度、链上统计和供应量。

```ts
interface ExplorerStats {
    network: string;
    height: number | null;
    tip: Hex48 | null;
    indexed_height: number | null;
    node_height: number | null;
    final_height: number | null;
    mining_height: number | null;
    supply_atoms: U64;
    supply_bomx: string;
    in_contracts_atoms: U64;
    block_reward_atoms: U64;
    mempool_txs: number | null;
    avg_block_secs_last_100: number | null;
    error?: string;
}
```

### ExplorerBlock

已索引账本块的元数据、手续费与席位结算金额。

```ts
interface ExplorerBlock {
    height: number;
    id: Hex48;
    slot: number;
    timestamp: number;
    mining_height: number;
    final: boolean;
    txs: number;
    mined_blocks: number;
    size: number;
    fees_atoms: U64;
    order_fees_atoms: U64;
    settled_atoms: U64;
    burned_atoms: U64;
    [k: string]: unknown;
}
```

### ExplorerBlockDetail

已索引账本块的元数据、区块头字段、收录的挖矿块与交易 ID。

```ts
type ExplorerBlockDetail = ExplorerBlock & {
    parent: Hex48;
    leader_key: Hex48;
    final_epochs: number;
    tx_root: Hex48;
    mined: Hex48[];
    txids: Hex48[];
    settled_txids: Hex48[];
};
```

### ExplorerSeat

挖矿块 coinbase 与结算条目对应的席位：挖矿块 ID、挖矿高度、收录高度与结算状态。

```ts
interface ExplorerSeat {
    mblock_id: Hex48;
    mining_height: number;
    included_height: number;
    coinbase: Hex48;
    status: "pending" | "paid" | "burned";
    settled_height?: number;
    fees_atoms?: U64;
}
```

### ExplorerLock

付款、保证金或托管锁及对应的收款或订单字段。

```ts
interface ExplorerLock {
    lock: "pay" | "bond" | "escrow";
    address?: string;
    provider?: string;
    order?: Hex48 | null;
    order_id?: Hex48;
}
```

### ExplorerTx

已索引交易的输入、输出、锁和合约回执。

```ts
interface ExplorerTx {
    txid: Hex48;
    height: number | null;
    block_id: Hex48 | null;
    index: number | null;
    timestamp: number | null;
    final: boolean;
    kind: "coinbase" | "transfer" | "order" | "deploy" | "call" | "settlement";
    seat?: ExplorerSeat;
    entry?: "reward" | "seat_fees";
    value_atoms?: U64;
    order_action?: string;
    order_id?: Hex48;
    inputs: (ExplorerLock & {
        txid: Hex48;
        index: number;
        value_atoms: U64 | null;
    })[];
    outputs: (ExplorerLock & {
        index: number;
        appended: boolean;
        value_atoms: U64;
        spent_by?: Hex48 | null;
    })[];
    fee_atoms: U64 | null;
    contract_in_atoms?: U64;
    contract?: {
        program_id: Hex32;
        accounts: {
            id: Hex32;
            writable: boolean;
        }[];
        code_bytes?: number;
    };
    receipt?: {
        ok: boolean;
        fuel_used: number;
        logs: string[];
        log_programs: Hex32[];
    };
    size?: number;
    [k: string]: unknown;
}
```

### ExplorerAccount

从节点读取的最新合约账户状态。

```ts
interface ExplorerAccount {
    id: Hex32;
    network: string;
    source: "node";
    indexed_height: number | null;
    node_height: number;
    state: "latest" | "absent";
    owner?: Hex32;
    owner_kind?: "loader" | "unowned" | "program";
    executable?: boolean;
    balance_atoms?: U64;
    balance_bomx?: string;
    data_len?: number;
    data_hex?: string;
    data_truncated?: boolean;
    value_hash?: Hex48;
    txs: {
        txid: Hex48;
        height: number;
        ok: boolean;
        writable: boolean;
        program: boolean;
        deploy: boolean;
    }[];
}
```

### ExplorerAddress

地址余额、累计挖矿收入与分页交易记录。

```ts
interface ExplorerAddress {
    address: string;
    balance_atoms: U64;
    pending_atoms: U64;
    bonded_atoms: U64;
    mined_atoms: U64;
    mined_bomx: string;
    mined_blocks: number;
    tx_count: number;
    txs: {
        txid: Hex48;
        height: number;
        delta_atoms: string;
        [k: string]: unknown;
    }[];
    [k: string]: unknown;
}
```

### ExplorerOrder

订单参与方、金额、截止高度和事件历史。

```ts
interface ExplorerOrder {
    order_id: Hex48;
    status: "open" | "closing" | "pending_delivery" | "disputed" | "closed";
    customer: string;
    provider: string;
    budget_atoms: U64;
    settled_atoms: U64;
    seq: number | string;
    penalty_atoms: U64;
    deadlines: Record<string, number>;
    events: {
        height: number;
        txid: Hex48;
        action: string;
        settled_atoms: U64;
    }[];
    [k: string]: unknown;
}
```

### SupplyRange

每个区块奖励相同的一段高度区间。

```ts
interface SupplyRange {
    height_from: number;
    height_to: number | null;
    reward_atoms: U64;
}
```

### SearchHit

匹配的区块、交易、地址或 AI 服务订单。

```ts
interface SearchHit {
    kind: "block" | "tx" | "address" | "order";
    key: string;
}
```

### Page

区块与地址查询的分页参数。

```ts
interface Page {
    before?: number;
    limit?: number;
}
```

### Explorer

读取区块浏览器 HTTP API 的客户端。

```ts
class Explorer
```

```ts
import { Explorer } from "@bombyx/sdk";
const explorer = new Explorer({ url: "http://127.0.0.1:8094" });
const stats = await explorer.stats();
const latest = await explorer.block(stats.height);
console.log(latest?.id);
```

#### Explorer.constructor

创建浏览器客户端，实例化时不会发起请求。

```ts
constructor(o: {
    url: string;
    fetch?: Fetch;
});
```

#### Explorer.get

请求指定浏览器 API 路径并读取 JSON 响应。

```ts
get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>;
```

#### Explorer.stats

查询索引进度、区块高度和供应量等统计信息。

```ts
stats(): Promise<ExplorerStats>;
```

#### Explorer.blocks

分页列出已索引区块，`before` 不包含指定高度。

```ts
blocks(p?: Page): Promise<ExplorerBlock[]>;
```

#### Explorer.block

按高度或 ID 读取已索引区块的详细信息。

```ts
block(heightOrId: number | Hex48): Promise<ExplorerBlockDetail | null>;
```

#### Explorer.tx

按 96 位十六进制交易 ID 读取交易详情。

```ts
tx(txid: Hex48): Promise<ExplorerTx | null>;
```

#### Explorer.account

按 64 位十六进制 ID 查询合约账户。

```ts
account(id: Hex32): Promise<ExplorerAccount | null>;
```

#### Explorer.address

查询地址余额和分页交易记录。

```ts
address(addr: string, p?: Page): Promise<ExplorerAddress | null>;
```

#### Explorer.order

查询指定订单的条款、状态和事件记录。

```ts
order(id: Hex48): Promise<ExplorerOrder | null>;
```

#### Explorer.mempool

按可选数量上限读取待确认交易。

```ts
mempool(limit?: number): Promise<{
    txid: Hex48;
    size: number;
    fee_atoms?: U64 | null;
}[]>;
```

#### Explorer.supply

查询指定高度区间的区块奖励计划。

```ts
supply(range?: {
    from?: number;
    to?: number;
}): Promise<SupplyRange[]>;
```

#### Explorer.search

按区块高度、ID 或地址查找对应记录。

```ts
search(q: string): Promise<SearchHit | null>;
```

## 钱包

高级接口在准备与确认之间核验交易。单独调用准备和确认方法时，调用方需自行检查交易，再提交本次准备返回的 ID。钱包会话令牌应保存在本机。参见[钱包 API](wallet-api.md)。

### AmountJson

同一金额的十进制 atom 字符串和 BOMX 文本。

```ts
interface AmountJson {
    atoms: U64;
    bomx: string;
}
```

### WalletStatus

钱包网络、锁定状态、地址索引及节点连接状态。

```ts
interface WalletStatus {
    network: string;
    locked: boolean;
    watch_only: boolean;
    idle_lock_secs: number | null;
    node_height: number | null;
    node_reachable: boolean;
    next_index: number;
    explorer: boolean;
}
```

### WalletBalance

总余额和各地址的可用余额。

```ts
interface WalletBalance {
    total: AmountJson;
    next_index: number;
    addresses: {
        index: number;
        address: string;
        atoms: U64;
        bomx: string;
        coins: number;
    }[];
}
```

### WalletHistory

钱包交易历史及其来源、是否截断等信息。

```ts
interface WalletHistory {
    available: boolean;
    source?: "node";
    truncated: boolean;
    txs: {
        txid: Hex48;
        height: number | null;
        delta_atoms: string;
        delta_bomx: string;
    }[];
}
```

### SendPrepared

钱包准备的付款交易及付款金额、手续费和找零。

```ts
type SendPrepared = PreparedBase & {
    to: string;
    amount: AmountJson;
};
```

### CallPrepared

钱包准备的合约调用及模拟结果。

```ts
type CallPrepared = PreparedBase & {
    kind: "call";
    locked: AmountJson;
    refund_address: string | null;
    signers: string[];
    from_index: number | null;
    program: Hex32;
    accounts: {
        id: Hex32;
        writable: boolean;
    }[];
    data_hex: string;
    deposit: {
        account: number;
        amount: AmountJson;
    } | null;
    fuel_limit: number;
    fuel_price: number;
    simulation: Json;
};
```

### DeployPrepared

钱包准备的部署交易及代码和部署成本。

```ts
type DeployPrepared = PreparedBase & {
    kind: "deploy";
    locked: AmountJson;
    refund_address: string | null;
    signers: string[];
    from_index: number | null;
    program_id: Hex32;
    code_bytes: number;
};
```

### AuthorizeRequest

订单授权的类型、序号和金额等请求字段。

```ts
type AuthorizeRequest = {
    kind: "receipt";
    seq: number;
    cumulative: bigint;
} | {
    kind: "batch";
    seq: number;
    cumulative: bigint;
    price: bigint;
    deliver_by: number;
    input: Hex48;
} | {
    kind: "close";
    cumulative: bigint;
} | {
    kind: "start";
    role: "customer" | "provider";
} | {
    kind: "dispute";
    seq: number;
};
```

### AuthPreview

签署前供用户核对的授权预览。

```ts
interface AuthPreview {
    order: Hex48;
    kind: AuthKind;
    role: "customer" | "provider";
    signer: Hex32;
    counterparty: Hex32;
    seq: number | null;
    cumulative: U64 | null;
    delta: U64 | null;
    price: U64 | null;
    deliver_by: number | null;
    input: Hex48 | null;
    budget: U64;
    settled: U64;
}
```

### Pairing

钱包与网关的配对关系、额度和有效期。

```ts
interface Pairing {
    id: string;
    address: string;
    index: number;
    gateway: string;
    cap: U64;
    spent: U64;
    expires_in_secs: number;
    orders: number;
}
```

### PendingBridgeRequest

等待用户同意或拒绝的桥接请求。

```ts
interface PendingBridgeRequest {
    id: string;
    pairing: Pairing;
    request: Json;
    cost: U64;
    allowance_left: U64;
    age_secs: number;
}
```

### FlowOptions

预备交易的核验和确认选项。

```ts
interface FlowOptions<S> {
    maxFee?: bigint;
    review?: (summary: S) => boolean | Promise<boolean>;
}
```

### TxResult

确认后的交易 ID、核验结果和钱包准备数据。

```ts
interface TxResult<P> {
    txid: Hex48;
    checked: Checked;
    prepared: P;
}
```

### AuthorizeResult

已签署的订单授权、钱包预览和待独立验签的消息摘要。

```ts
interface AuthorizeResult {
    file: AuthFile;
    text: string;
    preview: AuthPreview;
    message: Uint8Array;
}
```

### WalletOptions

钱包 API 连接参数。

```ts
interface WalletOptions {
    url: string;
    token: string;
    fetch?: Fetch;
}
```

### Wallet

连接本地钱包服务，准备、核对和确认交易及订单授权。

```ts
class Wallet
```

```ts
import { Wallet } from "@bombyx/sdk";
const wallet = Wallet.fromUrl("http://127.0.0.1:8091/#token=YOUR_SESSION_TOKEN");
const balance = await wallet.balance();
console.log(balance.total.bomx);
```

#### Wallet.constructor

通过地址和会话令牌创建钱包客户端。

```ts
constructor(o: WalletOptions);
```

#### Wallet.fromUrl

解析 `wallet serve` 输出的本地链接，从片段中读取令牌并创建客户端。

```ts
static fromUrl(url: string, fetch?: Fetch): Wallet;
```

#### Wallet.status

读取钱包锁定状态、网络和节点连接情况。

```ts
status(): Promise<WalletStatus>;
```

#### Wallet.unlock

用口令解锁钱包。

```ts
unlock(password: string): Promise<{
    locked: false;
}>;
```

#### Wallet.lock

锁定钱包。

```ts
lock(): Promise<{
    locked: true;
}>;
```

#### Wallet.balance

查询总余额和各地址余额。

```ts
balance(): Promise<WalletBalance>;
```

#### Wallet.addresses

按索引列出钱包地址。

```ts
addresses(): Promise<{
    addresses: {
        index: number;
        address: string;
    }[];
}>;
```

#### Wallet.newAddress

分配下一个收款地址并返回索引。

```ts
newAddress(): Promise<{
    index: number;
    address: string;
}>;
```

#### Wallet.history

查询钱包交易历史，检查响应中的来源和截断标志。

```ts
history(): Promise<WalletHistory>;
```

#### Wallet.network

查询钱包所属网络。

```ts
network(): Promise<{
    name: string;
    network: Network;
}>;
```

#### Wallet.sendPrepare

准备付款交易，等待核对和确认。

```ts
sendPrepare(body: {
    to: string;
    amount: string;
    fee_atoms?: U64;
}): Promise<SendPrepared>;
```

#### Wallet.sendConfirm

使用准备阶段返回的 ID 确认并提交付款。

```ts
sendConfirm(id: string): Promise<{
    txid: Hex48;
}>;
```

#### Wallet.send

准备付款，在本地核对收款人、金额、手续费等信息，确认后提交。

```ts
send(intent: {
    to: string;
    amount: bigint;
    fee?: bigint;
}, opts?: FlowOptions<SendPrepared>): Promise<TxResult<SendPrepared>>;
```

#### Wallet.orders

列出钱包参与的订单及其角色。

```ts
orders(): Promise<{
    height: number;
    orders: Json[];
}>;
```

#### Wallet.authorizePrepare

生成订单授权预览，供签署前核对。

```ts
authorizePrepare(order: Hex48, r: AuthorizeRequest): Promise<{
    id: string;
    preview: AuthPreview;
    expires_in_secs: number;
}>;
```

#### Wallet.authorizeConfirm

使用准备阶段返回的 ID 确认授权并获取签名文本。

```ts
authorizeConfirm(order: Hex48, id: string): Promise<{
    auth: string;
    preview: AuthPreview;
}>;
```

#### Wallet.authorize

核对授权请求和钱包预览，确认后检查返回的授权文件。签名有效性需独立验证。

```ts
authorize(order: Hex48, r: AuthorizeRequest, opts?: Omit<FlowOptions<AuthPreview>, "maxFee">): Promise<AuthorizeResult>;
```

#### Wallet.callPrepare

准备合约调用并返回模拟和交易信息。

```ts
callPrepare(body: {
    [k: string]: Json;
}): Promise<CallPrepared>;
```

#### Wallet.callConfirm

使用调用准备返回的 ID 确认提交。

```ts
callConfirm(id: string): Promise<{
    txid: Hex48;
}>;
```

#### Wallet.deployPrepare

根据 Wasm 代码准备合约部署。

```ts
deployPrepare(body: {
    code_hex: string;
    fee_atoms?: U64;
    from_index?: number;
}): Promise<DeployPrepared>;
```

#### Wallet.deployConfirm

使用部署准备返回的 ID 确认提交。

```ts
deployConfirm(id: string): Promise<{
    txid: Hex48;
}>;
```

#### Wallet.callContract

准备并核对合约调用后提交。可指定出资地址索引和燃料、手续费上限。

```ts
callContract(intent: Omit<CallIntent, "maxFee"> & {
    fee?: bigint;
    fromIndex?: number;
}, opts?: FlowOptions<CallPrepared>): Promise<TxResult<CallPrepared>>;
```

#### Wallet.deploy

核对程序字节、部署成本和手续费后确认部署。

```ts
deploy(codeHex: string, opts?: FlowOptions<DeployPrepared> & {
    fee?: bigint;
    fromIndex?: number;
}): Promise<TxResult<DeployPrepared>>;
```

#### Wallet.pair

为指定钱包地址创建有额度和有效期限制的网关配对。

```ts
pair(o: {
    gateway: string;
    index: number;
    cap: bigint;
    ttl_secs?: number;
}): Promise<{
    token: string;
    pairing: Pairing;
}>;
```

#### Wallet.pairings

列出有效配对、已用额度和剩余时间。

```ts
pairings(): Promise<{
    pairings: Pairing[];
}>;
```

#### Wallet.unpair

撤销配对及其待确认请求。

```ts
unpair(id: string): Promise<{
    unpaired: string;
}>;
```

#### Wallet.pending

查询等待确认的请求、费用和剩余时间。

```ts
pending(): Promise<{
    pending: PendingBridgeRequest[];
}>;
```

#### Wallet.approve

按请求 ID 批准或拒绝一项请求。

```ts
approve(id: string, approve: boolean): Promise<{
    id: string;
    result: "approved" | "rejected" | "failed";
    error?: string;
}>;
```

## AI 批处理客户端

输入和结果文件采用 JSONL。手动确认时，请将已核对的预览原样传回接受或争议接口。可参考[客户指南](../guides/ai-service-customer.md)。

### FileObject

上传或生成的文件及其用途、大小和标识。

```ts
interface FileObject {
    id: string;
    object: "file";
    bytes: number;
    created_at: number;
    filename: string;
    purpose: string;
    status?: string;
    [k: string]: unknown;
}
```

### ModelObject

服务支持的模型记录。

```ts
interface ModelObject {
    id: string;
    object: "model";
    created: number;
    owned_by: string;
    bombyx: Json;
}
```

### Quote

批次报价，包含行数、微批次数和最高费用。

```ts
interface Quote {
    object: "quote";
    model: string;
    manifest: string;
    lines: number;
    micro_batches: number;
    input_tokens: number;
    max_output_tokens: number;
    max_price: U64;
    unit: "atom";
}
```

### BatchStatus

批处理任务的状态。

```ts
type BatchStatus = "validating" | "in_progress" | "finalizing" | "completed" | "failed" | "expired" | "cancelling" | "cancelled";
```

### Batch

批处理记录及关联文件、请求数量和订单信息。

```ts
interface Batch {
    id: string;
    object: "batch";
    endpoint: string;
    errors: {
        data: {
            code: string;
            message?: string;
        }[];
    } | null;
    input_file_id: string;
    completion_window: string;
    status: BatchStatus;
    output_file_id: string | null;
    error_file_id: string | null;
    created_at: number;
    in_progress_at: number | null;
    expires_at: number;
    finalizing_at: number | null;
    completed_at: number | null;
    failed_at: number | null;
    expired_at: number | null;
    cancelling_at: number | null;
    cancelled_at: number | null;
    request_counts: {
        total: number;
        completed: number;
        failed: number;
    };
    metadata: {
        [k: string]: Json;
    } | null;
    bombyx: {
        phase: string;
        order: string | null;
        model: string;
        manifest: string;
        max_price: U64;
        quote: U64;
        metered: U64;
        micro_batches: {
            lines: [
                number,
                number
            ];
            seq: number | null;
            quote: U64;
            metered: U64 | null;
        }[];
        last_error: string | null;
    };
}
```

### BatchReview

等待客户核对的微批次预览。

```ts
interface BatchReview {
    object: "batch.review";
    batch_id: string;
    order: string;
    seq: number;
    micro_batch: number;
    lines: {
        start: number;
        end: number;
    };
    request_counts: {
        total: number;
        completed: number;
        failed: number;
    };
    input_tokens: number;
    output_tokens: number;
    metered: U64;
    authorized_price: U64;
    receipt_cumulative: U64;
    deliver_by: number;
    unit: "atom";
}
```

### BillingOpenOrder

账单中的活跃订单和资金使用情况。

```ts
interface BillingOpenOrder {
    order: string;
    open: true;
    retired: boolean;
    budget: U64;
    settled: U64;
    authorized_unsettled: U64;
    refundable: U64;
    disputing: boolean;
}
```

### BillingClosedOrder

账单中的已关闭订单和结算结果。

```ts
interface BillingClosedOrder {
    order: string;
    open: false;
    budget?: U64;
    settled?: U64;
    refunded?: U64;
    penalty_received?: U64;
    closed_height?: number;
    closing_txid?: string | null;
    history_error?: string;
}
```

### Billing

客户钱包、订单和批次的账单汇总。

```ts
interface Billing {
    object: "billing";
    unit: "atom";
    wallet: U64;
    settled: U64;
    authorized_unsettled: U64;
    refundable: U64;
    orders: (BillingOpenOrder | BillingClosedOrder)[];
    batches: {
        batch: string;
        status: BatchStatus;
        quote: U64;
        metered: U64;
    }[];
}
```

### List

分页结果列表。

```ts
interface List<T> {
    object: "list";
    data: T[];
    has_more?: boolean;
    first_id?: string | null;
    last_id?: string | null;
}
```

### BATCH_FINAL

已进入最终状态的批次状态集合。

```ts
const BATCH_FINAL: readonly BatchStatus[];
```

### BatchClient

通过兼容 OpenAI 的 API 上传输入、提交批处理任务、核对结果并查询账单。

```ts
class BatchClient
```

```ts
import { BatchClient } from "@bombyx/sdk";
const client = new BatchClient({ url: "http://127.0.0.1:8090", apiKey: "YOUR_API_KEY" });
const models = await client.models();
console.log(models.data.map(model => model.id));
```

#### BatchClient.constructor

使用客户桥接服务地址和 API 密钥创建客户端。

```ts
constructor(o: {
    url: string;
    apiKey: string;
    fetch?: Fetch;
});
```

#### BatchClient.models

列出可用模型。

```ts
models(): Promise<List<ModelObject>>;
```

#### BatchClient.model

按模型 ID 获取模型信息。

```ts
model(id: string): Promise<ModelObject>;
```

#### BatchClient.uploadFile

上传输入文件并指定用途。

```ts
uploadFile(content: string | Uint8Array, filename?: string): Promise<FileObject>;
```

#### BatchClient.files

分页列出文件。

```ts
files(): Promise<List<FileObject>>;
```

#### BatchClient.file

读取指定文件的元数据。

```ts
file(id: string): Promise<FileObject>;
```

#### BatchClient.fileContent

下载文件内容。

```ts
fileContent(id: string): Promise<Uint8Array>;
```

#### BatchClient.quote

按输入文件获取报价，提交批次前可据此检查最高费用。

```ts
quote(inputFileId: string): Promise<Quote>;
```

#### BatchClient.createBatch

创建批次并返回其 ID 和当前状态。

```ts
createBatch(o: {
    inputFileId: string;
    metadata?: {
        [k: string]: Json;
    };
    maxPrice?: bigint;
    idempotencyKey?: string;
}): Promise<Batch>;
```

#### BatchClient.batches

分页列出批次。

```ts
batches(o?: {
    limit?: number;
    after?: string;
}): Promise<List<Batch>>;
```

#### BatchClient.batch

按 ID 查询批次当前状态。

```ts
batch(id: string): Promise<Batch>;
```

#### BatchClient.cancelBatch

请求取消批次。

```ts
cancelBatch(id: string): Promise<Batch>;
```

#### BatchClient.review

读取等待客户确认的微批次预览。

```ts
review(id: string): Promise<BatchReview>;
```

#### BatchClient.acceptBatch

在手动确认模式下，提交已核对的同一份预览以接受该微批次。

```ts
acceptBatch(id: string, seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">): Promise<Batch>;
```

#### BatchClient.disputeBatch

在手动确认模式下，提交已核对的同一份预览以拒绝该微批次。

```ts
disputeBatch(id: string, seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">): Promise<Batch>;
```

#### BatchClient.billing

查询钱包、订单和批次账单。金额以十进制 atom 字符串表示。

```ts
billing(): Promise<Billing>;
```

#### BatchClient.waitBatch

轮询批次，直到进入最终状态或满足指定条件。

```ts
waitBatch(id: string, o?: {
    intervalMs?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    until?: (b: Batch) => boolean;
}): Promise<Batch>;
```

#### BatchClient.results

下载输出和错误文件，按 UTF-8 读取 JSONL 文本。

```ts
results(b: Batch): Promise<{
    output: string | null;
    errors: string | null;
}>;
```

## Node.js 辅助函数

下面的函数从 `@bombyx/sdk/node` 导入，供 Node.js 程序访问本地文件。

### readCookie

从节点 cookie 文件首行读取 Basic 认证凭据。

```ts
function readCookie(path: string): {
    user: string;
    password: string;
};
```

### readPasswordFile

从 UTF-8 口令文件首行读取口令。

```ts
function readPasswordFile(path: string): string;
```

### rpcFromCookie

读取节点 cookie 并创建 RPC 客户端。

```ts
function rpcFromCookie(url: string, cookiePath: string, fetch?: Fetch): NodeRpc;
```

### rpcFromPasswordFile

使用用户名和口令文件创建 RPC 客户端。

```ts
function rpcFromPasswordFile(url: string, user: string, passwordPath: string, fetch?: Fetch): NodeRpc;
```

## 字节与金额

### BombyxError

SDK 的基础错误类型，包含可供程序判断的错误码。

```ts
class BombyxError extends Error
```

#### BombyxError.code

供调用方识别错误类别的代码。

```ts
readonly code: string;
```

#### BombyxError.constructor

按错误码和消息创建 SDK 异常。

```ts
constructor(code: string, detail: string);
```

### fail

抛出带指定错误码和消息的异常。

```ts
function fail(code: string, detail: string): never;
```

### U64_MAX

无符号 64 位整数的最大值。

```ts
const U64_MAX: bigint;
```

### MAX_AMOUNT

可编码金额上限，以 atom 表示，相当于 10 亿 BOMX。

```ts
const MAX_AMOUNT: bigint;
```

### ATOMS_PER_BOMX

每个 BOMX 对应 100,000,000 atom。

```ts
const ATOMS_PER_BOMX = 100000000n;
```

### toHex

将字节转换为无前缀的小写十六进制字符串。

```ts
function toHex(b: Uint8Array): string;
```

### fromHex

将无前缀的偶数位小写十六进制字符串解析为字节，支持检查预期长度。

```ts
function fromHex(s: string, len?: number, what?: string): Uint8Array;
```

### concat

按顺序拼接多段字节。

```ts
function concat(...parts: Uint8Array[]): Uint8Array;
```

### equalBytes

比较两段字节的长度和内容是否一致。

```ts
function equalBytes(a: Uint8Array, b: Uint8Array): boolean;
```

### utf8

将字符串编码为 UTF-8 字节。

```ts
const utf8: (s: string) => Uint8Array;
```

### le

将无符号整数编码为指定宽度的小端字节。

```ts
function le(v: bigint | number, w: number): Uint8Array;
```

### readLe

从小端字节解码无符号整数。

```ts
function readLe(b: Uint8Array): bigint;
```

### parseDec

解析不超过指定上限的规范无符号十进制字符串。

```ts
function parseDec(s: string, what?: string, max?: bigint): bigint;
```

### taggedHash

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-384。

```ts
function taggedHash(tag: string, ...data: Uint8Array[]): Uint8Array;
```

### taggedHash32

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-256。

```ts
function taggedHash32(tag: string, ...data: Uint8Array[]): Uint8Array;
```

### Tag

链、地址、交易、订单和合约派生计算使用的域分离标签。

```ts
const Tag: {
    readonly CHAIN_ID: "bombyx/v1/chain-id";
    readonly ADDRESS: "bombyx/v1/address32";
    readonly TX_ID: "bombyx/v1/tx-id";
    readonly WTX_ID: "bombyx/v1/wtx-id";
    readonly SIGHASH: "bombyx/v1/sighash";
    readonly ORDER_ID: "bombyx/v1/order-id";
    readonly ORDER_MSG: "bombyx/v1/order-msg";
    readonly RECEIPT: "bombyx/v1/receipt";
    readonly LOADER: "bombyx/v1/loader32";
    readonly PROGRAM_META: "bombyx/v1/program-meta32";
    readonly PROGRAM: "bombyx/v1/program32";
    readonly PDA: "bombyx/v1/pda32";
};
```

### Reader

顺序读取共享缓冲区中的字节和小端整数。

```ts
class Reader
```

#### Reader.buf

与调用方共享的原始字节缓冲区。

```ts
readonly buf: Uint8Array;
```

#### Reader.pos

当前字节偏移，初始值为零。

```ts
pos: number;
```

#### Reader.constructor

从已有缓冲区创建读取器。

```ts
constructor(buf: Uint8Array);
```

#### Reader.take

读取指定长度的字节并移动偏移量，数据不足时抛出异常。

```ts
take(n: number): Uint8Array;
```

#### Reader.uint

读取指定宽度的无符号小端整数。

```ts
uint(w: number): bigint;
```

#### Reader.small

读取 1、2 或 4 字节的无符号小端整数。

```ts
small(w: 1 | 2 | 4): number;
```

#### Reader.finish

确认所有输入均已消费，发现尾随字节时抛出异常。

```ts
finish(): void;
```

### Writer

分段收集并合并二进制输出。

```ts
class Writer
```

#### Writer.push

追加字节数组的引用，合并前对原数组的修改会反映到结果中。

```ts
push(b: Uint8Array): this;
```

#### Writer.byte

追加一个字节。

```ts
byte(v: number): this;
```

#### Writer.length

返回已追加的字节总数。

```ts
get length(): number;
```

#### Writer.bytes

合并并返回当前的全部输出字节。

```ts
bytes(): Uint8Array;
```

## 二进制编解码

### Spec

描述字段类型、排列方式和长度的编码规范。

```ts
type Spec = "hash" | "id" | "u8" | "u16" | "u32" | "u64" | "amt" | "bool" | {
    readonly bytes: number;
    readonly kind?: "policy" | "sig";
} | {
    readonly enum: readonly string[];
} | {
    readonly opt: Spec;
} | {
    readonly list: Spec;
    readonly max: number;
}
 | {
    readonly ins: number;
} | {
    readonly struct: Fields;
} | {
    readonly union: string;
    readonly variants: Readonly<Record<string, readonly [
        number,
        Fields
    ]>>;
};
```

### Value

与编码规范对应的值。

```ts
type Value = string | number | boolean | null | Value[] | {
    [k: string]: Value;
};
```

### PREV

已有交易输出的引用，包含交易 ID 和从零开始的输出索引的编码规范。

```ts
const PREV: Spec;
```

### TERMS

AI 服务订单的参与方、预算、保证金和各项期限的编码规范。

```ts
const TERMS: Spec;
```

### LOCK

约束交易输出花费方式的锁的编码规范。

```ts
const LOCK: Spec;
```

### OUTPUT

交易输出的金额和锁定条件的编码规范。

```ts
const OUTPUT: Spec;
```

### AUTH

单密钥授权的支付策略和签名的编码规范。

```ts
const AUTH: Spec;
```

### TX

交易的规范二进制结构的编码规范。

```ts
const TX: Spec;
```

### encode

按给定规范对值进行二进制编码。

```ts
function encode(spec: Spec, v: unknown, what?: string): Uint8Array;
```

### decode

按规范解码完整输入，拒绝尾随字节。

```ts
function decode(spec: Spec, b: Uint8Array, what?: string): Value;
```

## HTTP

### Json

可序列化的 JSON 值。

```ts
type Json = string | number | boolean | null | Json[] | {
    [k: string]: Json;
};
```

### Fetch

客户端可使用的 HTTP 请求函数类型。

```ts
type Fetch = typeof fetch;
```

### HttpError

非成功 HTTP 响应，包含状态码和响应体。

```ts
class HttpError extends Error
```

#### HttpError.status

HTTP 响应状态码。

```ts
readonly status: number;
```

#### HttpError.body

服务返回的响应体。

```ts
readonly body: unknown;
```

#### HttpError.constructor

根据 HTTP 状态和响应内容创建异常。

```ts
constructor(status: number, message: string, body: unknown);
```

### requestJson

发送 HTTP 请求并读取 JSON 响应。

```ts
function requestJson(f: Fetch, url: string, init: RequestInit): Promise<{
    status: number;
    body: unknown;
}>;
```

### basicAuth

将用户名和口令编码为 Basic 认证请求头值。

```ts
function basicAuth(user: string, password: string): string;
```

### trimBase

规范化服务基础地址，移除末尾的斜杠。

```ts
const trimBase: (u: string) => string;
```

### formatBomx

将整数 atom 金额格式化为 BOMX 十进制文本。

```ts
function formatBomx(atoms: bigint): string;
```

### parseBomx

将 BOMX 十进制文本解析为整数 atom，最多支持八位小数。

```ts
function parseBomx(s: string): bigint;
```
