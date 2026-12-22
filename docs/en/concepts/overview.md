# What is Bombyx

Bombyx is a proof-of-useful-work blockchain for AI inference. Providers can use the integer matrix multiplications in a customer’s inference job to mine blocks. Nodes verify the Proof of Useful Work (PoUW) certificate. Each order settles separately in BOMX under its own payment rules.

On Bombyx you can:

- **Buy AI inference** with an OpenAI-compatible API, paying per batch from an on-chain escrow. You pay only for results you receive, and you can dispute a bad batch.
- **Sell AI inference** as a provider. You get paid in BOMX for metered usage, and the same GPU work can earn block rewards.
- **Mine** by running model inference on matrix work and submitting certificates, alone or through a pool.
- **Build contracts** in Rust that compile to WebAssembly and run alongside ordinary payments.

## How the pieces fit

![How the Bombyx components fit together](img/architecture.svg)

A customer's app sends batches to the **client bridge**, a small server on the customer's own machine that holds the customer's key and speaks the OpenAI Batch API. The bridge opens an order on chain, signs a payment authorization for each batch, and sends the batch to a **gateway**. The gateway stores inputs and results and passes work to a **provider**, who runs the model and returns results.

The customer signs a receipt for what was delivered, and the escrow pays the provider when the order settles. If something goes wrong, the order names an **arbitrator** who can rule on the disputed batch, and the order's deadlines guarantee that funds are never locked forever.

The provider's inference also produces candidate mining work. A **pool** collects this work as shares and turns winning work into blocks. **Nodes** check every block's work certificate, every signature, and every order state change.

## Design principles

- **Work is work.** A block found while serving a paying customer and a block found with no customer follow exactly the same rules. Nobody gets extra weight for their hardware model, claimed speed, or business volume.
- **Service payments and block rewards are separate.** Customer payments never create new coins, and a block reward never depends on whether a customer was satisfied.
- **A customer cannot invalidate a block, and a missed block cannot make a service free.** Payment for a batch follows the order's rules, whether or not that computation found a block.
- **Arbitrators control only their own orders.** An arbitrator can decide a disputed batch and the bond pledged for that order. It cannot touch any other balance, the block reward, or consensus.
- **Post-quantum only.** Every signature uses ML-DSA-87, every identifier is a SHA-2 hash, and there is no elliptic-curve fallback path.
- **AI output is not a truth guarantee.** The network can prove that the agreed computation was paid for and delivered; it does not claim that a model's answer is correct.

## The network at a glance

| Property | Value |
|---|---|
| Native coin | BOMX; 1 BOMX = 100,000,000 atoms |
| Block interval | Mining blocks: 120 seconds on average. Ledger blocks: one every 2 seconds |
| Difficulty adjustment | ASERT, recalculated every mining block, 1-hour half-life |
| Maximum mining block size | 4 MiB, including the work certificate |
| Work certificate | Hash-based zero-knowledge proof (STARK/FRI family) of a matrix multiplication |
| Signatures | ML-DSA-87 (FIPS 204) |
| Addresses, program IDs, and account IDs | SHA-256, 32 bytes, separated by purpose |
| Transaction, block, and order IDs | SHA-384, 48 bytes, separated by purpose |
| Address format | Bech32m: `dbx1…` devnet, `tbx1…` testnet, `bx1…` main network |
| Block reward | 10 BOMX per mining block, falling 20% every 262,800 mining blocks (about a year) to a floor of 1 BOMX |
| Reward settlement | Block rewards settle, and become spendable, 500 mining blocks later |
| Finality | Ledger blocks become final by vote, or at the latest 720 mining blocks later. Final blocks are never reversed. See [Blocks and finality](finality.md) |
| Order fee | 3% of each settled payment: 2% to the ledger block's leader, 1% to the development fund |
| Ledger model | UTXO (unspent outputs) for payments and orders; accounts for contracts. See [Outputs and accounts](ledger.md) |

## Software

| Program | What it does |
|---|---|
| `bombyxd` | Node, wallet, order tools, and contract tools |
| `bombyx-client` | Client bridge with an OpenAI Batch compatible API |
| `bombyx-gw` | Gateway server and provider worker |
| `bombyx-pool` | Mining pool with PPLNS accounting and payouts |
| `bombyx-prover` | Turns block templates into work certificates |
| `bombyx-miner` | Docker image that mines through a pool |
| `@bombyx/sdk`, `bombyx` (Python) | Client SDKs for apps |

## Learn more

- [Blocks and finality](finality.md): mining and ledger blocks, the committee, finality and rewards
- [Proof of useful work](proof-of-useful-work.md): how inference becomes blocks
- [AI service orders](ai-orders.md): escrow, receipts, disputes, and deadlines
- [Outputs and accounts](ledger.md): where BOMX is held, and how it moves between wallets and contracts
- [Keys and transactions](keys-and-transactions.md): post-quantum keys, addresses, and fees
- [Contracts](contracts.md): accounts, programs, and gas
- [Glossary](glossary.md)
- [Quickstart](../guides/quickstart.md): get BOMX and send your first transfer
