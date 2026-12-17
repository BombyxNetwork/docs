# Contracts

Bombyx contracts are written in Rust and compiled to WebAssembly. The account model will feel familiar if you know Solana: programs are stateless code, and state lives in separate accounts that programs own.

Payments and AI orders do not use contracts. They stay in unspent outputs with fixed consensus rules. Contracts are a second kind of state next to them, and BOMX moves between the two through deposits and withdrawals.

## Accounts

Every account has:

| Field | Meaning |
|---|---|
| ID | 32-byte address |
| Owner | The program allowed to change it |
| Balance | BOMX held by the account, in atoms |
| Data | Bytes, up to 64 KiB |
| Executable | Whether the account is a program |

Only the owner program can change an account's data or take BOMX from it. Any program can add BOMX to it.

### Programs

Deploying code creates a **program account** that holds the code, up to 512 KiB. A program's ID comes from the deployment transaction, so deploying the same code twice gives two different programs.

Programs **cannot be upgraded**: nothing can change a program's code after deployment. If your application needs to evolve, build an exit into the first version, for example an instruction that lets users or an admin move funds out, so a new program can take over.

Each program also has a **metadata account** that holds its interface description (IDL). The deployer can update the IDL or give up that right, after which the IDL is frozen.

### Program-derived accounts

A program-derived account (PDA) has an address computed from the program ID and up to 16 seeds of up to 32 bytes. It has no private key; only its program can create it or sign for it. Programs use PDAs for vaults, token balances, and any other state they need to find again from known inputs.

### Storage deposit

Every account must hold a minimum balance for the space it uses:

> minimum balance = (400 + data length in bytes) × 1,000 atoms

| Account | Deposit |
|---|---|
| Empty | 0.004 BOMX |
| 100 bytes, such as a token balance | 0.005 BOMX |
| 64 KiB | about 0.66 BOMX |
| 512 KiB program | about 5.25 BOMX |

The deposit is not a fee. It returns to you when the account is deleted, which happens when a call leaves it with no data and no balance. There is no periodic rent.

A new account gets its deposit in the same call that creates it: the transaction deposits BOMX into the new address, and the program then claims the account.

## Calls

A call names one program, the accounts it may use (up to 31, each marked writable or read-only), instruction data (up to 16 KiB), and optionally a deposit into one writable account.

- **Signers** are the addresses whose keys signed the transaction's inputs. Programs receive this verified list; they do not need to check transaction signatures themselves.
- **Permissions are checked on every operation.** A program can write only to writable accounts that it owns.
- **Cross-program calls** can go four levels deep. A called program receives a subset of the caller's accounts and cannot gain write access that the caller did not have. A program cannot appear twice on the call stack, so reentrancy is impossible.
- **Withdrawals** turn account balance back into ordinary outputs, up to 64 per call.
- **All or nothing.** If anything fails at any depth, every change is discarded, any deposit is refunded to the sender, and the fee is still charged.

Programs can emit logs (up to 256 per call, 16 KiB in total) and return up to 1 KiB of data. Nodes keep a receipt of each call's result, fuel use, and logs for clients and explorers; receipts are not part of consensus.

## Fuel

Every WebAssembly instruction and every host function costs **fuel**. A call sets a fuel limit and a fuel price, and pays limit × price up front. Unused fuel is not refunded, so set the limit from a simulation: `bombyxd contract call` simulates first and sets the limit for you.

| Item | Value |
|---|---|
| Minimum fuel price | 1 atom per fuel |
| Fuel per block | 1,000,000,000 |
| Linear memory per call | 4 MiB |

Fuel prices reflect real costs: loading code, writing accounts to storage, hashing, and verifying signatures are priced by measurement, so that a block full of the most expensive calls still processes in about a second.

## Determinism

Every node must get exactly the same result from every call. For that reason:

- Floating-point, SIMD, and threads are not available, and code that contains floating-point instructions cannot be deployed.
- Programs import only Bombyx host functions; there is no access to time other than the block height and timestamp, and no randomness.
- The interpreter version and the fuel table are part of consensus.

Contracts can verify ML-DSA signatures with a host function. Contract signatures use their own domain, so a contract can never be tricked into accepting a transaction signature.

## Tools

In the [Reel counter project](../guides/contract-quickstart.md), start with `src/lib.rs`. The contract uses `no_std` when compiled to WebAssembly. Host tests can use the standard library. The [`instructions!` macro](../developers/syntax.md) generates the entry point, dispatches each instruction to the handler of the same name and describes the interface for clients.

The client supplies the [accounts](../developers/accounts.md) for each call. Check the signer and address seeds in `reel.toml`, exercise both accepted and rejected calls in [`tests/sandbox.rs`](../developers/testing.md) and use [`deploy.toml`](../guides/reel.md#deployment-scripts) to repeat a deployment on another chain.

| Tool | Purpose |
|---|---|
| `bombyx-contract` | Contract SDK, a Rust library: entry point, accounts, instructions, events, and IDL generation |
| `Sandbox` | Runs contracts in tests with the same executor as the node |
| `bombyxd contract` | Create, build, deploy, call, simulate, read logs, and generate client code |
| `@bombyx/sdk`, `bombyx` | Call contracts from TypeScript or Python |

Choose a [standard contract](../specs/standard-contracts.md) that matches your application.

- BRC-1 lets you create a mint and holder accounts, issue tokens and manage allowances.
- Escrow calls BRC-1 to exchange tokens between counterparties.
- Multisig collects approvals before releasing funds from a shared vault.

## Next steps

- [Contract quickstart](../guides/contract-quickstart.md): write, test, and deploy your first contract
- [Tutorials](../tutorials/index.md): tokens, testing, events, cross-program calls, multisig
- [Contract IDL](../specs/contract-idl.md) and [Standard contracts](../specs/standard-contracts.md)
