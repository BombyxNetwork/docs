#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::prelude::*;

#[program]
pub mod token {
    use super::*;

    #[state(tag = b'M')]
    pub struct Mint {
        pub authority: Id,
        pub supply: u64,
    }

    #[state(tag = b'H')]
    pub struct Holder {
        pub mint: Id,
        pub owner: Id,
        pub amount: u64,
    }

    pub fn create_mint(ctx: &Ctx, accounts: &mut CreateMint, authority: Id) -> Result {
        ctx.require_signer(&authority)?;
        accounts.mint.init(&[b"mint", &authority], Mint { authority, supply: 0 })?;
        Ok(())
    }

    pub fn open(_ctx: &Ctx, accounts: &mut Open, owner: Id) -> Result {
        let mint = accounts.mint.id();
        accounts.holder.init(&[b"holder", &mint, &owner], Holder { mint, owner, amount: 0 })?;
        Ok(())
    }

    #[derive(Accounts)]
    pub struct CreateMint {
        pub mint: Uninit<Mint>,
    }

    #[derive(Accounts)]
    pub struct Open {
        pub mint: Account<Mint>,
        pub holder: Uninit<Holder>,
    }

    pub fn mint_to(_ctx: &Ctx, accounts: &mut MintTo, amount: u64) -> Result {
        let mint = &mut accounts.mint;
        mint.supply = mint.supply.checked_add(amount).ok_or(Error::OVERFLOW)?;
        accounts.to.amount = accounts.to.amount.checked_add(amount).ok_or(Error::OVERFLOW)?;
        Ok(())
    }

    #[derive(Accounts)]
    pub struct MintTo {
        #[account(mut, signed_by = authority)]
        pub mint: Account<Mint>,
        #[account(mut, constraint = to.mint == mint.id())]
        pub to: Account<Holder>,
    }

    pub fn transfer(ctx: &Ctx, accounts: &mut Transfer, amount: u64) -> Result {
        let (from, to) = (&mut accounts.from, &mut accounts.to);
        from.amount = from.amount.checked_sub(amount).ok_or(TokenError::InsufficientFunds)?;
        to.amount = to.amount.checked_add(amount).ok_or(Error::OVERFLOW)?;
        emit!(ctx, TransferEvent { from: from.owner, to: to.owner, amount })
    }

    #[derive(Accounts)]
    pub struct Transfer {
        #[account(mut, signed_by = owner)]
        pub from: Account<Holder>,
        #[account(mut, constraint = to.mint == from.mint)]
        pub to: Account<Holder>,
    }

    #[event]
    pub struct TransferEvent {
        pub from: Id,
        pub to: Id,
        pub amount: u64,
    }

    #[error_code]
    pub enum TokenError {
        InsufficientFunds,
    }
}
