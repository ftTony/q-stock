# Proposal

## Why

Next 白名单仍承载 Streamable HTTP MCP（`app/api/mcp`），与「web 只做 UI」目标冲突，且在 1GB 主机上把 MCP SDK/会话压进 Next 进程。Token 与业务数据已在 FastAPI；工具层只是 `serverApiFetchJson`。应把 **托管 MCP 传输**移出 Next。

## What Changes

- 抽出独立 **MCP HTTP 宿主**（本变更采用 **Node sidecar**，复用现有 `@/mcp/*` + MCP SDK；不重写工具为 Python）。
- Compose / 文档：新增 `mcp` 服务（或由 api 旁路进程）；公网路径保持可用（Tunnel/反代到 sidecar，或短期 web rewrite 到内部 mcp）。
- **Next `app/api/mcp` 删除或变为纯反向代理（优先删除）**；更新 `next-api-allowlist` / architecture：Next 仅 Auth 410。
- 保留 `npm run mcp`（stdio）给本地 Cursor；`mcp:smoke*` 指向新 HTTP 基址。
- **BREAKING（运维）**：若客户端写死同源 `/api/mcp`，需改 URL 或依赖反代规则（产品文档同步）。
- **非目标**：把工具 handlers 迁成 Python；Auth 壳再收；Prisma 迁移搬家。

## Capabilities

### New Capabilities

- `mcp-hosting`: 托管 MCP（Streamable HTTP）的进程边界、认证与对外 URL 约定。

### Modified Capabilities

- （无已归档主规格直接覆盖 MCP allowlist；以新 capability 为准。文档变更属 Impact。）

## Impact

- `frontend/src/app/api/mcp`、`src/mcp/*`、Compose、Cloudflare/部署文档、`docs/next-api-allowlist.md` / `architecture.md`。
- FastAPI 无强制改动（已接受 `qsk_mcp_*`）；可选健康检查聚合。
- 小机：MCP 与 web 分进程，利于 OOM 隔离，但多一常驻 Node（需限制内存/并发）。
