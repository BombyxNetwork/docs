# TypeScript SDK 参考

TypeScript SDK 可在浏览器和 Node.js 20 及以上版本运行。从 `@bombyx/sdk` 导入主模块，从 `@bombyx/sdk/node` 导入文件读取辅助函数，从 `@bombyx/sdk/signing` 导入签名函数。参见 [TypeScript SDK 指南](../developers/typescript.md) 和 [Python SDK 参考](sdk-python.md)。

## 地址

### Network {#Network}

```ts
type Network = "main" | "test" | "dev";
```

地址所属的网络类别，取值为主网、测试网或开发网。

### NETWORKS {#NETWORKS}

```ts
const NETWORKS: readonly Network[] = ["main", "test", "dev"];
```

支持的网络类别，按主网、测试网、开发网排列。

### NETWORK_NAME {#NETWORK_NAME}

```ts
const NETWORK_NAME: Record<Network, string> =
  { main: "bombyx-mainnet", test: "bombyx-testnet", dev: "bombyx-devnet" };
```

网络类别对应的基础链名，测试网和开发网还可带连字符后缀。

### HRP {#HRP}

```ts
const HRP: Record<Network, string> = { main: "bx", test: "tbx", dev: "dbx" };
```

网络的 Bech32m 人类可读前缀，分别为 `bx`、`tbx` 和 `dbx`。

### ALG_ML_DSA_65 {#ALG_ML_DSA_65}

```ts
const ALG_ML_DSA_65 = 3;
```

ML-DSA-65 的策略算法号为 3。

### PUBKEY_LEN {#PUBKEY_LEN}

```ts
const PUBKEY_LEN = 1952;
```

ML-DSA-65 公钥长度为 1,952 字节。

### POLICY_LEN {#POLICY_LEN}

```ts
const POLICY_LEN = 1954;
```

单密钥策略共 1,954 字节，包含两字节前缀 `01 03`。

### SIG_LEN {#SIG_LEN}

```ts
const SIG_LEN = 3309;
```

ML-DSA-65 签名长度为 3,309 字节。

### chainId {#chainId}

```ts
const chainId: (name: string) => Uint8Array;
```

对完整链名的 UTF-8 字节进行域分离哈希，得到 48 字节的链 ID。请使用节点或钱包报告的完整名称。

**参数** name: 节点 RPC 或钱包 API 返回的完整链名，含后缀。

**返回值** 经域分离的链名哈希。

### networkOf {#networkOf}

```ts
function networkOf(name: string): Network;
```

从完整链名判断地址网络类别。

**参数** name: 完整主网链名，或测试网、开发网基础链名，可带连字符后缀。

**返回值** 对应的网络类别。

**异常** 链名无法识别时抛出 `BombyxError`（`network`）。

### checkPolicy {#checkPolicy}

```ts
function checkPolicy(policy: Uint8Array, what?: string): void;
```

检查单密钥策略的字节数和 `01 03` 前缀，格式错误时抛出异常。

**参数** policy: 前缀 `01 03` 加 1,952 字节的 ML-DSA-65 公钥。\
what: 校验错误中的标签，默认为 `policy`。

**返回值** 编码正确时无返回值。

**异常** 长度或前缀错误时抛出 `BombyxError`（`format`）。

### MAX_KEYS {#MAX_KEYS}

```ts
const MAX_KEYS = 7;
```

门槛支付策略最多容纳 7 把公钥。

### MAX_POLICY_LEN {#MAX_POLICY_LEN}

```ts
const MAX_POLICY_LEN = 13668;
```

支付策略编码允许的最大字节数。

### checkSpendPolicy {#checkSpendPolicy}

```ts
function checkSpendPolicy(p: Uint8Array, what?: string): { m: number; n: number; } | null;
```

检查单密钥或门槛支付策略的结构和编码。

**参数** p: 策略字节。门限策略需要 2 到 7 把严格递增的公钥，门限介于 1 和公钥总数之间。\
what: 校验错误中的标签，默认为 `policy`。

**返回值** 单密钥策略返回 `null`，门限策略返回所需签名数 `m` 和密钥数 `n`。

**异常** 版本、算法、长度、门限、密钥数量或顺序无效时抛出 `BombyxError`（`format`）。

### addressOfPolicy {#addressOfPolicy}

```ts
function addressOfPolicy(policy: Uint8Array): Uint8Array;
```

根据支付策略派生 32 字节地址。

**参数** policy: 单密钥或门限支付策略字节。

**返回值** 32 字节地址哈希。

**异常** 支付策略格式错误时抛出 `BombyxError`（`format`）。

### addressToText {#addressToText}

```ts
function addressToText(net: Network, addr: Uint8Array): string;
```

将 32 字节地址按指定网络编码为版本零的 Bech32m 文本。

**参数** net: 决定地址前缀的网络类别。\
addr: 32 字节原始地址。

**返回值** 小写 Bech32m 地址。

**异常** 地址长度不为 32 字节时抛出 `BombyxError`（`length`）。

### addressFromText {#addressFromText}

```ts
function addressFromText(text: string): { network: Network; address: Uint8Array; };
```

校验版本零的 Bech32m 地址，返回识别出的网络及 32 字节原始地址。允许全大写或全小写，拒绝混用大小写。

**参数** text: 全小写或全大写的地址，不可混用。

**返回值** 识别出的网络类别和 32 字节原始地址。

**异常** 长度、字符、大小写、分隔符、校验和、前缀、版本或填充无效时抛出 `BombyxError`。

### parseAddress {#parseAddress}

```ts
function parseAddress(s: string, net: Network): Uint8Array;
```

接受指定网络的 Bech32m 文本或 64 位小写十六进制地址，返回 32 字节原始地址。

**参数** s: Bech32m 地址或 64 个小写十六进制字符。\
net: Bech32m 地址须匹配的网络，原始十六进制地址不检查网络。

**返回值** 32 字节原始地址。

**异常** 地址格式错误或 Bech32m 网络不匹配时抛出 `BombyxError`。

## 交易

### Hex48 {#Hex48}

```ts
type Hex48 = string;
```

48 字节值的小写十六进制表示，共 96 个字符，用于交易、区块和订单 ID。

### Hex32 {#Hex32}

```ts
type Hex32 = string;
```

32 字节值的小写十六进制表示，共 64 个字符，用于地址、账户和程序 ID。

### U64 {#U64}

```ts
type U64 = string;
```

无符号 64 位整数的规范十进制字符串。金额以 atom 计，1 BOMX 等于 100,000,000 atom。

### Prev {#Prev}

`interface Prev`

已有交易输出的引用，包含交易 ID 和从零开始的输出索引。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 包含所引用输出的交易 ID。 |
| index | number | 该输出在原交易中从零开始的索引。 |

### Input {#Input}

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
} | {
  sigs: {
    key_index: number;
    signature: string;
  }[];
});
```

花费已有输出的输入，见证为单钥、门限或引用形式（小写十六进制）。门限见证恰含 `m` 个签名，`key_index` 从零开始严格递增。引用见证不带 `policy`：花费地址已在更早的签名花费中登记策略，链从登记处解析。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| policy | string | 小写十六进制支付策略。 |
| signature | string | 小写十六进制 ML-DSA-65 签名。 |
| sigs | object[] | 按密钥索引递增排列的签名，数量须等于策略门限。 |
| sigs.key_index | number | 公钥在门限策略中从零开始的索引。 |
| sigs.signature | string | 小写十六进制 ML-DSA-65 签名。 |
| sigs | object[] | 按已登记策略核验的 1–7 个签名；单钥策略只带一个，`key_index` 为 0。 |
| sigs.key_index | number | 公钥在已登记策略中从零开始的索引。 |

### Auth {#Auth}

`interface Auth`

单密钥授权的支付策略和签名。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| policy | string | 含两字节前缀的小写十六进制单密钥策略。 |
| signature | string | 小写十六进制 ML-DSA-65 签名。 |

### Terms {#Terms}

`interface Terms`

AI 服务订单的参与方、预算、保证金和各项期限。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| customer | Hex32 | 客户的原始地址哈希。 |
| provider | Hex32 | 服务商的原始地址哈希。 |
| gateway | Hex32 | 为结果可用性签发授权的网关的原始地址哈希。 |
| arbitrator | Hex32 | 处理争议的仲裁方的原始地址哈希。 |
| budget | U64 | 客户托管总预算，以原子为单位的十进制字符串。 |
| bond_required | U64 | 服务商所需保证金，以原子为单位的十进制字符串。 |
| dispute_deposit | U64 | 客户争议押金，以原子为单位的十进制字符串。 |
| max_penalty | U64 | 服务商最高罚金，以原子为单位的十进制字符串。 |
| challenge_blocks | number | 订单关闭时的质疑期，以区块计。 |
| review_blocks | number | 客户验收期，以区块计。 |
| arb_blocks | number | 仲裁裁决期，以区块计。 |

### Lock {#Lock}

```ts
type Lock = {
  type: "pay";
  address: Hex32;
} | {
  type: "timed";
  address: Hex32;
  unlock: U64;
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

约束交易输出花费方式的锁。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| type | "pay" \| "timed" \| "bond" \| "escrow" | 锁类型。 |
| address | Hex32 | 获准花费该款项的原始地址哈希。 |
| address | Hex32 | 解锁后获准花费该输出的原始地址哈希。 |
| unlock | U64 | 该输出可花费的起始挖矿高度，十进制无符号字符串。 |
| provider | Hex32 | 保证金所属服务商的原始地址哈希。 |
| order | Hex48 \| null | 绑定的 AI 服务订单 ID，未绑定时为 `null`。 |
| order_id | Hex48 | 该托管输出控制的 AI 服务订单 ID。 |
| terms | Terms | 订单参与方、金额限制与各项期限。 |
| settled | U64 | 累计结算金额，以原子为单位的十进制字符串。 |
| seq | U64 | 当前订单序号，无符号十进制字符串。 |
| penalty | U64 | 服务商累计罚金，以原子为单位的十进制字符串。 |
| closing | object \| null | 待关闭状态，未发起关闭时为 `null`。 |
| closing.cumulative | U64 | 提议的累计结算金额，以原子为单位的十进制字符串。 |
| closing.seq | U64 | 用于关闭的回执序号，无符号十进制字符串。 |
| closing.deadline | U64 | 关闭质疑期截止区块高度，十进制字符串。 |
| pending | object \| null | 已交付且待验收或仲裁的预授权，无则为 `null`。 |
| pending.seq | U64 | 已交付的预授权序号，无符号十进制字符串。 |
| pending.cumulative | U64 | 含本次交付的授权累计结算金额，以原子为单位的十进制字符串。 |
| pending.price | U64 | 本次交付的授权价格，以原子为单位的十进制字符串。 |
| pending.input_commitment | Hex48 | 授权输入的承诺哈希。 |
| pending.result_commitment | Hex48 | 交付结果的承诺哈希。 |
| pending.review_deadline | U64 | 客户验收截止区块高度，十进制字符串。 |
| pending.arb_deadline | U64 \| null | 仲裁截止区块高度，未发生争议时为 `null`。 |

### Output {#Output}

`interface Output`

交易输出的金额和锁定条件。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| value | U64 | 以原子为单位的十进制金额字符串，1 BOMX 等于 100,000,000 原子。 |
| lock | Lock | 花费该输出的条件。 |

### Receipt {#Receipt}

`interface Receipt`

客户签署的回执，授权按订单序号和累计金额结算。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| seq | U64 | 回执序号，无符号十进制字符串。 |
| cumulative | U64 | 授权结算总额，以原子为单位的十进制字符串。 |
| auth | Auth | 客户对回执字段的授权。 |

### Action {#Action}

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

订单状态变更操作及其授权信息。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| type | "checkpoint" \| "coop_close" \| "start_close" \| "challenge" \| "finalize" \| "deliver" \| "dispute" \| "ruling" \| "expire" | AI 服务订单操作类型。 |
| receipt | Receipt \| null | 操作所用的客户回执，允许省略时可为 `null`。 |
| cumulative | U64 | 双方约定的累计结算金额，以原子为单位的十进制字符串。 |
| customer | Auth | 客户的协作关闭授权。 |
| provider | Auth | 服务商的协作关闭授权。 |
| initiator | "customer" \| "provider" | 发起关闭的一方。 |
| auth | Auth | 发起关闭时由发起人授权，争议由客户授权，裁决由仲裁方授权。 |
| anchor | U64 | 锚定区块高度，无符号十进制字符串。 |
| batch | object | 客户对已交付批次的预授权。 |
| batch.seq | U64 | 预授权序号，无符号十进制字符串。 |
| batch.cumulative | U64 | 含本批次的授权累计结算金额，以原子为单位的十进制字符串。 |
| batch.price | U64 | 批次授权价格，以原子为单位的十进制字符串。 |
| batch.deliver_by | U64 | 允许交付的最晚区块高度，无符号十进制字符串。 |
| batch.input_commitment | Hex48 | 授权输入的承诺哈希。 |
| batch.auth | Auth | 客户对批次字段的授权签名。 |
| result_commitment | Hex48 | 交付结果的承诺哈希。 |
| gateway | Auth | 网关对序号和结果承诺的授权。 |
| for_provider | boolean | 仲裁方是否判定服务商胜诉。 |
| penalty | U64 | 裁决对服务商处以的罚金，以原子为单位的十进制字符串。 |

### Call {#Call}

`interface Call`

合约调用的程序、账户、指令数据、存款和 gas 参数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| program | Hex32 | 待调用的合约程序 ID。 |
| accounts | object[] | 按指令顺序传入的账户。 |
| accounts.id | Hex32 | 账户 ID。 |
| accounts.writable | boolean | 本次调用是否可修改该账户。 |
| data | string | 小写十六进制指令数据。 |
| deposit | object \| null | 向所传账户之一存入的资金，不存入时为 `null`。 |
| deposit.account | number | 收款账户在 `accounts` 中从零开始的索引。 |
| deposit.amount | U64 | 存入金额，以原子为单位的十进制字符串。 |
| gas_limit | U64 | 本次调用的 gas 上限，无符号十进制字符串。 |
| gas_price | U64 | 每单位 gas 的原子价格，无符号十进制字符串。 |

### Tx {#Tx}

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
  salt: {
    authority: Hex32;
    salt: Hex32;
  } | null;
  outputs: Output[];
} | {
  kind: "call";
  funding: Input[];
  call: Call;
  outputs: Output[];
};
```

交易的规范二进制结构。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| kind | "coinbase" \| "transfer" \| "order" \| "deploy" \| "call" | 交易类型。 |
| height | U64 | coinbase 区块高度，无符号十进制字符串。 |
| outputs | Output[] | 按编码顺序排列的显式交易输出。 |
| inputs | Input[] | 转账输入及其见证。 |
| escrow_in | Prev | 订单操作花费的前序托管输出。 |
| bond_in | Prev \| null | 服务商的前序保证金输出，未提供时为 `null`。 |
| action | Action | AI 服务订单状态变更。 |
| funding | Input[] | 为手续费、存款或输出提供资金的已签名输入。 |
| code | string | 小写十六进制 WebAssembly 合约代码。 |
| salt | object \| null | 确定性部署：程序 ID 为 H(authority, salt, code)；为 `null` 时由交易 ID 派生。 |
| salt.authority | Hex32 | 必须签署首个资金输入的地址。 |
| salt.salt | Hex32 | 由 authority 选定的 32 字节盐值。 |
| call | Call | 合约程序、账户、数据和 gas 配置。 |

### encodeTx {#encodeTx}

```ts
const encodeTx: (tx: Tx) => Uint8Array;
```

编码完整交易，包含签名和见证数据。

**参数** tx: 交易的数值使用规范十进制字符串，字节使用小写十六进制。

**返回值** 含版本字节的规范完整交易字节。

**异常** 字段、策略或见证结构无效，数值越界或大小超限时抛出 `BombyxError`。不验证签名真伪。

**示例**

```ts
import { encodeTx, decodeTx, type Tx } from "@bombyx/sdk";

function serializeSignedTransfer(tx: Extract<Tx, { kind: "transfer" }>) {
  const bytes = encodeTx(tx);
  console.log(decodeTx(bytes).kind); // "transfer"
  return bytes;
}
```

### encodeStripped {#encodeStripped}

```ts
const encodeStripped: (tx: Tx) => Uint8Array;
```

编码用于计算交易 ID 的剥离版本。

**参数** tx: 完整交易，编码时仍会检查见证。

**返回值** 派生交易 ID 和签名摘要的字节前缀。

**异常** 字段或见证无效、数值越界或完整交易大小超限时抛出 `BombyxError`。

### decodeTx {#decodeTx}

```ts
function decodeTx(bytes: Uint8Array | string): Tx;
```

解码完整交易并拒绝尾随字节。

**参数** bytes: 完整交易字节或偶数长度的小写十六进制文本。

**返回值** 解码后的交易，金额为以原子为单位的十进制字符串。

**异常** 十六进制、版本、标志、策略、长度、金额无效或有尾随字节时抛出 `BombyxError`。

### txid {#txid}

```ts
const txid: (tx: Tx) => Hex48;
```

计算剥离交易的 48 字节交易 ID。

**参数** tx: 字段和见证均可编码的完整交易。

**返回值** 小写十六进制的 48 字节交易 ID。

**异常** 交易编码失败时抛出 `BombyxError`。

### wtxid {#wtxid}

```ts
const wtxid: (tx: Tx) => Hex48;
```

计算包含见证数据的完整交易 ID。

**参数** tx: 包含支付见证的完整交易。

**返回值** 小写十六进制的 48 字节见证交易 ID。

**异常** 交易编码失败时抛出 `BombyxError`。

### signedInputs {#signedInputs}

```ts
function signedInputs(tx: Tx): Input[];
```

返回需要签名的输入，保持原始顺序。

**参数** tx: 待检查的交易。

**返回值** 转账的原始 `inputs` 或订单、部署、调用的原始 `funding` 数组。coinbase 返回新的空数组。

### encodeOutput {#encodeOutput}

```ts
const encodeOutput: (o: Output) => Uint8Array;
```

将一个交易输出编码为规范字节序列。

**参数** o: 包含十进制原子金额和支付锁的输出。

**返回值** 编码后的输出字节。

**异常** 字段、金额或锁编码无效时抛出 `BombyxError`。

### decodeOutput {#decodeOutput}

```ts
const decodeOutput: (b: Uint8Array | string) => Output;
```

解码一个完整的交易输出，拒绝尾随字节。

**参数** b: 输出字节或偶数长度的小写十六进制文本。

**返回值** 解码后的输出，金额为十进制原子数字符串。

**异常** 十六进制、锁标签或标志无效，数据截断、有尾随字节或金额越界时抛出 `BombyxError`。

### sighash {#sighash}

```ts
function sighash(chainId: Uint8Array, tx: Tx, spent: Output[], index: number): Uint8Array;
```

计算指定输入的签名摘要，绑定链 ID 和按输入顺序排列的已花费输出。

**参数** chainId: 调用方提供的 48 字节原始链 ID。\
tx: 见证结构有效的待签名交易。\
spent: 与 `signedInputs(tx)` 顺序一致的前序输出。\
index: 待签名输入从零开始的索引。

**返回值** 经域分离的 48 字节签名摘要。

**异常** 前序输出数量不符、索引越界或交易、输出编码失败时抛出 `BombyxError`。

## 订单授权

### orderId {#orderId}

```ts
function orderId(terms: Terms, firstInput: Prev): Hex48;
```

根据订单条款和首个出资输出引用派生 48 字节订单 ID。

**参数** terms: 客户、服务商、网关、仲裁方、十进制原子金额及各项期限。\
firstInput: 开单交易的首个输入。

**返回值** 小写十六进制的 48 字节订单 ID。

**异常** 任一参数的字段、编码或数值范围无效时抛出 `BombyxError`。

### encodeTerms {#encodeTerms}

```ts
const encodeTerms: (t: Terms) => Uint8Array;
```

对 AI 服务订单条款进行规范二进制编码。

**参数** t: 订单条款，金额为十进制原子数字符串，1 BOMX 等于 100,000,000 原子。

**返回值** 编码后的条款。

**异常** 字段、地址或数值无效时抛出 `BombyxError`。

### decodeTerms {#decodeTerms}

```ts
const decodeTerms: (b: Uint8Array) => Terms;
```

从完整的二进制记录解码订单条款。

**参数** b: 已编码的订单条款。

**返回值** 解码后的条款，金额为十进制原子数字符串。

**异常** 数据截断、有尾随字节或金额越界时抛出 `BombyxError`。

### AuthKind {#AuthKind}

```ts
type AuthKind = "receipt" | "batch" | "close" | "start" | "avail" | "dispute" | "ruling";
```

授权类型，涵盖回执、批次预授权、关闭、开始关闭、可用性证明、争议和仲裁。

### AUTH_KINDS {#AUTH_KINDS}

```ts
const AUTH_KINDS: AuthKind[] =
  ["receipt", "batch", "close", "start", "avail", "dispute", "ruling"];
```

支持的 AI 服务订单授权类型列表。

### AuthFields {#AuthFields}

```ts
type AuthFields = Record<string, string>;
```

不同授权类型所需的具名字段。

### authMessage {#authMessage}

```ts
function authMessage(
  chainId: Uint8Array,
  order: Hex48,
  kind: AuthKind,
  fields: AuthFields
): Uint8Array;
```

根据链 ID、订单 ID、授权类型和字段构造待签名的消息摘要。

**参数** chainId: 链 ID 字节，应为 48 字节，此处不校验长度。\
order: 96 位小写十六进制订单 ID。\
kind: 授权用途。\
fields: 该用途要求的全部字段，金额为十进制原子数，`deliver_by` 为区块高度。

**返回值** 48 字节摘要。此函数不生成或验证签名。

**异常** 用途、字段集合、值格式、订单 ID 或数值范围无效时抛出 `BombyxError`。

**示例**

```ts
import { authMessage, chainId, toHex } from "@bombyx/sdk";
const order = "12".repeat(48);
const digest = authMessage(chainId("bombyx-mainnet"), order, "receipt", {
  seq: "1", cumulative: "100000000",
});
console.log(toHex(digest));
```

### encodeAuth {#encodeAuth}

```ts
const encodeAuth: (a: Auth) => Uint8Array;
```

编码由支付策略和签名组成的单密钥授权。

**参数** a: 小写十六进制的策略和 ML-DSA-65 签名。

**返回值** 二进制授权数据。

**异常** 字段、十六进制文本、策略格式或签名长度无效时抛出 `BombyxError`。

### decodeAuth {#decodeAuth}

```ts
const decodeAuth: (b: Uint8Array | string) => Auth;
```

解码完整的单密钥授权，验签需另行完成。

**参数** b: 二进制授权数据或其小写十六进制编码。

**返回值** 小写十六进制的策略和签名。

**异常** 编码、策略或签名长度无效，数据截断或有尾随字节时抛出 `BombyxError`。

### authSigner {#authSigner}

```ts
const authSigner: (a: Auth) => Hex32;
```

从授权中公开的单密钥策略派生签名人地址。

**参数** a: 包含策略的授权，不检查签名。

**返回值** 64 位小写十六进制签名人地址。

**异常** 策略的十六进制编码、长度或格式无效时抛出 `BombyxError`。

### AuthFile {#AuthFile}

`interface AuthFile`

解析后的订单授权文件，仍需验证签名。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| kind | AuthKind | 已签署授权的用途。 |
| order | Hex48 | 96 位小写十六进制 AI 服务订单 ID。 |
| fields | AuthFields | 按指定用途编码为规范文本的消息字段。 |
| auth | Auth | 公开的单密钥策略和签名，解析时不验证签名。 |

### parseAuthFile {#parseAuthFile}

```ts
function parseAuthFile(text: string): AuthFile;
```

解析 `bombyx-auth v1` 文本并检查文件结构，支持 LF 和 CRLF 换行。

**参数** text: 完整的授权文件文本。

**返回值** 用途、规范化的订单 ID、字段、策略和签名。不验证签名。

**异常** 文件头、键、必填字段、值或授权编码无效时抛出 `BombyxError`。

### formatAuthFile {#formatAuthFile}

```ts
function formatAuthFile(f: AuthFile): string;
```

按字段名排序并生成以换行结尾的授权文本。

**参数** f: 待序列化的授权文件数据。

**返回值** 依次包含用途、订单、排序后字段和授权的 `bombyx-auth v1` 文本。

**异常** 策略或签名无法编码时抛出 `BombyxError`。

### checkAuthFile {#checkAuthFile}

```ts
function checkAuthFile(
  f: AuthFile,
  chainId: Uint8Array,
  signer: Hex32,
  order: Hex48,
  kind: AuthKind,
  fields: AuthFields
): Uint8Array;
```

核对预期签名人、订单、类型和全部字段，返回待验证的摘要。此操作不验证签名。

**参数** f: 待检查的已解析授权文件。\
chainId: 链 ID 字节，应为 48 字节，此处不校验长度。\
signer: 预期的 64 位小写十六进制签名人地址。\
order: 预期的 AI 服务订单 ID。\
kind: 预期授权用途。\
fields: 预期的规范字段，金额为十进制原子数。

**返回值** 供 ML-DSA-65 实现验证的 48 字节摘要。

**异常** 抛出 `BombyxError`。请求或签名人不符时错误码为 `mismatch`，策略或消息字段无效时返回对应校验错误码。

## 智能合约

### MAX_SEEDS {#MAX_SEEDS}

```ts
const MAX_SEEDS = 16;
```

派生一个账户时允许的最大种子数。

### MAX_SEED_LEN {#MAX_SEED_LEN}

```ts
const MAX_SEED_LEN = 32;
```

单个种子允许的最大长度，单位为字节。

### ACCOUNT_OVERHEAD_BYTES {#ACCOUNT_OVERHEAD_BYTES}

```ts
const ACCOUNT_OVERHEAD_BYTES = 400n;
```

计算存储押金时每个账户的固定字节开销。

### STORAGE_ATOMS_PER_BYTE {#STORAGE_ATOMS_PER_BYTE}

```ts
const STORAGE_ATOMS_PER_BYTE = 1000n;
```

每字节存储押金所需的 atom 数。

### minBalance {#minBalance}

```ts
const minBalance: (len: number) => bigint;
```

按账户数据字节数和固定开销计算最低余额，单位为 atom。

**参数** len: 账户数据字节数，须为非负安全整数。

**返回值** 以原子为单位的存储押金，类型为 `bigint`。

**异常** `len` 不是非负安全整数时抛出 `BombyxError`（`range`）。

### PROGRAM_META_HEADER {#PROGRAM_META_HEADER}

```ts
const PROGRAM_META_HEADER = 33;
```

程序元数据头长 33 字节，计入部署押金。

### deployDeposit {#deployDeposit}

```ts
const deployDeposit: (codeLen: number) => bigint;
```

根据程序代码大小计算部署所需的押金。

**参数** codeLen: 程序代码字节数，须为非负安全整数。

**返回值** 两个账户的押金总额，以原子为单位，类型为 `bigint`。

**异常** `codeLen` 不是非负安全整数时抛出 `BombyxError`（`range`）。

### IdlType {#IdlType}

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

合约 IDL 中指令参数和事件字段的类型。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| t | "u8" \| "u16" \| "u32" \| "u64" \| "bool" \| "id" | 标量编码类型。 |
| t | "bytes" | 带单字节长度前缀的变长字节串。 |
| n | number | 载荷字节数上限。 |
| t | "array" | 不含长度前缀的定长字节。 |
| n | number | 载荷的确切字节数。 |

### IdlField {#IdlField}

`interface IdlField`

字段名及其编码类型。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| name | string | 参数映射或解码事件中的字段名。 |
| type | IdlType | 字段的二进制编码类型。 |

### IdlInstruction {#IdlInstruction}

`interface IdlInstruction`

指令的标签、账户要求和参数顺序。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| tag | number | 单字节指令标识，范围为 0 到 255。 |
| name | string | 合约接口中声明的名称。 |
| accounts | object[] | 按调用顺序排列的必需账户。 |
| accounts.name | string | 账户角色名。 |
| accounts.writable | boolean | 指令是否可修改该账户。 |
| accounts.signer | boolean | 账户是否必须授权本次调用。 |
| args | IdlField[] | 按二进制编码顺序排列的参数。 |

### IdlEvent {#IdlEvent}

`interface IdlEvent`

使用八字节主题标识的定长事件。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| name | string | 事件名，最多 8 个 ASCII 字节。 |
| topic | string | 补零至 8 字节的事件名，采用小写十六进制。 |
| fields | IdlField[] | 按编码顺序排列的定宽字段。 |

### IdlState {#IdlState}

`interface IdlState`

用 `#[state]` 声明的账户数据布局。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| name | string | 状态的 Rust 类型名。 |
| tag | number \| null | 首字节类型标识，无标识时为 `null`。 |
| trailing | boolean | 账户是否允许在字段后保留额外字节。 |
| fields | IdlField[] | 按编码顺序排列的字段。 |

### Idl {#Idl}

`interface Idl`

经过验证的合约接口，供编码指令、解码事件和账户使用。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| name | string | 合约接口中声明的名称。 |
| version | string | 合约包版本，区别于 IDL 格式版本。 |
| instructions | IdlInstruction[] | 支持的指令定义。 |
| accounts | IdlState[] | 账户数据布局，格式 1 为空。 |
| events | IdlEvent[] | 可识别的合约事件定义。 |
| errors | object[] | 合约自定义错误，名称和错误码各自唯一。 |
| errors.name | string | 错误名称。 |
| errors.code | number | 自定义整数错误码，范围为 100 到 2,147,483,647。 |

### fixedLen {#fixedLen}

```ts
function fixedLen(ty: IdlType): number | null;
```

返回定长类型的字节数，变长的 `bytes` 返回 `null`。

**参数** ty: 已解析的 IDL 类型。

**返回值** 字节宽度，变长 `bytes` 类型返回 `null`。

### parseIdl {#parseIdl}

```ts
function parseIdl(json: string): Idl;
```

解析并校验格式 1 或 2 的 IDL JSON。未知键、重复声明和不支持的类型都会导致解析失败。

**参数** json: 完整的 IDL JSON 文本，UTF-8 编码后不超过 16 KiB。

**返回值** 校验后的接口，含解析好的参数和事件类型。

**异常** JSON 语法错误或不满足 IDL 约束时抛出 `BombyxError`（`idl`）。

**示例**

```ts
import { parseIdl, encodeInstruction, toHex } from "@bombyx/sdk";
const idl = parseIdl(JSON.stringify({
  bombyx_idl: 2, name: "counter", version: "1.0.0",
  instructions: [{ tag: 0, name: "increment", accounts: [],
    args: [{ name: "amount", type: "u64" }] }],
  accounts: [], events: [], errors: [],
}));
console.log(toHex(encodeInstruction(idl, "increment", { amount: "1" })));
```

### ArgValue {#ArgValue}

```ts
type ArgValue = string | bigint | number | boolean | Uint8Array;
```

编码前的指令参数，整数文本应使用规范无符号十进制格式。

### EncodeOptions {#EncodeOptions}

`interface EncodeOptions`

编码指令时用于解析地址文本的选项。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| network? | Network | 指定后，`id` 参数也可使用该网络的地址文本。 |

### encodeInstruction {#encodeInstruction}

```ts
function encodeInstruction(
  idl: Idl,
  ix: string,
  args: Record<string, ArgValue>,
  opts?: EncodeOptions
): Uint8Array;
```

编码一个字节的指令标签，随后按 IDL 声明顺序编码参数。

**参数** idl: 已解析的合约接口。\
ix: 要编码的指令名。\
args: 与指令声明完全一致的具名参数，数值单位由合约定义。\
opts: 可选网络，用于解析以地址文本传入的 ID 参数。

**返回值** 指令数据字节，不含账户 ID 和签名。

**异常** 指令不存在、参数缺失或多余，或类型、大小、范围、地址编码无效时抛出 `BombyxError`。

### DecodedEvent {#DecodedEvent}

`interface DecodedEvent`

已识别事件的名称和按声明顺序排列的文本字段。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| name | string | 合约接口中声明的名称。 |
| fields | [ string, string ][] | 有序键值对。无符号整数用十进制，布尔值用 `true` 或 `false`，ID 和数组用小写十六进制。 |

### decodeEvent {#decodeEvent}

```ts
function decodeEvent(idl: Idl, log: Uint8Array): DecodedEvent | null;
```

按八字节主题和 IDL 解码 `EVT` 日志。前缀、主题、长度或布尔编码无效时返回 `null`。

**参数** idl: 包含事件定义的已解析接口。\
log: 原始日志字节。

**返回值** 解码后的事件。前缀、主题、长度或布尔编码无效时返回 `null`。

### DecodedAccount {#DecodedAccount}

`interface DecodedAccount`

已解码账户的状态名和按声明顺序排列的文本字段。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| name | string | IDL 中的状态类型名。 |
| fields | [ string, string ][] | 有序键值对。无符号整数用十进制，布尔值用 `true` 或 `false`，ID 和数组用小写十六进制，字节使用 `text:` 或 `hex:` 前缀。 |

### decodeAccount {#decodeAccount}

```ts
function decodeAccount(idl: Idl, data: Uint8Array): DecodedAccount | null;
```

按匹配的 IDL 状态布局解码账户数据。优先使用类型字节匹配的唯一带标签布局，否则必须恰有一个无标签布局与长度匹配。

**参数** idl: 包含账户布局的已解析接口。\
data: 原始账户数据。

**返回值** 解码后的状态，无法唯一匹配布局时返回 `null`。

### errorName {#errorName}

```ts
const errorName: (idl: Idl, code: number) => string | null;
```

根据数值错误码查找合约声明的自定义错误名。

**参数** idl: 包含错误定义的已解析接口。\
code: 合约返回的自定义错误码。

**返回值** 声明的错误名，未知错误码返回 `null`。

### loaderId {#loaderId}

```ts
const loaderId: () => Hex32;
```

派生内置合约加载器的 32 字节 ID。

**返回值** 64 位小写十六进制加载器 ID。

### programMetaId {#programMetaId}

```ts
const programMetaId: (program: Hex32) => Hex32;
```

根据程序 ID 派生元数据账户 ID。

**参数** program: 64 位小写十六进制程序 ID。

**返回值** 64 位小写十六进制元数据账户 ID。

**异常** 程序 ID 不是 32 字节小写十六进制值时抛出 `BombyxError`。

### programId {#programId}

```ts
const programId: (txid: Hex48, index: number) => Hex32;
```

根据部署交易 ID 和索引派生 32 字节程序 ID。

**参数** txid: 96 位小写十六进制部署交易 ID。\
index: 部署交易中的 16 位无符号程序索引。

**返回值** 64 位小写十六进制程序 ID。

**异常** 交易 ID 格式错误或索引超出 0 到 65,535 时抛出 `BombyxError`。\
索引含小数或非有限值时抛出 `RangeError`。

### saltedProgramId {#saltedProgramId}

```ts
const saltedProgramId: (authority: Hex32, salt: Hex32, code: Uint8Array) => Hex32;
```

派生加盐部署的程序 ID；同一部署者、盐值与代码在所有网络上相同。

**参数** authority: 部署者地址哈希，64 位小写十六进制。\
salt: 32 字节盐值，64 位小写十六进制。\
code: 部署的 WebAssembly 代码。

**返回值** 程序 ID，64 位小写十六进制。

**异常** authority 或 salt 不是有效的 32 字节小写十六进制时抛出 BombyxError。

### systemProgramId {#systemProgramId}

```ts
const systemProgramId: (name: string) => Hex32;
```

派生在每个网络创世状态中预置的系统程序的 ID。

**参数** name: 系统程序名称。

**返回值** 程序 ID，64 位小写十六进制。

### SYSTEM_PROGRAMS {#SYSTEM_PROGRAMS}

```ts
const SYSTEM_PROGRAMS = {
  brc1: "219e270215571df4e34537b6ac6dbe878d0089864d55dc039de92e6790c89a1b",
  multisig: "b0ba78821855e2a0bab52c550de94bc008cf8ba60c4ec098c69d7205ae42c333",
  escrow: "f13698677daa5b3b9c68d2b0974677648981bbe5a9eb396134d6dea8e3bcae67",
  airdrop: "67eb3bd7f4df4c895801b80e972a850ec65c657372bb7092dffc14bfba77c8c1",
  wbomx: "35a45e1d124b4799269eb8bada34c0251756758c2158856a4554c85d64ce258d"
} as const;
```

创世状态预置的系统程序 ID：BRC-1 代币、多签金库、托管报价、Merkle 空投与 Wrapped BOMX。

### encodeSeeds {#encodeSeeds}

```ts
function encodeSeeds(seeds: Uint8Array[]): Uint8Array;
```

编码种子列表，用一个字节表示数量，并在每个种子前写入单字节长度。

**参数** seeds: 最多 16 个种子，每个不超过 32 字节，允许空种子。

**返回值** 完整的种子编码。

**异常** 种子过多或过长时抛出 `BombyxError`（`size`）。

### decodeSeeds {#decodeSeeds}

```ts
function decodeSeeds(b: Uint8Array): Uint8Array[];
```

解码完整种子列表，并检查数量和长度限制。

**参数** b: 种子数量编码，后接带长度前缀的各个种子。

**返回值** 指向输入缓冲区的种子视图。

**异常** 抛出 `BombyxError`。数据为空、截断或有尾随字节时错误码为 `decode`，超限时为 `size`。

### pda {#pda}

```ts
function pda(program: Hex32, seeds: Uint8Array[]): Hex32;
```

根据程序 ID 和有序种子列表派生程序派生地址（PDA）。

**参数** program: 64 位小写十六进制程序 ID。\
seeds: 最多 16 个种子，每个不超过 32 字节。

**返回值** 64 位小写十六进制程序派生账户 ID。

**异常** 程序 ID 格式错误、种子过多或过长时抛出 `BombyxError`。

## 交易核验

### Prepared {#Prepared}

`interface Prepared`

钱包准备的交易以及各签名输入声称花费的输出。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| tx_hex | string | 钱包返回的完整交易编码。 |
| spent_hex | string[] | 待签名输入所花费输出的编码，按输入顺序排列。 |
| txid | Hex48 | 钱包声称的交易 ID。 |

### Checked {#Checked}

`interface Checked`

核验后解码的交易及本地计算的金额，金额以 atom 计。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| tx | Tx | 结构符合请求意图的已解码交易。 |
| txid | Hex48 | 重新计算的 96 位小写十六进制交易 ID。 |
| spent | Output[] | 解码后的待花费输出，按待签名输入顺序排列。 |
| inputsTotal | bigint | 钱包所报待签名输入总额，单位为原子。 |
| paid | bigint | 支付给目标收款方的原子数，调用和部署时为零。 |
| locked | bigint | 合约账户存款或部署存储押金，单位为原子，付款时为零。 |
| change | bigint | 找零输出总额，单位为原子。 |
| changeAddress | Hex32 \| null | 找零地址，无找零时为 `null`。 |
| fee | bigint | 输入总额减去输出和存款，单位为原子。 |

### PaymentIntent {#PaymentIntent}

`interface PaymentIntent`

预期收款人、精确的付款金额和可选的手续费上限。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| to | Hex32 | 预期的 64 位小写十六进制收款地址。 |
| amount | bigint | 确切付款原子数。 |
| maxFee? | bigint | 可接受的最高手续费，单位为原子，省略时不设上限。 |

### checkPayment {#checkPayment}

```ts
function checkPayment(p: Prepared, intent: PaymentIntent): Checked;
```

核对已准备交易的收款地址、付款金额、找零和手续费。

**参数** p: 钱包准备的交易及其所报待花费输出。\
intent: 收款地址、确切金额和可选的手续费上限，金额单位为原子。

**返回值** 解码后的转账、计算出的手续费、付款额和找零金额。

**异常** 解码失败、交易或 ID 不符、输入归属或输出未通过检查、付款额不符、输出超过输入或手续费超限时抛出 `BombyxError`。

### CallIntent {#CallIntent}

`interface CallIntent`

预期的合约调用、存款及可选的 gas 和手续费限制。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| program | Hex32 | 预期的 64 位小写十六进制程序 ID。 |
| accounts | object[] | 按调用顺序排列的完整账户列表和写权限。 |
| accounts.id | Hex32 | 64 位小写十六进制账户 ID。 |
| accounts.writable | boolean | 是否可修改账户。 |
| data | string | 十六进制指令数据。 |
| deposit? | object \| null | 预期存款，省略或为 `null` 时调用不得包含存款。 |
| deposit.account | number | 调用账户列表中从零开始的索引。 |
| deposit.amount | bigint | 存入的原子数。 |
| gas_limit? | bigint | 须精确匹配的 gas 上限，省略时不限制。 |
| gas_price? | bigint | 须精确匹配的 gas 单价，以原子计，可省略。 |
| maxFee? | bigint | 可接受的最高手续费，单位为原子，省略时不设上限。 |

### checkCall {#checkCall}

```ts
function checkCall(p: Prepared, intent: CallIntent): Checked;
```

核对程序、账户顺序、可写权限、指令数据和存款，检查指定的 gas 与手续费限制。

**参数** p: 钱包准备的交易及其所报待花费输出。\
intent: 预期调用详情，存款、 gas 单价和手续费上限以原子计，gas 上限以 gas 单位计。

**返回值** 解码后的调用、存款、找零和根据所给待花费输出计算的手续费。

**异常** 解码失败、交易或 ID 不符、输入归属或输出未通过检查、调用详情不符、输出与存款之和超过输入或手续费超限时抛出 `BombyxError`。

### DeployIntent {#DeployIntent}

`interface DeployIntent`

预期部署的程序代码和可选的手续费上限。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| code | string | 十六进制程序代码。 |
| maxFee? | bigint | 可接受的最高手续费，单位为原子，省略时不设上限。 |

### checkDeploy {#checkDeploy}

```ts
function checkDeploy(p: Prepared, intent: DeployIntent): Checked;
```

验证部署代码及找零输出，计算并检查部署成本。

**参数** p: 钱包准备的交易及其所报待花费输出。\
intent: 预期的十六进制代码和可选的手续费上限，单位为原子。

**返回值** 解码后的部署、计算出的存储押金、找零和手续费。

**异常** 解码失败、交易或 ID 不符、输入归属或输出未通过检查、代码不符、输出与押金之和超过输入或手续费超限时抛出 `BombyxError`。

## 节点 RPC

### RpcError {#RpcError}

```ts
class RpcError extends Error
```

节点返回的 JSON-RPC 错误，包含错误码和可选的附加信息。

#### RpcError.constructor {#RpcError.constructor}

```ts
constructor(code: number, message: string, data?: unknown);
```

使用错误码、消息和附加数据创建 RPC 异常。

**参数** code: JSON-RPC 数字错误码。\
message: 错误说明。\
data: 可选错误详情，非字符串值会序列化为 JSON。

**异常** 详情无法序列化为 JSON 时抛出 `TypeError`。

#### RpcError.code {#RpcError.code}

```ts
readonly code: number;
```

节点返回的数值错误码。

#### RpcError.data {#RpcError.data}

```ts
readonly data: unknown;
```

节点返回的可选错误详情。

### RpcCode {#RpcCode}

```ts
const RpcCode = {
  PARSE: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL: -32603,
  TX_REJECTED: -32001,
  WORK_REJECTED: -32002,
  STALE_TEMPLATE: -32003,
  WS_ONLY: -32004,
  TOO_MANY_SUBSCRIPTIONS: -32005,
  SIMULATION_BUSY: -32006
} as const;
```

节点 RPC 的已知错误码。

### MAX_BATCH {#MAX_BATCH}

```ts
const MAX_BATCH = 50;
```

一次批处理最多接受 50 个节点 RPC 调用。

### Params {#Params}

```ts
type Params = Json[] | {
  [k: string]: Json;
};
```

RPC 调用的位置参数或具名参数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| [k: string] | Json | 以 JSON 值表示的具名方法参数。 |

### RpcCall {#RpcCall}

`interface RpcCall`

批处理中的单个方法和参数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| method | string | 节点 RPC 方法名。 |
| params? | Params | 可选的位置参数或具名参数，省略时使用空数组。 |

### BatchResult {#BatchResult}

```ts
type BatchResult<T = unknown> = {
  ok: true;
  result: T;
} | {
  ok: false;
  error: RpcError;
};
```

单个批处理响应的结果或错误。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| ok | true \| false | 操作是否成功。 |
| result | T | 调用成功时的返回值。 |
| error | RpcError | 操作失败时的错误说明或详情。 |

### BlockRef {#BlockRef}

```ts
type BlockRef = number | Hex48;
```

通过区块高度或 96 位十六进制区块 ID 指定区块。

### NodeInfo {#NodeInfo}

`interface NodeInfo`

节点的网络、链 ID、区块高度、链尖和内存池信息。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| network | string | 服务报告的网络名。 |
| chain_id | Hex48 | 十六进制的 48 字节链 ID。 |
| height | number | 链尖账本高度。 |
| mining_height | number | 链尖的挖矿高度，用于订单期限、锚定和奖励结算。 |
| final_height | number | 最新最终确认区块的账本高度。 |
| tip | Hex48 | 当前链尖区块 ID。 |
| state_root | Hex48 | 该区块执行后的链状态承诺。 |
| peers | number | 已连接的对等节点数。 |
| mempool | object | 待处理交易数和编码总字节数。 |
| mempool.txs | number | 待处理交易数。 |
| mempool.bytes | number | 编码字节数。 |
| orphans | number | 等待父块的区块数。 |
| version | string | 节点软件版本。 |

### PeersInfo {#PeersInfo}

`interface PeersInfo`

节点连接、地址簿及出站连接信息。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| book | object | 新发现和已尝试连接的节点地址数量。 |
| book.new | number | 尚未尝试连接的节点地址数。 |
| book.tried | number | 已尝试连接的节点地址数。 |
| auto_outbound | number | 当前正在自动建立的出站连接数。 |
| peers | object[] | 已连接节点的 ID、网络地址、连接方向和通告高度。 |
| peers.id | number | 实体标识符。 |
| peers.addr | string | 对等节点网络地址。 |
| peers.kind | "in" \| "out" \| "static" | 连接或实体类别。 |
| peers.best_height | number | 对等节点通告的最佳区块高度。 |

### HeaderFields {#HeaderFields}

`interface HeaderFields`

账本块头字段，不含区块在链上的位置。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| version | number | 区块头格式版本。 |
| chain_id | Hex48 | 十六进制的 48 字节链 ID。 |
| slot | number | 账本时隙编号。 |
| time | number \| null | 时隙起始 Unix 秒数，等于创世时间加上时隙编号与时隙长度的乘积，溢出时为 `null`。 |
| parent | Hex48 | 父区块 ID。 |
| mined_root | Hex48 | 本区块所收录挖矿块的承诺。 |
| tx_root | Hex48 | 区块交易承诺。 |
| state_root | Hex48 | 该区块执行后的链状态承诺。 |
| leader_key | Hex48 | 签署本区块的时隙领导者的投票密钥哈希。 |
| final_epochs | number | 截至本区块已最终确认的纪元数。 |
| aux_root | Hex48 | 区块中投票、证据和最终性证明的承诺。 |
| hex | string | 序列化区块头的十六进制编码。 |

### BlockPlace {#BlockPlace}

`interface BlockPlace`

区块的账本高度、挖矿高度、主链归属和最终确认状态。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex48 | 实体标识符。 |
| height | number | 区块的账本高度。 |
| mining_height | number | 截至本区块最后收录的挖矿块高度。 |
| active | boolean | 区块是否属于当前最佳链。 |
| final | boolean | 区块是否已最终确认，最终确认后不会被重组。 |

### BlockHeader {#BlockHeader}

```ts
type BlockHeader = BlockPlace & HeaderFields;
```

解码后的区块头及其在链上的位置。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex48 | 实体标识符。 |
| height | number | 区块的账本高度。 |
| mining_height | number | 截至本区块最后收录的挖矿块高度。 |
| active | boolean | 区块是否属于当前最佳链。 |
| final | boolean | 区块是否已最终确认，最终确认后不会被重组。 |
| version | number | 区块头格式版本。 |
| chain_id | Hex48 | 十六进制的 48 字节链 ID。 |
| slot | number | 账本时隙编号。 |
| time | number \| null | 时隙起始 Unix 秒数，等于创世时间加上时隙编号与时隙长度的乘积，溢出时为 `null`。 |
| parent | Hex48 | 父区块 ID。 |
| mined_root | Hex48 | 本区块所收录挖矿块的承诺。 |
| tx_root | Hex48 | 区块交易承诺。 |
| state_root | Hex48 | 该区块执行后的链状态承诺。 |
| leader_key | Hex48 | 签署本区块的时隙领导者的投票密钥哈希。 |
| final_epochs | number | 截至本区块已最终确认的纪元数。 |
| aux_root | Hex48 | 区块中投票、证据和最终性证明的承诺。 |
| hex | string | 序列化区块头的十六进制编码。 |

### MinedEntry {#MinedEntry}

`interface MinedEntry`

账本块收录的挖矿块。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex48 | 挖矿块 ID。 |
| height | number | 挖矿块的挖矿高度。 |
| coinbase | Hex48 | 挖矿块的 coinbase 交易 ID。 |

### BlockSummary {#BlockSummary}

`interface BlockSummary extends BlockPlace`

各种区块查询结果共有的区块元数据。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| size | number | 编码字节数。 |
| header | HeaderFields | 解码后的区块头字段。 |
| mined | MinedEntry[] | 按收录顺序排列的挖矿块。 |
| aux | object | 区块携带的投票数、证据数及是否包含最终性证明。 |
| aux.votes | number | 投票数。 |
| aux.evidence | number | 双签证据条目数。 |
| aux.final_proof | boolean | 区块是否携带最终性证明。 |

### BlockV1 {#BlockV1}

```ts
type BlockV1 = BlockSummary & {
  txids: Hex48[];
};
```

详细级别 1 的区块，列出交易 ID。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txids | Hex48[] | 按区块顺序排列的交易 ID，先列所收录挖矿块的 coinbase，再列其他交易。 |

### BlockV2 {#BlockV2}

```ts
type BlockV2 = BlockSummary & {
  txs: {
    txid: Hex48;
    hex: string;
  }[];
};
```

详细级别 2 的区块，包含每笔交易的完整十六进制编码。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txs | object[] | 结果中的交易。 |
| txs.txid | Hex48 | 96 位十六进制交易 ID。 |
| txs.hex | string | 序列化数据的十六进制编码。 |

### TxInfo {#TxInfo}

`interface TxInfo`

已确认交易的编码、所在区块、位置和确认数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| hex | string | 序列化数据的十六进制编码。 |
| height | number | 所在区块的账本高度。 |
| mining_height | number | 所在区块的挖矿高度。 |
| block | Hex48 | 所在区块 ID。 |
| index | number | 在区块中从零开始的位置，先计入所收录挖矿块的 coinbase。 |
| final | boolean | 所在区块是否已最终确认。 |

### TxStatus {#TxStatus}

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

交易在当前链和内存池中的状态。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| status | "mempool" \| "confirmed" \| "missing" \| "conflicted" \| "unknown" | 当前交易或 AI 服务订单状态。 |
| height | number | 所在区块的账本高度。 |
| final | boolean | 所在区块是否已最终确认。 |
| block | Hex48 \| null | 所在区块 ID，查询期间最佳链发生变化时为 `null`。 |

### Utxo {#Utxo}

`interface Utxo`

未花费交易输出及当前是否可花费。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| index | number | 交易或输出在所属对象中从零开始的位置。 |
| amount | U64 | 以原子为单位的十进制金额字符串，1 BOMX 等于 100,000,000 原子。 |
| mining_height | number | 创建输出时的挖矿高度。 |
| coinbase | boolean | 是否为席位结算时支付的奖励或席位手续费。 |
| unlock? | number | 仅锁定输出有：解锁的挖矿高度；被花费输出的锁为该地址与此高度的锁定锁。 |

### SeatStatus {#SeatStatus}

```ts
type SeatStatus = "pending" | "paid" | "burned";
```

挖矿块席位的结算状态。

### SeatInfo {#SeatInfo}

`interface SeatInfo`

主链上某个挖矿高度的挖矿块席位。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| mblock_id | Hex48 | 挖矿块 ID。 |
| mining_height | number | 挖矿块的挖矿高度。 |
| status | SeatStatus | 奖励在 500 个挖矿块后结算，结算前为 `pending`，之后为 `paid` 或 `burned`。 |

### Settlement {#Settlement}

`interface Settlement`

账本块结算的一个席位及其生成的输出。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| mining_height | number | 已结算挖矿块的挖矿高度。 |
| mblock_id | Hex48 | 挖矿块 ID。 |
| status | "paid" \| "burned" | 奖励已支付或已销毁。 |
| reward | U64 | 挖矿块的 coinbase 总额，十进制原子数。 |
| fees | U64 | 席位作为领导者赚取的手续费，十进制原子数。 |
| outputs | OutRef[] | 本区块为席位创建的输出，销毁时为空。奖励保留 coinbase 交易 ID。 |

### AddressTxs {#AddressTxs}

`interface AddressTxs`

指定地址的已确认交易分页结果。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txs | object[] | 结果中的交易。 |
| txs.txid | Hex48 | 96 位十六进制交易 ID。 |
| txs.height | number | 相关区块高度。 |
| txs.index | number | 交易或输出在所属对象中从零开始的位置。 |
| next | string \| null | 地址交易下一页的游标，无游标时为 `null`。 |

### TestTxResult {#TestTxResult}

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

交易预检查结果，拒绝时包含原因。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| ok | true \| false | 操作是否成功。 |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| fee | U64 | 交易手续费，十进制原子数。 |
| size | number | 编码字节数。 |
| error | string | 操作失败时的错误说明或详情。 |

### FeeEstimate {#FeeEstimate}

`interface FeeEstimate`

指定目标区块数对应的手续费估算。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| atoms_per_byte | U64 \| number | 每个交易编码字节的手续费，单位为原子。 |
| blocks | number | 目标确认区块数。 |

### OutRef {#OutRef}

`interface OutRef`

交易 ID 与输出索引组成的输出引用。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| index | number | 交易或输出在所属对象中从零开始的位置。 |
| amount | U64 | 以原子为单位的十进制金额字符串，1 BOMX 等于 100,000,000 原子。 |
| txout_hex | string | 完整输出的十六进制编码。 |

### OrderInfo {#OrderInfo}

`interface OrderInfo`

订单条款、当前托管资金和结算状态。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| mining_height | number | 链尖的挖矿高度。 |
| escrow | OutRef \| null | 当前订单托管输出，无则为 `null`。 |
| bond | OutRef \| null | 当前服务商保证金输出，无则为 `null`。 |
| escrow_spent_in_mempool | boolean | 是否有待处理交易花费该托管输出。 |

### Role {#Role}

```ts
type Role = "customer" | "provider" | "gateway" | "arbitrator";
```

地址在订单中承担的角色。

### OrdersOf {#OrdersOf}

`interface OrdersOf`

地址相关的活跃订单及查询高度。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| mining_height | number | 链尖的挖矿高度。 |
| orders | object[] | 与查询地址相关的 AI 服务订单。 |
| orders.order_id | Hex48 | 96 位十六进制 AI 服务订单 ID。 |
| orders.roles | Role[] | 查询地址在该订单中的角色。 |
| orders.escrow | OutRef | 当前订单托管输出。 |
| orders.escrow_spent_in_mempool | boolean | 是否有待处理交易花费该托管输出。 |

### AccountState {#AccountState}

`interface AccountState`

合约账户的归属、余额、可执行状态和数据。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| owner | Hex32 | 所属合约程序 ID 或协议归属标记。 |
| balance | U64 | 账户余额，十进制原子数。 |
| executable | boolean | 账户是否含可执行合约代码。 |
| data_hex | string | 账户或调用数据的十六进制编码。 |

### AccountInfo {#AccountInfo}

```ts
type AccountInfo = AccountState & {
  id: Hex32;
};
```

查询合约账户时返回的状态与标识。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex32 | 实体标识符。 |

### PolicyInfo {#PolicyInfo}

```ts
type PolicyInfo = {
  policy: string;
  height: number;
};
```

地址首次签名花费时登记的花费策略。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| policy | string | 编码后的花费策略，十六进制文本。 |
| height | number | 登记该策略的区块所在账本高度。 |

### ContractReceipt {#ContractReceipt}

`interface ContractReceipt`

合约执行结果、 gas 消耗、日志和追加输出。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| tx | number | 交易在区块中从零开始的索引。 |
| ok | boolean | 操作是否成功。 |
| gas_used | number | 执行消耗的 gas 单位数。 |
| exit_code | number | 合约执行退出码。 |
| error | string \| null | 操作失败时的错误说明或详情。 |
| return_hex | string | 合约返回字节的十六进制编码。 |
| appended | object[] | 合约创建的输出及其交易输出索引和原子金额。 |
| appended.index | number | 交易或输出在所属对象中从零开始的位置。 |
| appended.amount | U64 | 以原子为单位的十进制金额字符串，1 BOMX 等于 100,000,000 原子。 |
| appended.txout_hex | string | 完整输出的十六进制编码。 |
| logs_hex | string[] | 合约日志载荷的十六进制编码。 |
| log_programs | Hex32[] | 各条日志对应的来源程序 ID。 |

### SimulateArgs {#SimulateArgs}

`interface SimulateArgs`

模拟调用的程序、账户、数据、签名人和 gas 预算。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| program | Hex32 | 要执行的程序账户 ID。 |
| accounts | object[] | 有序合约账户访问列表。 |
| accounts.id | Hex32 | 实体标识符。 |
| accounts.writable | boolean | 合约是否可修改该账户。 |
| data_hex | string | 账户或调用数据的十六进制编码。 |
| gas | number | 模拟可用的 gas 单位上限。 |
| deposit? | object | 存入访问列表中某个账户的可选金额。 |
| deposit.account | number | 收款账户在列表中从零开始的索引。 |
| deposit.amount | U64 | 以原子为单位的十进制金额字符串，1 BOMX 等于 100,000,000 原子。 |
| signers? | string[] | 模拟中视为已授权的签名地址，不生成签名。 |

### SimulateResult {#SimulateResult}

`interface SimulateResult`

模拟执行结果、账户变动、日志和资源消耗。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| tip | Hex48 | 当前链尖区块 ID。 |
| height | number | 相关区块高度。 |
| ok | boolean | 操作是否成功。 |
| gas_used | number | 执行消耗的 gas 单位数。 |
| exit_code | number | 合约执行退出码。 |
| error | string \| null | 操作失败时的错误说明或详情。 |
| return_hex | string | 合约返回字节的十六进制编码。 |
| logs_hex | string[] | 合约日志载荷的十六进制编码。 |
| log_programs | Hex32[] | 各条日志对应的来源程序 ID。 |
| appended | object[] | 模拟将创建的输出，金额为十进制原子数字符串。 |
| appended.amount | U64 | 以原子为单位的十进制金额字符串，1 BOMX 等于 100,000,000 原子。 |
| appended.txout_hex | string | 完整输出的十六进制编码。 |
| changed_accounts | object[] | 模拟影响的账户，账户为 `null` 表示移除。 |
| changed_accounts.id | Hex32 | 实体标识符。 |
| changed_accounts.account | AccountState \| null | 模拟后的账户状态，账户将被移除时为 `null`。 |

### Template {#Template}

`interface Template`

挖矿模板及提交工作时使用的模板 ID。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex48 | 实体标识符。 |
| height | number | 候选挖矿块的挖矿高度。 |
| header_hex | string | 候选区块头的十六进制序列化结果。 |
| reward | U64 | 区块奖励，十进制原子数。 |
| anchor | Hex48 | 挖矿块锚定的账本区块 ID。 |
| vote_key | Hex48 | 签发模板的节点投票密钥哈希。 |

### SubmitResult {#SubmitResult}

`interface SubmitResult`

节点处理挖矿结果后的响应。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| block_id | Hex48 | 已提交的挖矿块 ID。 |
| result | "accepted" \| "already_known" | 挖矿块已被接受或节点已知该块。 |

### AddressValidation {#AddressValidation}

`interface AddressValidation`

地址有效性、网络类别及原始十六进制地址。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| valid | boolean | 地址是否通过校验。 |
| network? | string | 服务报告的网络名。 |
| hex? | Hex32 | 校验通过后解码出的 32 字节地址哈希，十六进制表示。 |
| error? | string | 操作失败时的错误说明或详情。 |

### RpcOptions {#RpcOptions}

`interface RpcOptions`

节点连接地址、认证与传输选项。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| url | string | 节点 RPC 的 HTTP 端点 URL。 |
| user? | string | Basic 认证用户名，公共端点可省略。 |
| password? | string | Basic 认证密码，须与 `user` 一同提供。 |
| fetch? | Fetch | 可选的 fetch 兼容传输函数，默认使用全局 fetch。 |

### NodeRpc {#NodeRpc}

```ts
class NodeRpc
```

节点 RPC 客户端，可通过 HTTP 读取链上数据、提交交易，并使用 WebSocket 订阅事件。

**示例**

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

**异常** (除 programIdl, fetchAccount, socket 外的方法)\
HTTP 响应不成功或 JSON 无效时抛出 `HttpError`，传输错误原样抛出。

**异常** (除 batch, programIdl, fetchAccount, socket 外的方法)\
节点报告 RPC 错误或响应结构无效时抛出 `RpcError`。

#### NodeRpc.constructor {#NodeRpc.constructor}

```ts
constructor(o: RpcOptions);
```

使用节点地址和可选认证配置创建客户端。

**参数** o: 端点、Basic 认证凭据及可选的 fetch 传输函数。

#### NodeRpc.url {#NodeRpc.url}

```ts
readonly url: string;
```

当前客户端使用的节点 RPC 地址。

#### NodeRpc.authorization {#NodeRpc.authorization}

```ts
readonly authorization: string;
```

返回 WebSocket 升级时所需的 Basic 认证请求头值，无凭据时返回空字符串，请勿在日志中记录。

**返回值** 完整的 Basic 认证头值，无凭据时为空字符串。

#### NodeRpc.call {#NodeRpc.call}

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

按方法名和参数发起单个 JSON-RPC 调用。

**参数** method: 节点 RPC 方法名。\
params: 位置参数或具名参数，默认为空数组。

**返回值** 转换为 `T` 类型的节点结果。

#### NodeRpc.batch {#NodeRpc.batch}

```ts
batch(calls: RpcCall[]): Promise<BatchResult[]>;
```

发送一批最多 50 个调用并按请求顺序返回各项结果。

**参数** calls: 按期望结果顺序排列的方法名和可选参数。

**返回值** 每次调用对应一条成功结果或错误，缺失的响应记为单独的 `RpcError`。

**异常** 批次为空或超过 `MAX_BATCH` 时抛出 `RangeError`。\
批次级 RPC 错误或批量响应不是数组时抛出 `RpcError`。\
非数组响应为 `null` 或非对象时抛出 `TypeError`。

#### NodeRpc.getInfo {#NodeRpc.getInfo}

```ts
getInfo(): Promise<NodeInfo>;
```

获取节点版本、网络、链 ID、高度、链尖和内存池状态。

**返回值** 节点状态和资源统计。

#### NodeRpc.getPeers {#NodeRpc.getPeers}

```ts
getPeers(): Promise<PeersInfo>;
```

获取已连接的节点及地址簿统计。

**返回值** 对等节点详情和连接统计。

#### NodeRpc.getBlockHash {#NodeRpc.getBlockHash}

```ts
getBlockHash(height: number): Promise<Hex48 | null>;
```

根据主链高度查找区块 ID。

**参数** height: 区块高度。

**返回值** 区块 ID，未找到时为 `null`。

#### NodeRpc.getSeat {#NodeRpc.getSeat}

```ts
getSeat(miningHeight: number): Promise<SeatInfo | null>;
```

读取主链上指定挖矿高度的挖矿块席位。

**参数** miningHeight: 挖矿高度。

**返回值** 挖矿块 ID 和席位状态，该高度没有挖矿块时为 `null`。

#### NodeRpc.getSettlement {#NodeRpc.getSettlement}

```ts
getSettlement(block: BlockRef): Promise<Settlement[] | null>;
```

按挖矿高度升序列出主链上某个账本块结算的席位及其生成的输出。

**参数** block: 最佳链账本高度或区块 ID。

**返回值** 已结算席位及其创建的输出，区块不在最佳链上时为 `null`。

#### NodeRpc.getBlock {#NodeRpc.getBlock}

```ts
getBlock(block: BlockRef, verbosity: 0): Promise<string | null>;
getBlock(block: BlockRef, verbosity?: 1): Promise<BlockV1 | null>;
getBlock(block: BlockRef, verbosity: 2): Promise<BlockV2 | null>;
```

按高度或 ID 读取区块的十六进制编码或结构化数据。

**参数** block: 最佳链高度或区块 ID。\
verbosity: `0` 返回区块十六进制，默认值 `1` 返回交易 ID，`2` 返回完整交易十六进制。

**返回值** 指定形式的区块，未找到时为 `null`。

#### NodeRpc.getBlockHeader {#NodeRpc.getBlockHeader}

```ts
getBlockHeader(block: BlockRef): Promise<BlockHeader | null>;
```

按高度或 ID 获取区块头。

**参数** block: 最佳链高度或区块 ID。

**返回值** 区块头及其十六进制编码，未找到时为 `null`。

#### NodeRpc.getTx {#NodeRpc.getTx}

```ts
getTx(txid: Hex48): Promise<TxInfo | null>;
```

按交易 ID 查询已确认的交易。

**参数** txid: 96 位十六进制交易 ID。

**返回值** 序列化交易和确认信息，未找到时为 `null`。

#### NodeRpc.txStatus {#NodeRpc.txStatus}

```ts
txStatus(txid: Hex48, hex?: string): Promise<TxStatus>;
```

查询交易是否已确认、位于内存池或未知。

**参数** txid: 96 位十六进制交易 ID。\
hex: 供节点评估冲突的完整交易十六进制，可省略。

**返回值** 节点报告的交易状态。

#### NodeRpc.getUtxos {#NodeRpc.getUtxos}

```ts
getUtxos(address: string, opts?: { timed?: boolean; }): Promise<Utxo[]>;
```

查询地址尚未花费的已确认输出，排除内存池中已花费的输出。

**参数** address: 节点 RPC 接受的地址。\
opts: 设 `timed` 时同时列出已可花费的锁定输出，这类输出带 `unlock`。

**返回值** 可花费输出，金额为十进制原子数字符串，不含未结算奖励。

#### NodeRpc.getPolicy {#NodeRpc.getPolicy}

```ts
getPolicy(address: string): Promise<PolicyInfo | null>;
```

读取地址在最佳链上登记的花费策略；登记后的花费可用引用见证。

**参数** address: 节点 RPC 接受的地址。

**返回值** 已登记的策略及其账本高度，地址尚未花费过时为 `null`。

#### NodeRpc.getAddressTxs {#NodeRpc.getAddressTxs}

```ts
getAddressTxs(
  address: string,
  opts?: {
    before?: string;
    limit?: number;
  }
): Promise<AddressTxs>;
```

分页读取地址的已确认交易，使用上一页的游标继续查询。

**参数** address: 节点 RPC 接受的地址。\
opts: 上一页 `next` 给出的可选 `before` 游标和结果数上限。

**返回值** 交易位置和下一页游标。

#### NodeRpc.addressesUsed {#NodeRpc.addressesUsed}

```ts
addressesUsed(addresses: string[]): Promise<boolean[]>;
```

批量检查各地址是否在主链上收过款或付过款，结果与输入顺序一致。

**参数** addresses: 按返回顺序排列的待查地址。

**返回值** 每个输入地址对应一个使用标记。

#### NodeRpc.sendRawTx {#NodeRpc.sendRawTx}

```ts
sendRawTx(hex: string): Promise<Hex48>;
```

提交已签名的交易字节，成功时返回交易 ID。

**参数** hex: 完整交易的十六进制编码。

**返回值** 节点接受的交易 ID。

#### NodeRpc.testTx {#NodeRpc.testTx}

```ts
testTx(hex: string): Promise<TestTxResult>;
```

检查交易能否被节点接受，不将其加入内存池。

**参数** hex: 完整交易的十六进制编码。

**返回值** 通过时返回原子手续费和字节大小，拒绝时返回原因。

#### NodeRpc.estimateFee {#NodeRpc.estimateFee}

```ts
estimateFee(targetBlocks?: number): Promise<FeeEstimate>;
```

根据目标区块数估算费率。

**参数** targetBlocks: 期望的确认区块数，默认为 6。

**返回值** 估计的每字节原子数和目标区块数。

#### NodeRpc.getMempool {#NodeRpc.getMempool}

```ts
getMempool(): Promise<Hex48[]>;
```

查询当前内存池。

**返回值** 待处理交易 ID 列表。

#### NodeRpc.getMempoolTx {#NodeRpc.getMempoolTx}

```ts
getMempoolTx(txid: Hex48): Promise<string | null>;
```

按交易 ID 获取内存池中的交易。

**参数** txid: 96 位十六进制交易 ID。

**返回值** 完整交易十六进制，未找到时为 `null`。

#### NodeRpc.getOrder {#NodeRpc.getOrder}

```ts
getOrder(orderId: Hex48): Promise<OrderInfo>;
```

按订单 ID 查询订单。

**参数** orderId: 96 位十六进制 AI 服务订单 ID。

**返回值** 所报挖矿高度的订单状态，不存在的输出为 `null`。

#### NodeRpc.getOrdersOf {#NodeRpc.getOrdersOf}

```ts
getOrdersOf(address: string): Promise<OrdersOf>;
```

按参与方地址查询活跃的 AI 服务订单。

**参数** address: 客户、服务商、网关或仲裁方地址。

**返回值** 所报挖矿高度的订单 ID、匹配角色和托管状态。

#### NodeRpc.getAccount {#NodeRpc.getAccount}

```ts
getAccount(id: Hex32): Promise<AccountInfo | null>;
```

按 32 字节账户 ID 读取合约账户。

**参数** id: 64 位十六进制合约账户 ID。

**返回值** 账户状态，余额以原子计，账户不存在时为 `null`。

#### NodeRpc.programIdl {#NodeRpc.programIdl}

```ts
programIdl(program: Hex32): Promise<Idl | null>;
```

读取程序注册的 IDL，未注册时返回 `null`。

**参数** program: 64 位十六进制程序 ID。

**返回值** 解析后的 IDL，程序未注册 IDL 时为 `null`。

**异常** 已注册的 IDL 无效时抛出 `BombyxError`（`idl`）。

#### NodeRpc.fetchAccount {#NodeRpc.fetchAccount}

```ts
fetchAccount(
  id: Hex32,
  idl?: Idl
): Promise<(AccountInfo & {
  state: DecodedAccount | null;
}) | null>;
```

读取合约账户并用所属程序的 IDL 解码数据。

**参数** id: 64 位十六进制账户 ID。\
idl: 解码所用的 IDL，默认使用账户所属程序注册的 IDL。

**返回值** 含解码后 `state` 的账户，账户不存在时为 `null`。布局不匹配时 `state` 为 `null`。

**示例**

```ts
const counter = await rpc.fetchAccount(counterId);
console.log(counter?.state?.fields); // [["owner", "…"], ["value", "5"]]
```

#### NodeRpc.getReceipts {#NodeRpc.getReceipts}

```ts
getReceipts(blockId: Hex48): Promise<ContractReceipt[] | null>;
```

读取指定区块内的合约执行回执。

**参数** blockId: 96 位十六进制区块 ID。

**返回值** 区块执行回执，不可用时为 `null`。

#### NodeRpc.simulateCall {#NodeRpc.simulateCall}

```ts
simulateCall(a: SimulateArgs): Promise<SimulateResult>;
```

在节点当前状态上模拟合约调用，返回执行结果，不写入链上状态。

**参数** a: 程序、有序账户访问列表、调用数据、 gas 上限及可选存款和签名人。

**返回值** 执行结果和拟议的账户变更，不写入链上状态。

#### NodeRpc.getTemplate {#NodeRpc.getTemplate}

```ts
getTemplate(payee: string): Promise<Template>;
```

为指定奖励地址请求挖矿模板。

**参数** payee: 奖励接收地址。

**返回值** 模板 ID、区块头十六进制、原子奖励、锚点和投票密钥。

#### NodeRpc.submitWork {#NodeRpc.submitWork}

```ts
submitWork(
  headerHex: string,
  certVersion: number,
  certHex: string
): Promise<SubmitResult>;
```

提交模板 ID、随机数和证明证书。

**参数** headerHex: 序列化区块头的十六进制编码。\
certVersion: 证书格式版本。\
certHex: 序列化证明证书的十六进制编码。

**返回值** 挖矿块 ID 及该块是新接受还是已知。

#### NodeRpc.validateAddress {#NodeRpc.validateAddress}

```ts
validateAddress(str: string): Promise<AddressValidation>;
```

验证地址，返回网络类别和原始十六进制地址。

**参数** str: 待校验的地址字符串。

**返回值** 有效性、解码后的网络和地址哈希，或错误说明。

#### NodeRpc.ban {#NodeRpc.ban}

```ts
ban(ip: string, seconds?: number): Promise<true>;
```

在指定时间内禁止目标地址连接。

**参数** ip: 待封禁的 IP 地址。\
seconds: 封禁秒数，默认为 86,400。

**返回值** 节点接受封禁时返回 `true`。

#### NodeRpc.unban {#NodeRpc.unban}

```ts
unban(ip: string): Promise<boolean>;
```

解除对指定地址的连接限制。

**参数** ip: 要解除封禁的 IP 地址。

**返回值** 是否已解除封禁。

#### NodeRpc.listBanned {#NodeRpc.listBanned}

```ts
listBanned(): Promise<{ ip: string; until: number; }[]>;
```

列出当前受限的地址。

**返回值** 已封禁的 IP 地址及其 Unix 秒级到期时间。

#### NodeRpc.stop {#NodeRpc.stop}

```ts
stop(): Promise<"stopping">;
```

请求节点停止运行。

**返回值** 请求获接受时返回字符串 `stopping`。

#### NodeRpc.socket {#NodeRpc.socket}

```ts
socket(opts?: SocketOptions): Promise<RpcSocket>;
```

打开用于调用 RPC 和接收订阅通知的 WebSocket。

**参数** opts: 可选的认证 WebSocket 工厂，HTTP 和 HTTPS 分别转成 WS 和 WSS。

**返回值** 已连接的 RPC 套接字。

**异常** 全局 WebSocket 不可用或连接建立前失败时抛出 `Error`，工厂错误原样抛出。

### TipEvent {#TipEvent}

`interface TipEvent`

链尖变化事件，包含区块 ID、高度和断开的区块数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex48 | 实体标识符。 |
| height | number | 新链尖的账本高度。 |
| mining_height | number | 新链尖的挖矿高度。 |
| disconnected | number | 链尖变化期间从最佳链移除的区块数。 |

### TxEvent {#TxEvent}

`interface TxEvent`

交易通知，包含交易 ID。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 96 位十六进制交易 ID。 |

### AddrEvent {#AddrEvent}

`interface AddrEvent`

地址活动通知，交易确认后包含区块高度。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| height? | number | 相关区块高度。 |

### WebSocketLike {#WebSocketLike}

`interface WebSocketLike`

RPC 客户端所需的 WebSocket 操作。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| readonly readyState | number | WebSocket 连接状态，使用标准数值。 |
| send | (data: string) => void | 通过连接发送文本帧。 |
| close | (code?: number, reason?: string) => void | 请求关闭连接。 |
| addEventListener | (type: "open" \| "message" \| "close" \| "error", fn: (ev: { data?: unknown; code?: number; reason?: string; }) => void) => void | 注册 WebSocket 生命周期或消息监听器。 |

### SocketOptions {#SocketOptions}

`interface SocketOptions`

创建已认证 WebSocket 的可选工厂配置。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| connect? | (url: string, authorization: string) => WebSocketLike | 根据 URL 和认证头创建已认证连接。浏览器的 WebSocket 构造器不能直接设置认证头，请提供支持该功能的工厂。 |

### Subscription {#Subscription}

```ts
class Subscription<T> implements AsyncIterable<T>
```

缓存订阅事件，直到订阅结束。可用 `for await` 迭代。

#### Subscription.id {#Subscription.id}

```ts
readonly id: string;
```

节点分配的订阅 ID。

#### Subscription.topic {#Subscription.topic}

```ts
readonly topic: string;
```

订阅的 RPC 主题。

#### Subscription.forEach {#Subscription.forEach}

```ts
forEach(fn: (v: T) => void | Promise<void>): Promise<void>;
```

按先后顺序对每条事件运行回调。

**参数** fn: 处理每个事件的回调，会等待其返回的 Promise。

**返回值** 迭代结束时完成的 Promise。

**异常** 处理失败时抛出回调的错误。

#### Subscription.unsubscribe {#Subscription.unsubscribe}

```ts
unsubscribe(): Promise<boolean>;
```

结束本地投递，并请求节点取消订阅。

**返回值** 节点的退订结果，订阅已结束或连接已关闭时为 `false`。

**异常** 节点拒绝请求时抛出 `RpcError`，连接和发送错误原样抛出。

### RpcSocket {#RpcSocket}

```ts
class RpcSocket
```

在同一 WebSocket 上发送节点 RPC 请求并接收订阅事件。

**异常** (除 close, connect 外的方法)\
节点拒绝请求时抛出 `RpcError`，连接和发送错误原样抛出。

#### RpcSocket.closed {#RpcSocket.closed}

```ts
readonly closed: Promise<{
  code: number;
  reason: string;
}>;
```

连接关闭后返回关闭代码和原因。

#### RpcSocket.call {#RpcSocket.call}

```ts
call<T = unknown>(method: string, params?: Params): Promise<T>;
```

通过已打开的连接发送一次 RPC 请求。

**参数** method: 节点 RPC 方法名。\
params: 位置参数或具名参数，默认为空数组。

**返回值** 转换为 `T` 类型的对应响应结果。

#### RpcSocket.subscribe {#RpcSocket.subscribe}

```ts
subscribe<T = unknown>(topic: string): Promise<Subscription<T>>;
```

订阅 `newtip`、`newtx` 或 `addr:<address>` 主题。

**参数** topic: `newtip`、`newtx` 或 `addr:<address>`。

**返回值** 可异步迭代的订阅，含收到订阅 ID 前已排队的事件。

#### RpcSocket.subscribeTips {#RpcSocket.subscribeTips}

```ts
subscribeTips(): Promise<Subscription<TipEvent>>;
```

订阅链尖更新。

**返回值** 可异步迭代的链尖事件流。

#### RpcSocket.subscribeTxs {#RpcSocket.subscribeTxs}

```ts
subscribeTxs(): Promise<Subscription<TxEvent>>;
```

订阅交易通知。

**返回值** 可异步迭代的交易事件流。

#### RpcSocket.subscribeAddress {#RpcSocket.subscribeAddress}

```ts
subscribeAddress(address: string): Promise<Subscription<AddrEvent>>;
```

订阅与指定地址有关的活动。

**参数** address: 要监听的地址。

**返回值** 可异步迭代的地址事件流。

#### RpcSocket.forget {#RpcSocket.forget}

```ts
forget(id: string): Promise<boolean>;
```

移除本地订阅并向节点请求取消。

**参数** id: 要移除的订阅 ID。

**返回值** 节点结果，套接字已关闭时为 `false`。

#### RpcSocket.close {#RpcSocket.close}

```ts
close(): Promise<void>;
```

关闭连接并结束待处理的调用和订阅。

**返回值** 连接关闭后完成的 Promise。

#### RpcSocket.connect {#RpcSocket.connect}

```ts
static connect(
  url: string,
  authorization: string,
  opts?: SocketOptions
): Promise<RpcSocket>;
```

建立连接并安装响应及事件处理器。

**参数** url: WebSocket 端点 URL。\
authorization: 传给连接工厂的完整认证头值。\
opts: 可选的连接工厂，省略时尝试将请求头传给全局 WebSocket 构造器。

**返回值** 收到打开事件后的套接字。

**异常** 全局 WebSocket 不可用、连接出错或建立前关闭时抛出 `Error`，工厂错误原样抛出。

## 区块浏览器

### ExplorerStats {#ExplorerStats}

`interface ExplorerStats`

浏览器的索引进度、链上统计和供应量。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| network | string | 服务报告的网络名。 |
| height | number \| null | 已索引的链尖账本高度，索引开始前为 `null`。 |
| tip | Hex48 \| null | 已索引的链尖区块 ID，索引开始前为 `null`。 |
| indexed_height | number \| null | 浏览器已索引的最高区块高度，索引开始前为 `null`。 |
| node_height | number \| null | 节点报告的账本高度，不可用时为 `null`。 |
| final_height | number \| null | 节点报告的最新最终确认区块的账本高度，不可用时为 `null`。 |
| mining_height | number \| null | 已索引链尖的挖矿高度，索引开始前为 `null`。 |
| supply_atoms | U64 | 流通量，十进制原子数，不含待结算奖励。 |
| supply_bomx | string | 已发行量，BOMX 十进制文本。 |
| in_contracts_atoms | U64 | 合约账户余额合计，十进制原子数。 |
| block_reward_atoms | U64 | 下个挖矿块的奖励，十进制原子数。 |
| mempool_txs | number \| null | 节点内存池中的交易数，未连接到节点时为 `null`。 |
| avg_block_secs_last_100 | number \| null | 最近最多 100 个区块的平均间隔秒数，无可用间隔时为 `null`。 |
| error? | string | 操作失败时的错误说明或详情。 |

### ExplorerBlock {#ExplorerBlock}

`interface ExplorerBlock`

已索引账本块的元数据、手续费与席位结算金额。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| height | number | 区块的账本高度。 |
| id | Hex48 | 实体标识符。 |
| slot | number | 账本时隙编号。 |
| timestamp | number | 区块时间，Unix 秒数。 |
| mining_height | number | 截至本区块最后收录的挖矿块高度。 |
| final | boolean | 节点是否已最终确认区块。 |
| txs | number | `txids` 条目数，先列挖矿块的 coinbase，再列其他交易。 |
| mined_blocks | number | 收录的挖矿块数。 |
| size | number | 编码字节数。 |
| fees_atoms | U64 | 非 coinbase 交易手续费总额，十进制原子数。 |
| order_fees_atoms | U64 | 来自 AI 服务订单结算的手续费，十进制原子数。 |
| settled_atoms | U64 | 本区块结算时支付的奖励和席位手续费，十进制原子数。 |
| burned_atoms | U64 | 本区块销毁的奖励和席位手续费，十进制原子数。 |
| [k: string] | unknown | 服务返回的其他字段。 |

### ExplorerBlockDetail {#ExplorerBlockDetail}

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

已索引账本块的元数据、区块头字段、收录的挖矿块与交易 ID。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| parent | Hex48 | 父区块 ID。 |
| leader_key | Hex48 | 签署本区块的时隙领导者的投票密钥哈希。 |
| final_epochs | number | 截至本区块已最终确认的纪元数。 |
| tx_root | Hex48 | 区块交易承诺。 |
| mined | Hex48[] | 收录的挖矿块 ID，对应 `txids` 开头的条目。 |
| txids | Hex48[] | 按区块顺序先列所收录挖矿块的 coinbase，再列其他交易。 |
| settled_txids | Hex48[] | 本区块创建的结算条目，排在 `txids` 之后。 |

### ExplorerSeat {#ExplorerSeat}

`interface ExplorerSeat`

挖矿块 coinbase 与结算条目对应的席位，包含挖矿块 ID、挖矿高度、收录高度与结算状态。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| mblock_id | Hex48 | 挖矿块 ID。 |
| mining_height | number | 挖矿块的挖矿高度。 |
| included_height | number | 收录该挖矿块的账本区块高度。 |
| coinbase | Hex48 | 挖矿块的 coinbase 交易 ID。 |
| status | "pending" \| "paid" \| "burned" | 席位结算前为 `pending`，结算后为 `paid` 或 `burned`。 |
| settled_height? | number | 结算所在区块的账本高度，结算后提供。 |
| fees_atoms? | U64 | 席位作为领导者赚取的手续费，结算后提供十进制原子数。 |

### ExplorerLock {#ExplorerLock}

`interface ExplorerLock`

付款、保证金或托管锁及对应的收款或订单字段。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| lock | "pay" \| "bond" \| "escrow" \| "timed" | 输出锁类型，可为付款、服务商保证金、AI 服务订单托管或锁定（归属）。 |
| unlock_height? | number | 锁定输出可花费的起始挖矿高度。 |
| address? | string | 付款目标或查询地址。 |
| provider? | string | 保证金或订单的服务商地址。 |
| order? | Hex48 \| null | 保证金关联的 AI 服务订单 ID，未分配时为 `null`。 |
| order_id? | Hex48 | 96 位十六进制 AI 服务订单 ID。 |

### ExplorerTx {#ExplorerTx}

`interface ExplorerTx`

已索引交易的输入、输出、锁和合约回执。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| height | number \| null | 所在区块的账本高度，未确认时为 `null`。 |
| block_id | Hex48 \| null | 所在区块 ID，未确认时为 `null`。 |
| index | number \| null | 在区块中从零开始的位置，先计入挖矿块的 coinbase，未确认时为 `null`。 |
| timestamp | number \| null | 区块时间的 Unix 秒数，未确认时为 `null`。 |
| final | boolean | 节点是否已最终确认所在区块。 |
| kind | "coinbase" \| "transfer" \| "order" \| "deploy" \| "call" \| "settlement" | 交易类型，`settlement` 表示席位结算产生的奖励或手续费条目。 |
| seat? | ExplorerSeat | coinbase 或结算条目对应的席位。 |
| entry? | "reward" \| "seat_fees" | 结算条目类型。 |
| value_atoms? | U64 | 结算条目输出总额，十进制原子数。 |
| order_action? | string | 本交易执行的 AI 服务订单操作。 |
| order_id? | Hex48 | 96 位十六进制 AI 服务订单 ID。 |
| inputs | (ExplorerLock & { txid: Hex48; index: number; value_atoms: U64 \| null; })[] | 已花费的输出引用，以及可解析出的锁和金额。 |
| inputs.txid | Hex48 | 96 位十六进制交易 ID。 |
| inputs.index | number | 交易在区块中从零开始的位置，未确认时为 `null`。 |
| inputs.value_atoms | U64 \| null | 输出金额，十进制原子数，不可用时为 `null`。 |
| outputs | (ExplorerLock & { index: number; appended: boolean; value_atoms: U64; spent_by?: Hex48 \| null; })[] | 按输出索引排列的声明输出和合约创建的输出。 |
| outputs.index | number | 交易在区块中从零开始的位置，未确认时为 `null`。 |
| outputs.appended | boolean | 合约是否在声明输出之后追加了该输出。 |
| outputs.value_atoms | U64 | 输出金额，十进制原子数，不可用时为 `null`。 |
| outputs.spent_by? | Hex48 \| null | 花费该输出的交易 ID，未花费时为 `null`。 |
| fee_atoms | U64 \| null | 交易手续费，十进制原子数，不可用时为 `null`。 |
| contract_in_atoms? | U64 | 转入合约账户的金额，十进制原子数。 |
| contract? | object | 合约部署或调用详情。 |
| contract.program_id | Hex32 | 合约程序账户 ID。 |
| contract.accounts | object[] | 有序合约账户访问列表。 |
| contract.accounts.id | Hex32 | 实体标识符。 |
| contract.accounts.writable | boolean | 合约是否可修改该账户。 |
| contract.code_bytes? | number | 已部署程序编码后的字节数。 |
| receipt? | object | 本交易对应的合约执行回执。 |
| receipt.ok | boolean | 操作是否成功。 |
| receipt.gas_used | number | 执行消耗的 gas 单位数。 |
| receipt.logs | string[] | 合约日志载荷的十六进制编码。 |
| receipt.log_programs | Hex32[] | 各条日志对应的来源程序 ID。 |
| size? | number | 编码字节数，结算条目无此字段。 |
| [k: string] | unknown | 服务返回的其他字段。 |

### ExplorerAccount {#ExplorerAccount}

`interface ExplorerAccount`

从节点读取的最新合约账户状态。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | Hex32 | 实体标识符。 |
| network | string | 服务报告的网络名。 |
| source | "node" | 账户状态来源，始终为节点。 |
| indexed_height | number \| null | 浏览器已索引的最高区块高度，索引开始前为 `null`。 |
| node_height | number | 读取账户状态时的节点链尖高度。 |
| state | "latest" \| "absent" | 节点保有账户时为 `latest`，仅保留索引历史时为 `absent` 并省略状态字段。 |
| owner? | Hex32 | 所属合约程序 ID 或协议归属标记，仅 `latest` 时提供。 |
| owner_kind? | "loader" \| "unowned" \| "program" | 所有者为加载器、无所有者或合约程序，仅 `latest` 时提供。 |
| executable? | boolean | 是否含可执行合约代码，仅 `latest` 时提供。 |
| balance_atoms? | U64 | 余额，十进制原子数，仅 `latest` 时提供。 |
| balance_bomx? | string | 余额，BOMX 十进制文本，仅 `latest` 时提供。 |
| data_len? | number | 账户数据总字节数，仅 `latest` 时提供。 |
| data_hex? | string | 账户数据前 256 字节的十六进制编码，仅 `latest` 时提供。 |
| data_truncated? | boolean | `data_hex` 是否省略部分数据，仅 `latest` 时提供。 |
| value_hash? | Hex48 | 完整账户值的承诺，仅 `latest` 时提供。 |
| txs | object[] | 引用该账户的已索引交易分页，最新在前。 |
| txs.txid | Hex48 | 交易 ID。 |
| txs.height | number | 交易所在区块高度。 |
| txs.ok | boolean | 交易是否成功。 |
| txs.writable | boolean | 调用中该账户是否可写。 |
| txs.program | boolean | 该账户是否为被调用的程序。 |
| txs.deploy | boolean | 该账户是否由本交易部署。 |

### ExplorerAddress {#ExplorerAddress}

`interface ExplorerAddress`

地址余额、累计挖矿收入与分页交易记录。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| address | string | 付款目标或查询地址。 |
| balance_atoms | U64 | 未花费付款余额，十进制原子数。 |
| pending_atoms | U64 | 已收录但席位尚未结算的挖矿块奖励，十进制原子数。 |
| bonded_atoms | U64 | 锁定的服务商保证金，十进制原子数。 |
| mined_atoms | U64 | 已结算奖励和席位手续费总额，十进制原子数。 |
| mined_bomx | string | 已结算奖励和席位手续费总额，BOMX 十进制文本。 |
| mined_blocks | number | coinbase 向该地址付款的已支付席位数。 |
| tx_count | number | 该地址已索引的交易总数。 |
| txs | object[] | 结果中的交易。 |
| txs.txid | Hex48 | 96 位十六进制交易 ID。 |
| txs.height | number | 相关区块高度。 |
| txs.delta_atoms | string | 余额变化，有符号十进制原子数。 |
| txs.[k: string] | unknown | 服务返回的其他字段。 |
| [k: string] | unknown | 服务返回的其他字段。 |

### ExplorerOrder {#ExplorerOrder}

`interface ExplorerOrder`

订单参与方、金额、截止高度和事件历史。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| order_id | Hex48 | 96 位十六进制 AI 服务订单 ID。 |
| status | "open" \| "closing" \| "pending_delivery" \| "disputed" \| "closed" | 当前交易或 AI 服务订单状态。 |
| customer | string | AI 服务订单的客户地址。 |
| provider | string | 保证金或订单的服务商地址。 |
| budget_atoms | U64 | AI 服务订单预算，十进制原子数。 |
| settled_atoms | U64 | 累计结算金额，以原子为单位的十进制字符串。 |
| seq | number \| string | 最新回执或预授权序号。 |
| penalty_atoms | U64 | 服务商应付罚金，十进制原子数。 |
| deadlines | Record\<string, number> | 以区块计的质疑、验收和仲裁期限，以及当前有效的截止区块高度。 |
| events | object[] | 返回历史中的已索引订单状态变更。 |
| events.height | number | 相关区块高度。 |
| events.txid | Hex48 | 96 位十六进制交易 ID。 |
| events.action | string | AI 服务订单操作名。 |
| events.settled_atoms | U64 | 累计结算金额，以原子为单位的十进制字符串。 |
| [k: string] | unknown | 服务返回的其他字段。 |

### SupplyRange {#SupplyRange}

`interface SupplyRange`

每个区块奖励相同的一段高度区间。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| height_from | number | 奖励区间起始挖矿高度，含该高度。 |
| height_to | number \| null | 奖励区间结束挖矿高度，含该高度。 |
| reward_atoms | U64 | 区块奖励，十进制原子数。 |

### SearchHit {#SearchHit}

`interface SearchHit`

匹配的区块、交易、地址或 AI 服务订单。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| kind | "block" \| "tx" \| "address" \| "order" | 连接或实体类别。 |
| key | string | 查询匹配结果所用的标识符或地址。 |

### Page {#Page}

`interface Page`

区块与地址查询的分页参数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| before? | number | 查询更早结果的区块高度游标，不含该高度。 |
| limit? | number | 请求的最大结果数。 |

### Explorer {#Explorer}

```ts
class Explorer
```

读取区块浏览器 HTTP API 的客户端。

**示例**

```ts
import { Explorer } from "@bombyx/sdk";
const explorer = new Explorer({ url: "http://127.0.0.1:8094" });
const stats = await explorer.stats();
const latest = await explorer.block(stats.height);
console.log(latest?.id);
```

**异常** (get, stats, blocks, mempool, supply)\
HTTP 响应不成功或 JSON 无效时抛出 `HttpError`，传输错误原样抛出。

**异常** (除 get, stats, blocks, mempool, supply 外的方法)\
除 404 外的失败响应或无效 JSON 会抛出 `HttpError`，传输错误原样抛出。

#### Explorer.constructor {#Explorer.constructor}

```ts
constructor(o: { url: string; fetch?: Fetch; });
```

创建浏览器客户端，实例化时不会发起请求。

**参数** o: 浏览器基础 URL 和可选的 fetch 兼容传输函数，默认为全局 fetch。

#### Explorer.get {#Explorer.get}

```ts
get<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T>;
```

请求指定浏览器 API 路径并读取 JSON 响应。

**参数** path: 追加到基础 URL 的路径，以斜杠开头。\
query: 查询参数，跳过 `undefined`，其余值进行 URL 编码。

**返回值** 解析后直接转换为 `T` 的响应体，不校验结构。

#### Explorer.stats {#Explorer.stats}

```ts
stats(): Promise<ExplorerStats>;
```

查询索引进度、区块高度和供应量等统计信息。

**返回值** 链状态、索引进度和供应量。

#### Explorer.blocks {#Explorer.blocks}

```ts
blocks(p?: Page): Promise<ExplorerBlock[]>;
```

分页列出已索引区块，`before` 不包含指定高度。

**参数** p: 可选的起始高度（不含）和结果上限。

**返回值** 当前页的区块摘要。

#### Explorer.block {#Explorer.block}

```ts
block(heightOrId: number | Hex48): Promise<ExplorerBlockDetail | null>;
```

按高度或 ID 读取已索引区块的详细信息。

**参数** heightOrId: 区块高度或 96 位十六进制区块 ID。

**返回值** 区块详情，HTTP 404 时为 `null`。

#### Explorer.tx {#Explorer.tx}

```ts
tx(txid: Hex48): Promise<ExplorerTx | null>;
```

按 96 位十六进制交易 ID 读取交易详情。

**参数** txid: 96 位十六进制交易 ID。

**返回值** 交易详情，HTTP 404 时为 `null`。

#### Explorer.account {#Explorer.account}

```ts
account(id: Hex32): Promise<ExplorerAccount | null>;
```

按 64 位十六进制 ID 查询合约账户。

**参数** id: 64 位十六进制账户 ID。

**返回值** 账户详情，HTTP 404 时为 `null`。

#### Explorer.address {#Explorer.address}

```ts
address(addr: string, p?: Page): Promise<ExplorerAddress | null>;
```

查询地址余额和分页交易记录。

**参数** addr: 查询地址。\
p: 可选的起始高度（不含）和交易数上限。

**返回值** 地址详情，HTTP 404 时为 `null`。

#### Explorer.order {#Explorer.order}

```ts
order(id: Hex48): Promise<ExplorerOrder | null>;
```

查询指定订单的条款、状态和事件记录。

**参数** id: 96 位十六进制 AI 服务订单 ID。

**返回值** 订单详情，HTTP 404 时为 `null`。

#### Explorer.mempool {#Explorer.mempool}

```ts
mempool(
  limit?: number
): Promise<{
  txid: Hex48;
  size: number;
  fee_atoms?: U64 | null;
}[]>;
```

按可选数量上限读取待确认交易。

**参数** limit: 可选的结果数上限。

**返回值** 交易 ID、字节数及可用的手续费，手续费为十进制原子数字符串。

#### Explorer.supply {#Explorer.supply}

```ts
supply(range?: { from?: number; to?: number; }): Promise<SupplyRange[]>;
```

查询指定高度区间的区块奖励计划。

**参数** range: 可选的起止挖矿高度。

**返回值** 各区间及其区块奖励，奖励为十进制原子数字符串。

#### Explorer.search {#Explorer.search}

```ts
search(q: string): Promise<SearchHit | null>;
```

按区块高度、ID 或地址查找对应记录。

**参数** q: 待解析的区块高度、ID 或地址。

**返回值** 匹配的实体和查询键，HTTP 404 时为 `null`。

## 钱包

### WalletStatus {#WalletStatus}

`interface WalletStatus`

钱包网络、锁定状态、地址索引及节点连接状态。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| network | string | 钱包报告的网络名。 |
| locked | boolean | 钱包是否已锁定。 |
| watch_only | boolean | 钱包是否只能观察地址而不能签名。 |
| idle_lock_secs | number \| null | 空闲自动锁定秒数，禁用时为 `null`。 |
| node_height | number \| null | 最近报告的节点区块高度，不可用时为 `null`。 |
| node_reachable | boolean | 钱包能否连接节点。 |
| next_index | number | 下一个钱包地址派生索引。 |
| explorer | boolean | 是否已配置区块浏览器访问。 |

### WalletBalance {#WalletBalance}

`interface WalletBalance`

总余额和各地址的可用余额。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| total | AmountJson | 钱包总余额。 |
| next_index | number | 下一个钱包地址派生索引。 |
| addresses | object[] | 各地址余额和币数量。 |
| addresses.index | number | 钱包地址派生索引。 |
| addresses.address | string | 钱包地址文本。 |
| addresses.atoms | U64 | 金额，十进制原子数字符串。 |
| addresses.bomx | string | BOMX 金额文本，1 BOMX 等于 100,000,000 原子。 |
| addresses.coins | number | 该地址关联的币数量。 |

### WalletHistory {#WalletHistory}

`interface WalletHistory`

钱包交易历史及其来源、是否截断等信息。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| available | boolean | 交易历史是否可用。 |
| source? | "node" | 所返回历史的来源。 |
| truncated | boolean | 所返回历史是否被截断。 |
| txs | object[] | 钱包交易条目。 |
| txs.txid | Hex48 | 96 位小写十六进制交易 ID。 |
| txs.height | number \| null | 确认区块高度，未确认时为 `null`。 |
| txs.delta_atoms | string | 余额变化，有符号十进制原子数。 |
| txs.delta_bomx | string | 带符号的 BOMX 余额变化文本。 |

### SendPrepared {#SendPrepared}

```ts
type SendPrepared = PreparedBase & {
  to: string;
  amount: AmountJson;
};
```

钱包准备的付款交易及付款金额、手续费和找零。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 用于确认交易的钱包预备 ID。 |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| tx_hex | string | 已签名交易的十六进制编码。 |
| spent_hex | string[] | 按待签名输入顺序排列的已花费输出十六进制编码。 |
| fee | AmountJson | 交易手续费，同时给出原子数和 BOMX 金额。 |
| change | AmountJson | 退回钱包的找零，同时给出原子数和 BOMX 金额。 |
| change_address | string | 找零接收地址。 |
| inputs | number | 出资输入数。 |
| inputs_total | AmountJson | 出资输入总额，同时给出原子数和 BOMX 金额。 |
| size | number | 已签名交易的字节数。 |
| expires_in_secs | number | 确认交易的剩余秒数。 |
| to | string | 收款地址。 |
| amount | AmountJson | 付款金额，同时给出十进制原子数和 BOMX 文本。 |

### CallPrepared {#CallPrepared}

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
  gas_limit: number;
  gas_price: number;
  simulation: Json;
};
```

钱包准备的合约调用及模拟结果。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 用于确认交易的钱包预备 ID。 |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| tx_hex | string | 已签名交易的十六进制编码。 |
| spent_hex | string[] | 按待签名输入顺序排列的已花费输出十六进制编码。 |
| fee | AmountJson | 交易手续费，同时给出原子数和 BOMX 金额。 |
| change | AmountJson | 退回钱包的找零，同时给出原子数和 BOMX 金额。 |
| change_address | string | 找零接收地址。 |
| inputs | number | 出资输入数。 |
| inputs_total | AmountJson | 出资输入总额，同时给出原子数和 BOMX 金额。 |
| size | number | 已签名交易的字节数。 |
| expires_in_secs | number | 确认交易的剩余秒数。 |
| kind | "call" | 操作或授权类型。 |
| locked | AmountJson | 本次操作锁定的金额，同时给出十进制原子数和 BOMX 文本。 |
| refund_address | string \| null | 退款地址，无则为 `null`。 |
| signers | string[] | 钱包报告的签名地址。 |
| from_index | number \| null | 选定的出资地址索引，未指定固定地址时为 `null`。 |
| program | Hex32 | 64 位小写十六进制合约程序 ID。 |
| accounts | object[] | 有序合约账户引用。 |
| accounts.id | Hex32 | 64 位小写十六进制合约账户 ID。 |
| accounts.writable | boolean | 本次调用是否可修改该账户。 |
| data_hex | string | 十六进制指令数据。 |
| deposit | object \| null | 存入合约账户的可选转账，无则为 `null`。 |
| deposit.account | number | 调用账户列表中从零开始的索引。 |
| deposit.amount | AmountJson | 存入金额，同时给出十进制原子数和 BOMX 文本。 |
| gas_limit | number | 执行允许消耗的最大 gas 单位数。 |
| gas_price | number | 每单位 gas 的原子价格。 |
| simulation | Json | 钱包报告的模拟结果。 |

### DeployPrepared {#DeployPrepared}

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

钱包准备的部署交易及代码和部署成本。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 用于确认交易的钱包预备 ID。 |
| txid | Hex48 | 96 位十六进制交易 ID。 |
| tx_hex | string | 已签名交易的十六进制编码。 |
| spent_hex | string[] | 按待签名输入顺序排列的已花费输出十六进制编码。 |
| fee | AmountJson | 交易手续费，同时给出原子数和 BOMX 金额。 |
| change | AmountJson | 退回钱包的找零，同时给出原子数和 BOMX 金额。 |
| change_address | string | 找零接收地址。 |
| inputs | number | 出资输入数。 |
| inputs_total | AmountJson | 出资输入总额，同时给出原子数和 BOMX 金额。 |
| size | number | 已签名交易的字节数。 |
| expires_in_secs | number | 确认交易的剩余秒数。 |
| kind | "deploy" | 操作或授权类型。 |
| locked | AmountJson | 本次操作锁定的金额，同时给出十进制原子数和 BOMX 文本。 |
| refund_address | string \| null | 退款地址，无则为 `null`。 |
| signers | string[] | 钱包报告的签名地址。 |
| from_index | number \| null | 选定的出资地址索引，未指定固定地址时为 `null`。 |
| program_id | Hex32 | 派生出的 64 位小写十六进制程序 ID。 |
| code_bytes | number | Wasm 代码字节数。 |

### AuthorizeRequest {#AuthorizeRequest}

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

订单授权的类型、序号和金额等请求字段。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| kind | "receipt" \| "batch" \| "close" \| "start" \| "dispute" | 操作或授权类型。 |
| seq | number | AI 服务订单序号。 |
| cumulative | bigint | 累计授权原子数。 |
| price | bigint | 本微批次的授权价格，单位为原子。 |
| deliver_by | number | 最晚交付区块高度。 |
| input | Hex48 | 96 位小写十六进制输入承诺。 |
| role | "customer" \| "provider" | 签名人的客户或服务商身份。 |

### AuthPreview {#AuthPreview}

`interface AuthPreview`

签署前供用户核对的授权预览。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| order | Hex48 | AI 服务订单 ID。 |
| kind | AuthKind | 操作或授权类型。 |
| role | "customer" \| "provider" | 签名人的客户或服务商身份。 |
| signer | Hex32 | 64 位小写十六进制签名地址。 |
| counterparty | Hex32 | 64 位小写十六进制对方地址。 |
| seq | number \| null | AI 服务订单序号，未使用时为 `null`。 |
| cumulative | U64 \| null | 累计授权原子数，未使用时为 `null`。 |
| delta | U64 \| null | 相对上次结算或授权增加的原子数。 |
| price | U64 \| null | 预授权价格，十进制原子数，未使用时为 `null`。 |
| deliver_by | number \| null | 最晚交付区块高度，未使用时为 `null`。 |
| input | Hex48 \| null | 96 位小写十六进制输入承诺，未使用时为 `null`。 |
| budget | U64 | AI 服务订单预算，十进制原子数。 |
| settled | U64 | 已结算金额，十进制原子数。 |

### Pairing {#Pairing}

`interface Pairing`

钱包与网关的配对关系、额度和有效期。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 配对 ID。 |
| address | string | 钱包地址文本。 |
| index | number | 钱包地址派生索引。 |
| gateway | string | 配对关联的网关。 |
| cap | U64 | 配对支出上限，十进制原子数。 |
| spent | U64 | 已使用的配对额度，十进制原子数。 |
| expires_in_secs | number | 剩余有效秒数。 |
| orders | number | 配对关联的 AI 服务订单数。 |

### PendingBridgeRequest {#PendingBridgeRequest}

`interface PendingBridgeRequest`

等待用户同意或拒绝的桥接请求。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 待处理请求 ID。 |
| pairing | Pairing | 发起请求的配对。 |
| request | Json | 待批准的客户应用请求。 |
| cost | U64 | 请求费用，十进制原子数。 |
| allowance_left | U64 | 配对剩余额度，十进制原子数。 |
| age_secs | number | 请求已等待的秒数。 |

### FlowOptions {#FlowOptions}

`interface FlowOptions<S>`

预备交易的核验和确认选项。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| maxFee? | bigint | 可接受的最高手续费，单位为原子。 |
| review? | (summary: S) => boolean \| Promise\<boolean> | 校验通过后、确认前调用。返回 `false` 拒绝确认，抛出错误或拒绝 Promise 时错误向上传递。 |

### TxResult {#TxResult}

`interface TxResult<P>`

确认后的交易 ID、核验结果和钱包准备数据。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| txid | Hex48 | 96 位小写十六进制交易 ID。 |
| checked | Checked | 独立核验的交易和金额。 |
| prepared | P | 留供检查的钱包预备结果。 |

### AuthorizeResult {#AuthorizeResult}

`interface AuthorizeResult`

已签署的订单授权、钱包预览和待独立验签的消息摘要。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| file | AuthFile | 已解析的授权文件。 |
| text | string | 授权文件原文。 |
| preview | AuthPreview | 已与请求核对的钱包预览。 |
| message | Uint8Array | 已签消息的摘要，供单独验证 ML-DSA 签名。 |

### WalletOptions {#WalletOptions}

`interface WalletOptions`

钱包 API 连接参数。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| url | string | 钱包 API 基础 URL，例如 `http://127.0.0.1:8091`。 |
| token | string | 钱包启动 URL 片段中的会话令牌。 |
| fetch? | Fetch | 可选的 fetch 实现，默认为全局 fetch。 |

### Wallet {#Wallet}

```ts
class Wallet
```

连接本地钱包服务，准备、核对和确认交易及订单授权。

**示例**

```ts
import { Wallet } from "@bombyx/sdk";
const wallet = Wallet.fromUrl("http://127.0.0.1:8091/#token=YOUR_SESSION_TOKEN");
const balance = await wallet.balance();
console.log(balance.total.bomx);
```

**异常** (除 network, send, authorizePrepare, authorize, callContract, deploy, pair, fromUrl 外的方法)\
钱包 API 响应非 2xx 或 JSON 无效时抛出 `HttpError`，请求失败时抛出 fetch 错误。

**异常** (send, callContract, deploy)\
数值无效、交易或摘要字段不符、手续费超限或审核拒绝时抛出 `BombyxError`。回调错误原样抛出，钱包请求失败时抛出 `HttpError` 或 fetch 错误。

#### Wallet.constructor {#Wallet.constructor}

```ts
constructor(o: WalletOptions);
```

通过地址和会话令牌创建钱包客户端。

**参数** o: 钱包 API URL、会话令牌及可选的 fetch 实现。

#### Wallet.status {#Wallet.status}

```ts
status(): Promise<WalletStatus>;
```

读取钱包锁定状态、网络和节点连接情况。

**返回值** 钱包报告的状态。

#### Wallet.unlock {#Wallet.unlock}

```ts
unlock(password: string): Promise<{ locked: false; }>;
```

用口令解锁钱包。

**参数** password: 钱包密码。

**返回值** 钱包 API 报告的解锁状态。

#### Wallet.lock {#Wallet.lock}

```ts
lock(): Promise<{ locked: true; }>;
```

锁定钱包。

**返回值** 钱包 API 报告的锁定状态。

#### Wallet.balance {#Wallet.balance}

```ts
balance(): Promise<WalletBalance>;
```

查询总余额和各地址余额。

**返回值** 余额，同时给出十进制原子数和 BOMX 文本。

#### Wallet.addresses {#Wallet.addresses}

```ts
addresses(): Promise<{ addresses: { index: number; address: string; }[]; }>;
```

按索引列出钱包地址。

**返回值** 地址及其钱包派生索引。

#### Wallet.newAddress {#Wallet.newAddress}

```ts
newAddress(): Promise<{ index: number; address: string; }>;
```

分配下一个收款地址并返回索引。

**返回值** 新地址及其派生索引。

#### Wallet.history {#Wallet.history}

```ts
history(): Promise<WalletHistory>;
```

查询钱包交易历史，检查响应中的来源和截断标志。

**返回值** 历史条目、可用性和截断状态。

#### Wallet.network {#Wallet.network}

```ts
network(): Promise<{ name: string; network: Network; }>;
```

查询钱包所属网络。

**返回值** 网络名和对应的网络配置。

**异常** 不支持所报网络名时抛出 `BombyxError`，请求失败时抛出 `HttpError` 或 fetch 错误。

#### Wallet.sendPrepare {#Wallet.sendPrepare}

```ts
sendPrepare(
  body: {
    to: string;
    amount: string;
    fee_atoms?: U64;
  }
): Promise<SendPrepared>;
```

准备付款交易，等待核对和确认。

**参数** body: 收款方 `to`、BOMX 文本 `amount` 和可选的十进制原子数 `fee_atoms`。如需核验后确认，请用 `send`。

**返回值** 已签名的预备交易和付款摘要。

#### Wallet.sendConfirm {#Wallet.sendConfirm}

```ts
sendConfirm(id: string): Promise<{ txid: Hex48; }>;
```

使用准备阶段返回的 ID 确认并提交付款。

**参数** id: 对应准备方法返回的预备 ID。

**返回值** 钱包 API 报告的交易 ID。

#### Wallet.send {#Wallet.send}

```ts
send(
  intent: {
    to: string;
    amount: bigint;
    fee?: bigint;
  },
  opts?: FlowOptions<SendPrepared>
): Promise<TxResult<SendPrepared>>;
```

准备付款，在本地核对收款人、金额、手续费等信息，确认后提交。

**参数** intent: 收款方 `to` 为网络地址或十六进制地址，`amount` 为正原子数，可选的 `fee` 为确切手续费原子数。\
opts: 可选的手续费原子数上限和审核回调，回调返回 `false` 时拒绝确认。

**返回值** 确认的交易 ID、已核验金额和预备付款。

#### Wallet.orders {#Wallet.orders}

```ts
orders(): Promise<{ height: number; orders: Json[]; }>;
```

列出钱包参与的订单及其角色。

**返回值** 当前区块高度和订单记录。

#### Wallet.authorizePrepare {#Wallet.authorizePrepare}

```ts
authorizePrepare(
  order: Hex48,
  r: AuthorizeRequest
): Promise<{
  id: string;
  preview: AuthPreview;
  expires_in_secs: number;
}>;
```

生成订单授权预览，供签署前核对。

**参数** order: 96 位小写十六进制 AI 服务订单 ID。\
r: 授权类型和字段，`bigint` 金额序列化为十进制原子数。

**返回值** 预备 ID、授权预览和剩余有效秒数。

**异常** 序号或交付高度不是非负安全整数时抛出 `BombyxError`，请求失败时抛出 `HttpError` 或 fetch 错误。

#### Wallet.authorizeConfirm {#Wallet.authorizeConfirm}

```ts
authorizeConfirm(
  order: Hex48,
  id: string
): Promise<{
  auth: string;
  preview: AuthPreview;
}>;
```

使用准备阶段返回的 ID 确认授权并获取签名文本。

**参数** order: AI 服务订单 ID。\
id: 授权预备 ID。

**返回值** 授权文件文本和钱包确认预览。

#### Wallet.authorize {#Wallet.authorize}

```ts
authorize(
  order: Hex48,
  r: AuthorizeRequest,
  opts?: Omit<FlowOptions<AuthPreview>, "maxFee">
): Promise<AuthorizeResult>;
```

核对授权请求和钱包预览，确认后检查返回的授权文件。签名有效性需独立验证。

**参数** order: 96 位小写十六进制 AI 服务订单 ID。\
r: 回执、预授权、关闭、发起关闭或争议的请求字段，金额以原子计。\
opts: 可选审核回调，返回 `false` 时拒绝确认。

**返回值** 已解析的授权、文件原文、已核验的预览和消息摘要。

**异常** 值或授权文件格式错误、预览或签名人不符、审核拒绝时抛出 `BombyxError`。回调错误原样抛出，钱包请求失败时抛出 `HttpError` 或 fetch 错误。

#### Wallet.callPrepare {#Wallet.callPrepare}

```ts
callPrepare(body: { [k: string]: Json; }): Promise<CallPrepared>;
```

准备合约调用并返回模拟和交易信息。

**参数** body: 钱包调用字段包含程序、有序账户、`data_hex`、可选存款、`gas_limit`、`gas_price`、`fee_atoms` 和 `from_index`。存款和手续费为十进制原子数。

**返回值** 预备交易、模拟结果和调用摘要。

#### Wallet.callConfirm {#Wallet.callConfirm}

```ts
callConfirm(id: string): Promise<{ txid: Hex48; }>;
```

使用调用准备返回的 ID 确认提交。

**参数** id: 对应准备方法返回的预备 ID。

**返回值** 钱包 API 报告的交易 ID。

#### Wallet.deployPrepare {#Wallet.deployPrepare}

```ts
deployPrepare(
  body: {
    code_hex: string;
    fee_atoms?: U64;
    from_index?: number;
  }
): Promise<DeployPrepared>;
```

根据 Wasm 代码准备合约部署。

**参数** body: Wasm 代码 `code_hex`、可选的十进制手续费原子数 `fee_atoms` 及指定出资地址的可选 `from_index`。

**返回值** 预备交易和部署摘要。

#### Wallet.deployConfirm {#Wallet.deployConfirm}

```ts
deployConfirm(id: string): Promise<{ txid: Hex48; }>;
```

使用部署准备返回的 ID 确认提交。

**参数** id: 对应准备方法返回的预备 ID。

**返回值** 钱包 API 报告的交易 ID。

#### Wallet.callContract {#Wallet.callContract}

```ts
callContract(
  intent: Omit<CallIntent, "maxFee"> & {
    fee?: bigint;
    fromIndex?: number;
  },
  opts?: FlowOptions<CallPrepared>
): Promise<TxResult<CallPrepared>>;
```

准备并核对合约调用后提交。可指定出资地址索引和 gas 、手续费上限。

**参数** intent: 程序、有序账户、十六进制指令及可选存款、 gas 配置、确切手续费和 `fromIndex`。金额以原子计，`gas_price` 为每单位 gas 的原子数，`fromIndex` 将出资和找零限制在指定钱包地址。\
opts: 可选的手续费原子数上限和审核回调，回调返回 `false` 时拒绝确认。

**返回值** 确认的交易 ID、已核验金额和预备调用。

#### Wallet.deploy {#Wallet.deploy}

```ts
deploy(
  codeHex: string,
  opts?: FlowOptions<DeployPrepared> & {
    fee?: bigint;
    fromIndex?: number;
  }
): Promise<TxResult<DeployPrepared>>;
```

核对程序字节、部署成本和手续费后确认部署。

**参数** codeHex: 十六进制 Wasm 程序字节，会转为小写。\
opts: 可选的确切手续费和上限（均以原子计）、审核回调及限制出资与找零地址的 `fromIndex`。

**返回值** 确认的交易 ID、已核验金额和预备部署。

#### Wallet.pair {#Wallet.pair}

```ts
pair(
  o: {
    gateway: string;
    index: number;
    cap: bigint;
    ttl_secs?: number;
  }
): Promise<{
  token: string;
  pairing: Pairing;
}>;
```

为指定钱包地址创建有额度和有效期限制的网关配对。

**参数** o: 网关 URL、钱包地址索引、原子额度上限及可选的有效秒数 `ttl_secs`。

**返回值** 应用令牌和配对记录。

**异常** 额度超出 64 位无符号整数范围时抛出 `BombyxError`，请求失败时抛出 `HttpError` 或 fetch 错误。

#### Wallet.pairings {#Wallet.pairings}

```ts
pairings(): Promise<{ pairings: Pairing[]; }>;
```

列出有效配对、已用额度和剩余时间。

**返回值** 含额度和有效期的配对记录。

#### Wallet.unpair {#Wallet.unpair}

```ts
unpair(id: string): Promise<{ unpaired: string; }>;
```

撤销配对及其待确认请求。

**参数** id: 待撤销的配对 ID。

**返回值** 已撤销的配对 ID。

#### Wallet.pending {#Wallet.pending}

```ts
pending(): Promise<{ pending: PendingBridgeRequest[]; }>;
```

查询等待确认的请求、费用和剩余时间。

**返回值** 待处理请求及其费用和剩余额度。

#### Wallet.approve {#Wallet.approve}

```ts
approve(
  id: string,
  approve: boolean
): Promise<{
  id: string;
  result: "approved" | "rejected" | "failed";
  error?: string;
}>;
```

按请求 ID 批准或拒绝一项请求。

**参数** id: 待处理请求 ID。\
approve: `true` 批准请求，`false` 拒绝请求。

**返回值** 请求 ID 和处理结果，失败时可能包含错误信息。

#### Wallet.fromUrl {#Wallet.fromUrl}

```ts
static fromUrl(url: string, fetch?: Fetch): Wallet;
```

解析 `wallet serve` 输出的本地链接，从片段中读取令牌并创建客户端。

**参数** url: 含 `#token=` 片段的启动 URL，仅用其源作为 API 基础地址。\
fetch: 可选的 fetch 实现，默认为全局 fetch。

**返回值** 已配置的钱包客户端。

**异常** URL 无效时抛出 `TypeError`，缺失令牌时抛出 `BombyxError`。

## AI 批处理客户端

### FileObject {#FileObject}

`interface FileObject`

上传或生成的文件及其用途、大小和标识。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 文件 ID。 |
| object | "file" | 兼容 OpenAI 的对象类型标识。 |
| bytes | number | 文件字节数。 |
| created_at | number | 创建时间，Unix 秒数。 |
| filename | string | 服务报告的文件名。 |
| purpose | string | 文件用途，例如 `batch`。 |
| status? | string | 当前生命周期状态。 |
| [k: string] | unknown | 服务返回的额外文件属性。 |

### ModelObject {#ModelObject}

`interface ModelObject`

服务支持的模型记录。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 模型 ID。 |
| object | "model" | 兼容 OpenAI 的对象类型标识。 |
| created | number | 创建时间，Unix 秒数。 |
| owned_by | string | 服务报告的模型所有者。 |
| bombyx | Json | BOMX 特有的模型和服务元数据。 |

### Quote {#Quote}

`interface Quote`

批次报价，包含行数、微批次数和最高费用。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| object | "quote" | 兼容 OpenAI 的对象类型标识。 |
| model | string | AI 模型 ID。 |
| manifest | string | 模型清单 ID。 |
| lines | number | JSONL 请求行数。 |
| micro_batches | number | 报价中的微批次数。 |
| input_tokens | number | 输入 token 数。 |
| max_output_tokens | number | 请求的最大输出 token 数。 |
| max_price | U64 | 最高价格，十进制原子数。 |
| unit | "atom" | 金额单位，`atom` 表示 BOMX 的最小单位。 |

### BatchStatus {#BatchStatus}

```ts
type BatchStatus = "validating" | "in_progress" | "finalizing" | "completed" | "failed" | "expired" | "cancelling" | "cancelled";
```

批处理任务的状态。

### Batch {#Batch}

`interface Batch`

批处理记录及关联文件、请求数量和订单信息。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| id | string | 批次 ID。 |
| object | "batch" | 兼容 OpenAI 的对象类型标识。 |
| endpoint | string | 批量请求使用的 API 端点。 |
| errors | object \| null | 批次级错误，无则为 `null`。 |
| errors.data | object[] | 批次关联的服务错误。 |
| errors.data.code | string | 服务错误码。 |
| errors.data.message? | string | 服务错误说明。 |
| input_file_id | string | 已上传的输入 JSONL 文件 ID。 |
| completion_window | string | 要求的批次完成时限。 |
| status | BatchStatus | 当前生命周期状态。 |
| output_file_id | string \| null | 输出 JSONL 文件 ID，不可用时为 `null`。 |
| error_file_id | string \| null | 错误 JSONL 文件 ID，不可用时为 `null`。 |
| created_at | number | 创建时间，Unix 秒数。 |
| in_progress_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| expires_at | number | 批次到期的 Unix 秒数。 |
| finalizing_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| completed_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| failed_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| expired_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| cancelling_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| cancelled_at | number \| null | 进入该状态的 Unix 秒数，尚未进入时为 `null`。 |
| request_counts | object | 请求总数、已完成数和失败数。 |
| request_counts.total | number | 请求总数。 |
| request_counts.completed | number | 已完成请求数。 |
| request_counts.failed | number | 失败请求数。 |
| metadata | object \| null | 服务返回的调用方元数据。 |
| metadata.[k: string] | Json | 以调用方自定义元数据名为键的值。 |
| bombyx | object | AI 服务订单进度、定价与计量详情。 |
| bombyx.phase | string | AI 服务订单处理阶段。 |
| bombyx.order | string \| null | AI 服务订单 ID，分配前为 `null`。 |
| bombyx.model | string | AI 模型 ID。 |
| bombyx.manifest | string | 模型清单 ID。 |
| bombyx.max_price | U64 | 最高价格，十进制原子数。 |
| bombyx.quote | U64 | 报价金额，十进制原子数。 |
| bombyx.metered | U64 | 实测用量费用，十进制原子数。 |
| bombyx.micro_batches | object[] | 各微批次的行范围、序号和金额。 |
| bombyx.micro_batches.lines | [ number, number ] | 输入行范围，包含起始行，不含结束行。 |
| bombyx.micro_batches.seq | number \| null | AI 服务订单序号，授权前为 `null`。 |
| bombyx.micro_batches.quote | U64 | 报价金额，十进制原子数。 |
| bombyx.micro_batches.metered | U64 \| null | 实测费用，十进制原子数，计量前为 `null`。 |
| bombyx.last_error | string \| null | 最近的服务错误信息，无则为 `null`。 |

### BatchReview {#BatchReview}

`interface BatchReview`

等待客户核对的微批次预览。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| object | "batch.review" | 兼容 OpenAI 的对象类型标识。 |
| batch_id | string | 批次 ID。 |
| order | string | AI 服务订单 ID。 |
| seq | number | AI 服务订单序号。 |
| micro_batch | number | 待验收微批次的索引。 |
| lines | object | 待验收微批次的输入行范围。 |
| lines.start | number | 待验收输入范围的首行。 |
| lines.end | number | 待验收输入范围的结束行，不含该行。 |
| request_counts | object | 请求总数、已完成数和失败数。 |
| request_counts.total | number | 请求总数。 |
| request_counts.completed | number | 已完成请求数。 |
| request_counts.failed | number | 失败请求数。 |
| input_tokens | number | 输入 token 数。 |
| output_tokens | number | 输出 token 数。 |
| metered | U64 | 实测用量费用，十进制原子数。 |
| authorized_price | U64 | 该微批次的预授权价格，十进制原子数。 |
| receipt_cumulative | U64 | 回执待签署的累计金额，十进制原子数。 |
| deliver_by | number | 最晚交付区块高度。 |
| unit | "atom" | 金额单位，`atom` 表示 BOMX 的最小单位。 |

### BillingOpenOrder {#BillingOpenOrder}

`interface BillingOpenOrder`

账单中的活跃订单和资金使用情况。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| order | string | AI 服务订单 ID。 |
| open | true | AI 服务订单是否仍开放。 |
| retired | boolean | 服务是否已停止向该订单分配新任务。 |
| budget | U64 | AI 服务订单预算，十进制原子数。 |
| settled | U64 | 已结算金额，十进制原子数。 |
| authorized_unsettled | U64 | 已授权且仍可结算的金额，十进制原子数。 |
| refundable | U64 | 未承诺用于结算的预算，十进制原子数。 |
| disputing | boolean | 订单是否处于争议中。 |

### BillingClosedOrder {#BillingClosedOrder}

`interface BillingClosedOrder`

账单中的已关闭订单和结算结果。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| order | string | AI 服务订单 ID。 |
| open | false | AI 服务订单是否仍开放。 |
| budget? | U64 | AI 服务订单预算，十进制原子数。 |
| settled? | U64 | 已结算金额，十进制原子数。 |
| refunded? | U64 | 已退还客户的预算，十进制原子数。 |
| penalty_received? | U64 | 从保证金中累计支付给客户的罚金，十进制原子数。 |
| closed_height? | number | 关闭交易所在区块高度。 |
| closing_txid? | string \| null | 关闭交易 ID，不可用时为 `null`。 |
| history_error? | string | 无法获取关闭历史详情的原因。 |

### Billing {#Billing}

`interface Billing`

客户钱包、订单和批次的账单汇总。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| object | "billing" | 兼容 OpenAI 的对象类型标识。 |
| unit | "atom" | 金额单位，`atom` 表示 BOMX 的最小单位。 |
| wallet | U64 | 客户钱包可用余额，十进制原子数。 |
| settled | U64 | 已结算金额，十进制原子数。 |
| authorized_unsettled | U64 | 已授权且仍可结算的金额，十进制原子数。 |
| refundable | U64 | 未承诺用于结算的预算，十进制原子数。 |
| orders | (BillingOpenOrder \| BillingClosedOrder)[] | 开放和已关闭的 AI 服务订单账单记录。 |
| batches | object[] | 各批次的账单记录。 |
| batches.batch | string | 批次 ID。 |
| batches.status | BatchStatus | 当前生命周期状态。 |
| batches.quote | U64 | 报价金额，十进制原子数。 |
| batches.metered | U64 | 实测用量费用，十进制原子数。 |

### List {#List}

`interface List<T>`

分页结果列表。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| object | "list" | 兼容 OpenAI 的对象类型标识。 |
| data | T[] | 当前页的条目。 |
| has_more? | boolean | 是否还有更多条目。 |
| first_id? | string \| null | 本页首个条目 ID，空页时为 `null`。 |
| last_id? | string \| null | 本页末个条目 ID，空页时为 `null`。 |

### BATCH_FINAL {#BATCH_FINAL}

```ts
const BATCH_FINAL: readonly BatchStatus[] =
  ["completed", "failed", "expired", "cancelled"];
```

已进入最终状态的批次状态集合。

### BatchClient {#BatchClient}

```ts
class BatchClient
```

通过兼容 OpenAI 的 API 上传输入、提交批处理任务、核对结果并查询账单。

**示例**

```ts
import { BatchClient } from "@bombyx/sdk";
const client = new BatchClient({ url: "http://127.0.0.1:8090", apiKey: "YOUR_API_KEY" });
const models = await client.models();
console.log(models.data.map(model => model.id));
```

**异常** (除 fileContent, createBatch, acceptBatch, disputeBatch, waitBatch, results 外的方法)\
服务响应非 2xx 或 JSON 无效时抛出 `HttpError`，请求失败时抛出 fetch 错误。

#### BatchClient.constructor {#BatchClient.constructor}

```ts
constructor(o: { url: string; apiKey: string; fetch?: Fetch; });
```

使用客户桥接服务地址和 API 密钥创建客户端。

**参数** o: API 基础 URL、Bearer 令牌 `apiKey` 和可选的 fetch 实现。

#### BatchClient.models {#BatchClient.models}

```ts
models(): Promise<List<ModelObject>>;
```

列出可用模型。

**返回值** 模型列表。

#### BatchClient.model {#BatchClient.model}

```ts
model(id: string): Promise<ModelObject>;
```

按模型 ID 获取模型信息。

**参数** id: 模型 ID。

**返回值** 模型元数据。

#### BatchClient.uploadFile {#BatchClient.uploadFile}

```ts
uploadFile(content: string | Uint8Array, filename?: string): Promise<FileObject>;
```

上传输入文件并指定用途。

**参数** content: UTF-8 JSONL 文本或原始 JSONL 字节，不在本地校验。\
filename: 上传文件名，默认为 `batch.jsonl`。

**返回值** 上传文件的元数据。

#### BatchClient.files {#BatchClient.files}

```ts
files(): Promise<List<FileObject>>;
```

分页列出文件。

**返回值** 文件元数据列表。

#### BatchClient.file {#BatchClient.file}

```ts
file(id: string): Promise<FileObject>;
```

读取指定文件的元数据。

**参数** id: 文件 ID。

**返回值** 文件元数据。

#### BatchClient.fileContent {#BatchClient.fileContent}

```ts
fileContent(id: string): Promise<Uint8Array>;
```

下载文件内容。

**参数** id: 文件 ID。

**返回值** 下载的字节。

**异常** 响应非 2xx 时抛出 `HttpError`，下载失败时抛出 fetch 或响应体读取错误。

#### BatchClient.quote {#BatchClient.quote}

```ts
quote(inputFileId: string): Promise<Quote>;
```

按输入文件获取报价，提交批次前可据此检查最高费用。

**参数** inputFileId: 已上传的 JSONL 输入文件 ID。

**返回值** 预估价格（十进制原子数）、请求数和 token 数。

#### BatchClient.createBatch {#BatchClient.createBatch}

```ts
createBatch(
  o: {
    inputFileId: string;
    metadata?: {
      [k: string]: Json;
    };
    maxPrice?: bigint;
    idempotencyKey?: string;
    endpoint?: string;
  }
): Promise<Batch>;
```

创建批次并返回其 ID 和当前状态。

**参数** o: 已上传的 `inputFileId`、可选元数据、原子数上限 `maxPrice` 和按原样写入 `Idempotency-Key` 请求头的 `idempotencyKey`，后三项可省略。重试同一请求时复用该键。

**返回值** 已创建的批次记录。

**异常** `maxPrice` 越界时抛出 `BombyxError`，API 错误（含幂等键冲突）或 JSON 无效时抛出 `HttpError`，请求失败时抛出 fetch 错误。

#### BatchClient.batches {#BatchClient.batches}

```ts
batches(o?: { limit?: number; after?: string; }): Promise<List<Batch>>;
```

分页列出批次。

**参数** o: 可选的页长上限和指向上一页末个批次的 `after` 游标。

**返回值** 批次列表及可用的分页信息。

#### BatchClient.batch {#BatchClient.batch}

```ts
batch(id: string): Promise<Batch>;
```

按 ID 查询批次当前状态。

**参数** id: 批次 ID。

**返回值** 批次记录。

#### BatchClient.cancelBatch {#BatchClient.cancelBatch}

```ts
cancelBatch(id: string): Promise<Batch>;
```

请求取消批次。

**参数** id: 批次 ID。

**返回值** 服务返回的批次状态，取消操作可能尚未完成。

#### BatchClient.review {#BatchClient.review}

```ts
review(id: string): Promise<BatchReview>;
```

读取等待客户确认的微批次预览。

**参数** id: 已启用手动验收且处于验收阶段的批次 ID。

**返回值** 验收预览，金额为十进制原子数。

#### BatchClient.acceptBatch {#BatchClient.acceptBatch}

```ts
acceptBatch(
  id: string,
  seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">
): Promise<Batch>;
```

在手动确认模式下，提交已核对的同一份预览以接受该微批次。

**参数** id: 批次 ID。\
seen: 已核对的 `review()` 结果，包括订单 ID、序号、回执累计金额和实测金额，金额均为十进制原子数。

**返回值** 更新后的批次记录。

**异常** 预览变化（409）、服务拒绝请求或响应 JSON 无效时抛出 `HttpError`，请求失败时抛出 fetch 错误。

#### BatchClient.disputeBatch {#BatchClient.disputeBatch}

```ts
disputeBatch(
  id: string,
  seen: Pick<BatchReview, "order" | "seq" | "receipt_cumulative" | "metered">
): Promise<Batch>;
```

在手动确认模式下，提交已核对的同一份预览以拒绝该微批次。

**参数** id: 批次 ID。\
seen: 已核对的 `review()` 结果，包括订单 ID、序号、回执累计金额和实测金额，金额均为十进制原子数。

**返回值** 更新后的批次记录。

**异常** 预览变化（409）、服务拒绝请求或响应 JSON 无效时抛出 `HttpError`，请求失败时抛出 fetch 错误。

#### BatchClient.billing {#BatchClient.billing}

```ts
billing(): Promise<Billing>;
```

查询钱包、订单和批次账单。金额以十进制 atom 字符串表示。

**返回值** 账单金额，十进制原子数字符串。

#### BatchClient.waitBatch {#BatchClient.waitBatch}

```ts
waitBatch(
  id: string,
  o?: {
    intervalMs?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
    until?: (b: Batch) => boolean;
  }
): Promise<Batch>;
```

轮询批次，直到进入最终状态或满足指定条件。

**参数** id: 批次 ID。\
o: 可选的 `intervalMs`（默认 2,000 毫秒）、`timeoutMs`（默认不限时）、中止信号及对未结束批次求值的 `until` 条件。

**返回值** 首个进入终态或满足 `until` 的批次记录，即使响应在超时后到达。

**异常** 中止时抛出中止原因或 `Error`，超时时抛出 `Error`。另可能抛出 `until` 回调错误或轮询产生的 `HttpError`、fetch 错误。

#### BatchClient.results {#BatchClient.results}

```ts
results(b: Batch): Promise<{ output: string | null; errors: string | null; }>;
```

下载输出和错误文件，按 UTF-8 读取 JSONL 文本。

**参数** b: 含 `output_file_id` 和 `error_file_id` 的批次记录。

**返回值** 输出和错误文本，缺失的文件对应 `null`。

**异常** 下载响应非 2xx 时抛出 `HttpError`，下载失败时抛出 fetch 或响应体读取错误。

### EXTRACT_ARTICLE_ENDPOINT {#EXTRACT_ARTICLE_ENDPOINT}

```ts
const EXTRACT_ARTICLE_ENDPOINT: string = "/v1/bombyx/tools/extract-article";
```

extract-article 工具行的批次 endpoint。

### Article {#Article}

`interface Article`

extract-article 工具返回的文章字段。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| author | string \| null | 作者名；未找到时为 null。 |
| date | string \| null | 发布日期，格式 YYYY-MM-DD；未找到时为 null。 |
| text | string | 正文；页面无正文时为空串。 |
| title | string \| null | 标题；未找到时为 null。 |

### ArticleResult {#ArticleResult}

`interface ArticleResult`

extract-article 成功结果行的 body。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| confidence | number | 四个字段全部正确的置信度，0..=1000。 |
| escalated | boolean | 该行是否交给兜底模型。 |
| fallback_content? | string | 兜底模型原始回答，仅在 escalated 时出现。 |
| output | Article | 抽取出的文章。 |
| tool | "extract-article" | 工具名，恒为 extract-article。 |

### extractArticleLine {#extractArticleLine}

```ts
function extractArticleLine(
  o: {
    customId: string;
    model: string;
    html: string;
    url?: string;
    escalate?: boolean;
  }
): string;
```

构造一行 extract-article 工具的 JSONL 输入，不含末尾换行。

**参数** o: 行的 custom ID、工具模型名、页面 HTML、可选页面 URL（仅作特征）、可选 escalate 标志（服务端缺省为 true，允许低置信度行交给兜底模型）。

**返回值** 紧凑 JSON 文本形式的行。

**异常** customId、model 或 html 为空，或 url 为空或超过 2048 个字符时抛出 BombyxError。

**示例**

```ts
const input = pages.map((p, i) => extractArticleLine({ customId: `p${i}`, model: "webx-1", html: p.html, url: p.url })).join("\n") + "\n";
const file = await client.uploadFile(input);
await client.createBatch({ inputFileId: file.id, endpoint: EXTRACT_ARTICLE_ENDPOINT });
```

## 签名

### recoveryWords {#recoveryWords}

```ts
function recoveryWords(entropy?: Uint8Array<ArrayBufferLike>): string;
```

导入自 `@bombyx/sdk/signing`

生成由 24 个英语单词组成的 BIP39 助记词。

**参数** entropy: 恰好 32 字节的熵，默认由 Web Crypto 随机生成。

**返回值** 以空格分隔的助记词。

**异常** 熵长度不是 32 字节时抛出 `BombyxError`。

### isRecoveryWord {#isRecoveryWord}

```ts
const isRecoveryWord: (word: string) => boolean;
```

导入自 `@bombyx/sdk/signing`

检查单词是否属于生成助记词所用的 BIP39 英语词表。

**参数** word: 无首尾空白的小写单词。

**返回值** 词表是否包含该单词，须完全匹配。

### recover {#recover}

```ts
function recover(
  words: string,
  passphrase?: string
): Promise<{
  entropy: Uint8Array;
  seed: Uint8Array;
}>;
```

导入自 `@bombyx/sdk/signing`

验证助记词并派生钱包种子。

**参数** words: 24 个英语单词组成的 BIP39 助记词，会规范化大小写和空白。\
passphrase: BIP39 附加口令，默认为空。

**返回值** 原始的 32 字节熵和供 `deriveSigner` 使用的 64 字节种子。

**异常** 单词数量、词汇或校验和无效时抛出错误。

### messageDigest {#messageDigest}

```ts
function messageDigest(network: string, origin: string, message: string): Uint8Array;
```

导入自 `@bombyx/sdk/signing`

将消息与链和网站来源绑定以供签名。

**参数** network: 包含后缀的完整链名。\
origin: 规范的 HTTP 或 HTTPS 源，末尾不含斜杠。\
message: UTF-8 编码后占 1 到 4,096 字节的消息文本。

**返回值** 48 字节消息摘要。

**异常** 来源无效或消息未通过 UTF-8 或长度检查时抛出错误。

### deriveSigner {#deriveSigner}

```ts
function deriveSigner(
  seed: Uint8Array,
  net: Network,
  account?: number,
  index?: number
): {
  policy: string;
  owner: string;
  address: string;
  close(): void;
  signMessage(network: string, origin: string, text: string): {
    policy: string;
    signature: string;
  };
  signPayment(network: string, prepared: Prepared, intent: PaymentIntent & {
    maxFee: bigint;
  }): Prepared;
  signCall(network: string, prepared: Prepared, intent: CallIntent & {
    maxFee: bigint;
  }): Prepared;
};
```

导入自 `@bombyx/sdk/signing`

为单个钱包地址派生 ML-DSA-65 签名器。

**参数** seed: `recover` 返回的 64 字节种子。\
net: 地址网络类别。\
account: 32 位无符号账户编号，默认为零。\
index: 账户内的 32 位无符号地址索引，默认为零。

**返回值** 可签署消息、付款和合约调用的签名器。调用 `close()` 擦除私钥。

**异常** 种子长度、网络、账户或索引无效时抛出错误。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| policy | string | 单密钥花费策略的小写十六进制表示。 |
| owner | string | 原始地址的 64 位小写十六进制表示。 |
| address | string | 所选网络的 Bech32m 地址。 |
| close | () => void | 清除私钥并停止签名。 |
| signMessage | (network: string, origin: string, text: string) => { policy: string; signature: string; } | 为绑定完整链名和网站来源的消息签名。 |
| signMessage.policy | string | 签名者单密钥花费策略的十六进制表示。 |
| signMessage.signature | string | ML-DSA-65 签名的十六进制表示。 |
| signPayment | (network: string, prepared: Prepared, intent: PaymentIntent & { maxFee: bigint; }) => Prepared | 核对付款意图、找零地址和手续费上限后，为出资输入签名。 |
| signCall | (network: string, prepared: Prepared, intent: CallIntent & { maxFee: bigint; }) => Prepared | 核对合约调用意图后，为每个出资输入签名。找零只能退回本地址，手续费不得超过 `intent.maxFee`。 |

### verifyMessage {#verifyMessage}

```ts
function verifyMessage(
  network: string,
  origin: string,
  text: string,
  expectedAddress: string,
  proof: {
    policy: string;
    signature: string;
  }
): boolean;
```

导入自 `@bombyx/sdk/signing`

根据预期地址、链和网站来源验证消息签名。

**参数** network: 签名时使用的完整链名。\
origin: 签名时使用的规范 HTTP 或 HTTPS 源。\
text: 原始消息文本。\
expectedAddress: 预期签名人的 Bech32m 或十六进制地址。\
proof: `signMessage` 返回的策略和签名。

**返回值** 地址匹配且签名有效时返回 `true`，输入无效或不匹配时返回 `false`。

## Node.js 辅助函数

### readCookie {#readCookie}

```ts
function readCookie(path: string): { user: string; password: string; };
```

导入自 `@bombyx/sdk/node`

从节点 cookie 文件首行读取 Basic 认证凭据。

**参数** path: cookie 文件路径，第一个冒号分隔用户名和密码。

**返回值** 去除末尾回车符后的用户名和密码。

**异常** 首行没有以冒号结尾的非空用户名时抛出 `Error`，文件读取错误原样抛出。

### readPasswordFile {#readPasswordFile}

```ts
function readPasswordFile(path: string): string;
```

导入自 `@bombyx/sdk/node`

从 UTF-8 口令文件首行读取口令。

**参数** path: 密码文件路径。

**返回值** 去除行尾符的首行，空文件返回空字符串。

**异常** 无法读取文件时抛出文件系统读取错误。

### rpcFromCookie {#rpcFromCookie}

```ts
function rpcFromCookie(url: string, cookiePath: string, fetch?: Fetch): NodeRpc;
```

导入自 `@bombyx/sdk/node`

读取节点 cookie 并创建 RPC 客户端。

**参数** url: 节点 HTTP RPC 端点。\
cookiePath: 首行包含 `username:password` 的 cookie 文件路径。\
fetch: 可选的 fetch 兼容传输函数，默认使用全局 fetch。

**返回值** 可发送请求的客户端，创建时不连接节点。

**异常** cookie 格式错误时抛出 `Error`，文件读取错误原样抛出。

### rpcFromPasswordFile {#rpcFromPasswordFile}

```ts
function rpcFromPasswordFile(
  url: string,
  user: string,
  passwordPath: string,
  fetch?: Fetch
): NodeRpc;
```

导入自 `@bombyx/sdk/node`

使用用户名和口令文件创建 RPC 客户端。

**参数** url: 节点 HTTP RPC 端点。\
user: Basic 认证用户名。\
passwordPath: 首行为密码的 UTF-8 文件路径。\
fetch: 可选的 fetch 兼容传输函数，默认使用全局 fetch。

**返回值** 可发送请求的客户端，创建时不连接节点。

**异常** 密码文件不可读时抛出文件系统读取错误。

### localNodeCookie {#localNodeCookie}

```ts
function localNodeCookie(port?: number): string;
```

导入自 `@bombyx/sdk/node`

返回 `reel node` 为其 RPC 端口写入的 cookie 文件路径。

**参数** port: 本地节点的 RPC 端口，`reel node` 使用 18545。

**返回值** `XDG_CACHE_HOME` 为绝对路径时返回 `$XDG_CACHE_HOME/bombyx/reel/rpc-<port>.cookie`，否则返回 macOS 的 `~/Library/Caches` 或其他系统的 `~/.cache` 下的对应路径。

### localNode {#localNode}

```ts
function localNode(port?: number, fetch?: Fetch): NodeRpc;
```

导入自 `@bombyx/sdk/node`

为 `reel node` 启动的本地开发网创建 RPC 客户端。

**参数** port: 本地节点的 RPC 端口，`reel node` 使用 18545。\
fetch: 可选的 fetch 兼容传输函数，默认使用全局 fetch。

**返回值** 使用节点 cookie 认证的 `http://127.0.0.1:<port>` 客户端，创建时不连接节点。

**异常** 该端口未运行 `reel node` 导致 cookie 文件缺失，或文件格式错误时抛出 `Error`。

## 字节与金额

### BombyxError {#BombyxError}

```ts
class BombyxError extends Error
```

SDK 的基础错误类型，包含可供程序判断的错误码。

#### BombyxError.constructor {#BombyxError.constructor}

```ts
constructor(code: string, detail: string);
```

按错误码和消息创建 SDK 异常。

**参数** code: 机器可读的校验失败原因。\
detail: 错误详情。

#### BombyxError.code {#BombyxError.code}

```ts
readonly code: string;
```

供调用方识别错误类别的代码。

### U64_MAX {#U64_MAX}

```ts
const U64_MAX = 18446744073709551615n;
```

无符号 64 位整数的最大值。

### MAX_AMOUNT {#MAX_AMOUNT}

```ts
const MAX_AMOUNT = 100000000000000000n;
```

可编码金额上限，以 atom 表示，相当于 10 亿 BOMX。

### ATOMS_PER_BOMX {#ATOMS_PER_BOMX}

```ts
const ATOMS_PER_BOMX = 100000000n;
```

每个 BOMX 对应 100,000,000 atom。

### AmountJson {#AmountJson}

`interface AmountJson`

同一金额的十进制 atom 字符串和 BOMX 文本。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| atoms | U64 | 金额，十进制原子数字符串。 |
| bomx | string | BOMX 金额文本，1 BOMX 等于 100,000,000 原子。 |

### formatBomx {#formatBomx}

```ts
function formatBomx(atoms: bigint): string;
```

将整数 atom 金额格式化为 BOMX 十进制文本。

**参数** atoms: 从零到 `MAX_AMOUNT` 的 `bigint` 原子数，1 BOMX 等于 100,000,000 原子。

**返回值** 最多八位小数的 BOMX 十进制文本。

**异常** 值不是 `bigint` 或金额越界时抛出 `BombyxError`（`range`）。

### parseBomx {#parseBomx}

```ts
function parseBomx(s: string): bigint;
```

将 BOMX 十进制文本解析为整数 atom，最多支持八位小数。

**参数** s: BOMX 文本，最多八位小数，不含空白或多余前导零。

**返回值** `bigint` 类型的原子数，1 BOMX 等于 100,000,000 原子。

**异常** 抛出 `BombyxError`。语法无效时错误码为 `decimal`，金额超过 `MAX_AMOUNT` 时为 `range`。

### toHex {#toHex}

```ts
function toHex(b: Uint8Array): string;
```

将字节转换为无前缀的小写十六进制字符串。

**参数** b: 待编码字节。

**返回值** 每字节对应两个十六进制字符，输入为空时返回空字符串。

### fromHex {#fromHex}

```ts
function fromHex(s: string, len?: number, what?: string): Uint8Array;
```

将无前缀的偶数位小写十六进制字符串解析为字节，支持检查预期长度。

**参数** s: 十六进制文本，空字符串表示零字节。\
len: 指定时要求匹配的字节长度。\
what: 校验错误中的标签，默认为 `hex`。

**返回值** 解码后的字节。

**异常** 十六进制无效或长度不匹配时抛出 `BombyxError`（`format`）。

### concat {#concat}

```ts
function concat(...parts: Uint8Array[]): Uint8Array;
```

按顺序拼接多段字节。

**参数** parts: 按拼接顺序排列的数组。

**返回值** 包含全部字节的新数组，未传入数组时返回空数组。

### equalBytes {#equalBytes}

```ts
function equalBytes(a: Uint8Array, b: Uint8Array): boolean;
```

比较两段字节的长度和内容是否一致。

**参数** a: 第一个数组。\
b: 第二个数组。

**返回值** 两个数组的字节是否相同。

### utf8 {#utf8}

```ts
const utf8: (s: string) => Uint8Array;
```

将字符串编码为 UTF-8 字节。

**参数** s: 待编码文本。

**返回值** 新的 UTF-8 字节数组。

### le {#le}

```ts
function le(v: bigint | number, w: number): Uint8Array;
```

将无符号整数编码为指定宽度的小端字节。

**参数** v: `bigint` 或整数形式的 `number` 值。\
w: 输出字节数，须为非负整数。

**返回值** 恰好 `w` 个字节。

**异常** 值为负或超出指定位宽时抛出 `BombyxError`（`range`）。\
转换为 `bigint` 或分配内存失败时抛出 `RangeError`，包括输入含小数的情况。

### readLe {#readLe}

```ts
function readLe(b: Uint8Array): bigint;
```

从小端字节解码无符号整数。

**参数** b: 低位字节在前的整数字节序列。

**返回值** 解码后的 `bigint` 整数，空数组返回零。

### parseDec {#parseDec}

```ts
function parseDec(s: string, what?: string, max?: bigint): bigint;
```

解析不超过指定上限的规范无符号十进制字符串。

**参数** s: 无符号且无前导零的十进制数字，`0` 本身除外。\
what: 错误中的标签，默认为 `u64`。\
max: 上限（含），默认为 64 位无符号整数最大值。

**返回值** 与输入单位一致的 `bigint` 值。

**异常** 抛出 `BombyxError`。文本不规范时错误码为 `decimal`，超出上限时为 `range`。

### taggedHash {#taggedHash}

```ts
function taggedHash(tag: string, ...data: Uint8Array[]): Uint8Array;
```

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-384。

**参数** tag: 域标签，UTF-8 编码后不超过 255 字节。\
data: 按顺序追加到标签后的字节数组。

**返回值** 48 字节摘要。

**异常** 标签超过 255 字节时抛出 `BombyxError`（`range`）。

### taggedHash32 {#taggedHash32}

```ts
function taggedHash32(tag: string, ...data: Uint8Array[]): Uint8Array;
```

对带长度前缀的 UTF-8 域标签和后续字节计算 SHA-256。

**参数** tag: 域标签，UTF-8 编码后不超过 255 字节。\
data: 按顺序追加到标签后的字节数组。

**返回值** 32 字节摘要。

**异常** 标签超过 255 字节时抛出 `BombyxError`（`range`）。

### Tag {#Tag}

```ts
const Tag = {
  CHAIN_ID: "bombyx/v1/chain-id",
  ADDRESS: "bombyx/v1/address32",
  TX_ID: "bombyx/v1/tx-id",
  WTX_ID: "bombyx/v1/wtx-id",
  SIGHASH: "bombyx/v1/sighash",
  ORDER_ID: "bombyx/v1/order-id",
  ORDER_MSG: "bombyx/v1/order-msg",
  RECEIPT: "bombyx/v1/receipt",
  LOADER: "bombyx/v1/loader32",
  PROGRAM_META: "bombyx/v1/program-meta32",
  PROGRAM: "bombyx/v1/program32",
  PROGRAM_SALTED: "bombyx/v1/program-salted32",
  SYSTEM_PROGRAM: "bombyx/v1/system-program32",
  PDA: "bombyx/v1/pda32"
} as const;
```

链、地址、交易、订单和合约派生计算使用的域分离标签。

### Reader {#Reader}

```ts
class Reader
```

顺序读取共享缓冲区中的字节和小端整数。

#### Reader.constructor {#Reader.constructor}

```ts
constructor(buf: Uint8Array);
```

从已有缓冲区创建读取器。

**参数** buf: 与读取器共享的输入字节。

#### Reader.take {#Reader.take}

```ts
take(n: number): Uint8Array;
```

读取指定长度的字节并移动偏移量，数据不足时抛出异常。

**参数** n: 待读字节数，须为非负整数。

**返回值** 原始输入的视图，不复制数据。

**异常** 请求的结束位置超出缓冲区时抛出 `BombyxError`（`decode`）。

#### Reader.uint {#Reader.uint}

```ts
uint(w: number): bigint;
```

读取指定宽度的无符号小端整数。

**参数** w: 字节宽度，须为非负整数。

**返回值** 解码后的 `bigint` 值。

**异常** 请求字节超出缓冲区时抛出 `BombyxError`（`decode`）。

#### Reader.small {#Reader.small}

```ts
small(w: 1 | 2 | 4): number;
```

读取 1、2 或 4 字节的无符号小端整数。

**参数** w: 整数的字节宽度，可为 1、2 或 4。

**返回值** 解码后的 `number` 值，游标前移 `w` 字节。

**异常** 请求字节超出缓冲区时抛出 `BombyxError`（`decode`）。

#### Reader.finish {#Reader.finish}

```ts
finish(): void;
```

确认所有输入均已消费，发现尾随字节时抛出异常。

**返回值** 读完全部字节时无返回值。

**异常** 游标位置与缓冲区长度不符时抛出 `BombyxError`（`decode`）。

### Writer {#Writer}

```ts
class Writer
```

分段收集并合并二进制输出。

#### Writer.length {#Writer.length}

```ts
readonly length: number;
```

返回已追加的字节总数。

**返回值** 当前输出字节数。

#### Writer.push {#Writer.push}

```ts
push(b: Uint8Array): this;
```

追加字节数组的引用，合并前对原数组的修改会反映到结果中。

**参数** b: 待追加的字节，复制输出前仍可观察到后续修改。

**返回值** 当前写入器，支持链式调用。

#### Writer.byte {#Writer.byte}

```ts
byte(v: number): this;
```

追加一个字节。

**参数** v: 转为无符号字节的值，不检查范围。

**返回值** 当前写入器，支持链式调用。

#### Writer.bytes {#Writer.bytes}

```ts
bytes(): Uint8Array;
```

合并并返回当前的全部输出字节。

**返回值** 新的连续输出数组。

## 二进制编解码

### Spec {#Spec}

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
} | {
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

描述字段类型、排列方式和长度的编码规范。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| readonly bytes | number | 字节串长度上限，编码时带四字节长度前缀。 |
| readonly kind? | "policy" \| "sig" | 可选的单密钥策略或 ML-DSA-65 签名编码校验。 |
| readonly enum | readonly string[] | 按单字节标识顺序排列的变体名。 |
| readonly opt | Spec | 存在标志之后的值的编码规则，缺失时用 `null`。 |
| readonly list | Spec | 带长度前缀的列表中各元素的编码规则。 |
| readonly max | number | 列表元素数量上限。 |
| readonly ins | number | 待签名输入数量上限，交易见证位于剥离编码之后。 |
| readonly struct | Fields | 字段名及其编码规则组成的有序对列表。 |
| readonly union | string | 选择带标签联合类型变体的属性名。 |
| readonly variants | Readonly\<Record\<string, readonly [ number, Fields ]>> | 各变体名到字节标签和有序字段编码规则的映射。 |

### Value {#Value}

```ts
type Value = string | number | boolean | null | Value[] | {
  [k: string]: Value;
};
```

与编码规范对应的值。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| [k: string] | Value | 以字段名为键的解码结果。 |

### PREV {#PREV}

```ts
const PREV: Spec = { struct: [["txid", "hash"], ["index", "u16"]] };
```

已有交易输出的引用，包含交易 ID 和从零开始的输出索引的编码规范。

### TERMS {#TERMS}

```ts
const TERMS: Spec = {
  struct: [
    ["customer", "id"],
    ["provider", "id"],
    ["gateway", "id"],
    ["arbitrator", "id"],
    ["budget", "amt"],
    ["bond_required", "amt"],
    ["dispute_deposit", "amt"],
    ["max_penalty", "amt"],
    ["challenge_blocks", "u32"],
    ["review_blocks", "u32"],
    ["arb_blocks", "u32"]
  ]
};
```

AI 服务订单的参与方、预算、保证金和各项期限的编码规范。

### LOCK {#LOCK}

```ts
const LOCK: Spec = {
  union: "type",
  variants: {
    pay: [0, [["address", "id"]]],
    bond: [1, [["provider", "id"], ["order", { opt: "hash" }]]],
    timed: [3, [["address", "id"], ["unlock", "u64"]]],
    escrow: [2, [
      ["order_id", "hash"],
      ["terms", TERMS],
      ["settled", "amt"],
      ["seq", "u64"],
      ["penalty", "amt"],
      ["closing", { opt: { struct: [["cumulative", "amt"], ["seq", "u64"], ["deadline", "u64"]] } }],
      ["pending", {
        opt: {
          struct: [
            ["seq", "u64"],
            ["cumulative", "amt"],
            ["price", "amt"],
            ["input_commitment", "hash"],
            ["result_commitment", "hash"],
            ["review_deadline", "u64"],
            ["arb_deadline", { opt: "u64" }]
          ]
        }
      }]
    ]]
  }
};
```

约束交易输出花费方式的锁的编码规范。

### OUTPUT {#OUTPUT}

```ts
const OUTPUT: Spec = {
  struct: [
    ["value", "amt"],
    ["lock", {
      union: "type",
      variants: {
        pay: [0, [["address", "id"]]],
        bond: [1, [["provider", "id"], ["order", { opt: "hash" }]]],
        timed: [3, [["address", "id"], ["unlock", "u64"]]],
        escrow: [2, [
          ["order_id", "hash"],
          ["terms", TERMS],
          ["settled", "amt"],
          ["seq", "u64"],
          ["penalty", "amt"],
          ["closing", {
            opt: { struct: [["cumulative", "amt"], ["seq", "u64"], ["deadline", "u64"]] }
          }],
          ["pending", {
            opt: {
              struct: [
                ["seq", "u64"],
                ["cumulative", "amt"],
                ["price", "amt"],
                ["input_commitment", "hash"],
                ["result_commitment", "hash"],
                ["review_deadline", "u64"],
                ["arb_deadline", { opt: "u64" }]
              ]
            }
          }]
        ]]
      }
    }]
  ]
};
```

交易输出的金额和锁定条件的编码规范。

### AUTH {#AUTH}

```ts
const AUTH: Spec = {
  struct: [
    ["policy", { bytes: 1954, kind: "policy" }],
    ["signature", { bytes: 3309, kind: "sig" }]
  ]
};
```

单密钥授权的支付策略和签名的编码规范。

### TX {#TX}

```ts
const TX: Spec = {
  union: "kind",
  variants: {
    coinbase: [0, [["height", "u64"], ["outputs", { list: OUTPUT, max: 256 }]]],
    transfer: [1, [["inputs", { ins: 1000 }], ["outputs", { list: OUTPUT, max: 4000 }]]],
    order: [2, [
      ["escrow_in", PREV],
      ["bond_in", { opt: PREV }],
      ["action", {
        union: "type",
        variants: {
          checkpoint: [0, [
            ["receipt", { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] }]
          ]],
          coop_close: [1, [["cumulative", "amt"], ["customer", AUTH], ["provider", AUTH]]],
          start_close: [2, [
            ["initiator", { enum: ["customer", "provider"] }],
            ["auth", AUTH],
            ["receipt", { opt: { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] } }],
            ["anchor", "u64"]
          ]],
          challenge: [3, [
            ["receipt", { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] }]
          ]],
          finalize: [4, []],
          deliver: [5, [
            ["batch", {
              struct: [
                ["seq", "u64"],
                ["cumulative", "amt"],
                ["price", "amt"],
                ["deliver_by", "u64"],
                ["input_commitment", "hash"],
                ["auth", AUTH]
              ]
            }],
            ["result_commitment", "hash"],
            ["gateway", AUTH],
            ["receipt", { opt: { struct: [["seq", "u64"], ["cumulative", "amt"], ["auth", AUTH]] } }],
            ["anchor", "u64"]
          ]],
          dispute: [6, [["auth", AUTH], ["anchor", "u64"]]],
          ruling: [7, [["for_provider", "bool"], ["penalty", "amt"], ["auth", AUTH]]],
          expire: [8, []]
        }
      }],
      ["funding", { ins: 1000 }],
      ["outputs", { list: OUTPUT, max: 4000 }]
    ]],
    deploy: [3, [
      ["funding", { ins: 1000 }],
      ["code", { bytes: 524288 }],
      ["salt", { opt: { struct: [["authority", "id"], ["salt", "id"]] } }],
      ["outputs", { list: OUTPUT, max: 4000 }]
    ]],
    call: [4, [
      ["funding", { ins: 1000 }],
      ["call", {
        struct: [
          ["program", "id"],
          ["accounts", { list: { struct: [["id", "id"], ["writable", "bool"]] }, max: 31 }],
          ["data", { bytes: 16384 }],
          ["deposit", { opt: { struct: [["account", "u8"], ["amount", "amt"]] } }],
          ["gas_limit", "u64"],
          ["gas_price", "u64"]
        ]
      }],
      ["outputs", { list: OUTPUT, max: 4000 }]
    ]]
  }
};
```

交易的规范二进制结构的编码规范。

### encode {#encode}

```ts
function encode(spec: Spec, v: unknown, what?: string): Uint8Array;
```

按给定规范对值进行二进制编码。

**参数** spec: 描述二进制表示的编码规则。\
v: 字段与编码规则完全一致的值。\
what: 校验错误中的标签，默认为 `value`。

**返回值** 编码后的字节，不含交易版本前缀或追加的支付见证。

**异常** 值格式错误、超出限制或待签名输入列表非空时抛出 `BombyxError`。

### decode {#decode}

```ts
function decode(spec: Spec, b: Uint8Array, what?: string): Value;
```

按规范解码完整输入，拒绝尾随字节。

**参数** spec: 描述二进制表示的编码规则。\
b: 不含交易版本前缀的值编码字节。\
what: 校验错误中的标签，默认为 `value`。

**返回值** 解码后的值，待签名输入解码为不含见证的前序输出引用。

**异常** 数据截断、有尾随字节、标签或标志无效、策略或签名格式错误或超限时抛出 `BombyxError`。

## HTTP

### Json {#Json}

```ts
type Json = string | number | boolean | null | Json[] | {
  [k: string]: Json;
};
```

可序列化的 JSON 值。

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| [k: string] | Json | 服务返回的其他字段。 |

### Fetch {#Fetch}

```ts
type Fetch = typeof fetch;
```

客户端可使用的 HTTP 请求函数类型。

### HttpError {#HttpError}

```ts
class HttpError extends Error
```

非成功 HTTP 响应，包含状态码和响应体。

#### HttpError.constructor {#HttpError.constructor}

```ts
constructor(status: number, message: string, body: unknown);
```

根据 HTTP 状态和响应内容创建异常。

**参数** status: HTTP 状态码。\
message: 附在状态码后的错误说明。\
body: 已解析的响应体或原始响应文本。

#### HttpError.status {#HttpError.status}

```ts
readonly status: number;
```

HTTP 响应状态码。

#### HttpError.body {#HttpError.body}

```ts
readonly body: unknown;
```

服务返回的响应体。
