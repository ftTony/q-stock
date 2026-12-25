# mcp-hosting Specification

## Purpose

Defines how Q-Stock hosts Streamable HTTP MCP outside the Next.js web process: dedicated host, Bearer auth, and a stable public URL so AI clients keep working without loading the MCP SDK into the UI server.

## Requirements

### Requirement: MCP HTTP host is not the Next web process
Hosted Streamable HTTP MCP MUST run in a process other than the Next.js web server. The Next allowlist MUST NOT implement MCP tool handling with `@modelcontextprotocol/sdk` inside `app/api/mcp` Route Handlers.

#### Scenario: Next has no MCP SDK route
- **WHEN** maintainers inventory `frontend/src/app/api`
- **THEN** there is no Route Handler that constructs `WebStandardStreamableHTTPServerTransport` / MCP server for live traffic (redirect/proxy-only stubs, if any, MUST NOT import the MCP SDK)

#### Scenario: Sidecar serves MCP
- **WHEN** the MCP HTTP service is up with a valid `qsk_mcp_*` Bearer
- **THEN** clients can complete the same tool calls previously available on Next `/api/mcp`

### Requirement: Bearer auth for hosted MCP
Hosted MCP HTTP MUST require `Authorization: Bearer` with a valid MCP token (`qsk_mcp_*`) verified against the same store FastAPI uses; unauthenticated requests MUST receive 401.

#### Scenario: Missing bearer
- **WHEN** a client calls the hosted MCP HTTP endpoint without a Bearer token
- **THEN** the response is 401

#### Scenario: Valid token
- **WHEN** a client presents a valid active MCP token
- **THEN** tools run in that user context (user id available to handlers)

### Requirement: Stdio MCP remains for local agents
Local `npm run mcp` (stdio) SHALL remain available for Cursor/desktop without requiring the HTTP sidecar.

#### Scenario: Stdio still starts
- **WHEN** a developer runs the documented stdio MCP command
- **THEN** the process starts and registers the documented tool set

### Requirement: Public URL documented
Deployment docs SHALL state the public MCP HTTP URL (or reverse-proxy path) and that web UI no longer hosts MCP protocol handling.

#### Scenario: Allowlist docs
- **WHEN** a reader opens `docs/next-api-allowlist.md` and `docs/architecture.md`
- **THEN** MCP is described as an external/sidecar host, not a Next business Route Handler
