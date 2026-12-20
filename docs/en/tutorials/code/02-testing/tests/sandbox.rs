use bombyx_contract_test::*;
use token::{Holder, Mint, TokenError, TransferEvent, ix};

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

        t.send(ix::create_mint(mint, authority).deposit(mint, min_balance(Mint::LEN)), authority);
        for (owner, id) in [(alice, alice_holder), (bob, bob_holder)] {
            t.send(ix::open(mint, id, owner).deposit(id, min_balance(Holder::LEN)), owner);
        }
        t.send(ix::mint_to(mint, alice_holder, 1000), authority);
        t
    }

    fn send(&mut self, ix: Instruction, signer: Address) {
        let rep = self.sb.send(self.program, ix, &[signer]);
        assert!(rep.ok(), "{:?}", rep.failure);
    }

    fn transfer(&mut self, amount: u64, signer: Address) -> Report {
        self.sb.send(self.program, ix::transfer(self.alice_holder, self.bob_holder, amount), &[signer])
    }

    fn amount(&self, holder: Hash32) -> u64 {
        self.sb.state::<Holder>(holder).unwrap().amount
    }

    fn holders(&self) -> [Option<Holder>; 2] {
        [self.alice_holder, self.bob_holder].map(|id| self.sb.state(id))
    }
}

#[test]
fn transfer_moves_tokens_and_emits_event() {
    let mut t = Token::new();
    let rep = t.transfer(400, t.alice);
    assert!(rep.ok(), "{:?}", rep.failure);

    assert_eq!(t.amount(t.alice_holder), 600);
    assert_eq!(t.amount(t.bob_holder), 400);

    let event = TransferEvent { from: t.alice.into(), to: t.bob.into(), amount: 400 };
    assert_eq!(rep.events::<TransferEvent>(), [event]);
}

#[test]
fn transfer_requires_the_owner() {
    let mut t = Token::new();
    let before = t.holders();

    let rep = t.transfer(1, t.bob);

    assert_eq!(rep.failure, fail(Error::MISSING_SIGNER));
    assert_eq!(t.holders(), before);
}

#[test]
fn transfer_fails_without_funds() {
    let mut t = Token::new();
    let before = t.holders();

    let rep = t.transfer(5000, t.alice);

    assert_eq!(rep.failure, fail(TokenError::InsufficientFunds));
    assert_eq!(t.holders(), before);
}
