# 在沙箱中测试代币

为[编写代币合约](01-token.md)中的代币编写测试。测试把合约部署到沙箱中运行，沙箱与节点使用同一个执行器，无需启动链。

## 准备工作

[编写代币合约](01-token.md)中的 `token` 项目。

## 1. 编写测试

```bash
cd token
```

替换 `tests/sandbox.rs`：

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

- `wasm!()` 构建合约，`sb.deploy` 安装合约。`user(n)` 是测试地址，`user(0)` 到 `user(2)` 分别是铸币权限方、Alice 和 Bob。
- `ix::transfer(from, to, amount)` 直接用合约本身构造指令：先按顺序传账户，再传参数。`#[program]` 为每条指令生成一个构造函数。
- `.deposit(id, min_balance(Holder::LEN))` 为调用新建的账户存入存储押金。
- `sb.send` 以给定的签名者执行调用。`Token::new` 创建铸币账户和两个持有账户，并给 Alice 铸 1,000 个代币，账户地址与链上的 PDA 相同。
- `sb.state::<Holder>(id)` 按 `#[state]` 类型读取账户，`rep.events::<TransferEvent>()` 返回本次调用的事件。
- 失败的调用不改变任何账户。`fail(TokenError::InsufficientFunds)` 表示调用以该错误失败。

## 2. 运行测试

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

`reel test` 构建合约并运行 `cargo test`。沙箱不收手续费、不验签名，每次调用直接传入签名者列表。

## 后续步骤

- [事件、IDL 和生成的客户端](03-events-and-clients.md)
- [测试合约](../developers/testing.md)
- [账户与约束](../developers/accounts.md)
