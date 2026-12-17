# Examples

Start with a working counter, then choose a contract or client application that matches the behavior you want to implement.

## A complete counter

The [quickstart](../guides/contract-quickstart.md) creates a complete Rust program and its tests. To reconstruct `src/lib.rs`, place the [imports and instruction declarations](syntax.md) first, then the [storage constants and both handlers](accounts.md). Run `reel test` in the project. The tests check that the owner can increment twice and that a different signer cannot change the value.

## Contract examples

| Program | What to look for |
|---|---|
| [Token](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/token) | Track balances and authorize transfers. |
| [Vault](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/vault) | Check member signatures before a withdrawal. |
| [Auction](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/auction) | Compare bids, enforce the deadline and settle the auction. |
| [BRC-1](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/brc1) | Create a mint, issue tokens and manage allowances. |
| [Escrow](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/escrow) | Exchange tokens through calls to BRC-1. |
| [Multisig](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/multisig) | Collect approvals before executing a proposal. |

Use the [tutorials](../tutorials/index.md) for complete exercises and the [standard contract specification](../specs/standard-contracts.md) for account layouts and instruction formats.

## Client applications

- The [token app](https://github.com/BombyxNetwork/sdk/tree/main/examples/token-dapp) uses TypeScript and two wallets to exercise minting, transfers and approvals.
- [Batch labeling](https://github.com/BombyxNetwork/sdk/tree/main/examples/label-batch) reads CSV or JSONL in Python, submits an inference batch and checks the labels and bill.
- The [TypeScript](https://github.com/BombyxNetwork/sdk/tree/main/ts/examples) and [Python](https://github.com/BombyxNetwork/sdk/tree/main/python/examples) example directories demonstrate payments, tokens and inference through the wallet.
