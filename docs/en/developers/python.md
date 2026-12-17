# Python SDK

Read a block from a script or notebook and turn an integer number of atoms into a BOMX amount. The Python SDK uses the standard library for these operations.

## Install from source

Start in an empty directory with Git and Python 3.10 or later. In Bash, create a virtual environment and install the [Python package](https://github.com/BombyxNetwork/sdk/tree/main/python) in editable mode.

```bash
git clone https://github.com/BombyxNetwork/sdk.git
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e sdk/python
```

## Read the latest indexed block

Save the example as `latest.py` beside the `sdk` directory. The public explorer needs no credentials. For a local indexer, set `EXPLORER_URL` to its base URL without `/api`.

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

Run the script with the virtual environment active.

```bash
python latest.py
```

You should see the ledger height and block ID followed by `1.5` on a separate line. Keep amounts as integers in atoms until display. One BOMX equals 100,000,000 atoms.

## Handle missing data

The client returns decoded JSON. An indexer with no blocks reports `None` for the height. A missing block raises `ApiError`. Check the requested height against the current index before trying again.

See the [Python reference](../reference/sdk-python.md) for method signatures and the [SDK guide](../guides/sdk.md) for wallet and batch operations.
