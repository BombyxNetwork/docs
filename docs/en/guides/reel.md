# Reel CLI

Reel builds, tests and deploys contracts and runs a local chain. Add `--json` for one JSON object on stdout.

## Commands

| Command | Purpose |
|---|---|
| `init <dir>` | Create a counter project. `--sdk-path` uses a local SDK checkout. |
| `build` | Build the Wasm module and check its size and deposit. |
| `test [-- …]` | Build, then run Cargo tests with the trailing arguments. |
| `node [--port] [--data <dir>]` | Start a local chain with funded accounts `dev:0`–`dev:9`. |
| `accounts` | List the test accounts. |
| `deploy [contract]` | Deploy and register the IDL. `--no-idl` skips registration. |
| `call <program> <ix> [name=value …]` | Simulate, send and decode the receipt. |
| `simulate <program> <ix> [name=value …]` | Preview a call. `--signer <address>` avoids opening a key. |
| `show <id-or-alias>` | Show an account. |
| `logs <txid>` | Decode a receipt's events and errors. |
| `gen --lang ts\|py --out <file>` | Generate a client from the built contract or `--idl`. |
| `run [--file <path>] [--dry-run]` | Run a [deployment script](../developers/deployment.md). |
| `balance [address]` | Show spendable BOMX. |
| `send <address> <amount>` | Send BOMX (up to 8 decimals). |

## Global options

| Option | Effect |
|---|---|
| `--network <name>` | Use a network from `reel.toml`. |
| `--rpc <url>` | Override the network's endpoint. |
| `--key <key>` | Override the payer. |
| `--json` | Print JSON on stdout, progress on stderr. |
| `--final` | Wait for finality. |
| `--restart <step>` | Sign a new transaction for a recorded step. See [retries](../developers/deployment.md#retry-after-an-interruption). |
| `--reset` | Forget the network's records in `.reel/` without sending anything. |

## Call options

| Option | Effect |
|---|---|
| `--account name=alias_or_id` | Bind an IDL account. Repeatable. |
| `--deposit name:atoms` | Deposit into an account. |
| `--deposit name:min:<bytes>` | Deposit the storage minimum for that size. |
| `--cosigner <key>` | Add a signer. Repeatable. |
| `--fuel`, `--fuel-price`, `--fee` | Set fuel and fee in atoms. |
| `--idl <file>` | Use this IDL instead of the build output or the registered one. |

A program is a deployment name or a 64-digit hex ID.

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
```

| Key | Meaning |
|---|---|
| `chain` | Signing domain: `devnet` for `reel node`, `devnet-pouw` for the public devnet. Checked against the node before sending. |
| `key` | `dev:N` (local chain only), a key file, or `wallet.json:<index>`. Passwords come from the terminal or `BOMBYX_WALLET_PASSWORD_FILE`. |
| `explorer` | Adds transaction links to output. |
| `[accounts.<alias>]` | A PDA: program plus ordered seeds. |

Seed prefixes: `text:`, `short:`, `hex:`, `u8:`, `u16:`, `u32:`, `u64:`, `id:`. `id:$signer` is the payer; `id:$<alias>` is another alias or deployed program.

## `deploy.toml` steps

| Field | Meaning |
|---|---|
| `id` | Unique step name. A deploy step's `id` is the program name for later steps. |
| `deploy` | Wasm artifact name, without extension. |
| `call`, `instruction` | An earlier deploy step and an IDL instruction. |
| `args` | Named arguments. Quote integers above 2⁶³−1. |
| `accounts` | IDL account name → alias or ID. Omitted accounts use the same-name alias. |
| `deposit` | `name:atoms` or `name:min:<bytes>`. |
