#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::{Writer, prelude::*};

#[program]
pub mod escrow {
    use super::*;

    const TRANSFER: u8 = 3;
    const DEPOSIT: u64 = (400 + Offer::LEN as u64) * 1000;

    pub fn make(ctx: &Ctx, accounts: &mut Make, maker: Id, amount: u64, price: u64) -> Result {
        ctx.require_signer(&maker)?;
        let Make { offer, token, from, vault } = accounts;
        let data = Offer { maker, token: token.id(), vault: vault.id(), amount, price };
        let offer = offer.init(&[b"offer", &maker], data)?;
        require!(offer.balance() == DEPOSIT, Error::BAD_ARGUMENT);
        transfer(ctx, *token, *from, *vault, amount, &[])
    }

    pub fn take(ctx: &Ctx, accounts: &mut Take) -> Result {
        let Take { offer, token, vault, to } = accounts;
        let paid = offer.balance().checked_sub(DEPOSIT).ok_or(Error::OVERFLOW)?;
        require!(paid >= offer.price, EscrowError::Underpaid);
        transfer(ctx, *token, *vault, *to, offer.amount, &[&[b"offer", &offer.maker]])?;
        let maker = offer.maker;
        offer.close_withdraw(&maker)
    }

    pub fn cancel(ctx: &Ctx, accounts: &mut Cancel) -> Result {
        let Cancel { offer, token, vault, to } = accounts;
        transfer(ctx, *token, *vault, *to, offer.amount, &[&[b"offer", &offer.maker]])?;
        let maker = offer.maker;
        offer.close_withdraw(&maker)
    }

    fn transfer(ctx: &Ctx, token: Acc, from: Acc, to: Acc, amount: u64, signer: &[&[&[u8]]]) -> Result {
        let mut buf = [0u8; 9];
        let mut w = Writer::new(&mut buf);
        w.u8(TRANSFER)?.u64(amount)?;
        ctx.invoke(token, &[(from, true), (to, true)], w.finish(), signer)
    }

    #[state(tag = b'O')]
    pub struct Offer {
        pub maker: Id,
        pub token: Id,
        pub vault: Id,
        pub amount: u64,
        pub price: u64,
    }

    #[derive(Accounts)]
    pub struct Make {
        pub offer: Uninit<Offer>,
        #[account(constraint = token.is_program())]
        pub token: Acc,
        #[account(mut)]
        pub from: Acc,
        #[account(mut)]
        pub vault: Acc,
    }

    #[derive(Accounts)]
    pub struct Take {
        #[account(mut)]
        pub offer: Account<Offer>,
        #[account(address = offer.token)]
        pub token: Acc,
        #[account(mut, address = offer.vault)]
        pub vault: Acc,
        #[account(mut)]
        pub to: Acc,
    }

    #[derive(Accounts)]
    pub struct Cancel {
        #[account(mut, signed_by = maker)]
        pub offer: Account<Offer>,
        #[account(address = offer.token)]
        pub token: Acc,
        #[account(mut, address = offer.vault)]
        pub vault: Acc,
        #[account(mut)]
        pub to: Acc,
    }

    #[error_code]
    pub enum EscrowError {
        Underpaid,
    }
}
