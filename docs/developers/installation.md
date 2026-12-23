# 安装

需要 curl、C 工具链（Debian 或 Ubuntu 上：`apt install curl build-essential`）、Rust、WebAssembly 目标和 Reel。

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
curl -fsSLO https://github.com/BombyxNetwork/bombyx/releases/download/v0.4.2/install.sh
sh install.sh v0.4.2
export PATH="$HOME/.local/bin:$PATH"
```

安装脚本按 `SHA256SUMS` 校验每个归档，并把 `reel`、`bombyxd` 和 `bombyx-client` 装到 `~/.local/bin`。

## Docker

镜像内含 Reel、`bombyxd`、Rust 和 Wasm 目标，启动即运行本地链：

```bash
docker run -d --name bombyx -p 127.0.0.1:18545:18545 -v "$PWD:/work" ghcr.io/bombyxnetwork/bombyx
docker exec bombyx reel init counter
docker exec -w /work/counter bombyx reel test
```

要在宿主机上用 SDK 或 Reel 连这条链，需共享 RPC cookie 目录。Linux 上再以当前用户运行，`/work` 里生成的文件才归你所有：

```bash
-v ~/.cache/bombyx/reel:/cache/bombyx/reel --user "$(id -u):$(id -g)"   # Linux
-v ~/Library/Caches/bombyx/reel:/cache/bombyx/reel                       # macOS
```

## 下一步

[快速上手](../guides/contract-quickstart.md)
