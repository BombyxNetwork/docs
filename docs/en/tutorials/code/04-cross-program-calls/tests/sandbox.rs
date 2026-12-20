use bombyx_contract_test::*;
use escrow::{EscrowError, Offer};
use token::{Holder, Mint};

const PRICE: u64 = 200_000_000;

struct Market {
    sb: Sandbox,
    escrow_id: Hash32,
    token_id: Hash32,
    alice: Address,
    bob: Address,
    from: Hash32,
    to: Hash32,
    offer: Hash32,
    vault: Hash32,
}

fn amount(sb: &Sandbox, holder: Hash32) -> u64 {
    sb.state::<Holder>(holder).unwrap().amount
}

fn ok(rep: Report) {
    assert!(rep.ok(), "{:?}", rep.failure);
}

fn setup() -> Market {
    let mut sb = Sandbox::new();
    let token_id = sb.deploy(&build_wasm(env!("CARGO_MANIFEST_DIR"), "token")).unwrap();
    let escrow_id = sb.deploy(&wasm!()).unwrap();
    let (authority, alice, bob) = (user(0), user(1), user(2));
    let mint = pda_of(&token_id, &[b"mint", authority.0.as_bytes()]);
    let holder = |owner: &Hash32| pda_of(&token_id, &[b"holder", mint.as_bytes(), owner.as_bytes()]);
    let offer = pda_of(&escrow_id, &[b"offer", alice.0.as_bytes()]);
    let (from, to, vault) = (holder(&alice.0), holder(&bob.0), holder(&offer));

    ok(sb.send(token_id, token::ix::create_mint(mint, authority).deposit(mint, min_balance(Mint::LEN)), &[authority]));
    for (owner, h) in [(alice.0, from), (bob.0, to), (offer, vault)] {
        ok(sb.send(token_id, token::ix::open(mint, h, owner).deposit(h, min_balance(Holder::LEN)), &[authority]));
    }
    ok(sb.send(token_id, token::ix::mint_to(mint, from, 1000), &[authority]));

    let make = escrow::ix::make(offer, token_id, from, vault, alice, 300, PRICE).deposit(offer, min_balance(Offer::LEN));
    ok(sb.send(escrow_id, make, &[alice]));
    assert_eq!((amount(&sb, from), amount(&sb, vault)), (700, 300));
    Market { sb, escrow_id, token_id, alice, bob, from, to, offer, vault }
}

fn take(m: &mut Market, paid: u64) -> Report {
    let take = escrow::ix::take(m.offer, m.token_id, m.vault, m.to).deposit(m.offer, paid);
    m.sb.send(m.escrow_id, take, &[m.bob])
}

#[test]
fn take_pays_the_maker() {
    let mut m = setup();
    let rep = take(&mut m, PRICE);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!((amount(&m.sb, m.vault), amount(&m.sb, m.to)), (0, 300));
    assert_eq!(rep.appended, vec![(m.alice, min_balance(Offer::LEN) + PRICE)]);
    assert_eq!(m.sb.state::<Offer>(m.offer), None);
}

#[test]
fn underpaid_take_changes_nothing() {
    let mut m = setup();
    let rep = take(&mut m, PRICE - 1);
    assert_eq!(rep.failure, fail(EscrowError::Underpaid));
    assert_eq!((amount(&m.sb, m.vault), amount(&m.sb, m.to)), (300, 0));
    assert!(m.sb.state::<Offer>(m.offer).is_some());
}

#[test]
fn only_the_maker_cancels() {
    let mut m = setup();
    let cancel = escrow::ix::cancel(m.offer, m.token_id, m.vault, m.from);
    assert_eq!(m.sb.send(m.escrow_id, cancel.clone(), &[m.bob]).failure, fail(Error::MISSING_SIGNER));
    ok(m.sb.send(m.escrow_id, cancel, &[m.alice]));
    assert_eq!(amount(&m.sb, m.from), 1000);
}
