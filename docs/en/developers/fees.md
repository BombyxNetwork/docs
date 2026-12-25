# Fees and gas

Every step a contract takes costs gas, and the caller pays for it in BOMX. All fees go to the block's miner.

## What a call costs

```text
fee = gas limit × gas price + transaction bytes × byte rate
```

| Part | Value |
|---|---|
| Gas limit | The most gas the call may use. `reel call` and the SDKs set it to the simulated gas × 1.5 + 10,000 |
| Gas price | Atoms per gas. At least 1 |
| Byte rate | Atoms per byte. At least 1; the wallets, `reel` and the SDKs use 2. `bombyxd rpc estimatefee` suggests a rate when blocks are full |

The whole fee is paid up front. When the call ends, the unused part, (gas limit − gas used) × gas price, is refunded in the same transaction to the first input's address, whether the call succeeded or failed. A call that runs out of gas uses its whole limit and gets nothing back. `reel call` and the SDKs simulate before sending, so a call that would fail is not sent.

Measured at a gas price of 1 and 2 atoms per byte, with the counter from [Your first contract](../tutorials/00-counter.md):

| Transaction | Gas used | Fee after refund | Storage deposit |
|---|---|---|---|
| BOMX transfer, first spend from the address | — | 10,818 atoms (0.00011 BOMX) | — |
| BOMX transfer, later spends | — | 6,914 atoms (0.000069 BOMX) | — |
| Deploy the program (3,739 bytes on chain) | — | 397,630 atoms | 4,572,000 atoms (0.046 BOMX) |
| Register its IDL | 144,959 | 153,285 atoms (0.0015 BOMX) | 617,000 atoms (0.0062 BOMX) |
| `init`, creating a 40-byte account | 333,409 | 340,501 atoms (0.0034 BOMX) | 440,000 atoms (0.0044 BOMX) |
| `bump` | 332,003 | 339,029 atoms (0.0034 BOMX) | — |

The first transaction that spends from an address carries its 1,952-byte public key, which adds 3,904 atoms; later ones refer to it. The rows after the first transfer are later spends. About 7,000 atoms of each fee pay for the transaction's bytes, mostly the 3,309-byte post-quantum signature. The storage deposit is not a fee: it stays in the account and returns when the account is closed. See [Storage deposit](accounts.md#storage-deposit).

## What uses gas

| Step | Gas |
|---|---|
| Each call | 10,000 |
| Each account passed | 4,000, plus 1 per 4 bytes of its data |
| Running the program | 20,000, plus about 28 per byte of code |
| Memory | 1,024 per 64 KiB page |
| WebAssembly instructions | About 1 each |
| Each account that changed | 120,000, plus 10 per byte of its data and 45-byte header |
| `sha384` | 500, plus 2 per byte |
| `verify_mldsa` | 500,000 |
| Creating a PDA | 2,000, plus 1 per 4 bytes of space |
| Other `Ctx` functions | 50 or more |

For `bump` above, loading the 3,739 bytes of code costs about 105,000 gas and writing the counter back about 121,000. The arithmetic itself is a small part.

A call may use at most 1,000,000,000 gas, the limit for a whole block. A call that runs out of gas fails and pays its full limit.

## Spend less

- **Smaller code.** Every call loads the whole program at 28 gas per byte. Build with `reel build`, which uses size optimization, and keep dependencies out of the contract.
- **Fewer writes.** Each account that changes costs at least 120,000 gas. An account that is only read costs nothing to write.
- **Smaller accounts.** Every passed account costs gas per byte, and every byte needs a storage deposit.
- **Pass only the accounts you need.**

## Check gas in tests

The sandboxed `Report` has `gas_used`. Keep a budget in a test so a change that makes an instruction more expensive fails:

```rust
#[test]
fn rename_fits_a_gas_budget() {
    let (mut sb, program, alice, note) = setup();
    let rep = sb.send(program, ix::rename(note, title("Buy oat milk")), &[alice]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert!(rep.gas_used < 600_000, "rename used {} gas", rep.gas_used);
}
```

On a chain, `reel simulate` prints `gas_used` without sending. To pay a different limit or price, pass `--gas` and `--gas-price` to `reel call`.
