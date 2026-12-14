# Proposal

## Why

外部 AI 宿主（Cursor / Claude Desktop）需要接入钱力股的**过程纪律数据**，而不是再做一个与券商撞车的行情/新闻 MCP。站内已有规则、回放、纸仓与过程摘要；缺的是统一的 MCP 暴露面。

## What Changes

- 新增本地 **stdio MCP Server**（`src/mcp/`），暴露恰好 5 个只读 tool。
- Tool：`get_chart_features`、`get_strategy_summary`、`get_replay_summary`、`get_paper_snapshot`、`get_process_summary`。
- 鉴权：一期用环境变量 `QSTOCK_MCP_USER_ID` 映射用户；响应统一包 `disclaimer` / `asOf` / `source`。
- 文档：接入与验证步骤（Cursor MCP 配置 + 无头自检脚本）。
- **不做**：报价/新闻 tool、下单、远程 HTTP MCP、PAT（可二期）。

## Capabilities

### New Capabilities

- `qstock-mcp`: stdio MCP 只读纪律工具箱（结构特征、规则、回放代价、纸仓、过程摘要）

### Modified Capabilities

- （无）

## Impact

- 依赖：`@modelcontextprotocol/sdk`
- 脚本：`npm run mcp`
- 复用：`fetchCandleFeatures`、strategies/replay Prisma、trading account、`buildProcessSummary`
- 小机：有界 `take`、内存限流；不在 tool 内全表扫描
