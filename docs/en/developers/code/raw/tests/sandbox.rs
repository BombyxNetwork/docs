use bombyx_contract_test::*;

fn sum(sb: &mut Sandbox, program: Hash32, data: Ix) -> Report {
    sb.call(&call(program, vec![], data.0, None), &[])
}

#[test]
fn sum_reads_a_list_and_rejects_bad_input() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let rep = sum(&mut sb, program, Ix::op(0).u8(3).u64(2).u64(3).u64(5));
    assert_eq!(rep.return_data, [&[3u8][..], &10u64.to_le_bytes()].concat());
    assert_eq!(sum(&mut sb, program, Ix::op(0).u8(0)).return_data, [0u8; 9]);
    assert_eq!(sum(&mut sb, program, Ix::op(0).u8(2).u64(1)).failure, fail(Error::BAD_INSTRUCTION));
    assert_eq!(sum(&mut sb, program, Ix::op(0).u8(1).u64(1).u8(0)).failure, fail(Error::BAD_INSTRUCTION));
    assert_eq!(sum(&mut sb, program, Ix::op(0).u8(2).u64(u64::MAX).u64(1)).failure, fail(Error::OVERFLOW));
    assert_eq!(sum(&mut sb, program, Ix::op(1)).failure, fail(Error::BAD_INSTRUCTION));
}

#[test]
fn tally_uses_raw_accounts() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let (alice, bob) = (user(1), user(2));
    let tally = pda_of(&program, &[b"tally", alice.0.as_bytes()]);
    let other = pda_of(&program, &[b"tally", bob.0.as_bytes()]);
    let create = |owner: &Address| Ix::op(1).id(&owner.0).0;
    let bump = |owner: &Address, by: u64| Ix::op(2).id(&owner.0).u64(by).0;
    assert!(sb.call(&call(program, vec![w(tally)], create(&alice), Some((0, min_balance(8)))), &[alice]).ok());
    assert!(sb.call(&call(program, vec![w(other)], create(&bob), Some((0, min_balance(8)))), &[bob]).ok());
    assert!(sb.call(&call(program, vec![w(tally)], bump(&alice, 7), None), &[alice]).ok());
    assert_eq!(sb.account(&tally).unwrap().data, 7u64.to_le_bytes());
    assert_eq!(sb.call(&call(program, vec![w(other)], bump(&alice, 1), None), &[alice]).failure, fail(Error::WRONG_ACCOUNT));
    assert_eq!(sb.call(&call(program, vec![r(tally)], bump(&alice, 1), None), &[alice]).failure, fail(Error::NOT_WRITABLE));
    assert_eq!(sb.call(&call(program, vec![w(tally)], bump(&alice, 1), None), &[bob]).failure, fail(Error::MISSING_SIGNER));
}
