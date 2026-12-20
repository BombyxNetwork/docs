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
