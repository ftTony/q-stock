# web-runtime-boundaries Specification

## Purpose

Defines what the Next.js web process may touch on the request path after market/API migration: bounded in-process cache only, no Prisma for hot-path caching, and ops/CLI Prisma remaining outside RSC/Route Handlers.

## Requirements

### Requirement: Request-path cache without Prisma
On SEO metadata and server-side sentiment fetch paths, the system SHALL serve TTL caches from a bounded in-process store and MUST NOT read or write Postgres `ApiCache` (or any Prisma model) for that cache layer.

#### Scenario: Cache miss then fill
- **WHEN** a server render needs a short-TTL quote or Adanos payload and the in-process cache misses
- **THEN** the system fetches upstream (or FastAPI) once, stores the result in the bounded memory cache with TTL, and returns the value without persisting to Prisma

#### Scenario: Memory soft-fail
- **WHEN** the in-process cache is full or an entry expires
- **THEN** the system evicts by TTL/LRU policy and continues; a full Map MUST NOT grow without bound

### Requirement: No Prisma in Next Route Handlers or RSC hot path
`frontend/src` application and library modules used by the web app (including modules only reachable from npm ops that previously lived under `src/lib/billing` write-path and `src/lib/learn` DB helpers) MUST NOT import `@/lib/db` or `@prisma/client`. Live Route Handlers and RSC remain Prisma-free. Thin `frontend/scripts/*` wrappers MAY shell out to Python/`uv` or HTTP without embedding Prisma clients. Schema migrations under `frontend/prisma` remain allowed.

#### Scenario: Grep gate after change
- **WHEN** maintainers inventory `frontend/src` for `@/lib/db` and `@prisma/client`
- **THEN** there are no matches (except none — db helper removed or unused); `frontend/scripts` do not import Prisma client modules from `src/lib`

#### Scenario: Orphan Google ID token helper removed
- **WHEN** the prior P0 change is archived
- **THEN** unused `google-id-token` Prisma helper remains absent and no public page depends on it

#### Scenario: Billing and learn Prisma modules removed
- **WHEN** this change is applied
- **THEN** `src/lib/billing/{redeem,grant-pro,events,entitlements}.ts` and `src/lib/learn/{from-db,import-articles,rebuild-snapshot,seed-from-ts}.ts` are absent; UI keeps `client-events` / limits and Learn reads from snapshot/API only

### Requirement: Architecture docs match runtime
Published architecture docs that describe process topology SHALL state that the alert/digest/push/sitemap/strategy worker is the Python process, market credentials resolve in FastAPI, and Node market providers are retired.

#### Scenario: Architecture diagram and table
- **WHEN** a reader opens `docs/architecture.md`
- **THEN** they see Python worker (not Node Alert Worker) and do not see deleted paths such as `resolve-market-creds.ts` as current truth

### Requirement: Web runtime image without Prisma Client
The production Next.js web runtime MUST NOT ship or require `@prisma/client` for serving pages. Schema migrations remain allowed via Prisma CLI outside the web request process (see `db-migrate-ownership`).

#### Scenario: Source gate
- **WHEN** maintainers search `frontend/src` for `@prisma/client` or `@/lib/db`
- **THEN** there are no matches

#### Scenario: Runtime start
- **WHEN** the web container/process starts to serve HTTP
- **THEN** it does not execute `prisma generate` or `prisma migrate deploy` as part of that start command
