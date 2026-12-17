# Reel contract tools

Reel builds Rust contracts, runs sandbox tests and manages deployments. Use this reference to choose commands, configure networks and define deployment scripts.

## Install

See [Installation](../developers/installation.md) for the toolchain and the SDK version that matches your Reel release. To use a local SDK checkout, pass its `chain` directory to `reel init` with `--sdk-path`.

## Five-minute start

The [contract quickstart](contract-quickstart.md) walks through creating a counter, running two tests and reading a `bumped` event. For details on writing assertions and checking failed calls, see [Testing](../developers/testing.md).

## Project settings

Reel searches the current directory and its parents for `reel.toml`. Project paths are relative to that file. Command flags override project settings, which override built-in defaults. Use `--network` to select a configuration, `--rpc` to change the endpoint and `--key` to change the payer.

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

- `project.name` is required and selects the default Wasm artifact. The default network is `local`. Both networks above have built-in defaults. For an additional network, set `rpc`, `chain` and `key`. The optional `explorer` adds transaction links.
- `chain` selects the signing domain. Use `devnet` for Reel and `devnet-pouw` for the public devnet. Reel checks the node’s chain ID before submission. A URL override never changes the signing domain.
- Local clients discover the node cookie by port under the same user’s cache directory. Use the same cache environment in both terminals. Keys `dev:0` through `dev:9` require a loopback RPC and `chain = "devnet"`. For your own keys use a file path or a wallet path with an index. Enter passwords at the terminal or use `BOMBYX_WALLET_PASSWORD_FILE`. Keep passwords, secret keys and recovery words out of TOML.
- An account alias specifies a program and an ordered array of seeds for a program-derived address (PDA). Use `text:`, `short:`, `hex:`, `u8:`, `u16:`, `u32:`, `u64:` or `id:`. For an ID seed, `id:$signer` uses the payer and `id:$mint` can refer to a local alias or an earlier program. A seed array such as `["text:acct", "id:$mint", "id:$signer"]` preserves each boundary. Seeds are local configuration and do not come from the IDL.

## Deployment scripts

The generated `deploy.toml` names the program, initializes the counter and increments it by five.

```toml
[[step]]
id = "counter"
deploy = "counter"

[[step]]
id = "counter-init"
call = "counter"
instruction = "init"
args = { owner = "$signer" }
deposit = "counter:min:56"

[[step]]
id = "counter-bump"
call = "counter"
instruction = "bump"
args = { by = 5 }
```

With `reel run --dry-run --file deploy.toml`, Reel reads the payer’s address, builds the project and checks the plan without sending transactions. An encrypted wallet can prompt for its password. The preview marks calls that depend on earlier deployments as unsimulated. See [Deployment](../developers/deployment.md) to run the script and inspect the result.

Each `[[step]]` has a unique `id`. A deployment names a Wasm artifact without the extension. Its step ID becomes the program name for later calls. A call names an earlier deployment’s **step ID** and an `instruction`. Supply named `args` as strings or nonnegative integers. Quote large integers that exceed TOML’s signed range. An optional `accounts` table maps IDL names to aliases or IDs. For example, `accounts = { to = "recipient" }` binds the writable or read-only slot exactly as declared in the IDL. An omitted slot needs a same-name alias. Use `deposit` for one named account. Reel validates references and IDL inputs before the first submission, then simulates each new call against the state left by earlier steps.

## Deploy to the public devnet

Use `--network devnet` to select the public profile. Before submitting a transaction, check the payer and balance as described in [Public deployment](../developers/deployment.md#deploy-to-the-public-devnet).

## Resume after an interruption

Check the step status in `.reel/<network>/state.json` before retrying. Repeating a confirmed `reel send` can pay twice. See [Resume a deployment](../developers/deployment.md#resume-after-an-interruption) for retry, finality and reset behavior.

## Command reference

Use `--json` to get one JSON object on stdout. Progress goes to stderr. Check the exit code before consuming the result.

| Command | Purpose |
|---|---|
| `init <dir>` | Create a new counter project. Existing directories are refused. |
| `build`, `test [-- …]` | Check Wasm size and deposit, or build and pass trailing arguments to Cargo tests. |
| `node`, `accounts` | Start a local chain with optional `--port` and `--data`, or list the public test accounts. |
| `deploy [contract]` | Build and register the IDL. Use `--no-idl` to skip registration. |
| `call <program> <instruction> [name=value …]` | Simulate, submit and decode the receipt. Supports repeated `--cosigner`, `--fuel`, `--fuel-price` and `--fee`. |
| `simulate <program> <instruction> [name=value …]` | Preview a call. Give `--signer` an address to avoid opening the payer’s key. |
| `show <id-or-name>`, `logs <txid>` | Inspect accounts or decode receipt events and errors. |
| `gen --lang ts\|py --out <file>` | Generate a client using the built contract or `--idl`. |
| `run [--file <path>] [--dry-run]` | Execute or preview an ordered script. |
| `balance [address]`, `send <address> <amount>` | Read spendable funds or send decimal BOMX with up to eight fractional digits. |

Programs accept a deployment name or a 64-digit hexadecimal ID. Reel looks for an explicit `--idl` file, then the matching local artifact, then the registered [IDL](../specs/contract-idl.md). Override account aliases with repeated `--account name=alias_or_id`. Use `--deposit name:atoms` for a positive integer amount or `--deposit name:min:bytes` for the storage minimum. Fees and explicit deposits use atoms. One BOMX equals 100,000,000 atoms.
