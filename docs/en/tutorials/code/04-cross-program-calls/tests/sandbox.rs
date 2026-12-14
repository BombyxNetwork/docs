use bombyx_contract_test::*;

#[test]
fn create_requires_maker_and_refunds_deposit() {
    let mut sb = Sandbox::new();
    let program = sb.deploy(&wasm!()).unwrap();
    let (maker, payer) = (user(1), user(2));
    let offer = pda_of(&program, &[b"offer", maker.0.as_bytes(), b"x"]);
    let token_program = Hash32([11; 32]);
    let mint = Hash32([12; 32]);
    let holder = Hash32([13; 32]);
    let source = Hash32([14; 32]);
    let deposit = min_balance(187) + min_balance(73);
    let ix = Ix::op(0).short(b"x").id(&maker.0).u64(300).u8(0).id(&Hash32([0; 32])).u64(50_000_000).u64(0);
    let rep = sb.call(&call(program, vec![w(offer), r(token_program), r(mint), w(holder), w(source)], ix.0, Some((0, deposit))), &[payer]);
    assert_eq!(rep.failure, Some(Failure::Exit(2)));
    assert_eq!(rep.appended, vec![(payer, deposit)]);
    assert!(rep.logs.is_empty());
    for id in [offer, token_program, mint, holder, source] {
        assert!(sb.account(&id).is_none());
    }
}
