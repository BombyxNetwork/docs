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
