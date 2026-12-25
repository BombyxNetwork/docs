# 版本迁移

| 版本 | `bombyx-contract`, `bombyx-contract-test`, `bombyx-reel`, `bombyxd` | `@bombyx/sdk`, `bombyx` (PyPI) |
|---|---|---|
| 0.6.0 | 0.6.0 | 0.6.0 |
| 0.5.0 | 0.5.0 | 0.5.0 |
| 0.4.2 | 0.4.2 | 0.4.1 |
| 0.4.1 | 0.4.1 | 0.4.1 |
| 0.4.0 | 0.4.0 | 0.4.0 |
| 0.3.2 | 0.3.2 | 0.3.2 |
| 0.3.1 | 0.3.1 | 0.3.0 |
| 0.3.0 | 0.3.0 | 0.3.0 |
| 0.2.0 | 0.2.0 | 0.2.0 |
| 0.1.x | 0.1.1 | 0.1.0 |

自 0.1 起，指令编码、账户数据、事件和错误码都没有变，为早期版本编写的合约无需修改即可构建运行；自行验证 ML-DSA 签名的合约（见 0.5.0）以及调用托管 `take`、读取多签金库数据的客户端（见 0.6.0）除外。

## 0.5 → 0.6.0

标准程序改为内置：BRC-1、多签、托管、空投、Wrapped BOMX 从创世起就以固定 ID 存在（`bombyxd contract system`，SDK 中的 `SYSTEM_PROGRAMS`），应用不再自行部署副本。

- 托管 `take` 增加参数 `give_amount`、`want_amount`，即吃单人看到的条款；报价被改过则返回 `TERMS_CHANGED`（100）。
- 多签金库记录创建人与 `since` 序号，成员从偏移 84 开始。动作 2 修改成员或门限，此前的提案返回 `STALE`（104）。
- `contract deploy --salt <hex>` 让程序在各网络 ID 相同：H(部署者, salt, 代码)。
- 输出可带锁定：到指定挖矿高度后才能由该地址花费。浏览器与 SDK 以 `timed` 和 `unlock_height` 表示。

### 升级

```toml
[dependencies]
bombyx-contract = "0.6.0"

[dev-dependencies]
bombyx-contract-test = "0.6.0"
```

## 0.4 → 0.5.0

账户密钥从 ML-DSA-87 换成 ML-DSA-65，地址的花费策略只上链一次。典型转账从 7,367 字节降到 5,409 字节；地址花费过之后再降到 3,457 字节。

### 更新

```toml
[dependencies]
bombyx-contract = "0.5.0"

[dev-dependencies]
bombyx-contract-test = "0.5.0"
```

```bash
cargo install bombyx-reel bombyxd
npm install @bombyx/sdk@0.5.0
pip install bombyx==0.5.0
```

0.5.0 节点启动一条新的开发网。旧版节点、SDK 和钱包无法跟上，程序需要重新部署。请把[钱包插件](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip)更新到 0.5.0。

### 新地址

同一个助记词会派生出不同的密钥和地址，因为派生路径带有算法号（ML-DSA-65 为 3）。请用助记词恢复钱包，并更新已保存或分享出去的地址。多签地址需要用成员的新密钥重新创建。

| | 0.4 | 0.5.0 |
|---|---|---|
| 公钥 | 2,592 字节 | 1,952 字节 |
| 签名 | 4,627 字节 | 3,309 字节 |
| 单密钥策略 | `01 01` + 公钥，2,594 字节 | `01 03` + 公钥，1,954 字节 |
| 签名上下文 | `bombyx/v1/ml-dsa-87` | `bombyx/v1/ml-dsa-65` |
| dApp 消息上下文 | `bombyx/v1/dapp-message/ml-dsa-87` | `bombyx/v1/dapp-message/ml-dsa-65` |

两个 SDK 的 `PUBKEY_LEN`、`SIG_LEN`、`POLICY_LEN` 以及 `bombyx-contract` 的 `MLDSA_PK_LEN`、`MLDSA_SIG_LEN` 随之改变，SDK 新增导出 `ALG_ML_DSA_65`。调用 `verify_mldsa` 的合约改为接收 `&[u8; 1952]` 公钥和 `&[u8; 3309]` 签名。0.4 钱包签的消息证明无法用 0.5.0 SDK 验证，反之亦然。

### 引用输入

地址在第一次签名花费时登记其策略，此后从该地址花费的输入只携带签名：

```json
{ "txid": "…", "index": 0, "sigs": [{ "key_index": 0, "signature": "…" }] }
```

共识对每个输入只接受一种形式：地址未登记时内联策略，且在一笔交易内只内联第一次；其后都用引用。从解码后的交易里读 `input.policy` 的代码要处理没有该字段的输入，可以从被花费输出的地址确定归属。

CLI 钱包、本地钱包 API（SDK 中的 `Wallet`）和插件会自动选择形式并按较小的体积计费。自行构造交易时，调用 `getPolicy(address)` / `getpolicy(address)`，它返回已登记的策略或 `null`；SDK 签名器两种形式都能签。节点仍接受全部内联策略的交易并改写，但这样的交易按较大的体积计费，会多付手续费。

## 0.3.2 → 0.4.0

fuel 改名为 gas，调用未用完的 gas 会退还。合约代码、IDL 和交易编码不变。

### 更新

```toml
[dependencies]
bombyx-contract = "0.4.0"

[dev-dependencies]
bombyx-contract-test = "0.4.0"
```

```bash
cargo install bombyx-reel bombyxd
npm install @bombyx/sdk@0.4.0
pip install bombyx==0.4.0
```

0.4.0 节点启动新的开发网，旧节点无法跟随，程序需要重新部署。

### 退还未用 gas

调用预付 `gas_limit × gas_price`。结束后，`(gas_limit − gas_used) × gas_price` 作为同一笔交易的追加输出退给第一个输入的地址，位于所有提取输出之后。失败的调用同样退还。gas 耗尽的调用没有退款。

`--gas` 设得宽裕不再多花钱。预测调用后钱包余额的代码要算上退款输出。参见[手续费与 gas](fees.md)。

### 字段改名

| 0.3.2 | 0.4.0 |
|---|---|
| `fuel_limit`、`fuel_price`（解码后的调用交易、钱包 API、`checkCall` / `check_call`） | `gas_limit`、`gas_price` |
| `fuel_used`（回执、`simulatecall`、沙箱 `Report`） | `gas_used` |
| `simulatecall` 参数 `fuel`（SDK 中为 `simulateCall`、`simulatecall`） | `gas` |
| `reel call --fuel`、`--fuel-price` | `--gas`、`--gas-price` |
| `bombyxd contract … --fuel`、`--fuel-price` | `--gas`、`--gas-price` |
| `window.bombyx` 调用选项 `fuelLimit` | `gasLimit` |

`--fuel` 系列参数和 `fuelLimit` 在 0.4.0 仍可用，下个版本移除。

0.3.2:

```ts
const sim = await rpc.simulateCall({ program, accounts, data_hex, fuel: 1_000_000 });
console.log(sim.fuel_used);
```

0.4.0:

```ts
const sim = await rpc.simulateCall({ program, accounts, data_hex, gas: 1_000_000 });
console.log(sim.gas_used);
```

0.3.2:

```python
sim = rpc.simulatecall(program, accounts, data_hex, fuel=1_000_000)
print(sim["fuel_used"])
```

0.4.0:

```python
sim = rpc.simulatecall(program, accounts, data_hex, gas=1_000_000)
print(sim["gas_used"])
```

0.3.2:

```rust
assert!(rep.fuel_used < 50_000);
```

0.4.0:

```rust
assert!(rep.gas_used < 50_000);
```

## 0.3.1 → 0.3.2

### 更新

```toml
[lib]
crate-type = ["cdylib", "rlib"]

[dependencies]
bombyx-contract = "0.3.2"

[dev-dependencies]
bombyx-contract-test = "0.3.2"
```

```bash
cargo install bombyx-reel bombyxd
npm install @bombyx/sdk@0.3.2
pip install bombyx==0.3.2
```

测试要导入合约 crate，所以需要 `rlib`。`reel build` 仍只构建 cdylib。

### 类型化测试

0.3.1:

```rust
use bombyx_contract_test::*;

const NOT_OWNER: i32 = 100;

#[test]
fn bump() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let alice = user(1);
    let counter = pda_of(&program, &[b"counter", alice.0.as_bytes()]);

    let init = call(program, vec![w(counter)], Ix::op(0).id(&alice.0).0, Some((0, min_balance(40))));
    assert!(sb.call(&init, &[alice]).ok());

    let rep = sb.call(&call(program, vec![w(counter)], Ix::op(1).u64(5).0, None), &[alice]);
    let data = &sb.account(&counter).unwrap().data;
    assert_eq!(u64::from_le_bytes(data[32..40].try_into().unwrap()), 5);
    let event = [counter.as_bytes().as_slice(), &5u64.to_le_bytes()].concat();
    assert_eq!(events(&rep, "bumped"), vec![event.as_slice()]);

    let rep = sb.call(&call(program, vec![w(counter)], Ix::op(1).u64(1).0, None), &[user(2)]);
    assert_eq!(rep.failure, Some(Failure::Exit(NOT_OWNER)));
}
```

0.3.2:

```rust
use bombyx_contract_test::*;
use counter::{BumpedEvent, Counter, CounterError, ix};

#[test]
fn bump() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let alice = user(1);
    let counter = pda_of(&program, &[b"counter", alice.0.as_bytes()]);

    let init = ix::init(counter, alice).deposit(counter, min_balance(Counter::LEN));
    assert!(sb.send(program, init, &[alice]).ok());

    let rep = sb.send(program, ix::bump(counter, 5), &[alice]);
    assert_eq!(sb.state::<Counter>(counter), Some(Counter { owner: alice.into(), value: 5 }));
    assert_eq!(rep.events::<BumpedEvent>(), [BumpedEvent { counter: counter.into(), value: 5 }]);

    let rep = sb.send(program, ix::bump(counter, 1), &[user(2)]);
    assert_eq!(rep.failure, fail(CounterError::NotOwner));
}
```

| 0.3.1 | 0.3.2 |
|---|---|
| `call(program, accounts, Ix::op(n)….0, deposit)` | `ix::name(accounts…, args…)`，由 `#[program]` 生成 |
| `Some((index, atoms))` | `.deposit(id, atoms)` |
| `min_balance(40)` | `min_balance(Counter::LEN)` |
| `sb.call(&body, &[signers])` | `sb.send(program, ix, &[signers])` |
| `sb.account(&id)` 加字节偏移 | `sb.state::<T>(id)` |
| `events(&rep, "name")` | `rep.events::<E>()` |
| `Some(Failure::Exit(code))` | `fail(error)` |

旧写法仍可用，可逐个迁移测试。见[测试](testing.md)。

### 给合约账户充值

`reel send`、`bombyxd wallet send` 和钱包插件会拒绝程序 ID 和合约账户 ID，发到这些 ID 的 BOMX 永远无法花出。请在调用时存入：

0.3.1:

```bash
reel send <vault-id> 1.5
```

0.3.2:

```bash
reel call multisig create a=dev:1 b=dev:2 c=dev:3 --deposit vault:1.5bomx
```

`--deposit` 现在也接受 BOMX：`name:<amount>bomx`，与 `name:atoms`、`name:min:<bytes>` 并列。`reel send` 和 `reel balance` 接受 `dev:N`。

### SDK 连接本地节点

0.3.1:

```ts
import { rpcFromCookie } from "@bombyx/sdk/node";

const rpc = rpcFromCookie("http://127.0.0.1:18545", cookiePath);
```

0.3.2:

```ts
import { localNode } from "@bombyx/sdk/node";

const rpc = localNode();
```

0.3.1:

```python
import bombyx as b

rpc = b.NodeRpc("http://127.0.0.1:18545", cookie_file=cookie_path)
```

0.3.2:

```python
import bombyx as b

rpc = b.local_node()
```

见[网络与端点](networks.md)。

### 合约 prelude

0.3.1:

```rust
use bombyx_contract::{Writer, prelude::*};
```

0.3.2:

```rust
use bombyx_contract::prelude::*;
```

## 0.2.0 → 0.3.0

### 更新

```toml
[dependencies]
bombyx-contract = "0.3.0"

[dev-dependencies]
bombyx-contract-test = "0.3.0"
```

```bash
npm install @bombyx/sdk@0.3.0
pip install bombyx==0.3.0
```

重新构建即可嵌入 IDL 格式 2，它新增 `accounts` 列表，列出每个 `#[state]` 布局。格式 1 仍可读取。之前部署的程序无需重新部署：把新 IDL 传给 `fetchAccount` / `fetch_account`，或用 `bombyxd contract idl-set` 注册。见[合约 IDL](../specs/contract-idl.md)。

### 按名称读取账户

0.2.0:

```ts
import { fromHex } from "@bombyx/sdk";

const info = await rpc.getAccount(counterId);
const value = new DataView(fromHex(info!.data_hex).buffer).getBigUint64(32, true);
```

```python
info = rpc.getaccount(counter_id)
value = int.from_bytes(bytes.fromhex(info["data_hex"])[32:40], "little")
```

0.3.0:

```ts
const counter = await rpc.fetchAccount(counterId);
counter?.state?.fields;
```

```python
counter = rpc.fetch_account(counter_id)
counter["state"]["fields"]
```

| 调用 | 读取 |
|---|---|
| `fetchAccount(id, idl?)` / `fetch_account(id, idl=None)` | 账户，用其程序已注册的 IDL 解码 |
| `decodeAccount(idl, data)` / `decode_account(idl, data)` | 原始数据，离线 |
| `reel gen` 生成的客户端中的 `decodeAccount` | 该程序自己的布局，带类型 |

`reel show <id-or-alias>` 输出解码后的 `state`。

### 公共 RPC

| | 0.2.0 | 0.3.0 |
|---|---|---|
| TypeScript `NodeRpc` | 必须提供 `user` 和 `password` | `new NodeRpc({ url })` |
| Python `NodeRpc` | 仅支持 `http://` | 支持 `https://` |

## 0.1.x → 0.2.0

### 更新

```toml
[dependencies]
bombyx-contract = "0.2.0"

[dev-dependencies]
bombyx-contract-test = "0.2.0"
```

### 合约宏

0.1.x:

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::{Acc, Ctx, Error, Id, Result, instructions, require};

instructions! {
    instructions {
        0 => init(counter: mut; owner: id);
        1 => bump(counter: mut; by: u64);
    }
    events {
        bumped(counter: id, value: u64);
    }
    errors {
        NOT_OWNER = 0;
    }
}

pub const COUNTER_LEN: usize = 32 + 8;
const OWNER: usize = 0;
const VALUE: usize = 32;

fn init(_ctx: &Ctx, counter: Acc, owner: Id) -> Result {
    counter.create_pda(&[b"counter", &owner], COUNTER_LEN)?;
    counter.write(OWNER, &owner);
    Ok(())
}

fn bump(ctx: &Ctx, counter: Acc, by: u64) -> Result {
    counter.expect_owned(ctx)?;
    require!(counter.len() == COUNTER_LEN, Error::WRONG_ACCOUNT);
    require!(ctx.is_signer(&counter.read_id(OWNER)), NOT_OWNER);
    let value = counter.read_u64(VALUE).checked_add(by).ok_or(Error::OVERFLOW)?;
    counter.write_u64(VALUE, value);
    events::bumped(ctx, &counter.id(), value)
}
```

0.2.0:

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod counter {
    use super::*;

    pub fn init(_ctx: &Ctx, accounts: &mut Init, owner: Id) -> Result {
        accounts.counter.init(&[b"counter", &owner], Counter { owner, value: 0 })?;
        Ok(())
    }

    pub fn bump(ctx: &Ctx, accounts: &mut Bump, by: u64) -> Result {
        let counter = &mut accounts.counter;
        counter.value = counter.value.checked_add(by).ok_or(Error::OVERFLOW)?;
        emit!(ctx, BumpedEvent { counter: counter.id(), value: counter.value })
    }

    #[state]
    pub struct Counter {
        pub owner: Id,
        pub value: u64,
    }

    #[derive(Accounts)]
    pub struct Init {
        pub counter: Uninit<Counter>,
    }

    #[derive(Accounts)]
    pub struct Bump {
        #[account(mut, constraint = ctx.is_signer(&counter.owner) @ CounterError::NotOwner)]
        pub counter: Account<Counter>,
    }

    #[event]
    pub struct BumpedEvent {
        pub counter: Id,
        pub value: u64,
    }

    #[error_code]
    pub enum CounterError {
        NotOwner,
    }
}
```

两者生成相同的指令、账户数据、事件和错误码。

| 0.1.x | 0.2.0 |
|---|---|
| `instructions { n => name(…) }` | `#[program]` 模块中每条指令一个 `pub fn` |
| `Acc` 参数、`expect_owned`、长度检查 | `#[derive(Accounts)]` 配合 `Account<T>` 和 `Uninit<T>` |
| 字节偏移、`read_u64`、`write_u64` | `#[state]` 结构体，处理函数返回时保存 |
| `events { … }`、`events::name(ctx, …)` | `#[event]` 结构体、`emit!` |
| `errors { NAME = n; }` | `#[error_code]` 枚举 |
| `Error(n)` | `Error::new(n)` |
| `err.0` | `err.code()` |

不带 `tag` 的 `#[state]` 可保留没有类型字节的布局。`instructions!` 仍可编译，见[宏与类型](syntax.md#instructions)。

已部署的程序无法升级，见[规则](../concepts/contracts.md#规则)。
