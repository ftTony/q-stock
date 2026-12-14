# Spec Delta

## Purpose

在官网托管远程 MCP，让已登录用户用 Bearer 令牌连接 Cursor / 豆包 / WorkBuddy 等宿主，无需克隆仓库或手填数据库用户 id。

## ADDED Requirements

### Requirement: Public Streamable HTTP MCP endpoint
The system SHALL expose a Streamable HTTP MCP endpoint on the production site origin (e.g. `https://www.q-stock.cn/api/mcp`) that serves the same five read-only discipline tools as the local stdio server.

#### Scenario: Host lists tools over HTTPS
- **WHEN** an MCP host connects to the public MCP URL with a valid Bearer token
- **THEN** the host SHALL be able to list and call `get_chart_features`, `get_strategy_summary`, `get_replay_summary`, `get_paper_snapshot`, and `get_process_summary`

#### Scenario: Missing or invalid token
- **WHEN** a client calls the MCP endpoint without a valid Bearer token
- **THEN** the system SHALL reject the request with HTTP 401 and MUST NOT execute user-scoped tools

### Requirement: User-scoped tool data via token identity
User-scoped MCP tools SHALL resolve the acting user from the verified Bearer token identity, not from a shared process environment variable on the hosted endpoint.

#### Scenario: Token maps to owner data
- **WHEN** user A’s token calls `get_paper_snapshot`
- **THEN** the response data SHALL belong to user A and MUST NOT include another user’s paper account

### Requirement: Marketing primary path is hosted connect
The `/mcp` marketing page SHALL present hosted connect (public URL + settings token) as the primary path and MUST NOT require cloning the repository or looking up `User.id` for that primary path.

#### Scenario: Visitor reads connect steps
- **WHEN** a visitor opens `/mcp`
- **THEN** the primary steps SHALL describe logging in, creating a token in settings, and pasting the public URL plus token into an MCP host

### Requirement: Bounded load on small server
Hosted MCP tool handlers SHALL keep list sizes bounded and apply per-user rate limiting so a single host cannot unbounded-scan the database on the 1GB / 1 vCPU host.

#### Scenario: Rate limit exceeded
- **WHEN** a token exceeds the configured per-user call rate
- **THEN** the tool call SHALL fail with a clear rate-limit error and MUST NOT run the underlying query
