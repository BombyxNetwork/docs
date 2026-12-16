# Contract quickstart

Write a smart contract in Rust, test it, deploy it to a local network, and call it.

Bombyx contracts compile to WebAssembly. Like Solana programs, a contract holds no data itself: it reads and writes accounts that the caller passes in.

## Set up

Build `bombyxd` as in the [Quickstart](quickstart.md), then add the WebAssembly target:

```bash
rustup target add wasm32v1-none
```

## Create a project

```bash
bombyxd contract new counter
```

This creates a counter contract:

| File | Contents |
|---|---|
| `src/lib.rs` | The contract: an `init` instruction that creates a counter for an owner, and a `bump` instruction that adds to it and emits a `bumped` event |
| `tests/sandbox.rs` | Tests that run the contract in a local sandbox |
| `Cargo.toml` | Project settings, optimized for small code size |

The project depends on the SDK in your Bombyx checkout. If you move `bombyxd` elsewhere, pass `--chain-dir <path to bombyx>/chain`.

## Test it

```bash
bombyxd contract test --dir counter
```

This builds the contract, checks that the chain will accept it, and runs `cargo test`. The sandbox runs the same execution code as a node, without fees or signatures, so tests are fast.

A test looks like this:

```rust
use bombyx_contract_test::*;

let mut sb = Sandbox::new();
let program = sb.deploy(&wasm!()).unwrap();
let rep = sb.call(&call(program, vec![w(counter)], Ix::op(1).u64(5).0, None), &[user(1)]);
assert!(rep.ok(), "{:?}", rep.failure);
```

| Helper | What it does |
|---|---|
| `Sandbox::new()`, `deploy`, `call`, `account` | Deploy, call, and inspect accounts in memory |
| `wasm!()` | Build the current project and return its code |
| `call(program, accounts, data, deposit)` | Describe a call |
| `w(id)`, `r(id)` | Pass an account as writable or read-only |
| `Ix::op(n).u64(…).id(…)` | Encode instruction data |
| `user(i)` | A test signer |
| `pda_of(program, seeds)` | The address of a program-derived account |
| `events(&report, "name")` | Events emitted under a name |
| `min_balance(len)` | Deposit required for an account of `len` bytes |

The [tutorials](../tutorials/index.md) cover the SDK and testing in depth.

## Start a local network

This example uses port `18912` so you can leave the public devnet node running.

```bash
bombyxd keygen --out miner
bombyxd keygen --out alice
bombyxd wallet vote-key --random --out vote.json
bombyxd --data dev.redb mine --key miner --blocks 1000 --vote-keystore vote.json
bombyxd --data dev.redb run --json-rpc 127.0.0.1:18912 \
  --vote-keystore vote.json --mine-key miner --mine-interval-ms 200
```

`wallet vote-key` asks you to choose a password for the vote key; the other two commands ask for it. Mining rewards become spendable 500 mining blocks after they are earned, so the first 1,000 blocks are mined offline before the node starts.

In a second terminal, give alice some BOMX:

```bash
RPC=(--rpc 127.0.0.1:18912 --rpc-cookie dev.cookie)
bombyxd node-send "${RPC[@]}" --key miner --to "$(bombyxd address --key alice)" --amount 10
```

## Deploy

```bash
bombyxd contract build --dir counter
DEPLOY=$(bombyxd contract deploy "${RPC[@]}" --key alice --wasm counter/target/wasm32v1-none/release/counter.wasm)
printf '%s\n' "$DEPLOY"
PROG=$(printf '%s\n' "$DEPLOY" | awk '/^program /{print $2}')
```

```
idl stripped 501 bytes (--keep-idl to deploy it)
txid ac3d9c74ba88a348e6ee5d8a8e9ebd7b20ff43c0c3f407845091fb2153869eb1362bad32b090616ee34fe42a56ba1319
program bae1527a2efae8ef54eb62d2faa3c3c4fc0b073ee9629e500d7fb71a7eea1585
fee 407330
```

The command stores your program ID in `PROG`. Wait until the deployment is included in a block before continuing. Deployment removes the embedded IDL to save fees. Publish it on chain so that wallets and the explorer can decode your contract:

```bash
bombyxd contract idl-set "${RPC[@]}" --key alice --program $PROG \
  --idl counter/target/wasm32v1-none/release/counter.wasm
```

As with deployment, wait for the `idl-set` transaction to be included in a block before calling the contract. Replace `<txid>` with the ID returned by `idl-set` and check `txstatus`. Continue when you see `"status":"confirmed"`. Until then, alice may be unable to spend the change.

```bash
bombyxd rpc "${RPC[@]}" txstatus '["<txid>"]'
```

Only the deployer can publish the IDL. Run it again to replace the IDL, or use `bombyxd contract authority` to hand the right to another address or give it up.

## Call it

Contracts describe their instructions in an IDL embedded in the code. Extract it to encode calls:

```bash
bombyxd contract idl --wasm counter/target/wasm32v1-none/release/counter.wasm > counter.idl.json
```

The counter lives in an account derived from the program and the owner's address. Compute its address and encode `init`:

```bash
ALICE=$(bombyxd address --key alice)
COUNTER=$(bombyxd contract pda --program $PROG --seed text:counter --seed id:$ALICE)
INIT=$(bombyxd contract encode --idl counter.idl.json --instruction init --arg owner=$ALICE)
```

Try the call without sending it:

```bash
bombyxd contract simulate "${RPC[@]}" --program $PROG --account $COUNTER:w --ix $INIT \
  --deposit 0:min:56 --signer $ALICE
```

Then send it:

```bash
bombyxd contract call "${RPC[@]}" --key alice --program $PROG --account $COUNTER:w --ix $INIT --deposit 0:min:56
```

- `--account <ID>:w` passes an account; `:w` makes it writable. Accounts are numbered in the order you pass them.
- `--deposit 0:min:56` pays the storage deposit for 56 bytes into account 0. Every new account needs a deposit, paid in the transaction that creates it.
- `call` simulates first to set the fuel limit, and does not send a call that would fail.

## Read the logs

```bash
BUMP=$(bombyxd contract encode --idl counter.idl.json --instruction bump --arg by=5)
TX=$(bombyxd contract call "${RPC[@]}" --key alice --program $PROG --account $COUNTER:w --ix $BUMP | awk '/^txid/{print $2}')
bombyxd contract logs "${RPC[@]}" --txid $TX --idl counter.idl.json
```

```
block 9f8708caa074fd4df23fda1f3154fdacf53bfcc01543038414c347575255d4d1eed5d143e3cf51ff5eb1e13071f937f2 height 1421
tx 1 ok 1 fuel 333551 appended 0 logs 1
  event bumped counter=838f7efcd6a540c92e46634bc03e3db66b0e6d3d532f48976b7316ba587b8eb1 value=5
```

A failed call is still included in a block: it pays its fee and changes nothing. With the IDL, the logs show the error by name:

```
block bdca9cba9b54e328ddcf48ba0189d51b1fe92bb1cb6701e3ecb60bd0970702929c1b1d9bfa6345be282ef947f3cb926b height 1429
tx 1 ok 0 fuel 210396 appended 0 logs 0
  error exit code 100 (NOT_OWNER)
```

Inspect an account with `bombyxd contract show "${RPC[@]}" --id $COUNTER`.

## Generate client code

```bash
bombyxd contract gen --idl counter.idl.json --lang ts --out counter.ts
```

Use `--lang py` for Python. The generated file encodes instructions and decodes events and errors. Send the calls with the [SDK](sdk.md) or `bombyxd contract call`.

## Next steps

- [Tutorials](../tutorials/index.md): a token, testing, events, cross-program calls, and a multisig vault
- [Contract IDL reference](../specs/contract-idl.md)
- [Standard contracts](../specs/standard-contracts.md): token, multisig vault, and escrow
