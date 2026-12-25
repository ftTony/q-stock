# Spec Delta

## Purpose

Defines what the Next.js web process may touch on the request path after market/API migration: bounded in-process cache only, no Prisma for hot-path caching, and ops/CLI Prisma remaining outside RSC/Route Handlers.

## ADDED Requirements

### Requirement: Request-path cache without Prisma
On SEO metadata and server-side sentiment fetch paths, the system SHALL serve TTL caches from a bounded in-process store and MUST NOT read or write Postgres `ApiCache` (or any Prisma model) for that cache layer.

#### Scenario: Cache miss then fill
- **WHEN** a server render needs a short-TTL quote or Adanos payload and the in-process cache misses
- **THEN** the system fetches upstream (or FastAPI) once, stores the result in the bounded memory cache with TTL, and returns the value without persisting to Prisma

#### Scenario: Memory soft-fail
- **WHEN** the in-process cache is full or an entry expires
- **THEN** the system evicts by TTL/LRU policy and continues; a full Map MUST NOT grow without bound

### Requirement: No Prisma in Next Route Handlers or RSC hot path
Next.js `app/api/**` handlers that serve live traffic (except documented ops/CLI entrypoints under `scripts/`) and Server Components used for public pages MUST NOT import `@/lib/db` or `@prisma/client` for request handling.

#### Scenario: Grep gate after change
- **WHEN** maintainers inventory `frontend/src/app` and request-path `frontend/src/lib` modules used by RSC/Route Handlers
- **THEN** no import of `@/lib/db` or Prisma client remains on those paths (ops scripts under `frontend/scripts` MAY still use Prisma)

#### Scenario: Orphan Google ID token helper removed
- **WHEN** the change is applied
- **THEN** unused `google-id-token` Prisma helper is absent and no public page depends on it

### Requirement: Architecture docs match runtime
Published architecture docs that describe process topology SHALL state that the alert/digest/push/sitemap/strategy worker is the Python process, market credentials resolve in FastAPI, and Node market providers are retired.

#### Scenario: Architecture diagram and table
- **WHEN** a reader opens `docs/architecture.md`
- **THEN** they see Python worker (not Node Alert Worker) and do not see deleted paths such as `resolve-market-creds.ts` as current truth
