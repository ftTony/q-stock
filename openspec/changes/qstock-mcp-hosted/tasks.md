# Tasks

## 1. 数据模型与令牌库

- [x] 1.1 新增 Prisma `UserMcpToken`（userId、label、tokenHash、prefix、timestamps、revokedAt）并 migrate；验证 `prisma generate` 成功
- [x] 1.2 实现 `src/lib/mcp/token.ts`（生成 `qsk_mcp_`、sha256、create/list/revoke/verify）；单测覆盖哈希校验与撤销后失败

## 2. 鉴权上下文与远程路由

- [x] 2.1 扩展 `src/mcp/auth.ts`：HTTP 用 request-scoped userId，stdio 仍读 `QSTOCK_MCP_USER_ID`；单测两种路径
- [x] 2.2 实现 `POST/GET/DELETE /api/mcp`（WebStandard Streamable HTTP，无状态 + `enableJsonResponse`）；无效 Bearer → 401；验证可用合法令牌列出 5 个 tool（脚本或集成测）
- [x] 2.3 限流改为按 userId（有界）；超限返回清晰错误

## 3. Settings 令牌 API 与 UI

- [x] 3.1 `GET/POST /api/user/mcp-tokens` 与 `DELETE /api/user/mcp-tokens/[id]`（需登录会话）；创建响应含明文一次，列表不含明文
- [x] 3.2 Settings 面板「MCP 令牌」：创建、复制一次、列表、撤销；i18n zh-CN/en（及其他 locale 英键兜底）

## 4. 营销页主路径

- [x] 4.1 重写 `/mcp`：主路径 = 官网 URL + 设置令牌；stdio/克隆降为折叠「自托管」；更新各语言 `mcp.*` 文案
- [x] 4.2 宿主配置示例改为 remote URL + Bearer（Cursor / Claude / WorkBuddy / 豆包）

## 5. 验证

- [x] 5.1 跑令牌与 auth 单测；`npm run mcp:smoke`（stdio）仍通过
- [x] 5.2 `npm run mcp:smoke:http`：无令牌 401；有 `QSTOCK_MCP_TOKEN` 时再验 tools/list（需设置里生成）

## Workflow follow-up

- Archive `qstock-mcp-hosted` after review
- 部署生产后在 www.q-stock.cn 实机验证 Cursor 远程连接
