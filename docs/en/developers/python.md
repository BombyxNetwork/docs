# Python SDK

[`bombyx`](https://pypi.org/project/bombyx/) needs Python 3.10+ and only the standard library. Keys stay in the wallet: the SDK asks the [wallet service](../reference/wallet-api.md) to sign, then checks what it signed.

## Install

```bash
python -m pip install bombyx
```

## Read the chain

The public explorer needs no credentials.

```python
import os
from bombyx import Explorer, format_bomx

url = os.environ.get("EXPLORER_URL", "https://explorer-api.devnet.bombyx.network")
explorer = Explorer(url)
height = explorer.stats()["height"]
if height is None:
    raise RuntimeError("No indexed blocks yet")
block = explorer.block(height)
print(height, block["id"])
print(format_bomx(150_000_000))
```

Amounts are `int` atoms. 1 BOMX = 100,000,000 atoms.

## Connect to a node

```python
import bombyx as b

rpc = b.NodeRpc("http://127.0.0.1:18911", cookie_file="node.cookie")
print(rpc.getinfo()["height"])
for ev in rpc.subscribe("newtip"):
    print(ev["height"])
```

## Send BOMX

`WALLET_URL` is the session link printed by the [local wallet](../reference/wallet-api.md#connect).

```python
import os
import bombyx as b

wallet = b.Wallet.from_url(os.environ["WALLET_URL"])
sent = wallet.send(os.environ["RECIPIENT"], 150_000_000, max_fee=100_000)
print(sent.txid)
```

The SDK decodes the signed transaction and raises `BombyxError` if the recipient, amount, change or fee differ from the request.

## Call a contract

Generate encoders with `reel gen --lang py --out counter.py`, then:

```python
import os
import bombyx as b
from counter import BUMP_ACCOUNTS, encode_bump

wallet = b.Wallet.from_url(os.environ["WALLET_URL"])
ids = {"counter": os.environ["COUNTER"]}
accounts = [{"id": ids[a["name"]], "writable": a["writable"]} for a in BUMP_ACCOUNTS]
sent = wallet.call_contract(os.environ["PROGRAM"], accounts, encode_bump(by=5).hex(), max_fee=50_000_000)
```

`from_index` signs from one wallet address. `wallet.deploy(code_hex)` deploys a module.

## Read events

After the transaction is in a block:

```python
from counter import decode_event

tx = rpc.gettx(sent.txid)
receipt = next(r for r in rpc.getreceipts(tx["block"]) if r["tx"] == tx["index"])
events = [
    decode_event(bytes.fromhex(log))
    for log, program in zip(receipt["logs_hex"], receipt["log_programs"])
    if program == os.environ["PROGRAM"]
]
```

Filter by program: any contract can emit an event with the same name.

## Next steps

- [AI inference](inference.md) with `BatchClient`, or `b.openai_client` after `pip install 'bombyx[openai]'`
- [Python SDK reference](../reference/sdk-python.md)
