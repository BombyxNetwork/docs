# 快速上手

编写一个计数器合约，测试后部署到本地链。

## 创建项目

[安装 Reel](../developers/installation.md) 后：

```bash
reel init counter
cd counter
reel test
```

```text
counter/
├── Cargo.toml
├── .gitignore
├── src/lib.rs          # 合约
├── tests/sandbox.rs    # 不需要链的测试
├── reel.toml           # 网络、签名者和账户别名
└── deploy.toml         # 可重复执行的部署脚本
```

## 启动本地链

在第二个终端中：

```bash
reel node
```

首次启动要准备约一分钟，打印出十个已注资的测试账户 `dev:0` 至 `dev:9` 后即可使用。

## 部署并调用

```bash
reel deploy
reel call counter init owner='$signer' --deposit counter:min:40
reel call counter bump by=5
```

`bump` 发出 `bumped` 事件，`value` 为 `5`。读取账户：

```bash
reel show '$counter'
```

## 下一步

- [第一个合约](../tutorials/00-counter.md)：一步一步写出这个计数器
- [程序结构](../concepts/contracts.md)：`src/lib.rs` 各部分的作用
- [第一个应用](../developers/first-app.md)：在代码中读取和调用计数器
- [部署](../developers/deployment.md)：部署到公共开发网
