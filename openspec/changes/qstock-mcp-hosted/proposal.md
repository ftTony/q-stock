# Proposal

## Why

产品承诺应是：**登录钱力股 → 在设置里生成令牌 → 把 `https://www.q-stock.cn/...` 填进 Cursor / 豆包 / WorkBuddy 即可用**。  
当前一期文档与 `/mcp` 页仍要求克隆仓库、手查 `User.id`、本机 `stdio`——这是开发者自检路径，不是用户主路径，也与「连官网即用」矛盾。

## What Changes

- 在生产站提供 **远程 Streamable HTTP MCP**（公开 URL，如 `https://www.q-stock.cn/api/mcp`）。
- 登录用户可在 **设置** 创建 / 撤销 **MCP 访问令牌**（明文只显示一次；库内只存哈希）。请求用 `Authorization: Bearer …` 映射到 `userId`，**不再**要求用户填 cuid / 克隆仓库。
- 复用一期 5 个只读 tool 与 envelope / 限流；鉴权从 env `QSTOCK_MCP_USER_ID` 扩展为「请求上下文 userId」。
- **重写 `/mcp` 营销页主路径**：官网 URL + 令牌；本机 stdio / 克隆仓库降为「自托管高级」折叠区。
- **不做（本变更）**：完整 OAuth 2.1 授权码流、MCP 写操作、报价/新闻 tool、按计划收费闸（默认可登录即用，沿用现有限流）。

## Capabilities

### New Capabilities

- `qstock-mcp-remote`: 官网托管的远程 MCP（Streamable HTTP）与 Bearer 鉴权边界
- `mcp-access-token`: 用户在设置中管理 MCP 访问令牌（创建、列表、撤销）

### Modified Capabilities

- （无；一期 `qstock-mcp` 尚未归档进 `openspec/specs/`，tool 行为本变更不改，仅换接入与鉴权）

## Impact

- API：`/api/mcp`（MCP transport）；`/api/user/mcp-tokens`（令牌 CRUD）
- Prisma：`UserMcpToken`（或等价表）
- UI：设置页令牌区；`/mcp` 文案与配置示例
- 运行时：小机上 **无状态** HTTP 响应优先；有界限流；禁止请求路径全表扫描
- 本地 `npm run mcp` stdio **保留**给自托管 / 开发，不再作为官网主推
