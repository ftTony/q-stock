# Spec Delta

## ADDED Requirements

### Requirement: Web runtime image without Prisma Client
The production Next.js web runtime MUST NOT ship or require `@prisma/client` for serving pages. Schema migrations remain allowed via Prisma CLI outside the web request process (see `db-migrate-ownership`).

#### Scenario: Source gate
- **WHEN** maintainers search `frontend/src` for `@prisma/client` or `@/lib/db`
- **THEN** there are no matches

#### Scenario: Runtime start
- **WHEN** the web container/process starts to serve HTTP
- **THEN** it does not execute `prisma generate` or `prisma migrate deploy` as part of that start command
