# Design

## Context

产品设计见 [`docs/superpowers/specs/2026-12-14-qstock-mcp-phase1-tools-design.md`](../../../docs/superpowers/specs/2026-12-14-qstock-mcp-phase1-tools-design.md)。本变更落地实现。

## Goals / Non-Goals

**Goals:** 5 只读 tools；stdio；与 `@/lib` 共享；可验证。

**Non-Goals:** 报价/新闻 MCP、写路径、HTTP MCP、正式 PAT。

## Decisions

1. **放在 `src/mcp/` 而非 packages/**  
   直接用现有 `@/*` 与 Prisma，避免 monorepo 拆包成本。备选 packages/ 否决于一期。

2. **鉴权 = `QSTOCK_MCP_USER_ID`**  
   本地/开发者预览足够；缺省则用户态 tool 返回明确错误。`get_chart_features` 仍要求配置 userId（统一配额叙事），但实现上可不查用户表。

3. **返回信封**  
   每个 tool 的 JSON 顶层：`{ disclaimer, asOf, source: "q-stock", data }`；MCP `content[0].text = JSON.stringify(...)`。

4. **限流**  
   进程内滑动窗：默认 30 次/分钟（`QSTOCK_MCP_RATE_LIMIT` 可改）。

5. **文件拆分**  
   - `server.ts` — MCP 入口  
   - `envelope.ts` / `auth.ts` / `rate-limit.ts`  
   - `tools/*.ts` — 每 tool 或按域拆，单文件 &lt;500 行  

## Risks

- [tsx + MCP SDK ESM] → 用 tsx 启动；测 import。  
- [DB 未起] → tool 返回 error 文本，不崩进程。  
- [误当行情 MCP] → 文档与 tool 描述写明纪律闭环。

## Verification

见 tasks 与 `docs/.../qstock-mcp-phase1-tools-design.md` 验收节；另加 `npm run mcp:smoke`。
