# Test the token in the sandbox

Write tests for the token from [Write a token contract](01-token.md). They deploy the contract into a sandbox, the same executor a node runs, without starting a chain.

## Prerequisites

The `token` project from [Write a token contract](01-token.md).

## 1. Write the tests

```bash
cd token
```

Replace `tests/sandbox.rs`:

```rust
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
```

- `wasm!()` builds the contract and `sb.deploy` installs it. `user(n)` is a test address; `user(0)` to `user(2)` play the authority, Alice and Bob.
- `ix::transfer(from, to, amount)` builds an instruction from the contract itself: its accounts in order, then its arguments. `#[program]` generates one builder per instruction.
- `.deposit(id, min_balance(Holder::LEN))` funds the storage deposit of the account the call creates.
- `sb.send` runs the call with the given signers. `Token::new` creates the mint and both holders and mints 1,000 to Alice, at the same PDAs as on chain.
- `sb.state::<Holder>(id)` reads an account as its `#[state]` type, and `rep.events::<TransferEvent>()` returns the events of the call.
- A failed call changes no account. `fail(TokenError::InsufficientFunds)` is the failure a call returns with that error.

## 2. Run them

```bash
reel test
```

```text
test transfer_moves_tokens_and_emits_event ... ok
test transfer_requires_the_owner ... ok
test transfer_fails_without_funds ... ok
…
  "tests": "passed"
```

`reel test` builds the contract and runs `cargo test`. The sandbox skips fees and signature checks; each call takes its signers as a list.

## Next steps

- [Events, IDL and generated clients](03-events-and-clients.md)
- [Testing contracts](../developers/testing.md)
- [Accounts and constraints](../developers/accounts.md)
