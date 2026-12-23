# Installation

You need curl, a C toolchain (on Debian or Ubuntu: `apt install curl build-essential`), Rust, the WebAssembly target and Reel.

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32v1-none
cargo install bombyx-reel bombyxd
```

```bash
reel --version
```

## Prebuilt binaries

On Apple silicon Macs and x86-64 or ARM64 Linux, download `install.sh` from the [latest release](https://github.com/BombyxNetwork/bombyx/releases/latest) and run it with the release tag:

```bash
curl -fsSLO https://github.com/BombyxNetwork/bombyx/releases/download/v0.4.2/install.sh
sh install.sh v0.4.2
export PATH="$HOME/.local/bin:$PATH"
```

The installer verifies each archive against `SHA256SUMS` and installs `reel`, `bombyxd` and `bombyx-client` to `~/.local/bin`.

## Docker

The image has Reel, `bombyxd`, Rust and the Wasm target, and starts a local chain:

```bash
docker run -d --name bombyx -p 127.0.0.1:18545:18545 -v "$PWD:/work" ghcr.io/bombyxnetwork/bombyx
docker exec bombyx reel init counter
docker exec -w /work/counter bombyx reel test
```

To reach the chain from SDKs or Reel on the host, share the RPC cookie directory. On Linux also run as yourself so files in `/work` stay yours:

```bash
-v ~/.cache/bombyx/reel:/cache/bombyx/reel --user "$(id -u):$(id -g)"   # Linux
-v ~/Library/Caches/bombyx/reel:/cache/bombyx/reel                       # macOS
```

## Next

[Quickstart](../guides/contract-quickstart.md)
