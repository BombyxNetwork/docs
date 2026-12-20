# Installation

You need Rust, the WebAssembly target and Reel.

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
sh install.sh v0.3.1
export PATH="$HOME/.local/bin:$PATH"
```

The installer verifies each archive against `SHA256SUMS` and installs `reel`, `bombyxd` and `bombyx-client` to `~/.local/bin`.

## Next

[Quickstart](../guides/contract-quickstart.md)
