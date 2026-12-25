# db-migrate-ownership Specification

## Purpose

Defines that Postgres schema migrations remain Prisma-owned for now, but the Next.js web runtime must not generate a Prisma Client or run migrate on process start; a dedicated migrate path applies migrations before web becomes ready.

## Requirements

### Requirement: Migrate runs outside the web server process
Production and Compose deployments SHALL apply Prisma migrations via a dedicated migrate command or one-shot service, not as part of the long-running Next.js `node server.js` process command.

#### Scenario: Compose web command
- **WHEN** the `web` service starts in Compose
- **THEN** its command does not invoke `prisma migrate deploy` (migrate has already succeeded via a separate step/service)

#### Scenario: Documented migrate entry
- **WHEN** an operator follows getting-started / database docs
- **THEN** they see an explicit migrate command or Compose migrate service, not “web starts and migrates”

### Requirement: Web build does not require Prisma Client generate
The Next.js application build and `postinstall` MUST NOT require `prisma generate` for `@prisma/client`, because application source does not import the Client.

#### Scenario: package scripts
- **WHEN** maintainers inspect `frontend/package.json` build/postinstall
- **THEN** those scripts do not run `prisma generate`

#### Scenario: No client dependency
- **WHEN** maintainers inspect `frontend/package.json` dependencies
- **THEN** `@prisma/client` is absent (Prisma CLI may remain for migrate tooling)
