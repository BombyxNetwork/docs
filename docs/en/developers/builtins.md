# Built-in functions

Everything a contract can ask the chain for, in one place. Details are on the [`Ctx`](ctx.md), [Accounts](accounts.md) and [`Reader` and `Writer`](encoding.md) pages.

| Group | Function | Returns or does |
|---|---|---|
| Caller | `ctx.signer_count()`, `ctx.signer(k)` | Who signed, sorted |
| | `ctx.is_signer(&id)`, `ctx.require_signer(&id)` | Whether `id` signed |
| | `ctx.program_id()` | This program's ID |
| Block | `ctx.height()` | Ledger height, about every 2 seconds |
| | `ctx.mining_height()` | Mined block height, about every 120 seconds. Use for deadlines |
| | `ctx.time()` | Block timestamp in seconds, loosely checked |
| Accounts | `ctx.account(i)` | The `i`-th account passed by the caller |
| | `acc.id()`, `acc.owner()`, `acc.balance()`, `acc.len()` | Its ID, owner program, atoms, data length |
| | `acc.read(…)`, `acc.write(…)`, `acc.resize(len)` | Its data. Any account can be read; only owned ones written |
| | `acc.create_pda(seeds, space)` | Create an account owned by this program |
| | `acc.close(to)`, `acc.close_withdraw(&address)` | Delete an account and move its BOMX |
| BOMX | `acc.transfer(to, atoms)` | Move BOMX between accounts |
| | `acc.withdraw(&address, atoms)` | Pay BOMX to a wallet address |
| Addresses | `ctx.pda(&program, seeds)` | A program-derived address |
| Crypto | `ctx.sha384(domain, data)` | A 48-byte hash |
| | `ctx.verify_mldsa(&pk, &msg, &sig)` | Whether an ML-DSA-65 signature is valid |
| Other programs | `ctx.invoke(program, accounts, data, pda_signers)` | Call another program, signing for this program's PDAs |
| | `ctx.set_return(data)`, `ctx.return_data(&mut buf)` | Return data to the caller; read what a called program returned |
| Output | `emit!(ctx, Event { … })` | An event clients decode by name |
| | `ctx.log(msg)` | A debug log |
| Failure | `require!(cond, err)`, `return Err(err)` | Fail with an exit code and undo every change |
| | `abort(code)` | Fail immediately |

## Coming from Solidity or Solana

| Solidity | Solana | Bombyx |
|---|---|---|
| `msg.sender` | A signer account | `ctx.signer(k)`, or check a stored owner with `ctx.require_signer(&owner)` |
| `msg.value` | A system transfer into the account | A call deposit: the account's `balance()` above the amount the program recorded |
| `block.number` | `Clock::slot` | `ctx.height()`, or `ctx.mining_height()` for deadlines |
| `block.timestamp` | `Clock::unix_timestamp` | `ctx.time()` |
| `keccak256` | `hash` | `ctx.sha384(domain, data)` |
| `ecrecover` | Ed25519 program | `ctx.verify_mldsa(&pk, &msg, &sig)` |
| `payable(a).transfer(x)` | System program transfer | `acc.withdraw(&address, atoms)` |
| Storage variables | Account data | `#[state]` accounts |
| `mapping(k => v)` | PDA per key | One PDA per key: `init(&[b"name", &key], value)` |
| `CREATE2` address | `find_program_address` | `ctx.pda(&program, seeds)` |
| External call | `invoke_signed` | `ctx.invoke(…)` |
| `emit` | `emit!` | `emit!` |
| `require`, `revert` | `require!`, `Err` | `require!`, `Err` |
| `abi.encode` | Borsh | Automatic for arguments and state; `Writer` and `Reader` otherwise |
| Upgradeable proxy | Upgrade authority | None: programs cannot change. Deploy a new program and move state |

## Not built in

| Missing | Why | Instead |
|---|---|---|
| Randomness, block hash | Miners could choose them | Commit-reveal: users commit `sha384` of a secret, then reveal it |
| Other hashes (SHA-256, Keccak) | The chain uses SHA-384 throughout | `sha384`. Compute the same domain-separated hash off-chain |
| ECDSA, Ed25519 signatures | Only post-quantum signatures are accepted | ML-DSA-65 keys |
| Floating point | Results must be identical on every node | Integers in the smallest unit, with `checked_*` arithmetic |
| Strings, dynamic arrays | Account layout is fixed | `Bytes<N>`, `[u8; N]`, or a resized account read with `Reader` |
| Wallet balances | Wallets hold outputs, not accounts | Have users deposit into an account |
| Timers | Nothing runs unless called | An instruction anyone can call after a `mining_height()` deadline |
