# AI service orders

An order is an on-chain agreement between a customer who wants inference and a provider who runs it. It works like a payment channel: the money is locked once, most of the exchange happens off chain, and the chain steps in only to settle or to resolve a disagreement.

## Why orders exist

Paying for AI work has a basic problem. If the customer pays first, the provider can walk away. If the provider delivers first, the customer can take the result and refuse to pay. Orders solve this with four tools:

- **Escrow**: the customer's budget is locked on chain before any work starts.
- **Small steps**: work is split into micro-batches. The customer approves the price of each one before the provider starts it, so neither side is ever exposed for more than one micro-batch.
- **Signed receipts**: the customer signs for what was delivered, and the provider can turn that signature into payment at any time.
- **A named arbitrator and hard deadlines**: if the two sides disagree, a third party chosen in advance decides. If anyone stops responding, a deadline passes and the funds go where the rules say.

## Who is involved

| Party | Role | Can |
|---|---|---|
| Customer | Pays for inference | Approve batches, sign receipts, dispute a delivered result, close the order |
| Provider | Runs the model | Accept the order, deliver results, settle receipts, close the order |
| Gateway | Stores inputs and results | Confirm that a result is stored and retrievable. It never holds funds |
| Arbitrator | Resolves disputes | Rule on a disputed micro-batch, including a penalty from the provider's bond, up to the order's limit |

These four addresses are written into the order when it opens. Nobody else has any power over it.

## Life of an order

![Life of an AI service order](img/order-lifecycle.svg)

### Open

The customer proposes terms; the provider accepts and adds a **bond**; the customer checks that exactly the budget is being spent and signs. One transaction then locks two amounts:

- The customer's budget, in an **escrow output**.
- The provider's bond, tied to this order.

No payment is owed yet. The terms include the four addresses, the budget, the bond, the most the arbitrator can take from the bond, the customer's dispute deposit, and the length of three time windows.

### Work, off chain

For each micro-batch:

1. The customer signs a **batch authorization**: the batch number, the price, a fingerprint of the input and model, and a delivery deadline.
2. The provider runs the batch and returns the result through the gateway. The gateway signs a statement that the full result is stored and retrievable.
3. The customer checks the result and signs a **receipt** for the total amount accepted so far.

Receipts are cumulative: each new one replaces the previous one. The provider only ever needs the latest.

The price in the authorization assumes the maximum output length. The receipt charges for the tokens actually produced, so it is usually lower. Token counts follow fixed rules that anyone can recompute from the input, the result, and the model's published prices.

### Settle and close

| Action | Who | Effect |
|---|---|---|
| Checkpoint | Anyone holding the receipt, usually the provider | Pays out the latest receipt; the order stays open |
| Cooperative close | Both | Pays the agreed final amount, refunds the rest of the budget, releases the bond. One transaction |
| Start closing | Either | Starts closing with the latest receipt this party holds |
| Challenge | Anyone holding a later receipt | During the challenge window, replaces the closing amount with a later receipt |
| Finalize | Anyone | After the challenge window, settles on the latest receipt submitted and refunds the rest |

In the normal case an order needs only two on-chain transactions: open and close.

## When the customer does not accept

If the customer neither signs a receipt nor disputes a result, the provider can deliver the micro-batch on chain, with the customer's authorization and the gateway's signature. This starts the **review window**:

- **The customer disputes** within the window and pays the dispute deposit. This starts the **arbitration window**.
- **Nobody disputes**: when the window ends, anyone can settle, and the provider is paid the authorized price.

The arbitrator then rules:

| Outcome | Provider | Customer |
|---|---|---|
| Ruling for the provider | Paid the authorized price, plus the customer's deposit | Pays the price, loses the deposit |
| Ruling for the customer | Not paid for this batch; may lose part of the bond | Keeps the money, gets the deposit back, may receive the bond penalty |
| No ruling in time | Not paid for this batch | Keeps the money and the deposit |

A ruling affects only the disputed micro-batch. Batches settled earlier stay settled. While a micro-batch is pending on chain, nothing else can happen to the order, so the order is frozen for at most the review window plus the arbitration window.

To stop providers from delivering on chain before the customer has had a chance to sign a cheaper metered receipt, the gateway gives the provider its signature only after a short grace period, and never for a result the customer has already accepted.

## Deadlines

All deadlines are block heights, so every node agrees on them. Actions that start a window (start closing, delivery, dispute) name a recent block height and stay valid for 30 blocks after it, so a transaction that waits in the mempool for a few blocks is still accepted. Each window is counted from the end of that 30-block period, so the other side always gets at least the agreed time.

Each window is between 1 and 21,600 blocks (about 30 days). The client bridge uses 720 blocks for the challenge and arbitration windows and 360 blocks for the review window by default.

## Where the money goes

Each time a payment to the provider is settled, it is split:

| Recipient | Share |
|---|---|
| Provider | About 97% |
| Miner of the block | 2%, rounded up |
| Development fund | 1%, rounded down |

The split is computed on the running total, not on each payment, so splitting work into many small payments neither avoids nor adds fees. Refunds, unused budget, deposits, and bonds pay no order fee.

When the order closes, the bond first pays any penalties awarded to the customer, and the rest returns to the provider.

## What the chain guarantees, and what it does not

The chain guarantees that:

- Money moves only as the order's rules and signatures allow.
- Deadlines are enforced, so funds are never locked forever.
- The arbitrator can affect only disputed micro-batches in orders that name it, and only within the bond limit.

It does not guarantee that a model's answer is correct or useful. That is a matter between the customer, the provider, and the arbitrator they chose.

## Next steps

- [AI service customers](../guides/ai-service-customer.md): buy inference with the client bridge
- [AI service providers](../guides/ai-service-provider.md): sell inference
- [Arbitrators](../guides/arbitrator.md): resolve disputes
- [Pricing and metering](../specs/service-pricing.md): how token counts and prices are computed
