# Contract quickstart

Build a Rust counter with [Reel](reel.md), run its sandbox tests and deploy it to a local chain. After two calls, you’ll see a `bumped` event with the value `5`.

## Set up

Follow the [installation guide](../developers/installation.md) to install Reel, Git, Rust and the WebAssembly target. Check your Reel version before creating the project.

```bash
reel --version
```

## Create and test the project

Open Bash in a directory that has no `counter` subdirectory.

```bash
reel init counter
cd counter
reel test
```

The first build fetches the SDK from the Git tag matching your Reel version. If you’re building from a checkout without a matching tag, use `--sdk-path` with the checkout’s `chain` directory when creating the project. Commit the resulting `Cargo.lock`. Keep `.reel/`, `target/` and your wallet out of Git.

| File | What to look for |
|---|---|
| `src/lib.rs` | `init` creates a counter for an owner. `bump` checks the owner’s signature, adds to the value and emits an event. |
| `tests/sandbox.rs` | One test initializes and increments the counter. The other checks that only the owner can increment it. |
| `reel.toml` | The local RPC endpoint, the signer and the seeds that derive the counter account. |
| `deploy.toml` | An example deployment script. |

Reel compiles the contract to WebAssembly, checks the deployment limits and runs the tests in memory. Both sandbox tests should pass before you start the node.

## Start a local network

In a second terminal, run the following command and leave it running.

```bash
reel node
```

Wait for the address table. The first start mines 1,000 blocks to fund ten public test accounts. Later starts reuse a cached snapshot. Reel finds the authentication cookie for `http://127.0.0.1:18545` automatically.

## Deploy

Back in the first terminal, run these commands from `counter/`.

```bash
reel accounts
reel deploy
```

Each test account starts with 100 BOMX in ten spendable outputs. Use these public keys only on the local chain. Reel uses `dev:0` to deploy the program and register its [interface definition (IDL)](../specs/contract-idl.md). It prints a transaction ID for each step and records the program ID in `.reel/local/`, so you can refer to the program by name.

## Call the counter

```bash
reel call counter init owner='$signer' --deposit counter:min:56
reel call counter bump by=5
```

Keep the single quotes around `$signer` so Reel can substitute the signer’s address. The first `counter` names the program. In `--deposit`, `counter` names its writable account, derived from the program, the text `counter` and the signer’s address. The deposit covers 56 bytes. The template uses 40 bytes for a 32-byte owner and an 8-byte value.

Reel simulates each call before sending it and checks the receipt after inclusion. The second call should emit a `bumped` event with a value of `5`.

## Read the logs

For `reel logs <txid>`, use the transaction ID from the **bump** call. Paste it at the prompt.

```bash
read -r -p 'Bump transaction ID: ' TX
reel logs "$TX"
reel show '$counter'
```

Check that the receipt has `"ok": true`. Compare the account ID in the decoded `bumped` event with the one printed by `show`. The quoted `'$counter'` selects the account alias. A transaction can enter a block even when contract execution fails. A failed receipt still costs a fee.

Ctrl-C stops the node and removes the temporary chain. To keep your chain across restarts, choose a directory with `--data` from the first start. See [Deployment](../developers/deployment.md) for resuming a deployment or starting over with a new chain.

## Generate client code

From `counter/`, generate TypeScript or Python helpers for encoding instructions and decoding events and errors.

```bash
reel gen --lang ts --out counter.ts
reel gen --lang py --out counter.py
```

The format is the same as the output of `bombyxd contract gen`. See the [SDK guide](sdk.md) for sending transactions from an application.

## Deploy to the public devnet

Follow the [public deployment steps](../developers/deployment.md#deploy-to-the-public-devnet) to use the `devnet` profile, which signs for `devnet-pouw`. Fund address 0 of your [CLI wallet](wallet.md) on the [public devnet](public-devnet.md). The public profile uses `wallet.json:0` by default. The public test keys `dev:0` through `dev:9` work only with a local loopback RPC and the `devnet` signing domain.

## Use the lower-level `bombyxd contract` commands

This optional example uses a separate project and the funded wallet from the [node quickstart](quickstart.md#run-a-local-network). Follow steps 1 through 6 there, setting the local RPC port to `18912` in step 6. Leave that node running. In a new Bash terminal, open the same `bombyx/chain` directory containing `wallet.json` and `node.cookie`.

```bash
export PATH="$PWD/target/release:$PATH"
RPC=(--rpc 127.0.0.1:18912 --rpc-cookie node.cookie)
bombyxd contract new raw_counter --chain-dir "$PWD"
bombyxd contract test --dir raw_counter
bombyxd contract build --dir raw_counter
WASM=raw_counter/target/wasm32v1-none/release/raw_counter.wasm
bombyxd contract idl --wasm "$WASM" > raw-counter.idl.json
```

Deploy the Wasm module. The CLI prints a program ID and a transaction ID. Keep this Bash session open.

```bash
DEPLOY=$(bombyxd contract deploy "${RPC[@]}" --key wallet.json:0 --wasm "$WASM")
printf '%s\n' "$DEPLOY"
PROG=$(printf '%s\n' "$DEPLOY" | awk '/^program /{print $2}')
```

After **each** deployment, IDL registration or call, paste its transaction ID at the prompt below. Repeat only the last line until the status is `confirmed`. Wait for confirmation before sending the next transaction.

```bash
read -r -p 'Transaction ID: ' TX
bombyxd rpc "${RPC[@]}" txstatus "[\"$TX\"]"
```

Deployment strips the embedded IDL by default. Register it from the original module with the deployer’s key.

```bash
bombyxd contract idl-set "${RPC[@]}" --key wallet.json:0 --program "$PROG" --idl "$WASM"
```

Derive the writable account, encode `init` and simulate it. The suffix `:w` grants write access. The deposit targets account 0, the first account supplied to the call.

```bash
ALICE=$(bombyxd address --key wallet.json:0)
COUNTER=$(bombyxd contract pda --program "$PROG" --seed text:counter --seed "id:$ALICE")
INIT=$(bombyxd contract encode --idl raw-counter.idl.json --instruction init --arg "owner=$ALICE")
bombyxd contract simulate "${RPC[@]}" --program "$PROG" --account "$COUNTER:w" \
  --ix "$INIT" --deposit 0:min:56 --signer "$ALICE"
```

If simulation reports `"ok": true`, submit the call and check confirmation.

```bash
bombyxd contract call "${RPC[@]}" --key wallet.json:0 --program "$PROG" \
  --account "$COUNTER:w" --ix "$INIT" --deposit 0:min:56
```

Increment the counter and run the transaction status check again with the new ID.

```bash
BUMP=$(bombyxd contract encode --idl raw-counter.idl.json --instruction bump --arg by=5)
bombyxd contract call "${RPC[@]}" --key wallet.json:0 --program "$PROG" \
  --account "$COUNTER:w" --ix "$BUMP"
```

With `TX` set to the confirmed bump transaction, inspect the event and the account, then generate the client.

```bash
bombyxd contract logs "${RPC[@]}" --txid "$TX" --idl raw-counter.idl.json
bombyxd contract show "${RPC[@]}" --id "$COUNTER"
bombyxd contract gen --idl raw-counter.idl.json --lang ts --out raw-counter.ts
```

## Next steps

- [Contract syntax](../developers/syntax.md)
- [Test the counter](../developers/testing.md)
- [Decode events with a generated client](../developers/idl.md)
- [Smart contract tutorials](../tutorials/index.md)
- [Contract IDL reference](../specs/contract-idl.md)
- [Standard contracts](../specs/standard-contracts.md)
