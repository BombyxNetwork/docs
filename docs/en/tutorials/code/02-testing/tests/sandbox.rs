use bombyx_contract_test::*;

const CREATE_MINT: u8 = 0;
const OPEN: u8 = 1;
const MINT_TO: u8 = 2;
const TRANSFER: u8 = 3;

const MISSING_SIGNER: i32 = 2;
const INSUFFICIENT_FUNDS: i32 = 100;

struct Token {
    sb: Sandbox,
    program: Hash32,
    alice: Address,
    bob: Address,
    alice_holder: Hash32,
    bob_holder: Hash32,
}

impl Token {
    fn new() -> Self {
        let mut sb = Sandbox::new();
        let program = sb.deploy(&wasm!()).unwrap();
        let (authority, alice, bob) = (user(0), user(1), user(2));
        let mint = pda_of(&program, &[b"mint", authority.0.as_bytes()]);
        let holder = |owner: Address| pda_of(&program, &[b"holder", mint.as_bytes(), owner.0.as_bytes()]);
        let (alice_holder, bob_holder) = (holder(alice), holder(bob));
        let mut t = Token { sb, program, alice, bob, alice_holder, bob_holder };

        t.send(vec![w(mint)], Ix::op(CREATE_MINT).id(&authority.0), Some((0, min_balance(41))), authority);
        for (owner, id) in [(alice, alice_holder), (bob, bob_holder)] {
            t.send(vec![r(mint), w(id)], Ix::op(OPEN).id(&owner.0), Some((1, min_balance(73))), owner);
        }
        t.send(vec![w(mint), w(alice_holder)], Ix::op(MINT_TO).u64(1000), None, authority);
        t
    }

    fn send(&mut self, accounts: Vec<AccountMeta>, ix: Ix, deposit: Option<(u8, u64)>, signer: Address) {
        let rep = self.sb.call(&call(self.program, accounts, ix.0, deposit), &[signer]);
        assert!(rep.ok(), "{:?}", rep.failure);
    }

    fn transfer(&mut self, amount: u64, signer: Address) -> Report {
        let accounts = vec![w(self.alice_holder), w(self.bob_holder)];
        self.sb.call(&call(self.program, accounts, Ix::op(TRANSFER).u64(amount).0, None), &[signer])
    }

    fn amount(&self, holder: Hash32) -> u64 {
        let data = &self.sb.account(&holder).unwrap().data;
        u64::from_le_bytes(data[65..73].try_into().unwrap())
    }

    fn holders(&self) -> [Option<Account>; 2] {
        [self.alice_holder, self.bob_holder].map(|id| self.sb.account(&id).cloned())
    }
}

#[test]
fn transfer_moves_tokens_and_emits_event() {
    let mut t = Token::new();
    let rep = t.transfer(400, t.alice);
    assert!(rep.ok(), "{:?}", rep.failure);

    assert_eq!(t.amount(t.alice_holder), 600);
    assert_eq!(t.amount(t.bob_holder), 400);

    let event = [t.alice.0.as_bytes().as_slice(), t.bob.0.as_bytes(), &400u64.to_le_bytes()].concat();
    assert_eq!(events(&rep, "transfer"), vec![event.as_slice()]);
}

#[test]
fn transfer_requires_the_owner() {
    let mut t = Token::new();
    let before = t.holders();

    let rep = t.transfer(1, t.bob);

    assert_eq!(rep.failure, Some(Failure::Exit(MISSING_SIGNER)));
    assert_eq!(t.holders(), before);
}

#[test]
fn transfer_fails_without_funds() {
    let mut t = Token::new();
    let before = t.holders();

    let rep = t.transfer(5000, t.alice);

    assert_eq!(rep.failure, Some(Failure::Exit(INSUFFICIENT_FUNDS)));
    assert_eq!(t.holders(), before);
}
