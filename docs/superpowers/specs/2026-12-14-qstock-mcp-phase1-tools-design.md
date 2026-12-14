# Design: Q-Stock MCP 第一期工具清单（≤5）

**日期：** 2026-12-14  
**状态：** 一期已落地（`src/mcp/` · `npm run mcp` / `mcp:smoke`）  
**定位：** 「过程纪律工具箱」给 Cursor / Claude Desktop 等 AI 客户端用；**不是**通用行情/新闻 MCP。  
**相关：** [多角色 PRD §13](../../prd/multi-persona-product-prd.md)、[`symbol-tools.ts`](../../../src/lib/ai/tools/symbol-tools.ts)、[`/api/review/process`](../../../src/app/api/review/process/route.ts)

## Intent

券商 MCP / AI 已经免费提供：**报价、新闻、财报摘要、读自己账户**。钱力股再暴露同款，没有产品理由。

MCP 只暴露 **站内独有、且服务「规则 → 模拟 → 复盘」** 的结构化工具，让外部 AI 宿主能查「你的规则代价、纸仓执行、过程偏差」，而不是再查一遍行情站。

## Goals

1. 第一期 **恰好 5 个 tool**；**零个**「纯行情商品」工具（报价 / 新闻流 / 财报日历）。  
2. 默认 **只读**；映射现有 lib/API。  
3. 强鉴权、限流、`disclaimer` + `asOf`。  
4. 响应有界，适配小机。

## Non-goals（一期不做）

- `get_quote`、新闻列表、财报日历、通用 metrics 墙（券商已有）。  
- 真下单、改密、全市场扫描、Vision / 语音。  
- 把 MCP 当公开行情 CDN。  
- 与券商 MCP「读持仓」拼功能清单。

### 为何仍保留「读图特征」

券商给的是**给人看的图**或原始 K；我们给的是 Ask 同款 **有界 `candle-features` JSON**（关键位 / RSI / MACD / 可选区间），专门喂模型、服务「据此读图 / 对照规则」，不是第二行情源。若宿主已从别处拿到价，仍可用本工具做结构摘要。

---

## 第一期 5 个 Tool（修订后）

| # | Tool 名 | 作用 | 主要入参 | 出参要点 | 现有底座 |
|---|---|---|---|---|---|
| 1 | `get_chart_features` | 结构化 K 线特征（读图用） | `symbol`, `assetType`, 可选 `fromMs`/`toMs` | 近 N 根摘要、关键位、指标；**非**全表 OHLCV | `fetchCandleFeatures` |
| 2 | `get_strategy_summary` | 我的规则 / 模板 + 规则正文摘要 | 可选 `strategyId` | 名称、规则条件摘要、是否模板；列表有 `take` | `GET /api/strategies` |
| 3 | `get_replay_summary` | 某规则最近回放的**代价** | `strategyId`，可选 `symbol` | 收益、最大回撤、笔数、相对买入持有（有则返回） | strategies replay 只读 |
| 4 | `get_paper_snapshot` | 模拟盘只读快照 | 可选 `accountType` | 权益、现金、持仓摘要、今日订单摘要；无密码 | trading account / positions / orders |
| 5 | `get_process_summary` | 日/周**过程**摘要（纪律复盘） | `period`: day\|week | 成交次数、偏差类指标、与计划相关的确定性摘要 | `buildProcessSummary` · `GET /api/review/process` |

### 为何是这五个

```text
结构特征(1) → 规则是什么(2) → 回放代价(3) → 纸仓实际(4) → 过程有没有跑偏(5)
```

宿主可组合提问：「这条规则回撤多少？纸仓有没有按规则做？这周过程摘要呢？」——这是券商 MCP 通常**不提供**的闭环。

### 明确从一期删掉的

| 原草案 | 处理 | 原因 |
|---|---|---|
| `get_quote` | **删除** | 券商 / 行情 MCP 标配 |
| `get_symbol_context`（新闻+财报） | **删除** | 同上；站内 Ask 仍可保留接地，不必对外重复 |
| `get_existing_trend` | 继续不做 | 荐股观感 |

站内 Ask 的 `get_quote` / `get_news` 可以继续存在（网页会话要接地）；**MCP 对外清单与 Ask 工具集允许不一致**。

---

## 鉴权与配额

| 项 | 一期约定 |
|---|---|
| 认证 | 一期：`QSTOCK_MCP_USER_ID` → `userId`；二期再上 PAT/OAuth |
| 限流 | 建议 ≤30 次/用户/分钟；features / process 走现有缓存 |
| 审计 | tool 名、strategyId/symbol、耗时 |

## 输出纪律

```json
{
  "disclaimer": "Not investment advice. Paper / process data only.",
  "asOf": "ISO-8601",
  "source": "q-stock"
}
```

接入文档写明：报价与新闻请用券商或其它行情源；本 MCP 只回答规则、回放、纸仓与过程。

## 运行形态

| 方案 | 倾向 |
|---|---|
| 同仓 `packages/mcp` + stdio，共享 `@/lib/*` | 一期优先 |
| 远程 HTTP MCP 给 C 端 | 二期 |

## 验收（产品口语）

连上 MCP 后，助手能：

1. 用特征描述某标的近段结构（不编造未返回价位）  
2. 读出我的规则摘要与最近回放回撤  
3. 读出模拟盘权益与持仓  
4. 读出今日/本周过程摘要  
5. **不能**查「通用新闻流」当主能力，也**不能**下单  

若用户问现价/新闻：助手应说明「请用券商或行情工具」，或用户自行粘贴；我们不在一期 MCP 里补齐。

## 二期候选

- `upsert_review_note`  
- `run_symbol_replay`（异步）  
- `create_paper_order_draft`（须 UI 确认）  
- 可选极瘦 `get_quote` **仅作 features 附属字段**（同响应带 last），仍不单独做新闻 tool  

## 如何验证

### A. 无 Cursor（推荐先跑）

```bash
# 1) 信封 + 缺 userId 应失败
npm run mcp:smoke:auth

# 2) 连库烟测（把 cuid 换成你的 User.id，可在 Prisma Studio / DB 查）
# Windows PowerShell:
$env:QSTOCK_MCP_USER_ID="clxxxxxxxx"
npm run mcp:smoke
```

期望：打印 5 个 tool 名；`get_strategy_summary` / `get_paper_snapshot` / `get_process_summary` 有数字摘要；缺策略时 replay 可 skip；行情失败时 chart 可 soft-fail。

### B. 官网说明

产品介绍与各宿主接入步骤：站点路径 **`/mcp`**（页脚也有「MCP」链接）。

### C. Cursor 里接 MCP

在 Cursor MCP 设置里加（路径按本机改）：

```json
{
  "mcpServers": {
    "q-stock": {
      "command": "npx",
      "args": ["tsx", "src/mcp/server.ts"],
      "cwd": "d:/code/q-stock",
      "env": {
        "QSTOCK_MCP_USER_ID": "你的User.id",
        "DATABASE_URL": "与 .env 相同"
      }
    }
  }
}
```

然后新开 Agent 对话，问例如：「用 q-stock 的 process summary 看我今天有没有没挂策略标签的成交」。在 tool 调用里应看到 `get_process_summary`，返回 JSON 含 `disclaimer` / `asOf` / `source` / `data`。

### D. 单测

```bash
npx vitest run src/mcp
```

## Open Questions

1. MCP 是否绑 Pro 订阅对外？一期仅开发者本地。  
2. `get_chart_features` 是否改名为 `read_chart_structure`？暂保持现名。
