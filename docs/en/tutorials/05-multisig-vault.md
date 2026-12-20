# A multisig vault

Build a vault that holds BOMX for three members. Any member can propose a payment; it goes out once two of the three approve.

## Prerequisites

[Installation](../developers/installation.md) and a running `reel node`.

## 1. Create the project

```bash
reel init multisig
cd multisig
```

## 2. Write the contract

Replace `src/lib.rs`:

```rust
#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod multisig {
    use super::*;

    const THRESHOLD: u32 = 2;

    pub fn create(ctx: &Ctx, accounts: &mut Create, a: Id, b: Id, c: Id) -> Result {
        ctx.require_signer(&a)?;
        require!(a != b && a != c && b != c, Error::BAD_ARGUMENT);
        accounts.vault.init(&[b"vault", &a], Vault { a, b, c, proposals: 0 })?;
        Ok(())
    }

    pub fn propose(ctx: &Ctx, accounts: &mut Propose, proposer: Id, to: Id, amount: u64) -> Result {
        let Propose { vault, proposal } = accounts;
        let approvals = member_bit(vault, &proposer)?;
        ctx.require_signer(&proposer)?;
        let index = vault.proposals;
        vault.proposals = index.checked_add(1).ok_or(Error::OVERFLOW)?;
        let id = vault.id();
        let data = Proposal { vault: id, to, amount, approvals, executed: false };
        proposal.init(&[b"proposal", &id, &index.to_le_bytes()], data)?;
        Ok(())
    }

    pub fn approve(ctx: &Ctx, accounts: &mut Vote, member: Id) -> Result {
        let bit = member_bit(&accounts.vault, &member)?;
        ctx.require_signer(&member)?;
        accounts.proposal.approvals |= bit;
        Ok(())
    }

    pub fn execute(_ctx: &Ctx, accounts: &mut Vote) -> Result {
        let Vote { vault, proposal } = accounts;
        require!(!proposal.executed, VaultError::AlreadyExecuted);
        require!(proposal.approvals.count_ones() >= THRESHOLD, VaultError::NotEnoughApprovals);
        proposal.executed = true;
        vault.acc().withdraw(&proposal.to, proposal.amount)
    }

    fn member_bit(vault: &Vault, id: &Id) -> Result<u8> {
        match id {
            m if *m == vault.a => Ok(1),
            m if *m == vault.b => Ok(2),
            m if *m == vault.c => Ok(4),
            _ => Err(VaultError::NotMember.into()),
        }
    }

    #[state(tag = b'V')]
    pub struct Vault {
        pub a: Id,
        pub b: Id,
        pub c: Id,
        pub proposals: u64,
    }

    #[state(tag = b'P')]
    pub struct Proposal {
        pub vault: Id,
        pub to: Id,
        pub amount: u64,
        pub approvals: u8,
        pub executed: bool,
    }

    #[derive(Accounts)]
    pub struct Create {
        pub vault: Uninit<Vault>,
    }

    #[derive(Accounts)]
    pub struct Propose {
        #[account(mut)]
        pub vault: Account<Vault>,
        pub proposal: Uninit<Proposal>,
    }

    #[derive(Accounts)]
    pub struct Vote {
        #[account(mut)]
        pub vault: Account<Vault>,
        #[account(mut, constraint = proposal.vault == vault.id())]
        pub proposal: Account<Proposal>,
    }

    #[error_code]
    pub enum VaultError {
        NotMember,
        NotEnoughApprovals,
        AlreadyExecuted,
    }
}
```

- The vault lives at `["vault", a]`; its balance is the money it holds. Each proposal lives at `["proposal", vault, index]`, so proposals never collide.
- Members are bits 1, 2 and 4 of `approvals`. Proposing counts as the proposer's approval; approving twice changes nothing.
- `execute` needs two bits set, then marks the proposal executed and withdraws to `to`. Anyone can send it.
- `withdraw` pays an address, not an account. The vault keeps its storage deposit: the host rejects a withdrawal that would leave less.

## 3. Test it

Replace `tests/sandbox.rs`:

```rust
use bombyx_contract_test::*;

const VAULT_LEN: usize = 1 + 32 * 3 + 8;
const PROPOSAL_LEN: usize = 1 + 32 * 2 + 8 + 2;
const FUNDS: u64 = 1_000_000_000;
const NOT_MEMBER: i32 = 100;
const NOT_ENOUGH_APPROVALS: i32 = 101;
const ALREADY_EXECUTED: i32 = 102;

struct Setup {
    sb: Sandbox,
    program: Hash32,
    vault: Hash32,
    proposal: Hash32,
}

fn setup() -> Setup {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let [a, b, c] = [1, 2, 3].map(user);
    let vault = pda_of(&program, &[b"vault", a.0.as_bytes()]);
    let ix = Ix::op(0).id(&a.0).id(&b.0).id(&c.0).0;
    let rep = sb.call(&call(program, vec![w(vault)], ix, Some((0, min_balance(VAULT_LEN) + FUNDS))), &[a]);
    assert!(rep.ok(), "{:?}", rep.failure);
    let proposal = pda_of(&program, &[b"proposal", vault.as_bytes(), &0u64.to_le_bytes()]);
    let ix = Ix::op(1).id(&a.0).id(&user(4).0).u64(FUNDS / 4).0;
    let rep = sb.call(&call(program, vec![w(vault), w(proposal)], ix, Some((1, min_balance(PROPOSAL_LEN)))), &[a]);
    assert!(rep.ok(), "{:?}", rep.failure);
    Setup { sb, program, vault, proposal }
}

fn approve(s: &mut Setup, i: u8) -> Report {
    let body = call(s.program, vec![w(s.vault), w(s.proposal)], Ix::op(2).id(&user(i).0).0, None);
    s.sb.call(&body, &[user(i)])
}

fn execute(s: &mut Setup) -> Report {
    s.sb.call(&call(s.program, vec![w(s.vault), w(s.proposal)], Ix::op(3).0, None), &[user(9)])
}

#[test]
fn two_of_three_pays_once() {
    let mut s = setup();
    assert_eq!(execute(&mut s).failure, Some(Failure::Exit(NOT_ENOUGH_APPROVALS)));
    assert!(approve(&mut s, 2).ok());
    let rep = execute(&mut s);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(rep.appended, vec![(user(4), FUNDS / 4)]);
    assert_eq!(execute(&mut s).failure, Some(Failure::Exit(ALREADY_EXECUTED)));
}

#[test]
fn outsiders_cannot_approve() {
    let mut s = setup();
    assert_eq!(approve(&mut s, 5).failure, Some(Failure::Exit(NOT_MEMBER)));
    assert_eq!(execute(&mut s).failure, Some(Failure::Exit(NOT_ENOUGH_APPROVALS)));
}
```

```bash
reel test
```

```text
test two_of_three_pays_once ... ok
test outsiders_cannot_approve ... ok
```

## 4. Name the accounts

Replace the `[accounts.counter]` section of `reel.toml`:

```toml
[accounts.vault]
program = "multisig"
seeds = ["text:vault", "id:dev:1"]

[accounts.proposal]
program = "multisig"
seeds = ["text:proposal", "id:$vault", "u64:0"]
```

Alice (`dev:1`), Bob (`dev:2`) and Carol (`dev:3`) are the members. `proposal` is the first proposal, index 0.

## 5. Create and fund the vault

```bash
reel deploy
reel --key dev:1 call multisig create a=dev:1 b=dev:2 c=dev:3 --deposit vault:1000000000
```

The deposit puts 10 BOMX in the vault.

## 6. Propose a payment

Alice proposes paying 2.5 BOMX to Dave (`dev:4`):

```bash
reel --key dev:1 call multisig propose proposer=dev:1 to=dev:4 amount=250000000 --deposit proposal:min:75
```

With one approval, `execute` fails:

```bash
reel simulate multisig execute
```

```text
reel: Simulation failed with NOT_ENOUGH_APPROVALS (exit code 101). Check arguments, accounts and signers.
```

Dave is not a member:

```bash
reel --key dev:4 simulate multisig approve member=dev:4
```

```text
reel: Simulation failed with NOT_MEMBER (exit code 100). Check arguments, accounts and signers.
```

## 7. Approve and execute

```bash
reel --key dev:2 call multisig approve member=dev:2
reel call multisig execute
```

```text
        "amount_atoms": "250000000",
```

The payment is an output to Dave's address. Inspect the proposal and the vault:

```bash
reel show proposal
reel show vault
```

```text
      "approvals": "3",
      "executed": "true",
  "balance_atoms": "750000000",
```

Dave's spendable balance is 2.5 BOMX higher:

```bash
reel --key dev:4 balance
```

## Next steps

- [Accounts and constraints](../developers/accounts.md)
- [Reel CLI](../guides/reel.md)
- [Call another program](04-cross-program-calls.md)
