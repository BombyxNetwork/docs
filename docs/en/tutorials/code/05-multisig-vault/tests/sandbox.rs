use bombyx_contract_test::*;
use multisig::{Proposal, Vault, VaultError, ix};

const FUNDS: u64 = 1_000_000_000;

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
    let create = ix::create(vault, a, b, c).deposit(vault, min_balance(Vault::LEN) + FUNDS);
    let rep = sb.send(program, create, &[a]);
    assert!(rep.ok(), "{:?}", rep.failure);
    let proposal = pda_of(&program, &[b"proposal", vault.as_bytes(), &0u64.to_le_bytes()]);
    let propose = ix::propose(vault, proposal, a, user(4), FUNDS / 4).deposit(proposal, min_balance(Proposal::LEN));
    let rep = sb.send(program, propose, &[a]);
    assert!(rep.ok(), "{:?}", rep.failure);
    Setup { sb, program, vault, proposal }
}

fn approve(s: &mut Setup, i: u8) -> Report {
    s.sb.send(s.program, ix::approve(s.vault, s.proposal, user(i)), &[user(i)])
}

fn execute(s: &mut Setup) -> Report {
    s.sb.send(s.program, ix::execute(s.vault, s.proposal), &[user(9)])
}

#[test]
fn two_of_three_pays_once() {
    let mut s = setup();
    assert_eq!(execute(&mut s).failure, fail(VaultError::NotEnoughApprovals));
    assert!(approve(&mut s, 2).ok());
    let rep = execute(&mut s);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(rep.appended, vec![(user(4), FUNDS / 4)]);
    assert_eq!(execute(&mut s).failure, fail(VaultError::AlreadyExecuted));
}

#[test]
fn outsiders_cannot_approve() {
    let mut s = setup();
    assert_eq!(approve(&mut s, 5).failure, fail(VaultError::NotMember));
    assert_eq!(execute(&mut s).failure, fail(VaultError::NotEnoughApprovals));
}
