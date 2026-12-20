# Outputs and accounts

Bombyx keeps BOMX in two places: **unspent outputs (UTXOs)**, as in Bitcoin, and **accounts**, as in Solana.

| | Unspent outputs | Accounts |
|---|---|---|
| Holds | Wallet balances, block rewards, order escrows and provider bonds | Contract state, and BOMX held by contracts |
| Identified by | Transaction ID and output index | 32-byte account ID |
| Controlled by | The keys of the address it pays to | The program that owns the account |
| Changed by | Transfers and order actions | Contract calls |

Your wallet holds outputs. Contracts hold accounts.

## Unspent outputs

Each output pays an amount to an address. A transaction spends whole outputs and creates new ones, sending any change back to you. Your balance is the sum of the outputs your keys can spend.

Outputs are independent, so two payments never wait on each other. Each order's escrow is its own output, with rules fixed by consensus. See [Keys and transactions](keys-and-transactions.md#unspent-outputs-utxo).

## Accounts

An account has an ID, an owner program, a BOMX balance and up to 64 KiB of data. Only the owner program can change the data or take BOMX out. Token balances, vaults and other contract state live here. See [Contracts](contracts.md).

## Moving BOMX between them

Every contract call is paid for with outputs:

```text
inputs (your outputs) = fee + deposit + change
```

- **Into an account.** A call can deposit BOMX into one of its writable accounts, for example a storage deposit or a payment to a vault. With `reel`: `--deposit vault:1.5bomx`.
- **Out of an account.** A program calls `withdraw` (or `close_withdraw`) to pay an address. The call creates a new output to that address, which can be spent right away.
- **If the call fails**, the account changes nothing. The deposit returns as an output to the address that paid for the call. The fee is kept.

The addresses that paid for a call are its **signers**. A program checks them with `ctx.is_signer(&address)`. This is how a contract knows who authorized a call; it never sees keys or signatures. A multisig address can be a signer.

## Things to know

- **Your wallet balance counts outputs only.** BOMX or tokens in contract accounts are not in it. The browser wallet also lists your BRC-1 tokens, which live in token accounts.
- **Do not transfer BOMX to an account or program ID.** Account IDs and addresses look the same, but no key can spend an output paid to an account ID, and the account's balance does not change. To fund an account, call its program with a deposit.
- **Contracts cannot touch orders.** Order escrows and bonds stay native outputs; no contract can spend them.
