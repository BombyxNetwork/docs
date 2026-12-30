# Reel CLI

Reel builds, tests and deploys contracts and runs a local chain. Add `--json` for one JSON object on stdout. Read-only inspection commands (`accounts`, `balance`, `show`, `pda`, `idl`, `logs`, `simulate`, and `gen --idl|--program`) also work outside a `reel.toml` project directory.

## Commands

| Command | Purpose |
|---|---|
| `init <dir>` | Create a counter project (`.` initializes an empty current directory). `--sdk-path` uses a local SDK checkout. |
| `build` | Build the Wasm module and check its size and deposit. |
| `test [-- …]` | Build, then run Cargo tests with the trailing arguments. |
| `node [--host] [--port] [--data <dir>]` | Start a local chain with funded accounts `dev:0`–`dev:9`. `--host 0.0.0.0` serves RPC beyond loopback, as in [Docker](../developers/installation.md#docker). |
| `accounts` | List the test accounts. |
| `deploy [contract]` | Deploy and register the IDL. `--no-idl` skips registration; `--keep-idl` keeps the `bombyx.idl` section in bytecode; `--salt <hex>` derives a deterministic program ID; `--fee <atoms>` sets a fixed fee. |
| `call <program> <ix> [name=value …]` | Simulate, send and decode the receipt. `--skip-preflight` submits without preflight simulation (requires `--gas`). |
| `simulate <program> <ix> [name=value …]` | Preview a call with decoded events and account state changes. `--signer <address>` avoids opening a key. |
| `show <id-or-alias>` | Show a program, data account, alias or address, decoding `#[state]` when an IDL is available. |
| `pda <program> <seed> …` | Derive a PDA offline for a program name, system program or 64-hex ID. |
| `idl <program> [--raw \| --set <file> \| --clear]` | Inspect a program's IDL (registered, embedded or local), or register/clear its on-chain IDL. |
| `status` | Show recorded deployments and steps in `.reel/<network>/state.json`. |
| `verify [contract] [--program <id-or-name>]` | Compare a locally built Wasm artifact against on-chain executable bytecode. |
| `logs <txid> [--idl <file>]` | Decode a receipt's events (including CPI events) and errors. |
| `gen --lang ts\|py --out <file>` | Generate a client from the built contract, `--contract <name>`, `--idl <file>` or `--program <id>`. |
| `run [--file <path>] [--dry-run]` | Run a [deployment script](../developers/deployment.md). |
| `balance [address]` | Show spendable BOMX. The address can be `dev:N`. |
| `send <address> <amount>` | Send BOMX (up to 8 decimals). The address can be `dev:N`. |

## Global options

| Option | Effect |
|---|---|
| `--network <name>` | Use a network from `reel.toml` (built-in defaults exist for `local`, `devnet` and `testnet`). |
| `--rpc <url>` | Override the network's endpoint. |
| `--chain <name>` | Override the signing domain (`devnet`, `devnet-pouw` or `testnet`). |
| `--key <key>` | Override the payer. |
| `--json` | Print JSON on stdout, progress on stderr. |
| `--final` | Wait for finality (usable before or after transacting subcommands). |
| `--restart <step>` | Sign a new transaction for a recorded step. See [retries](../developers/deployment.md#retry-after-an-interruption). |
| `--reset` | Forget the network's records in `.reel/` without sending anything. |

## Call options

| Option | Effect |
|---|---|
| `--account name=alias_or_id` | Bind an IDL account. Repeatable. |
| `--deposit name:atoms` | Deposit into an account. |
| `--deposit name:<amount>bomx` | Deposit an amount in BOMX, such as `vault:0.5bomx`. |
| `--deposit name:min:<bytes>` | Deposit the storage minimum for that size. |
| `--cosigner <key>` | Add a signer (or address in `simulate`). Repeatable. |
| `--gas`, `--gas-price`, `--fee` | Set gas and fee in atoms. |
| `--skip-preflight` | Skip simulation before submitting (`call` only; requires `--gas`). |
| `--idl <file>` | Use this IDL for the called program instead of the build output or the on-chain one. Events from cross-program calls use each program's own IDL. |

A program is a deployment name, a name from `[programs]`, a genesis system program (`brc1`, `multisig`, `escrow`, `airdrop`, `wbomx`), or a 64-digit hex ID.

## `reel.toml`

```toml
[project]
name = "counter"
default_network = "local"

[networks.local]
rpc = "http://127.0.0.1:18545"
chain = "devnet"
key = "dev:0"

[networks.devnet]
rpc = "https://rpc.devnet.bombyx.network"
chain = "devnet-pouw"
key = "wallet.json:0"
explorer = "https://explorer.devnet.bombyx.network"

[accounts.counter]
program = "counter"
seeds = ["text:counter", "id:$signer"]

[programs]
token = "<64-digit program ID>"

[networks.devnet.programs]
token = "<64-digit program ID>"
```

| Key | Meaning |
|---|---|
| `chain` | Signing domain: `devnet` for `reel node`, `devnet-pouw` for the public devnet, `testnet` for public testnet. Checked against the node before sending. |
| `key` | `dev:N` (local chain only), a key file, or `wallet.json:<index>`. Passwords come from the terminal, `BOMBYX_WALLET_PASSWORD` or `BOMBYX_WALLET_PASSWORD_FILE`. |
| `explorer` | Adds transaction links to output. |
| `[accounts.<alias>]` | A PDA: program plus ordered seeds. |
| `[programs]` | Names for programs deployed elsewhere. `[networks.<name>.programs]` overrides them on one network. A name cannot match a program this project deploys. |

Seed prefixes: `text:`, `short:`, `hex:`, `u8:`, `u16:`, `u32:`, `u64:`, `id:`. `id:$signer` is the payer; `id:$<alias>` is another alias or deployed program.

## `deploy.toml` steps

| Field | Meaning |
|---|---|
| `id` | Unique step name. A deploy step's `id` is the program name for later steps. |
| `deploy` | Wasm artifact name, without extension. Optional: `no_idl`, `keep_idl`, `salt`, `fee`. |
| `call`, `instruction` | An earlier deploy step, a `[programs]` entry, a system program or a 64-hex ID, plus an IDL instruction. Optional: `cosigner`, `gas`, `gas_price`, `fee`, `idl`. |
| `send`, `amount` | Send decimal BOMX to an address or `dev:N` as a scripted step. |
| `args` | Named arguments (strings, integers or booleans). Quote integers above 2⁶³−1. |
| `accounts` | IDL account name → alias or ID. Omitted accounts use the same-name alias. |
| `deposit` | `name:atoms`, `name:<amount>bomx` or `name:min:<bytes>`. |
