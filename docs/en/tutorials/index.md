# Smart contract tutorials

After [Installation](../developers/installation.md), work through the five tutorials in order in one Bash session.

| Tutorial | What you build |
|---|---|
| [Write a token contract](01-token.md) | A BRC-1 token on a local node: mint and transfer |
| [Test contracts in the sandbox](02-testing.md) | Sandbox tests for the token's state transitions |
| [Events, IDL and generated clients](03-events-and-clients.md) | A TypeScript client generated from the IDL that decodes transfer events |
| [Call another program](04-cross-program-calls.md) | An escrow swap that calls BRC-1 |
| [A multisig vault](05-multisig-vault.md) | A two-of-three vault with proposals and approvals |

## More examples

| Program | What to look for |
|---|---|
| [Token](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/token) | Track balances and authorize transfers. |
| [Vault](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/vault) | Check member signatures before a withdrawal. |
| [Auction](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/examples/auction) | Compare bids, enforce the deadline and settle the auction. |
| [BRC-1](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/brc1) | Create a mint, issue tokens and manage allowances. |
| [Escrow](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/escrow) | Exchange tokens through calls to BRC-1. |
| [Multisig](https://github.com/BombyxNetwork/bombyx/tree/main/chain/contracts/standards/multisig) | Collect approvals before executing a proposal. |

Client applications:

- The [token app](https://github.com/BombyxNetwork/sdk/tree/main/examples/token-dapp) uses TypeScript and two wallets to exercise minting, transfers and approvals.
- [Batch labeling](https://github.com/BombyxNetwork/sdk/tree/main/examples/label-batch) reads CSV or JSONL in Python, submits an inference batch and checks the labels and bill.
- The [TypeScript](https://github.com/BombyxNetwork/sdk/tree/main/ts/examples) and [Python](https://github.com/BombyxNetwork/sdk/tree/main/python/examples) example directories demonstrate payments, tokens and inference through the wallet.
