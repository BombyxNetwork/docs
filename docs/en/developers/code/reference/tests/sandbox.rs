use bombyx_contract::{Bytes, Reader};
use bombyx_contract_test::*;
use reference::{CreatedEvent, Note, NoteError, ix};

fn title(s: &str) -> Bytes<32> {
    Bytes::new(s.as_bytes()).unwrap()
}

fn setup() -> (Sandbox, Hash32, Address, Hash32) {
    let mut sb = Sandbox::new();
    sb.env.height = 500;
    sb.env.mining_height = 40;
    sb.env.time = 1_766_000_000;
    let program = sb.deploy(&wasm!()).unwrap();
    let alice = user(1);
    let note = pda_of(&program, &[b"note", alice.0.as_bytes(), b"todo"]);
    let create = ix::create(note, alice, *b"todo", title("Buy milk"), true).deposit(note, min_balance(Note::LEN));
    let rep = sb.send(program, create, &[alice]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(rep.events::<CreatedEvent>(), [CreatedEvent { note: note.into(), owner: alice.into() }]);
    (sb, program, alice, note)
}

#[test]
fn create_stores_every_type() {
    let (sb, _, alice, note) = setup();
    let n = sb.state::<Note>(note).unwrap();
    assert_eq!((n.owner, n.tag, &*n.title, n.public, n.created), (alice.into(), *b"todo", &b"Buy milk"[..], true, 40));
    assert_eq!(Note::LEN, 1 + 32 + 4 + 33 + 48 + 1 + 8);
}

#[test]
fn rename_needs_the_owner_and_a_title() {
    let (mut sb, program, alice, note) = setup();
    let before = sb.state::<Note>(note);
    assert_eq!(sb.send(program, ix::rename(note, title("x")), &[user(2)]).failure, fail(Error::MISSING_SIGNER));
    assert_eq!(sb.send(program, ix::rename(note, title("")), &[alice]).failure, fail(NoteError::EmptyTitle));
    assert_eq!(sb.state::<Note>(note), before);
    let old = sb.send(program, ix::digest(note), &[]).return_data;
    assert!(sb.send(program, ix::rename(note, title("Buy oat milk")), &[alice]).ok());
    let new = sb.send(program, ix::digest(note), &[]).return_data;
    assert_eq!((old.len(), new.len()), (48, 48));
    assert_ne!(old, new);
    assert_eq!(&*sb.state::<Note>(note).unwrap().title, b"Buy oat milk");
}

#[test]
fn clock_whoami_and_find() {
    let (mut sb, program, alice, note) = setup();
    let rep = sb.send(program, ix::clock(), &[]);
    let mut r = Reader::new(&rep.return_data);
    let (height, mining_height, time) = (r.u64().unwrap(), r.u64().unwrap(), r.u64().unwrap());
    r.finish().unwrap();
    assert_eq!((height, mining_height, time), (500, 40, 1_766_000_000));
    assert_eq!(sb.send(program, ix::whoami(), &[alice]).return_data, alice.0.as_bytes());
    assert_eq!(sb.send(program, ix::whoami(), &[]).failure, fail(Error::MISSING_SIGNER));
    assert_eq!(sb.send(program, ix::find(alice, *b"todo"), &[]).return_data, note.as_bytes());
}

#[test]
fn add_checks_overflow() {
    let (mut sb, program, _, _) = setup();
    assert_eq!(ix::add(2, 3).data[1..], [2u64.to_le_bytes(), 3u64.to_le_bytes()].concat());
    assert_eq!(sb.send(program, ix::add(2, 3), &[]).return_data, 5u64.to_le_bytes());
    assert_eq!(sb.send(program, ix::add(u64::MAX, 1), &[]).failure, fail(Error::OVERFLOW));
}

#[test]
fn delete_returns_the_deposit_to_the_owner() {
    let (mut sb, program, alice, note) = setup();
    assert_eq!(sb.send(program, ix::delete(note), &[user(2)]).failure, fail(Error::MISSING_SIGNER));
    let rep = sb.send(program, ix::delete(note), &[alice]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert_eq!(rep.appended, [(alice, min_balance(Note::LEN))]);
    assert!(sb.state::<Note>(note).is_none());
    assert_eq!(sb.send(program, ix::delete(note), &[alice]).failure, fail(Error::WRONG_ACCOUNT));
}

#[test]
fn rename_fits_a_gas_budget() {
    let (mut sb, program, alice, note) = setup();
    let rep = sb.send(program, ix::rename(note, title("Buy oat milk")), &[alice]);
    assert!(rep.ok(), "{:?}", rep.failure);
    assert!(rep.gas_used < 600_000, "rename used {} gas", rep.gas_used);
}

#[test]
fn check_takes_a_signature_as_an_argument() {
    let (mut sb, program, ..) = setup();
    let k = keypair(7);
    let key = *k.public_key().as_bytes();
    let msg = [9u8; 48];
    let sig = contract_sign(&program, &k, &msg);
    assert!(sb.send(program, ix::check(key, msg, sig), &[]).ok());
    let other = contract_sign(&Hash32([1; 32]), &k, &msg);
    assert_eq!(sb.send(program, ix::check(key, msg, other), &[]).failure, fail(NoteError::BadSignature));
    assert_eq!(sb.send(program, ix::check(key, [8; 48], sig), &[]).failure, fail(NoteError::BadSignature));
}
