# admin-ops-cli Specification

## Purpose

Defines operator-facing admin CLIs for Pro grants, redeem-code creation, and Learn article import so they run against FastAPI/Python services instead of Next Prisma modules.

## Requirements

### Requirement: Grant Pro via Python ops
Operators SHALL be able to grant Pro to a user by email for N days using a Python entrypoint (CLI or documented `uv run` module) that uses the same grant logic as FastAPI billing, without importing frontend Prisma helpers.

#### Scenario: Grant by email
- **WHEN** an operator runs the grant-pro command with a valid user email and day count
- **THEN** the user's plan becomes Pro with an expiry consistent with FastAPI `grant_pro_plan` semantics and the command prints confirmation

#### Scenario: Unknown email
- **WHEN** the email does not exist
- **THEN** the command exits non-zero without creating a user

### Requirement: Create redeem codes via Python ops
Operators SHALL be able to create redeem codes (code, days, max redemptions) via a Python entrypoint writing the same `RedeemCode` store FastAPI redeem uses.

#### Scenario: Create code
- **WHEN** an operator runs create-redeem-code with optional code/days/maxRedemptions
- **THEN** a row is persisted and the plaintext code is printed once

### Requirement: Learn import without frontend Prisma
Learn article import and seed SHALL run through FastAPI admin import and/or Python services; npm `learn:import` / `learn:seed` MUST NOT call Prisma from `frontend/src/lib/learn/*`.

#### Scenario: npm learn scripts
- **WHEN** a maintainer runs `npm run learn:import` (or seed) as documented
- **THEN** articles are upserted via the Python/FastAPI path and no `frontend/src/lib/db` import is required
