# 本地钱包 API

本规范定义会话规则、权限和请求格式。连接步骤和调用示例见[钱包 API 参考](../reference/wallet-api.md)。

`bombyxd wallet serve` 是本地网页钱包的后端，也为 `bombyx-client --wallet` 签名。本文所有金额字段（除特别说明）为 **atom 十进制字符串**；`{atoms, bomx}` 形式的金额对象只用于展示。

## 1. 安全模型

- 只监听回环地址。`Host` 必须是 `127.0.0.1:<port>` 或 `localhost:<port>`（421，防 DNS 重绑定）；带 `Origin` 时必须同源（403）；不发 CORS 头。
- **会话令牌**：每次启动随机 256 位，只出现在启动时打印的 URL 片段 `#token=` 里。除 §5 的桥端点外，全部 `/api/*` 须带 `Authorization: Bearer <会话令牌>`（常数时间比较，401）。
- **桥令牌**（§5）：配对时发给 `bombyx-client`，内存里只存其哈希；只能访问 §5.2 列出的端点，会话端点一律 401；会话令牌也不能访问桥端点。
- POST 必须 `Content-Type: application/json`（415）。请求头一律 ≤ 16 KiB；请求体 ≤ 16 KiB，仅部署与 `bridge/open/finish` 的请求体例外（≤ 2 × 代码上限 + 4 KiB）。任一超限返回 400。
- 种子只在进程内存里。闲置自动上锁（默认 15 分钟，`--idle-lock-mins 0` 关闭）：清种子与全部待确认动作。**桥的请求不算使用**，不推迟上锁。
- 观察模式（`--watch <file>`，`bombyx-watch/1`）：没有密钥；一切签名端点 403。
- 两步签名：`prepare` 返回由将被签的内容本身算出的摘要与一次性 `id`（120 s 有效，最多 16 个待确认）；`confirm {id}` 只做那一件事。付款与合约的 `prepare` 另返回 `tx_hex`（已签交易的完整编码）与 `spent_hex`（各签名输入所花输出的 `TxOut` 编码，按签名输入顺序），SDK 据此独立解码、重算 txid 与金额，核对与意图一致后才 `confirm`。
- 常见状态码：400 参数错、请求超限或节点拒绝调用模拟；401 令牌；403 观察模式或无权；404 未知；409 两步之间状态变了；410 过期；423 已上锁；429 待确认过多；502 节点出错。

## 2. 基本

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/status` | `{network, locked, watch_only, idle_lock_secs, node_height, node_reachable, next_index, explorer}` |
| POST | `/api/unlock` | `{password}` → `{locked:false}`；错口令延迟 1 s 后 403 |
| POST | `/api/lock` | 立即上锁 |
| GET | `/api/balance` | `{total, addresses:[…], next_index}`（扫描按节点 `addressesused` 判定“用过”） |
| GET | `/api/addresses` | `{addresses:[{index, address}]}` |
| POST | `/api/address/new` | `{index, address}` |
| POST | `/api/send/prepare` | `{to, amount}`（`amount` 为 BOMX 小数文本，≤ 8 位小数）→ `{id, txid, to, amount, change, fee, inputs_total, …}` |
| POST | `/api/send/confirm` | `{id}` → `{txid}` |
| GET | `/api/history` | 有浏览器索引用浏览器；否则节点 `getaddresstxs` 合并，`source:"node"`，最多 50 笔 |

## 3. 订单

- `GET /api/orders`：本钱包地址参与的未了结订单（节点 `getordersof` 合并），含条款、链上状态、`roles`、本钱包已签记录 `signed:{receipt, batch}`。
- `POST /api/order/{id}/authorize/prepare`：`{kind, seq?, cumulative?, price?, deliver_by?, input?, role?}`，`kind ∈ receipt | batch | close | start | dispute`。返回 `{id, preview, expires_in_secs}`；`preview.delta` = 累计额超出 `max(链上已结算, 本钱包已签最高收据)` 的部分。
- `POST /api/order/{id}/authorize/confirm`：`{id}` → 先按最新链上状态与已签记录重算预览，不一致 409；签名并记入 `<钱包文件>.auths.json`，返回 `{auth: "bombyx-auth v1 …", preview}`。

## 4. 合约

- `POST /api/contract/call/prepare`：`{program, accounts:[{id, writable}], data_hex, deposit?:{account, amount}, fuel_limit?, fuel_price?, fee_atoms?, from_index?}`。未给 `fuel_limit` 时按模拟取 `min(用量 × 3/2 + 10,000, 区块上限)`；返回摘要与模拟结果。摘要含 `signers`：交易全部资助输入的地址（去重、按输入顺序），即合约看到的签名者；第一个即 `refund_address`。模拟按这组签名者进行。
- `POST /api/contract/deploy/prepare`：`{code_hex, fee_atoms?, from_index?}` → 摘要、程序 ID、押金。
- `from_index`（可选，地址索引）：只花该地址的币，找零回**同一地址**（不分配新地址），签名者与失败退款地址固定为它——供合约里的固定身份（铸造权、持有人、被授权人、多签成员）连续签名。未给时用全部币，签名者为全部资助输入的地址（去重保序，第一个为失败退款地址，见返回的 `signers`），找零去新地址。索引须是已分配地址，否则 400；该地址无可花费币 400 `no spendable coins at from_index`。摘要回显 `from_index`（未给为 `null`）。
- `POST /api/contract/{call,deploy}/confirm`：`{id}` → `{txid}`。
- `GET /api/contract/idl/{program}`：从节点读取程序的 IDL：元数据账户中有登记（`contract-idl.md` §8）就用登记的，否则用部署代码中的 `bombyx.idl` 段，供网页以**链上** IDL 编码与展示调用（本地导入的 IDL 只作后备）。只读，上锁与观察模式下也可用（仍需会话令牌）。字段约定同浏览器 `/api/program`：有效 → `{program, authority, idl, idl_source}`，`idl_source` 为 `"registry"` 或 `"chain"`；没有 IDL → `{program, authority, idl:null}`；段格式错、非 UTF-8、不合 IDL 规范或超长 → `{program, authority, idl:null, idl_error}`。`authority` 是可以修改登记 IDL 的地址，权限已放弃时为 null。不是程序（不存在、非可执行或所有者不是加载器）→ 404；`program` 不是 64 位十六进制 → 400；节点出错 → 502。

## 5. 桥配对（借签）

把本钱包一个地址的签名有限度地借给 `bombyx-client`：`bombyx-client serve --wallet 127.0.0.1:<port> --wallet-token-file <f>` 代替 `--key`，私钥不进桥进程。桥对钱包返回的一切先核对再用：请求签名按本地重算的摘要验签；订单授权核对签名；草案核对条款；完成开单的 txid 必须等于草案；争议交易核对授权。

### 5.1 会话端点（网页）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/bridge/pair` | `{gateway, index, cap, ttl_secs?}`（`index` 须为钱包已生成地址的序号，`ttl_secs` 60..=2 592 000，默认 86 400）→ `{token, pairing}`。最多 4 个配对 |
| GET | `/api/bridge/pairings` | `{pairings:[{id, address, index, gateway, cap, spent, expires_in_secs, orders}]}` |
| POST | `/api/bridge/unpair` | `{id}`：令牌立即失效，其待批准请求丢弃 |
| GET | `/api/bridge/pending` | `{pending:[{id, pairing, request, cost, allowance_left, age_secs}]}`，`request` 为开单条款、授权预览或争议摘要 |
| POST | `/api/bridge/approve` | `{id, approve: bool}` → `{result: approved | rejected | failed, error?}`；批准时重新校验并执行 |

### 5.2 桥令牌端点

| 方法 | 路径 | 请求 → 应答 |
|---|---|---|
| GET | `/api/bridge/info` | `{id, address, gateway, network, cap, spent, expires_in_secs}`（`address` 与 `gateway` 为 64 位十六进制） |
| POST | `/api/bridge/sign-request` | `{method, path, body_hash, time, nonce}` → `{auth_hex}`：对**配对网关**的请求摘要签名（只给请求体哈希） |
| POST | `/api/bridge/open/propose` | `{terms}` → `{draft, order}`；`terms.customer` 须为配对地址、`terms.gateway` 须为配对网关 |
| POST | `/api/bridge/open/finish` | `{draft}` → `{tx_hex}`；只签本配对提出过的订单（按订单 ID），并保证本人恰付预算 |
| POST | `/api/bridge/authorize` | 同 §3 prepare 的字段 + `order` → `{auth, preview}`；只以客户身份、只签配对网关的订单 |
| POST | `/api/bridge/dispute` | `{order, seq}` → `{tx_hex}`：已签名、押金由配对地址出的争议交易（桥自己提交） |
| GET | `/api/bridge/result/{id}` | 202 `{status:"waiting"}`；批准后 200 为原请求的应答；拒绝 403；结果只能取一次 |

钱包上锁时以上（`info`、`result` 除外）一律 423。

### 5.3 额度

配对的 `cap`（atom）按以下规则记账，`spent + cost > cap` 时请求进入待批准队列，返回 202 `{pending_id, cost, allowance_left}`。桥轮询 `result/{id}`，最多等 10 分钟：

- 经本配对提出的订单在 `open/propose` 时按预算计入。之后该单的预授权、收据、关闭、单方关闭不再计；预算上限由共识与预览校验保证。
- 同一网关的其他订单：本配对在该单上记一个“已授权最高累计额” `h`（初值为 `max(链上已结算, 本钱包已签最高收据)`），费用 = `max(0, 新累计额 − h)`。预授权与随后同额的收据只计一次。
- 争议交易：争议押金 + 矿工份额。押金不在预算内，自有订单也计。
- 请求头签名不涉及资金，不计。费用为 0 的请求即使额度已用尽也直接签。
- 别的网关、本地址不是客户的订单：403。
