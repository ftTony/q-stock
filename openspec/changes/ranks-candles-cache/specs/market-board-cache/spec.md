# Spec Delta

## Purpose

Defines how equity hot/gainer/loser boards are served from Worker-precomputed Redis artifacts with stale fallback, so market pages avoid request-path Futu fan-out on every cold miss.

## ADDED Requirements

### Requirement: Worker precomputes equity rank boards
The system SHALL periodically refresh equity (`stock`, `hk`, `cn`) rank board payloads into a shared cache (Redis when available) via the Worker, independent of individual HTTP requests.

#### Scenario: Tick writes boards
- **WHEN** the Worker ranks tick runs successfully for an equity market
- **THEN** a cache entry exists that can satisfy subsequent `/ranks` reads without calling Futu on the request path

### Requirement: Request path prefers precomputed boards
`GET` ranks for equity markets SHALL return the precomputed cache when present and fresh enough; on miss it MAY refresh from providers with soft degrade.

#### Scenario: Cache hit
- **WHEN** a client requests ranks and a valid precomputed entry exists
- **THEN** the response boards come from that cache and no Futu multi-board fan-out is required for that request

#### Scenario: Soft stale
- **WHEN** live refresh fails or times out but a previous precomputed entry exists
- **THEN** the API MAY return that stale payload with a degraded or stale indicator rather than empty boards when possible

### Requirement: Crypto ranks unchanged contract
Crypto ranks SHALL continue to return the existing boards shape via popular quotes; Worker equity precompute MUST NOT be required for crypto ranks.

#### Scenario: Crypto still returns boards shape
- **WHEN** client requests crypto ranks
- **THEN** response still includes `boards.hot` (and empty gainers/losers as today) without requiring Worker equity precompute
