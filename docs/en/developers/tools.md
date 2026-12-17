# Developer tools

Choose a local command for your project or a hosted service for inspecting the public devnet.

## Local commands

| Tool | Task |
|---|---|
| [Reel](../guides/reel.md) | Create a Rust contract, compile it to WebAssembly, run sandbox tests and deploy it. |
| [bombyxd](../guides/node-operations.md) | Run a node and query chain state through [Node RPC](../reference/node-rpc.md). |
| [bombyx-wallet](../guides/wallet.md) | Manage wallets and sign transactions from the command line. |
| [bombyx-client](../guides/ai-service-customer.md) | Connect a customer application to the [AI inference API](inference.md). |

Start with [Reel installation](installation.md) for contracts or [run a local node](../guides/quickstart.md) to test an application against your own chain.

## Network services

1. Set up the [wallet](https://wallet.devnet.bombyx.network) and request test funds from the [faucet](https://faucet.devnet.bombyx.network).
2. Follow the transaction in the [explorer](https://explorer.devnet.bombyx.network). If a block is missing, check [indexer health](https://explorer-api.devnet.bombyx.network/api/health) and compare the indexed height with the node’s height.
3. Manage inference batches in the [console](https://console.devnet.bombyx.network) or track compute orders in the [provider dashboard](https://provider.devnet.bombyx.network).

For mining clients, start with the [mining guide](../guides/mining.md) and use the [pool API](../specs/pool-api.md) to query pool statistics.
