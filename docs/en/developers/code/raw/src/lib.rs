#![cfg_attr(target_arch = "wasm32", no_std)]

use bombyx_contract::{Ctx, Error, Reader, Result, Writer, entrypoint};

entrypoint!(process);

fn process(ctx: &Ctx, input: &[u8]) -> Result {
    let mut r = Reader::new(input);
    match r.u8()? {
        0 => {
            let n = r.u8()?;
            let mut total: u64 = 0;
            for _ in 0..n {
                total = total.checked_add(r.u64()?).ok_or(Error::OVERFLOW)?;
            }
            r.finish()?;
            let mut buf = [0u8; 9];
            let mut w = Writer::new(&mut buf);
            w.u8(n)?.u64(total)?;
            ctx.set_return(w.finish());
            Ok(())
        }
        1 => {
            let owner = r.id()?;
            r.finish()?;
            ctx.require_signer(&owner)?;
            ctx.account(0)?.create_pda(&[b"tally", &owner], 8)
        }
        2 => {
            let owner = r.id()?;
            let by = r.u64()?;
            r.finish()?;
            ctx.require_signer(&owner)?;
            let tally = ctx.account(0)?.expect_owned(ctx)?.expect_writable()?;
            tally.expect_id(&ctx.pda(ctx.program_id(), &[b"tally", &owner])?)?;
            let value = tally.read_u64(0).checked_add(by).ok_or(Error::OVERFLOW)?;
            tally.write_u64(0, value);
            Ok(())
        }
        _ => Err(Error::BAD_INSTRUCTION),
    }
}
