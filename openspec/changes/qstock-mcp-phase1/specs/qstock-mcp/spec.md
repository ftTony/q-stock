# Spec Delta: qstock-mcp

## Purpose

通过 MCP stdio 向 AI 宿主提供钱力股过程纪律只读工具，不提供通用行情/新闻/下单。

## ADDED Requirements

### Requirement: MCP exposes exactly five read-only tools

The system SHALL expose via MCP stdio exactly these tools: `get_chart_features`, `get_strategy_summary`, `get_replay_summary`, `get_paper_snapshot`, `get_process_summary`. The system MUST NOT expose quote, news, or order-placement tools in this capability.

#### Scenario: Tool list

- **WHEN** an MCP host lists tools from the Q-Stock MCP server
- **THEN** the listed tool names MUST be exactly the five above (order may vary)

### Requirement: Structured envelope on success

Every successful tool result SHALL be JSON text containing `disclaimer`, `asOf` (ISO-8601), `source` equal to `q-stock`, and a `data` object with tool-specific fields.

#### Scenario: Envelope fields present

- **WHEN** any of the five tools completes successfully
- **THEN** the MCP text content MUST parse as JSON with `disclaimer`, `asOf`, `source`, and `data`

### Requirement: Chart features are bounded structure not full history

`get_chart_features` SHALL return bounded candle structure features for a symbol (key levels / indicators / compact recent bars) and MUST NOT dump unbounded full OHLCV history.

#### Scenario: Features for symbol

- **WHEN** the host calls `get_chart_features` with a valid `symbol` and `assetType`
- **THEN** the result `data` MUST include structured feature fields and a finite `recentBars` (or equivalent) length

### Requirement: Strategy and replay summaries are user-scoped

`get_strategy_summary` and `get_replay_summary` SHALL require a configured MCP user id and SHALL only return that user's strategies/replays (plus templates where listing is allowed by existing product rules).

#### Scenario: Missing user id

- **WHEN** `QSTOCK_MCP_USER_ID` is unset and the host calls `get_strategy_summary`
- **THEN** the tool MUST fail with a clear error and MUST NOT return another user's data

#### Scenario: Replay cost fields

- **WHEN** `get_replay_summary` is called with a `strategyId` owned by the MCP user and a completed replay exists
- **THEN** `data` MUST include cost-oriented fields such as return, max drawdown, and trade count when present on the stored result

### Requirement: Paper and process tools are read-only

`get_paper_snapshot` and `get_process_summary` SHALL return read-only summaries for the configured user and MUST NOT place, amend, or cancel orders.

#### Scenario: Process period

- **WHEN** the host calls `get_process_summary` with `period` `day` or `week`
- **THEN** the system MUST return a process summary for that period for the MCP user
