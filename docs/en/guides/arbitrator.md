# Arbitrators

Resolve disputes between AI service customers and providers.

## What an arbitrator does

Every order names an arbitrator. The arbitrator has one power: to rule on a micro-batch that the customer has disputed on-chain. It cannot touch anything else in the order.

A dispute arises like this:

1. The provider submits a result, but the customer does not accept it.
2. The provider delivers the result on-chain anyway.
3. Within the review window, the customer disputes it and pays a deposit. This sets the arbitration deadline.

You then rule for one side before the deadline:

| Ruling | Effect |
|---|---|
| For the provider | The provider is paid the quoted price for the micro-batch and receives the customer's deposit |
| For the customer | The provider is not paid for the micro-batch, the customer gets the deposit back, and you can award the customer part of the provider's bond, up to the order's maximum penalty |
| No ruling by the deadline | Anyone can settle the dispute: the customer gets the locked funds for the micro-batch and the deposit back |

A ruling affects only the disputed micro-batch. Earlier micro-batches stay settled.

## Find disputes

```bash
AV=(--gateway <gateway host:port> --key arb.key --dir evidence)
bombyx-gw arbitrator disputes "${AV[@]}"
```

```
3163afc0f9c535ef2d86484cf8624ff4315601a1a676aa78f8b02586a2d9b753cf8308b0572db17d2e4a385f04833ee2 2 price 100000000 cumulative 470000000 arb_deadline 1994 ruled false
```

Each line is a disputed micro-batch: the order, its number, the price, and the block height by which you must rule. You can also check an order on-chain:

```bash
RPC=(--rpc 127.0.0.1:18911 --rpc-cookie node.cookie)
ORDER=3163afc0f9c535ef2d86484cf8624ff4315601a1a676aa78f8b02586a2d9b753cf8308b0572db17d2e4a385f04833ee2
bombyxd order show "${RPC[@]}" --order "$ORDER"
```

The `pending` line shows the disputed micro-batch and its `arb_deadline`.

## Review the evidence

```bash
bombyx-gw arbitrator evidence "${AV[@]}" "${RPC[@]}" --order "$ORDER" --seq 2
```

This downloads the customer's input and the provider's result into `evidence/<order>-2.input` and `evidence/<order>-2.result`. Both are checked against the fingerprints recorded on-chain when the result was delivered, so neither the gateway nor either party can swap them.

`evidence/<order>-2.view.json` holds the gateway's event log: when the batch was uploaded, when the provider fetched the input, when the result became available, and when the customer downloaded it. The log is the gateway's own record and is not on-chain, so weigh it accordingly.

## Rule

Sign a ruling with your key:

```bash
bombyxd order sign --key arb.key --order "$ORDER" --out ruling.auth ruling --seq 2 --for-provider
```

Or rule for the customer and award 0.5 BOMX from the bond:

```bash
bombyxd order sign --key arb.key --order "$ORDER" --out ruling.auth ruling --seq 2 --penalty 0.5
```

Submit it on-chain:

```bash
bombyxd order act "${RPC[@]}" --order "$ORDER" --wait ruling --auth ruling.auth
```

The customer or provider can also submit the file. To give it to them through the gateway:

```bash
bombyx-gw arbitrator post-ruling "${AV[@]}" --order "$ORDER" --seq 2 --auth ruling.auth
```

The gateway checks that the ruling is valid before storing it, but someone must still submit it on-chain before the deadline.

Afterwards, `order show` no longer has a `pending` line, and the `settled` and `penalty` values reflect your ruling.

## Missed deadline

If no ruling is in a block before the deadline, anyone can settle:

```bash
bombyxd order act "${RPC[@]}" --order "$ORDER" --wait expire
```

## Troubleshooting

| Problem | Fix |
|---|---|
| The ruling is rejected | Check `order show`: the micro-batch may not be disputed, the deadline may have passed, or your key may not be the order's arbitrator. A ruling for the provider cannot include a penalty |
| The penalty is rejected | It exceeds what remains of the order's maximum penalty. `order show` lists the penalty already awarded |
| `order show` has no `pending` line | Nothing in this order is disputed |
