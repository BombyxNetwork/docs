# Blocks and finality

Bombyx runs two kinds of block:

| | Mining blocks | Ledger blocks |
|---|---|---|
| Interval | About 120 seconds | One 2-second slot each |
| Made by | Miners, with a [proof of useful work](proof-of-useful-work.md) certificate | The slot's leader, chosen from the committee |
| Contains | The block reward and the miner's vote key | Transactions, mining block headers and votes |
| Decides | Issuance, difficulty and committee seats | Order of transactions and their results |

Transactions run only in ledger blocks. Each ledger block also records the newest mining blocks, so the work behind the ledger keeps growing.

## Committee and leaders

Each mining block gives its miner one seat for the next 401 mining blocks. The seats form the committee, which changes every 10 mining blocks (an epoch, about 20 minutes). Seats are held by a **vote key**, separate from spending keys, that the miner's node signs with.

For each slot, one seat is picked at random to lead and sign the ledger block. An offline leader leaves the slot empty. After 30 seconds without a block, recent miners can lead as a backup, so transactions keep flowing as long as anyone mines.

## Finality

Every seat votes on the ledger tip each slot. A ledger block is **final** when:

| Votes | Condition |
|---|---|
| 268 of 401 seats | Always |
| 241 of 401 seats | The block is at least 60 mining blocks deep (about 2 hours) |
| None | The block is at least 720 mining blocks deep (about 24 hours) |

With a healthy committee, blocks are final about 3 seconds after they are made. Final blocks are never reversed, and everything before a final block is final too. Until the first 401 mining blocks exist there is no committee, and blocks become final by depth only.

Before finality, a ledger block can be replaced by a branch with a more recent voted checkpoint or more mining work. Its transactions return to the mempool and are checked again.

| `txstatus` | Meaning |
|---|---|
| `mempool` | Waiting to be included |
| `confirmed`, `"final": false` | In a ledger block that may still be replaced |
| `confirmed`, `"final": true` | Cannot be reversed |

Wait for `final` before acting on large amounts. See [Transaction lifecycle](../developers/transactions.md#confirmed-and-final).

## Rewards

| | |
|---|---|
| Block reward | 10 BOMX per mining block, falling 20% every 262,800 mining blocks to a floor of 1 BOMX |
| Leader fees | Transaction fees go to the seat that led the block |
| Settlement | 500 mining blocks after the block, reward and fees together |

A seat must vote to be paid. In each epoch one slot is sampled at random after the fact. A seat is paid if its vote on the sampled slot was included in at least two thirds of the epochs it could vote in; otherwise its reward and fees are burned. A key that signs two conflicting votes, or two ledger blocks in one slot, loses all its unsettled rewards.

`getseat` in the [Node RPC](../reference/node-rpc.md#getseat) shows a seat as `pending`, `paid` or `burned`.
