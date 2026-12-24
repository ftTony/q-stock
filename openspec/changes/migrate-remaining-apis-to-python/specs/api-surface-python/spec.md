# Spec Delta

## Purpose

Defines that product HTTP business APIs are served by FastAPI under `/api/v1`, with Next retaining only an explicit allowlist of non-business shells.

## ADDED Requirements

### Requirement: FastAPI owns migrated business paths
The system SHALL serve migrated business routes exclusively via FastAPI `/api/v1/*` (or documented rewrite to that prefix). Next MUST NOT retain a duplicate `route.ts` for a path once migration for that path is complete.

#### Scenario: Client hits legacy trading path
- **WHEN** the browser requests a legacy `/api/trading/*` path that has been migrated
- **THEN** the request is handled by FastAPI `/api/v1/trading/*` (rewrite or client `toV1`) and no Next Route Handler for that path remains

### Requirement: Next allowlist is explicit
The system SHALL keep on Next only routes listed in the migration allowlist. Canonical list: `docs/next-api-allowlist.md`. After wave 5 the allowlist is: Auth.js `[...nextauth]` (410 shell; not deleted in this change) and `/api/mcp` (TS Streamable HTTP). Any other `/api/*` business route MUST be migrated or deleted as dead code.

#### Scenario: Inventory after wave 1
- **WHEN** wave 1 (debt cleanup) is complete
- **THEN** duplicate Next handlers for trading (and other already-migrated domains covered in wave 1) are removed, and `trade-notifies` / `indices/constituents` are routed to FastAPI

#### Scenario: Inventory after wave 5
- **WHEN** wave 5 is complete
- **THEN** `frontend/src/app/api` contains only `[...nextauth]` and `mcp` route handlers, and `POST /api/admin/learn/articles` is served by FastAPI via rewrite

### Requirement: Strategy lab tails leave Next
The system SHALL migrate strategy lab leftover routes (`basket`, `compare`, `param-grid`, `lab-reports`, `share`, replay `ai-review` / `share`) to FastAPI and clear them from the Next-only strategy allowlist.

#### Scenario: Compare strategies after migration
- **WHEN** the client requests strategy compare after wave 2
- **THEN** FastAPI serves the response under `/api/v1` and Next has no `strategies/compare` route

### Requirement: Auth.js shell remains on Next
The system SHALL retain `/api/auth/[...nextauth]` on Next for this change (retired 410 responses). Removing the Auth.js shell is out of scope.

#### Scenario: Legacy nextauth hit
- **WHEN** a client calls `/api/auth/[...nextauth]`
- **THEN** Next returns 410 and directs callers to `/api/v1/auth/*`
