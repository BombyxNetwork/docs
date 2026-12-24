#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::Hash;
use bombyx_contract::prelude::*;

#[program]
pub mod notes {
    use super::*;

    pub fn create(ctx: &Ctx, accounts: &mut Create, owner: Id, tag: [u8; 4], title: Bytes<32>, public: bool) -> Result {
        ctx.require_signer(&owner)?;
        require!(!title.is_empty(), NoteError::EmptyTitle);
        let note = Note {
            owner,
            tag,
            title,
            digest: ctx.sha384(b"note", &title),
            public,
            created: ctx.mining_height(),
        };
        accounts.note.init(&[b"note", &owner, &tag], note)?;
        emit!(ctx, CreatedEvent { note: accounts.note.id(), owner })
    }

    pub fn rename(ctx: &Ctx, accounts: &mut Rename, title: Bytes<32>) -> Result {
        let note = &mut accounts.note;
        require!(!title.is_empty(), NoteError::EmptyTitle);
        note.title = title;
        note.digest = ctx.sha384(b"note", &title);
        Ok(())
    }

    pub fn delete(_ctx: &Ctx, accounts: &mut Delete) -> Result {
        let owner = accounts.note.owner;
        accounts.note.close_withdraw(&owner)
    }

    pub fn digest(ctx: &Ctx, accounts: &mut Read) -> Result {
        ctx.set_return(&accounts.note.digest);
        Ok(())
    }

    pub fn clock(ctx: &Ctx) -> Result {
        let mut buf = [0u8; 24];
        let mut w = Writer::new(&mut buf);
        w.u64(ctx.height())?.u64(ctx.mining_height())?.u64(ctx.time())?;
        ctx.set_return(w.finish());
        Ok(())
    }

    pub fn whoami(ctx: &Ctx) -> Result {
        require!(ctx.signer_count() > 0, Error::MISSING_SIGNER);
        ctx.set_return(&ctx.signer(0));
        Ok(())
    }

    pub fn add(ctx: &Ctx, a: u64, b: u64) -> Result {
        let sum = a.checked_add(b).ok_or(Error::OVERFLOW)?;
        ctx.set_return(&sum.to_le_bytes());
        Ok(())
    }

    pub fn check(ctx: &Ctx, key: [u8; 1952], msg: Hash, sig: [u8; 3309]) -> Result {
        require!(ctx.verify_mldsa(&key, &msg, &sig), NoteError::BadSignature);
        Ok(())
    }

    pub fn find(ctx: &Ctx, owner: Id, tag: [u8; 4]) -> Result {
        let id = ctx.pda(ctx.program_id(), &[b"note", &owner, &tag])?;
        ctx.set_return(&id);
        Ok(())
    }

    #[state(tag = b'N')]
    pub struct Note {
        pub owner: Id,
        pub tag: [u8; 4],
        pub title: Bytes<32>,
        pub digest: Hash,
        pub public: bool,
        pub created: u64,
    }

    #[derive(Accounts)]
    pub struct Create {
        pub note: Uninit<Note>,
    }

    #[derive(Accounts)]
    pub struct Rename {
        #[account(mut, signed_by = owner)]
        pub note: Account<Note>,
    }

    #[derive(Accounts)]
    pub struct Delete {
        #[account(mut, signed_by = owner)]
        pub note: Account<Note>,
    }

    #[derive(Accounts)]
    pub struct Read {
        pub note: Account<Note>,
    }

    #[event]
    pub struct CreatedEvent {
        pub note: Id,
        pub owner: Id,
    }

    #[error_code]
    pub enum NoteError {
        EmptyTitle,
        BadSignature,
    }
}
