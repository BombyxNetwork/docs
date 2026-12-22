# Quickstart

Build a counter contract, test it and deploy it to a local chain.

## Create a project

After [installing Reel](../developers/installation.md):

```bash
reel init counter
cd counter
reel test
```

```text
counter/
├── Cargo.toml
├── .gitignore
├── src/lib.rs          # the contract
├── tests/sandbox.rs    # tests that run without a chain
├── reel.toml           # networks, signer and account aliases
└── deploy.toml         # a repeatable deployment
```

## Start a local chain

In a second terminal:

```bash
reel node
```

The first start prepares the chain for about a minute. It is ready when it prints ten funded test accounts, `dev:0` to `dev:9`.

## Deploy and call

```bash
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel call counter bump by=5
```

`bump` emits a `bumped` event with `value` `5`. Read the account:

```bash
reel show '$counter'
```

## Next steps

- [Your first contract](../tutorials/00-counter.md): build this counter one step at a time
- [Program structure](../concepts/contracts.md): what each part of `src/lib.rs` does
- [Your first app](../developers/first-app.md): read and call the counter from code
- [Deploying](../developers/deployment.md): deploy to the public devnet
