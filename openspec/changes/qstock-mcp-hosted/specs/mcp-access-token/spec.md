# Spec Delta

## Purpose

让登录用户在设置中自行创建与撤销 MCP 访问令牌，明文只展示一次，供远程 MCP 的 Bearer 鉴权使用，替代手填数据库 User.id。

## ADDED Requirements

### Requirement: Create MCP access token in settings
An authenticated user SHALL be able to create an MCP access token from Settings. The system SHALL show the full token plaintext at most once at creation time and MUST store only a one-way hash thereafter.

#### Scenario: Successful create
- **WHEN** the user creates a new MCP token with an optional label
- **THEN** the API returns the plaintext token once, and subsequent list views show only a non-secret prefix (or last-four) plus metadata

### Requirement: List and revoke tokens
An authenticated user SHALL be able to list their non-revoked MCP tokens’ metadata and revoke any of them. Revoked tokens MUST fail authentication immediately on the hosted MCP endpoint.

#### Scenario: Revoke then connect
- **WHEN** the user revokes a token and an MCP host later presents that token
- **THEN** the hosted MCP endpoint SHALL respond 401 and MUST NOT run tools

### Requirement: Token secrecy
The system MUST NOT log full MCP token plaintext after creation, and MUST NOT return full plaintext on list or get endpoints.

#### Scenario: List does not leak secret
- **WHEN** the user requests the token list
- **THEN** the response MUST NOT include the full token string
