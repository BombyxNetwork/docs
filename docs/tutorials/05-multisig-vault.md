# 多签金库

构建一个由三名成员共管 BOMX 的金库。任一成员都可发起付款提案，三人中有两人批准后即可付出。

## 准备工作

[安装](../developers/installation.md)，以及正在运行的 `reel node`。

## 1. 创建项目

```bash
reel init multisig
cd multisig
```

## 2. 编写合约

替换 `src/lib.rs`：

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

- 金库位于 `["vault", a]`，其余额就是它持有的资金。每个提案位于 `["proposal", vault, index]`，提案之间不会冲突。
- 成员对应 `approvals` 的第 1、2、4 位。发起提案即算作提案人的批准；重复批准不会改变任何状态。
- `execute` 需要至少两位被置位，随后把提案标记为已执行，并向 `to` 提取资金。任何人都可以发送它。
- `withdraw` 付款给地址而不是账户。金库始终保留存储押金：会使余额低于押金的提取会被宿主拒绝。

## 3. 测试

替换 `tests/sandbox.rs`：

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

## 4. 为账户命名

把 `reel.toml` 中的 `[accounts.counter]` 一节换成：

```toml
[accounts.vault]
program = "multisig"
seeds = ["text:vault", "id:dev:1"]

[accounts.proposal]
program = "multisig"
seeds = ["text:proposal", "id:$vault", "u64:0"]
```

成员是 Alice（`dev:1`）、Bob（`dev:2`）和 Carol（`dev:3`）。`proposal` 是第一个提案，序号为 0。

## 5. 创建金库并注资

```bash
reel deploy
reel --key dev:1 call multisig create a=dev:1 b=dev:2 c=dev:3 --deposit vault:1000000000
```

这笔存入为金库注入 10 BOMX。

## 6. 发起付款提案

Alice 提议向 Dave（`dev:4`）支付 2.5 BOMX：

```bash
reel --key dev:1 call multisig propose proposer=dev:1 to=dev:4 amount=250000000 --deposit proposal:min:75
```

只有一个批准时，`execute` 失败：

```bash
reel simulate multisig execute
```

```text
reel: Simulation failed with NOT_ENOUGH_APPROVALS (exit code 101). Check arguments, accounts and signers.
```

Dave 不是成员：

```bash
reel --key dev:4 simulate multisig approve member=dev:4
```

```text
reel: Simulation failed with NOT_MEMBER (exit code 100). Check arguments, accounts and signers.
```

## 7. 批准并执行

```bash
reel --key dev:2 call multisig approve member=dev:2
reel call multisig execute
```

```text
        "amount_atoms": "250000000",
```

这笔付款是付给 Dave 地址的一个输出。查看提案和金库：

```bash
reel show proposal
reel show vault
```

```text
      "approvals": "3",
      "executed": "true",
  "balance_atoms": "750000000",
```

Dave 的可用余额增加了 2.5 BOMX：

```bash
reel --key dev:4 balance
```

## 下一步

- [账户与约束](../developers/accounts.md)
- [Reel 命令行](../guides/reel.md)
- [调用其他程序](04-cross-program-calls.md)
