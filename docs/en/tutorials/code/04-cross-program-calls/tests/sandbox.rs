use bombyx_contract_test::*;

const OFFER_LEN: usize = 1 + 32 * 3 + 8 * 2;
const HOLDER_LEN: usize = 1 + 32 * 2 + 8;
const PRICE: u64 = 200_000_000;
const UNDERPAID: i32 = 100;

struct Market {
    sb: Sandbox,
    escrow: Hash32,
    token: Hash32,
    alice: Address,
    bob: Address,
    from: Hash32,
    to: Hash32,
    offer: Hash32,
    vault: Hash32,
}

fn amount(sb: &Sandbox, holder: &Hash32) -> u64 {
    u64::from_le_bytes(sb.account(holder).unwrap().data[65..73].try_into().unwrap())
}

fn ok(rep: Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
}

fn setup() -> Market {
    let mut sb = Sandbox::new();
    let token = sb.deploy(&build_wasm(env!("CARGO_MANIFEST_DIR"), "token")).unwrap();
    let escrow = sb.deploy(&wasm!()).unwrap();
    let (authority, alice, bob) = (user(0), user(1), user(2));
    let mint = pda_of(&token, &[b"mint", authority.0.as_bytes()]);
    let holder = |owner: &Hash32| pda_of(&token, &[b"holder", mint.as_bytes(), owner.as_bytes()]);
    let offer = pda_of(&escrow, &[b"offer", alice.0.as_bytes()]);
    let (from, to, vault) = (holder(&alice.0), holder(&bob.0), holder(&offer));

    ok(sb.call(&call(token, vec![w(mint)], Ix::op(0).id(&authority.0).0, Some((0, min_balance(41)))), &[authority]));
    for (owner, h) in [(alice.0, from), (bob.0, to), (offer, vault)] {
        let body = call(token, vec![r(mint), w(h)], Ix::op(1).id(&owner).0, Some((1, min_balance(HOLDER_LEN))));
        ok(sb.call(&body, &[authority]));
    }
    ok(sb.call(&call(token, vec![w(mint), w(from)], Ix::op(2).u64(1000).0, None), &[authority]));

    let accounts = vec![w(offer), r(token), w(from), w(vault)];
    let ix = Ix::op(0).id(&alice.0).u64(300).u64(PRICE).0;
    ok(sb.call(&call(escrow, accounts, ix, Some((0, min_balance(OFFER_LEN)))), &[alice]));
    assert_eq!((amount(&sb, &from), amount(&sb, &vault)), (700, 300));
    Market { sb, escrow, token, alice, bob, from, to, offer, vault }
}

fn take(m: &mut Market, paid: u64) -> Report {
    let accounts = vec![w(m.offer), r(m.token), w(m.vault), w(m.to)];
    m.sb.call(&call(m.escrow, accounts, Ix::op(1).0, Some((0, paid))), &[m.bob])
}

#[test]
fn take_pays_the_maker() {
    let mut m = setup();
    let rep = take(&mut m, PRICE);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!((amount(&m.sb, &m.vault), amount(&m.sb, &m.to)), (0, 300));
    assert_eq!(rep.appended, vec![(m.alice, min_balance(OFFER_LEN) + PRICE)]);
    assert!(m.sb.account(&m.offer).is_none());
}

#[test]
fn underpaid_take_changes_nothing() {
    let mut m = setup();
    let rep = take(&mut m, PRICE - 1);
    assert_eq!(rep.failure, Some(Failure::Exit(UNDERPAID)));
    assert_eq!((amount(&m.sb, &m.vault), amount(&m.sb, &m.to)), (300, 0));
    assert!(m.sb.account(&m.offer).is_some());
}

#[test]
fn only_the_maker_cancels() {
    let mut m = setup();
    let accounts = vec![w(m.offer), r(m.token), w(m.vault), w(m.from)];
    let body = call(m.escrow, accounts, Ix::op(2).0, None);
    assert_eq!(m.sb.call(&body, &[m.bob]).failure, Some(Failure::Exit(2)));
    ok(m.sb.call(&body, &[m.alice]));
    assert_eq!(amount(&m.sb, &m.from), 1000);
}
