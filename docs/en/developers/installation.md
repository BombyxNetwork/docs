# Installation

Install Reel and the Rust WebAssembly target to build and test Bombyx contracts. For node, wallet and AI service tools, follow the [command-line installation guide](../guides/install.md).

## Install Reel

On an Apple silicon Mac or x86-64 or ARM64 Linux with glibc, choose a [release](https://github.com/BombyxNetwork/bombyx/releases) that includes Reel for your platform. Download its `install.sh`. Open Bash in the download directory and enter the release tag when prompted, for example `v0.1.1`.

```bash
read -r -p 'Release tag: ' VERSION
sh install.sh "$VERSION"
export PATH="$HOME/.local/bin:$PATH"
reel --version
```

Check the printed version. Add the `export` line to your shell profile to make Reel available in new terminals.

On other platforms, or to build from source, install Reel and bombyxd from crates.io with Cargo after preparing Rust below.

```bash
cargo install bombyx-reel bombyxd
```

## Prepare Rust

Install Git and a stable Rust toolchain with [rustup](https://rustup.rs/). Add the target to the toolchain you will use for the project.

```bash
rustup target add wasm32v1-none
```

Projects created with `reel init` depend on [`bombyx-contract`](https://crates.io/crates/bombyx-contract) and [`bombyx-contract-test`](https://crates.io/crates/bombyx-contract-test) from crates.io, at the version of the installed Reel.

## Use a local contract SDK

If you already have the [Bombyx source](https://github.com/BombyxNetwork/bombyx), you can use the SDK from that checkout instead. From its root, choose a project name that does not already exist.

```bash
reel init counter --sdk-path "$PWD/chain"
cd counter
reel test
```

Look for two passing sandbox tests. Continue with the [counter tests](testing.md) or [deploy the program](deployment.md).
