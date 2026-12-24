# Keys and transactions

Bombyx uses only post-quantum cryptography. This page explains what that means for keys, addresses, and transactions, and how they differ from the elliptic-curve chains you may know.

## Keys

Every key is an **ML-DSA-65** key pair, the lattice-based signature scheme standardized in FIPS 204, at NIST security category 3.

| | ML-DSA-65 | For comparison: secp256k1 |
|---|---|---|
| Public key | 1,952 bytes | 33 bytes |
| Signature | 3,309 bytes | 64–72 bytes |

Keys and signatures are much larger than on elliptic-curve chains, so transactions are larger too. There is no elliptic-curve fallback anywhere in the protocol, so an attacker with a quantum computer has no weaker path to attack instead.

Signatures are **hedged**: every signature mixes in fresh randomness, as FIPS 204 recommends, so it does not depend on the device's random number generator alone. Verification is the same either way.

## Recovery phrase and derivation

A wallet starts from a **24-word recovery phrase** (BIP39). Only 24 words are accepted: 12 words give 128 bits of entropy, which is about 64 bits against a quantum search.

Each key is derived from the phrase and an optional passphrase along a path of four numbers:

| Part | Meaning |
|---|---|
| Algorithm | 3 for ML-DSA-65. A future signature type gets separate keys from the same phrase |
| Network class | 0 main network, 1 testnet, 2 devnet. The same phrase gives different addresses on each |
| Account | Separate groups of addresses |
| Index | One address per index |

ML-DSA has no way to derive a child public key from a parent public key, so there are **no extended public keys (xpub)**. A watch-only wallet works from a list of addresses exported by the full wallet.

The wallet file is encrypted with a key derived by Argon2id (256 MiB of memory by default) and XChaCha20-Poly1305. Changing the encryption parameters in the file makes it fail to open, so a file cannot be quietly downgraded to weaker settings.

## Addresses

An address is the 32-byte SHA-256 hash of a **spending policy**: the rule that says which keys must sign.

- A **single-key policy** is one public key.
- A **multisig policy** is *m* of *n* public keys, with *n* from 2 to 7.

Both kinds look the same, and the public keys are revealed only when the address is first spent from. Addresses are written in Bech32m:

| Network | Prefix | Length |
|---|---|---|
| Main network | `bx1` | 62 characters |
| Testnet | `tbx1` | 63 characters |
| Devnet | `dbx1` | 63 characters |

Bech32m detects up to four mistyped characters. An address for the wrong network is rejected.

Contracts and contract accounts use the same address space and the same text format.

## Unspent outputs (UTXO)

Payments use the UTXO model, like Bitcoin. Each transaction spends **outputs** of earlier transactions and creates new ones. Your balance is the sum of the unspent outputs your keys can spend.

- The wallet sends change to a new address of yours every time.
- When it scans for your balance, it checks every address it has issued and then 20 more. If you used addresses far beyond that, raise the gap when restoring.
- Block rewards can be spent once they settle, **500 mining blocks** after the block that earned them.

Orders use two special kinds of output, whose rules are fixed by consensus:

| Output | Holds | Can be spent by |
|---|---|---|
| Escrow | An order's locked budget and its current state | Only the order actions described in [AI service orders](ai-orders.md) |
| Bond | A provider's bond | The provider, while it is not tied to an order; otherwise only order actions |

Contracts keep their state in **accounts** instead. BOMX moves between the two through deposits and withdrawals; see [Outputs and accounts](ledger.md).

## Transactions

| Type | What it does |
|---|---|
| Transfer | Spends outputs and creates new ones. Also used to open an order |
| Order action | Checkpoint, close, deliver, dispute, ruling, or expiry for one order |
| Deploy | Uploads a contract |
| Call | Calls a contract |

The first spend from an address carries its policy and registers it on the chain. Later spends from that address carry only signatures and reference the registered policy, about 1.9 KB smaller per input. Consensus accepts only this form, and wallets choose it automatically with [`getpolicy`](../reference/node-rpc.md#getpolicy). A signature covers the network ID, every input and output, the amounts and locks being spent, and the transaction type, so it cannot be reused on another network or for another transaction. In a multisig, all signers sign the same digest, so they can sign on separate machines in any order.

A transaction ID is the hash of the transaction without its signatures, so it is fixed before anyone signs.

## Fees

| Transaction | Fee |
|---|---|
| Transfer | At least 1 atom per byte to be relayed. Higher fees are mined sooner |
| Call | Gas limit × gas price (at least 1 atom per unit of gas), plus the byte fee. Unused gas is refunded when the call ends |
| Deploy | The gas needed to load and store the code, plus the byte fee |
| Order action | The 2% miner share of any amount it settles; no byte fee is needed |

At the minimum rate, an input from an address's first spend carries a public key and a signature, about 5.3 KB or 5,300 atoms (0.000053 BOMX). Inputs from an address that has already spent carry only a signature, about 3.3 KB or 3,300 atoms. Combining many small outputs costs more than on chains with small signatures.

`bombyxd rpc estimatefee` suggests a rate based on recent blocks. All fees go to the block's miner.

## Limits

| Limit | Value |
|---|---|
| Transaction size | 1 MiB |
| Inputs per transaction | 1,000 |
| Outputs per transaction | 4,000 |
| Block size | 4 MiB |

## Next steps

- [Command-line wallet](../guides/cli-wallet.md) and [multisig](../guides/multisig.md): create a wallet, send, and share control of an address
- [Node RPC](../specs/node-rpc.md): build and submit transactions programmatically
- [Outputs and accounts](ledger.md)
