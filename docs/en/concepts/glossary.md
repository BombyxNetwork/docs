# Glossary

**Account.** A contract state record with an owner program, a balance, and data. See [Contracts](contracts.md).

**Anchor height.** A recent block height named by an order action that starts a time window. The action is valid for 30 blocks after it, and the window is counted from the end of that period.

**Arbitrator.** The address named in an order that can rule on disputed micro-batches of that order, and nothing else.

**ASERT.** The difficulty adjustment algorithm. It sets each block's target from how far the chain is ahead of or behind a 120-second schedule.

**Atom.** The smallest unit of BOMX. 1 BOMX = 100,000,000 atoms.

**Avail signature.** The gateway's signed statement that the full result of a micro-batch is stored and retrievable. Required to deliver a result on chain.

**Batch authorization.** The customer's signed approval of one micro-batch: its number, price, input fingerprint, and delivery deadline.

**Bech32m.** The text format for addresses, with a checksum that catches typing mistakes. Prefixes are `bx`, `tbx`, and `dbx`.

**BOMX.** The native coin of Bombyx.

**Bond.** Funds a provider locks for an order. The arbitrator can award part of it to the customer, up to the order's maximum penalty; the rest returns to the provider when the order closes.

**Certificate.** A zero-knowledge proof that a matrix multiplication bound to a block header was done correctly and produced a winning tile.

**Challenge window.** The time after one party starts closing an order, during which anyone can submit a later receipt.

**Checkpoint.** An order action that pays out the latest receipt without closing the order.

**Client bridge.** `bombyx-client`, the local server that holds a customer's key and offers an OpenAI Batch compatible API.

**Committee.** The seats of the last 401 mining blocks. Its vote keys lead ledger blocks and vote on finality. See [Blocks and finality](finality.md).

**Coinbase.** The first transaction in a block, which pays the block reward and fees to the miner.

**Dispute deposit.** The amount a customer locks when disputing a micro-batch. Returned unless the arbitrator rules for the provider.

**Escrow.** The output that holds an order's budget and state.

**Final.** A ledger block that can no longer be reversed, by committee vote or after 720 mining blocks.

**Gas.** The unit of computation for contracts.

**Gateway.** The service that stores micro-batch inputs and results and passes work to providers. It never holds funds.

**IDL.** A JSON description of a contract's instructions, accounts, events, and errors, used by clients and explorers.

**Ledger block.** A block made every 2-second slot by a committee leader. Transactions run only in ledger blocks.

**Micro-batch.** The unit of work and payment within an order.

**Mining block.** A block with a proof of useful work certificate, about every 120 seconds. It pays the block reward and gives its miner a committee seat.

**ML-DSA.** The post-quantum signature scheme (FIPS 204) used for all keys. Bombyx uses ML-DSA-65.

**ML-KEM.** The post-quantum key exchange (FIPS 203) used to encrypt connections between nodes and to services such as gateways and pools.

**Order.** An on-chain agreement between a customer and a provider for AI inference. See [AI service orders](ai-orders.md).

**PDA (program-derived account).** An account whose address is derived from a program ID and seeds, with no private key.

**Plain share.** A pool share sent as the raw data of the winning computation instead of a certificate. The pool generates the certificate only if the share wins a block.

**Policy.** The rule that decides who can spend from an address: one key, or *m* of *n* keys. The chain registers it with the address's first spend, and later spends reference it.

**Pool.** A service that combines many miners' work and pays them by their share of it.

**PPLNS.** Pay per last *N* shares: a pool pays each block's reward in proportion to the work in a recent window of shares.

**Program.** A deployed contract.

**Proof of useful work (PoUW).** Proof of work done by the matrix multiplications of real AI inference. See [Proof of useful work](proof-of-useful-work.md).

**Provider.** The party that runs AI inference for customers.

**Receipt.** The customer's signature on the total amount accepted so far in an order. Each new receipt replaces the previous one.

**Review window.** After a provider delivers a micro-batch on chain, the time the customer has to dispute it.

**Share.** Mining work that meets a pool's easier target, used to measure each miner's contribution.

**Storage deposit.** The minimum balance an account must hold for the space it uses. Refunded when the account is deleted.

**Target.** The threshold a winning tile's hash must fall below. A lower target means more work per block.

**Tile.** A small block of a matrix product. Each tile is one lottery ticket for finding a block.

**UTXO (unspent output).** A transaction output not yet spent. Wallet balances and order escrows are UTXOs; contract state lives in accounts. See [Outputs and accounts](ledger.md).

**Vote key.** The key a miner's node uses to vote and to sign ledger blocks. It cannot spend funds.
