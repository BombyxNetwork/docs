# 安装

需要 Rust、WebAssembly 目标和 Reel。

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add wasm32v1-none
cargo install bombyx-reel bombyxd
```

```bash
reel --version
```

## 预编译版本

Apple 芯片 Mac 和 x86-64、ARM64 Linux 可从[最新发布](https://github.com/BombyxNetwork/bombyx/releases/latest)下载 `install.sh`，带上版本标签运行：

```bash
sh install.sh v0.2.0
export PATH="$HOME/.local/bin:$PATH"
```

安装脚本按 `SHA256SUMS` 校验每个归档，并把 `reel`、`bombyxd` 和 `bombyx-client` 装到 `~/.local/bin`。

## 下一步

[快速上手](../guides/contract-quickstart.md)
