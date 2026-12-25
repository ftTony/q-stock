# Spec Delta

## MODIFIED Requirements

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
