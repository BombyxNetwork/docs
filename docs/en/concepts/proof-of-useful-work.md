# Proof of useful work

Most of the computation in a language model is matrix multiplication. Bombyx uses those multiplications as its proof of work: the same computation that answers a customer's request is also an attempt to find a block.

## From inference to a block

![From inference to a block](img/pouw-flow.svg)

1. **The node prepares a block template.** It selects transactions and builds a header. The header commits to the miner's payout address, the parent block, and the difficulty target.
2. **The header seeds noise.** The miner derives noise from the header and from the two matrices, then adds it to the matrices before multiplying them. Because the noise depends on the header, work done for one block cannot be reused for another block, payout address, or network.
3. **Each tile is a lottery ticket.** The product is split into small tiles, and each tile is hashed. A tile wins if its hash is below the target.
4. **A winning tile becomes a certificate.** The miner generates a zero-knowledge proof that the multiplication was done correctly and that the tile won.
5. **Nodes verify the certificate.** Verification does not repeat the multiplication and does not need the model or a GPU.

Most tiles do not win, and no proof is generated for them.

## Why the customer still gets the right answer

The noise is removed after the multiplication. All of the arithmetic is on integers, so the result is identical, bit for bit, to the same multiplication without noise. Mining does not change the model's output.

To use integers, the model's activations and weights are quantized to 7 bits. This quantization can make the model's output differ from that of the original floating-point model. The mining noise adds no further difference.

## What can be mined

A multiplication of an *m × k* matrix by a *k × n* matrix can be mined when:

- *m* and *n* are at least 74.
- *k* is a multiple of 64, from 1,024 to 65,536.

During inference, *m* is the number of tokens processed together and *k* is the input width of the layer. This has two practical consequences:

- **Reading the prompt is mineable; writing the answer one token at a time is not.** Prompt tokens are processed together, while output tokens are normally produced one by one. Tasks with long inputs and short outputs, such as summarizing or extracting data, give the most mining work. Batching many outputs together also helps.
- **Small models qualify.** Models with a hidden size of 1,024 or more can mine in their linear layers.

Multiplications that do not qualify run normally and return the same results.

When there are no customer orders, miners run the same kind of computation on other matrices. The rules and rewards are the same.

## Hardware

Nodes check only the integer result, so consensus does not depend on the device that produced it. Any device that multiplies integers correctly gets the same result. A miner's expected reward depends only on its share of the network's total work.

## Certificates

A certificate is about 230 KB and takes a few seconds to generate on a CPU. The proof system is based on hashes (STARK/FRI) and does not use elliptic curves or pairings.

A block's ID does not include the proof bytes. Generating a second proof for the same work does not create another block or another chance to win.

## Difficulty and rewards

The network adjusts the target at every mining block to keep the average interval at 120 seconds. When several chains exist, nodes follow the one with the most accumulated work.

The miner of a mining block receives:

| Income | Amount |
|---|---|
| Block reward | 10 BOMX at first, falling 20% every 262,800 mining blocks to a floor of 1 BOMX |
| Transaction fees | All fees in the ledger blocks it leads |
| Order fees | 2% of each order payment settled in those ledger blocks |

These are paid to the template's payout address when the block settles, 500 mining blocks later, and can be spent from then on. A block whose vote key did not take part in voting has its reward and fees burned instead.

## Pools

Finding a block alone can take a long time. In a pool, miners submit **shares**: work that meets an easier target. The pool checks each share and pays miners in proportion to their recent work, a method called pay per last *N* shares (PPLNS). When a share also meets the network target, the pool publishes the block.

A share can be sent in two forms:

| Form | Who generates the proof | Trade-off |
|---|---|---|
| Certificate | The miner, for every share | The pool does not see the computation's data; uses more CPU on the miner |
| Plain share | The pool, only when a share wins a block | Much less CPU on the miner; the pool sees part of the computation's input |

Shares are signed by the miner's key, so nobody can claim another miner's share.

## Local networks

A local network built from source uses a simple hash puzzle in place of certificates, so you can produce blocks on a laptop.

## Next steps

- [Mining](../guides/mining.md): set up a miner
- [Pool API](../specs/pool-api.md): shares and payouts
- [AI service orders](ai-orders.md): how customers pay for inference
