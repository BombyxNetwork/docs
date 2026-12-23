# Deploying

## Deploy a contract

```bash
reel deploy
reel call counter init 'owner=$signer' --deposit counter:min:40
```

`reel deploy` builds the project, deploys the Wasm module and registers its IDL. In a workspace with several contracts, name one: `reel deploy counter`.

| Option | Effect |
|---|---|
| `--no-idl` | Skip IDL registration. |
| `--fee <atoms>` | Set the fee. |
| `--network <name>` | Deploy to a network from `reel.toml`. |
| `--final` | Wait for finality. |

## Deployment scripts

For more than one step, list them in `deploy.toml`:

```toml
[[step]]
id = "counter"
deploy = "counter"

[[step]]
id = "counter-init"
call = "counter"
instruction = "init"
args = { owner = "$signer" }
deposit = "counter:min:40"

[[step]]
id = "counter-bump"
call = "counter"
instruction = "bump"
args = { by = 5 }
```

```bash
reel run --dry-run    # build and check without sending
reel run
```

A `call` step names an earlier `deploy` step. `accounts = { name = "alias" }` maps IDL account names to aliases or IDs. `--file <path>` runs another script. All fields are listed in the [Reel reference](../guides/reel.md#deploytoml-steps).

## Keep a local chain

`reel node` deletes its chain on exit. To keep it:

```bash
reel node --data ../local-chain
```

## Deploy to the public devnet

Create a [CLI wallet](../guides/cli-wallet.md) in the project directory:

```bash
bombyxd wallet create --file wallet.json
```

The faucet pays to the [wallet extension](../guides/wallet.md). The extension and a [CLI wallet](../guides/cli-wallet.md) derive the same addresses from the same 24 words, so either import the words of `wallet.json` (`bombyxd wallet show-mnemonic --file wallet.json`) into the extension, or claim in the extension and send to address 0 of `wallet.json`:

1. Claim on the [faucet](https://faucet.devnet.bombyx.network) with the extension.
2. If the extension holds a different wallet, send 1 BOMX to `bombyxd wallet address --file wallet.json`.

Then:

```bash
reel --network devnet balance
reel --network devnet deploy
```

Reel asks for the wallet password, or reads `BOMBYX_WALLET_PASSWORD` or `BOMBYX_WALLET_PASSWORD_FILE`. Deploying the quickstart counter and calling it twice costs about 0.07 BOMX, including refundable deposits.

The `devnet` profile in `reel.toml` signs with `wallet.json:0`. The `dev:*` test keys work only on a local chain.

## Retry after an interruption

Run the same command again. Reel saves each signed transaction in `.reel/<network>/state.json` before sending it, and resumes it instead of signing a new one.

- `reel deploy` and `reel run` skip completed steps.
- `reel call` and `reel send` send a new transaction once the previous one is confirmed. **Running `reel send` again pays again.**
- `--restart <step>` signs a fresh transaction for that step.
- `--reset` forgets the network's records without sending anything.

Keep `.reel/` out of Git. It holds signed transactions.
