use bombyx_contract_test::*;

#[test]
fn two_of_three_withdrawal() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let (alice, bob, carol, recipient) = (user(1), user(2), user(3), user(4));
    let mut members = [0u8; 256];
    for (i, member) in [alice, bob, carol].iter().enumerate() {
        members[32 * i..32 * (i + 1)].copy_from_slice(member.0.as_bytes());
    }
    let vault = pda_of(&program, &[b"msig", alice.0.as_bytes(), b"ops"]);
    let minimum = min_balance(44 + 32 * 3);
    let rep = sb.call(&call(program, vec![w(vault)], Ix::op(0).short(b"ops").u8(2).u8(3).raw(&members).0, Some((0, minimum))), &[alice]);
    assert!(rep.ok(), "{:?}", rep.failure);
    let rep = sb.call(&call(program, vec![w(vault)], Ix::op(1).0, Some((0, 500_000_000))), &[carol]);
    assert!(rep.ok(), "{:?}", rep.failure);

    let proposal = pda_of(&program, &[b"prop", vault.as_bytes(), &0u64.to_le_bytes()]);
    let zero = Hash32([0; 32]);
    let ix = Ix::op(2).id(&alice.0).u8(0).id(&zero).id(&zero).id(&recipient.0).u64(200_000_000).u64(100_000);
    let rep = sb.call(&call(program, vec![w(vault), w(proposal)], ix.0, Some((1, min_balance(187)))), &[alice]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(sb.account(&proposal).unwrap().data[81], 1);
    let before = sb.account(&vault).unwrap().clone();
    let rep = sb.call(&call(program, vec![w(vault), w(proposal)], Ix::op(5).0, None), &[carol]);
    assert_eq!(rep.failure, Some(Failure::Exit(103)));
    assert_eq!(sb.account(&vault), Some(&before));
    assert!(sb.account(&proposal).is_some());

    let rep = sb.call(&call(program, vec![r(vault), w(proposal)], Ix::op(3).id(&bob.0).0, None), &[bob]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(sb.account(&proposal).unwrap().data[81], 3);
    let rep = sb.call(&call(program, vec![w(vault), w(proposal)], Ix::op(5).0, None), &[carol]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(rep.appended, vec![(recipient, 200_000_000), (alice, min_balance(187))]);
    assert_eq!(sb.account(&vault).unwrap().balance, minimum + 300_000_000);
    assert!(sb.account(&proposal).is_none());
    let mut expected = vault.as_bytes().to_vec();
    expected.extend_from_slice(&0u64.to_le_bytes());
    assert_eq!(events(&rep, "executed"), vec![expected.as_slice()]);
    assert!(rep.logs.iter().all(|log| log.program == program));
}
