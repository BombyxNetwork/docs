# Install the command-line tools

Install `reel` to develop smart contracts, along with the node, wallet and AI service tools. The installer supports Apple silicon Macs and x86-64 or ARM64 Linux with glibc 2.34 or later, such as Debian 12 and Ubuntu 22.04. You need curl, tar and either sha256sum or shasum. Installation requires no administrator privileges.

## Install a release

On [Releases](https://github.com/BombyxNetwork/bombyx/releases), choose a release with `install.sh`, `SHA256SUMS` and three archives for your platform, one each for `reel`, `bombyxd` and `bombyx-client`. Download that release’s `install.sh`. For older releases, use the installer attached to the same release. Versions without a Reel archive won’t install Reel.

Open Bash in the download directory. At the prompt, enter the release tag, for example `v0.4.0`.

```bash
read -r -p 'Release tag: ' VERSION
sh install.sh "$VERSION"
export PATH="$HOME/.local/bin:$PATH"
reel --version
bombyxd --version
bombyx-client --version
bombyx-wallet --help
```

The installer checks all three archives against the release’s SHA-256 list before replacing the four commands in `~/.local/bin`. To keep the directory on your PATH in new terminals, add the export command to your shell’s startup file.

- Set `BOMBYX_INSTALL_DIR` before installation to choose a different directory. Use that directory in the PATH command too.
- Set `BOMBYX_RELEASE_BASE` to the full HTTPS or `file://` directory containing the versioned archives and checksum list to install from a mirror.

## Choose a tool

| Command | Use |
|---|---|
| `reel` | Create, test, deploy and call contracts. Start with the [contract quickstart](contract-quickstart.md) or see the [Reel guide](reel.md). |
| `bombyxd` | Run a [local node](node-operations.md#start-an-isolated-network) or use the lower-level contract commands. |
| `bombyx-wallet` | Run [wallet commands](cli-wallet.md) through a shortcut to `bombyxd wallet`. |
| `bombyx-client` | Run the [AI service bridge](ai-service-customer.md). |

Prebuilt tools can run without Rust. For contract development, [set up Reel, Rust and the WebAssembly target](../developers/installation.md). To validate public mining proofs, follow the [PoUW node instructions](node-operations.md#connect-to-the-public-devnet).
