# Deployment

Use the counter project’s `deploy.toml` to deploy, initialize and increment a counter on a local chain. A second run with the same inputs should leave the value at five.

## Keep the local chain across restarts

Start with a fresh counter project that has passed the [quickstart tests](../guides/contract-quickstart.md). Stop before the quickstart’s manual deployment. Open two terminals in the project directory. In the first, choose a new data directory outside the project.

```bash
reel node --data ../local-chain
```

Wait for the address table and leave the node running. To restart, stop it with Ctrl+C and run the same command from the same directory. Without `--data`, the local chain disappears at exit. Keep the public test keys on this local chain.

## Preview the plan

In the second terminal, check the local accounts and inspect the three steps before signing. See the [Reel reference](../guides/reel.md) for the network settings and script format.

```bash
reel accounts
reel run --dry-run --file deploy.toml
```

The preview builds the module and checks the arguments against its interface. It sends no transactions. Calls that depend on a preceding deployment need the resulting state, so the preview marks them as unsimulated.

## Run and verify

```bash
reel run
reel show '$counter'
```

With the default `local` profile, `dev:0` pays for the deployment and interface registration. The `counter-init` step creates the signer’s counter. The `counter-bump` step adds five. Check each call’s receipt for `ok: true` and look for `bumped` with `value` equal to `5`. Compare the event’s counter ID with the account ID returned by `show`. The single quotes preserve the account alias for Reel.

Run `reel run` again with the same plan on this chain. Reel reuses the recorded steps in `.reel/local/`. The transaction IDs stay the same.

## Deploy to the public devnet

Use a funded [wallet](../guides/wallet.md) at index 0. Set the `networks.devnet.key` path if your encrypted wallet is outside the project. Check the address and spendable balance against the [explorer](https://explorer.devnet.bombyx.network) before deploying. These commands submit transactions and spend devnet BOMX on fees and deposits.

```bash
reel --network devnet balance
reel --network devnet deploy
reel --network devnet call counter init owner='$signer' --deposit counter:min:56
reel --network devnet call counter bump by=5
read -r -p 'Bump transaction ID: ' TX
reel --network devnet logs "$TX"
```

Use the new bump transaction ID for the last command. Public and local records live in separate directories. Wait for a successful receipt before using the result. Add `--final` to a transaction command to wait for finality.

## Resume after an interruption

Rerun the **same command with the same inputs** before starting another transaction for that step. Omit any previous `--restart` flag when resuming a replacement transaction. Reel saves each signed transaction before broadcasting it. It checks the original transaction ID, waits for pending transactions and resends the same bytes only if the node has no record. A timeout leaves the transaction available for reconciliation. A failed on-chain receipt can still cost a fee.

- Keep `.reel/<network>/state.json` private and intact. It contains signed transactions that can be submitted. A lock prevents concurrent writers.
- Deployment uses the contract name and a separate `.idl` step. A direct call uses `<program>-<instruction>`. Payments use `send`.
- `reel deploy` and `reel run` skip steps that already completed, so you can rerun them safely. For distinct scripted calls give each a unique ID.
- `reel call` and `reel send` submit a new transaction each time once the previous one is confirmed. **Running `reel send` again pays again.** If the previous transaction was interrupted or timed out, the same command resumes it. To wait for finality on the last confirmed call or payment, repeat it with `--final`.
- If you are not sure whether an interrupted command was confirmed, check `status` in `state.json` before rerunning it. `signed` means that a rerun resumes the same transaction.
- Reel stops if a deployment or script step has new inputs, if an unsettled call or payment is followed by a different one, or if the node rejects the original transaction. Inspect its status first. Only add `--restart <step>` when you intend to authorize a fresh transaction. A new deployment changes the program ID and dependent inputs.
- After replacing a temporary node, check the network and preserve any records you need. Use `reel --network local --reset` to forget only local records. This cannot undo transactions. Resetting records on a live chain can cause a new deployment or payment.
