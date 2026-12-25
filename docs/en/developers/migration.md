# Migration

| Release | `bombyx-contract`, `bombyx-contract-test`, `bombyx-reel`, `bombyxd` | `@bombyx/sdk`, `bombyx` (PyPI) |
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

Instruction encoding, account data, events and error codes have not changed since 0.1. Contracts written for earlier releases build and run without changes, except those that verify ML-DSA signatures themselves (see 0.5.0) and clients of escrow `take` and multisig vault data (see 0.6.0).

## 0.5 → 0.6.0

The standard programs are built in. BRC-1, multisig, escrow, airdrop and Wrapped BOMX exist from genesis at fixed IDs (`bombyxd contract system`, `SYSTEM_PROGRAMS` in the SDKs), so apps no longer deploy their own copies.

- Escrow `take` takes `give_amount` and `want_amount`, the terms the taker saw. It fails with `TERMS_CHANGED` (100) if the offer changed.
- Multisig vaults store the creator and a `since` sequence; members start at offset 84. Action 2 changes members or threshold, and older proposals fail with `STALE` (104).
- `contract deploy --salt <hex>` gives a program the same ID on every network: H(deployer, salt, code).
- Outputs can carry a timed lock: spendable by the address from a given mining height. Explorer and SDKs report it as `timed` with `unlock_height`.

### Update

```toml
[dependencies]
bombyx-contract = "0.6.0"

[dev-dependencies]
bombyx-contract-test = "0.6.0"
```

## 0.4 → 0.5.0

Account keys move from ML-DSA-87 to ML-DSA-65, and an address's spending policy goes on chain only once. A typical transfer shrinks from 7,367 to 5,409 bytes, and to 3,457 bytes when the address has spent before.

### Update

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

0.5.0 nodes start a new devnet. Older nodes, SDKs and wallets cannot follow it, and programs must be deployed again. Update the [wallet extension](https://chromewebstore.google.com/detail/bombyx-wallet/bpaooofancemenbpfpoelajbpoffmgip) to 0.5.0.

### New addresses

The same recovery phrase derives different keys and addresses, because the derivation path carries the algorithm number (3 for ML-DSA-65). Restore wallets from their phrases, and update any address you have stored or shared. Multisig addresses must be created again from the members' new keys.

| | 0.4 | 0.5.0 |
|---|---|---|
| Public key | 2,592 bytes | 1,952 bytes |
| Signature | 4,627 bytes | 3,309 bytes |
| Single-key policy | `01 01` + key, 2,594 bytes | `01 03` + key, 1,954 bytes |
| Signing context | `bombyx/v1/ml-dsa-87` | `bombyx/v1/ml-dsa-65` |
| dApp message context | `bombyx/v1/dapp-message/ml-dsa-87` | `bombyx/v1/dapp-message/ml-dsa-65` |

`PUBKEY_LEN`, `SIG_LEN` and `POLICY_LEN` in both SDKs and `MLDSA_PK_LEN`, `MLDSA_SIG_LEN` in `bombyx-contract` follow these sizes, and the SDKs export `ALG_ML_DSA_65`. Contracts that call `verify_mldsa` take `&[u8; 1952]` keys and `&[u8; 3309]` signatures. Message proofs signed by 0.4 wallets do not verify with 0.5.0 SDKs, and the reverse.

### Reference inputs

An address registers its policy with its first signed spend. Later inputs from it carry only signatures:

```json
{ "txid": "…", "index": 0, "sigs": [{ "key_index": 0, "signature": "…" }] }
```

Consensus accepts exactly one form per input: the policy inline while the address is unregistered, and only the first time within a transaction; a reference after that. Code that reads `input.policy` from decoded transactions must handle inputs without it, and can find the owner from the spent output's address.

The CLI wallet, the local wallet API (`Wallet` in the SDKs) and the extension choose the form and price the smaller size. If you build transactions yourself, call `getPolicy(address)` / `getpolicy(address)`, which returns the registered policy or `null`; the SDK signers sign both forms. Nodes still accept a transaction built entirely with inline policies and rewrite it, but such a transaction is priced for its larger size and overpays.

## 0.3.2 → 0.4.0

Fuel is now called gas, and the unused part of a call's gas is refunded. Contract code, IDLs and the transaction encoding are unchanged.

### Update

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

0.4.0 nodes start a new devnet. Older nodes cannot follow it, and programs must be deployed again.

### Unused gas is refunded

A call prepays `gas_limit × gas_price`. When it ends, `(gas_limit − gas_used) × gas_price` goes back to the first input's address as an extra output of the same transaction, after any withdrawals. Failed calls get the refund too. A call that runs out of gas gets nothing back.

A generous `--gas` no longer costs more. Code that predicts a wallet's balance after a call should add the refund output. See [Fees and gas](fees.md).

### Renamed fields

| 0.3.2 | 0.4.0 |
|---|---|
| `fuel_limit`, `fuel_price` (decoded call transactions, the wallet API, `checkCall` / `check_call`) | `gas_limit`, `gas_price` |
| `fuel_used` (receipts, `simulatecall`, sandbox `Report`) | `gas_used` |
| `simulatecall` parameter `fuel` (`simulateCall`, `simulatecall` in the SDKs) | `gas` |
| `reel call --fuel`, `--fuel-price` | `--gas`, `--gas-price` |
| `bombyxd contract … --fuel`, `--fuel-price` | `--gas`, `--gas-price` |
| `window.bombyx` call option `fuelLimit` | `gasLimit` |

The `--fuel` flags and `fuelLimit` still work in 0.4.0 and will be removed in the next release.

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

### Update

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

Tests import the contract crate, so it needs `rlib`. `reel build` still builds only the cdylib.

### Typed tests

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
| `call(program, accounts, Ix::op(n)….0, deposit)` | `ix::name(accounts…, args…)`, generated by `#[program]` |
| `Some((index, atoms))` | `.deposit(id, atoms)` |
| `min_balance(40)` | `min_balance(Counter::LEN)` |
| `sb.call(&body, &[signers])` | `sb.send(program, ix, &[signers])` |
| `sb.account(&id)` and byte offsets | `sb.state::<T>(id)` |
| `events(&rep, "name")` | `rep.events::<E>()` |
| `Some(Failure::Exit(code))` | `fail(error)` |

The old calls still work. Move one test at a time. See [Testing](testing.md).

### Funding contract accounts

`reel send`, `bombyxd wallet send` and the wallet extension refuse program and contract account IDs. BOMX sent to them could never be spent. Deposit through a call instead:

0.3.1:

```bash
reel send <vault-id> 1.5
```

0.3.2:

```bash
reel call multisig create a=dev:1 b=dev:2 c=dev:3 --deposit vault:1.5bomx
```

`--deposit` also takes BOMX now: `name:<amount>bomx`, next to `name:atoms` and `name:min:<bytes>`. `reel send` and `reel balance` accept `dev:N`.

### Local node in the SDKs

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

See [Networks and endpoints](networks.md).

### Contract prelude

0.3.1:

```rust
use bombyx_contract::{Writer, prelude::*};
```

0.3.2:

```rust
use bombyx_contract::prelude::*;
```

## 0.2.0 → 0.3.0

### Update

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

Rebuild to embed IDL format 2, which adds an `accounts` list with every `#[state]` layout. Format 1 is still read. A program deployed earlier does not need redeploying: pass the new IDL to `fetchAccount` / `fetch_account`, or register it with `bombyxd contract idl-set`. See [Contract IDL](../specs/contract-idl.md).

### Read accounts by name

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

| Call | Reads |
|---|---|
| `fetchAccount(id, idl?)` / `fetch_account(id, idl=None)` | An account, decoded with its program's registered IDL |
| `decodeAccount(idl, data)` / `decode_account(idl, data)` | Raw data, offline |
| `decodeAccount` in a `reel gen` client | The program's own layouts, typed |

`reel show <id-or-alias>` prints the decoded `state`.

### Public RPC

| | 0.2.0 | 0.3.0 |
|---|---|---|
| TypeScript `NodeRpc` | `user` and `password` required | `new NodeRpc({ url })` |
| Python `NodeRpc` | `http://` only | `https://` accepted |

## 0.1.x → 0.2.0

### Update

```toml
[dependencies]
bombyx-contract = "0.2.0"

[dev-dependencies]
bombyx-contract-test = "0.2.0"
```

### Contract macros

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

Both build the same instructions, account data, event and error code.

| 0.1.x | 0.2.0 |
|---|---|
| `instructions { n => name(…) }` | One `pub fn` per instruction in a `#[program]` module |
| `Acc` arguments, `expect_owned`, length checks | `#[derive(Accounts)]` with `Account<T>` and `Uninit<T>` |
| Byte offsets, `read_u64`, `write_u64` | `#[state]` struct, saved when the handler returns |
| `events { … }`, `events::name(ctx, …)` | `#[event]` struct, `emit!` |
| `errors { NAME = n; }` | `#[error_code]` enum |
| `Error(n)` | `Error::new(n)` |
| `err.0` | `err.code()` |

`#[state]` without `tag` keeps a layout that has no type byte. `instructions!` still compiles; see [Macros and types](syntax.md#instructions).

Deployed programs cannot be upgraded. See [Rules](../concepts/contracts.md#rules).
