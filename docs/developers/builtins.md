# 内置函数

合约能向链请求的一切，集中在这一页。细节见 [`Ctx`](ctx.md)、[账户](accounts.md)和 [`Reader` 与 `Writer`](encoding.md)。

| 分组 | 函数 | 返回或作用 |
|---|---|---|
| 调用方 | `ctx.signer_count()`、`ctx.signer(k)` | 谁签了名，已排序 |
| | `ctx.is_signer(&id)`、`ctx.require_signer(&id)` | `id` 是否签名 |
| | `ctx.program_id()` | 本程序的 ID |
| 区块 | `ctx.height()` | 账本高度，约 2 秒一次 |
| | `ctx.mining_height()` | 挖矿区块高度，约 120 秒一次。截止时间用它 |
| | `ctx.time()` | 区块时间戳，单位秒，校验宽松 |
| 账户 | `ctx.account(i)` | 调用方传入的第 `i` 个账户 |
| | `acc.id()`、`acc.owner()`、`acc.balance()`、`acc.len()` | ID、所有者程序、余额（atom）、数据长度 |
| | `acc.read(…)`、`acc.write(…)`、`acc.resize(len)` | 读写数据。任何账户都可读，只有本程序拥有的可写 |
| | `acc.create_pda(seeds, space)` | 创建归本程序所有的账户 |
| | `acc.close(to)`、`acc.close_withdraw(&address)` | 删除账户并转走其 BOMX |
| BOMX | `acc.transfer(to, atoms)` | 在账户之间转移 BOMX |
| | `acc.withdraw(&address, atoms)` | 把 BOMX 付给钱包地址 |
| 地址 | `ctx.pda(&program, seeds)` | 程序派生地址 |
| 密码学 | `ctx.sha384(domain, data)` | 48 字节哈希 |
| | `ctx.verify_mldsa(&pk, &msg, &sig)` | ML-DSA-65 签名是否有效 |
| 其他程序 | `ctx.invoke(program, accounts, data, pda_signers)` | 调用另一个程序，并替本程序的 PDA 签名 |
| | `ctx.set_return(data)`、`ctx.return_data(&mut buf)` | 向调用方返回数据；读取被调程序的返回数据 |
| 输出 | `emit!(ctx, Event { … })` | 客户端可按名字解码的事件 |
| | `ctx.log(msg)` | 调试日志 |
| 失败 | `require!(cond, err)`、`return Err(err)` | 以退出码失败，撤销全部改动 |
| | `abort(code)` | 立即失败 |

## 从 Solidity 或 Solana 迁移

| Solidity | Solana | Bombyx |
|---|---|---|
| `msg.sender` | 签名者账户 | `ctx.signer(k)`，或用 `ctx.require_signer(&owner)` 检查存下的所有者 |
| `msg.value` | 向账户的系统转账 | 调用存入：账户 `balance()` 超出程序记下金额的部分 |
| `block.number` | `Clock::slot` | `ctx.height()`；截止时间用 `ctx.mining_height()` |
| `block.timestamp` | `Clock::unix_timestamp` | `ctx.time()` |
| `keccak256` | `hash` | `ctx.sha384(domain, data)` |
| `ecrecover` | Ed25519 程序 | `ctx.verify_mldsa(&pk, &msg, &sig)` |
| `payable(a).transfer(x)` | 系统程序转账 | `acc.withdraw(&address, atoms)` |
| 存储变量 | 账户数据 | `#[state]` 账户 |
| `mapping(k => v)` | 每个键一个 PDA | 每个键一个 PDA：`init(&[b"name", &key], value)` |
| `CREATE2` 地址 | `find_program_address` | `ctx.pda(&program, seeds)` |
| 外部调用 | `invoke_signed` | `ctx.invoke(…)` |
| `emit` | `emit!` | `emit!` |
| `require`、`revert` | `require!`、`Err` | `require!`、`Err` |
| `abi.encode` | Borsh | 参数和状态自动编码；其余用 `Writer` 和 `Reader` |
| 可升级代理 | 升级权限 | 没有：程序不可修改。部署新程序并迁移状态 |

## 没有内置的

| 没有的 | 原因 | 替代做法 |
|---|---|---|
| 随机数、区块哈希 | 矿工可以操纵 | 提交-揭示：用户先提交秘密的 `sha384`，之后再揭示 |
| 其他哈希（SHA-256、Keccak） | 全链统一用 SHA-384 | `sha384`。链下按同样的带域构造计算 |
| ECDSA、Ed25519 签名 | 只接受后量子签名 | ML-DSA-65 密钥 |
| 浮点数 | 每个节点的结果必须完全一致 | 用最小单位的整数，配合 `checked_*` 运算 |
| 字符串、动态数组 | 账户布局固定 | `Bytes<N>`、`[u8; N]`，或调整账户大小后用 `Reader` 读取 |
| 钱包余额 | 钱包持有的是输出，不是账户 | 让用户存入某个账户 |
| 定时器 | 没人调用就不会执行 | 一条在 `mining_height()` 截止后任何人都能调用的指令 |
