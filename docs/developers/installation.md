# 安装开发工具

安装 Reel 和 Rust 的 WebAssembly 目标，即可构建并测试 Bombyx 合约。节点、钱包和 AI 服务工具的安装方法见[命令行工具安装指南](../guides/install.md)。

## 安装 Reel

在搭载 Apple 芯片的 Mac 或使用 glibc 的 x86-64、ARM64 Linux 上，从[发布页](https://github.com/BombyxNetwork/bombyx/releases)选择包含当前平台 Reel 压缩包的版本。下载该版本的 `install.sh`，在下载目录打开 Bash，按提示输入发布标签，例如 `v0.1.1`。

```bash
read -r -p 'Release tag: ' VERSION
sh install.sh "$VERSION"
export PATH="$HOME/.local/bin:$PATH"
reel --version
```

核对输出的版本号。将 `export` 这一行加入 shell 启动文件，新终端就能直接使用 Reel。

在其他平台上，或需要从源码构建时，先按下文配置 Rust，再用 Cargo 从 crates.io 安装 Reel 和 bombyxd。

```bash
cargo install bombyx-reel bombyxd
```

## 配置 Rust

安装 Git，并用 [rustup](https://rustup.rs/) 安装稳定版 Rust 工具链。给项目所用的工具链添加编译目标。

```bash
rustup target add wasm32v1-none
```

用 `reel init` 创建的项目从 crates.io 引用 [`bombyx-contract`](https://crates.io/crates/bombyx-contract) 和 [`bombyx-contract-test`](https://crates.io/crates/bombyx-contract-test)，版本与已安装的 Reel 一致。

## 使用本地合约 SDK

如果已有 [Bombyx 源码](https://github.com/BombyxNetwork/bombyx)，也可以直接使用其中的 SDK。在源码根目录中，选择尚不存在的项目名。

```bash
reel init counter --sdk-path "$PWD/chain"
cd counter
reel test
```

应有两项沙箱测试通过。接下来可以[学习编写测试](testing.md)或[部署程序](deployment.md)。
