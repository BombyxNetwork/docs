# 安装命令行工具

安装 `reel` 开发智能合约，同时获得节点、钱包和 AI 服务工具。安装脚本支持 Apple 芯片的 Mac，以及使用 glibc 2.34 及以上版本的 x86-64 或 ARM64 Linux（如 Debian 12、Ubuntu 22.04）。需要 curl、tar 和 sha256sum 或 shasum，安装时无需管理员权限。

## 安装发布版本

在[发布页](https://github.com/BombyxNetwork/bombyx/releases)选择包含 `install.sh`、`SHA256SUMS` 和当前平台三份压缩包的版本。三份压缩包分别对应 `reel`、`bombyxd` 和 `bombyx-client`。下载该版本的 `install.sh`。安装旧版时也请使用对应版本附带的脚本。没有 Reel 压缩包的版本不会安装 Reel。

在下载目录打开 Bash。看到提示后，输入版本标签，例如 `v0.4.0`。

```bash
read -r -p 'Release tag: ' VERSION
sh install.sh "$VERSION"
export PATH="$HOME/.local/bin:$PATH"
reel --version
bombyxd --version
bombyx-client --version
bombyx-wallet --help
```

脚本按发布的 SHA-256 清单校验三份压缩包，全部通过后再替换 `~/.local/bin` 中的四个命令。如果该目录还不在 PATH 中，请将设置 PATH 的命令加入 shell 启动文件。

- 安装前设置 `BOMBYX_INSTALL_DIR` 可指定其他目录，同时将 PATH 命令中的路径换成该目录。
- 从镜像安装时，将 `BOMBYX_RELEASE_BASE` 设为存放该版本压缩包和校验清单的完整 HTTPS 或 `file://` 目录地址。

## 选择工具

| 命令 | 用途 |
|---|---|
| `reel` | 创建、测试、部署和调用合约。可从[合约快速上手](contract-quickstart.md)开始，也可查阅 [Reel 指南](reel.md)。 |
| `bombyxd` | 运行[本地节点](node-operations.md#启动独立网络)或使用底层合约命令。 |
| `bombyx-wallet` | 通过 `bombyxd wallet` 的快捷入口使用[钱包命令](cli-wallet.md)。 |
| `bombyx-client` | 运行 [AI 服务桥接程序](ai-service-customer.md)。 |

运行预编译工具无需安装 Rust。开发合约时，请按[开发环境安装指南](../developers/installation.md)配置 Reel、Rust 和 WebAssembly 编译目标。验证公网挖矿证明请按 [PoUW 节点说明](node-operations.md#连接公共开发网)操作。
