# rail-session-snapshot

## Requirements

### Requirement: Persist last-good rail snapshots

The system SHALL write non-empty depth books, trade tapes, and capital snapshots to a bounded Redis (or memory) cache with TTL covering at least a weekend (72h), keyed by asset type and symbol.

#### Scenario: Live depth push seeds cache

- **WHEN** the quote hub receives a mapped ORDER_BOOK frame for a symbol
- **THEN** it SHALL persist the book snapshot for that asset/symbol without blocking the broadcast path

#### Scenario: REST success seeds capital

- **WHEN** `get_capital` returns a usable inflow/outflow payload from the broker
- **THEN** it SHALL persist that payload as the last-good capital snapshot

### Requirement: Serve stale snapshots off-hours and on soft-fail

The system SHALL return cached snapshots with `source: "cache-stale"`, `asOf` (unix seconds), and `degraded: true` when live fetch fails or when the client requests snapshot-only mode.

#### Scenario: snapshot_only skips broker

- **WHEN** a client requests depth, trades, or capital with `snapshot_only=1`
- **THEN** the server SHALL NOT call the broker and SHALL return the cached snapshot or a soft-empty response

#### Scenario: Live miss falls back to cache

- **WHEN** live depth/trades/capital fetch fails or returns empty and a cache hit exists
- **THEN** the response SHALL include the cached data marked as cache-stale

### Requirement: Off-hours UI shows snapshot or clear empty

The symbol rail SHALL attempt one snapshot-only REST load when Level-2 is not expected live, display a closing-snapshot label when stale data is shown, and use distinct empty copy when no snapshot exists.

#### Scenario: Closing snapshot badge

- **WHEN** the rail receives depth/trades/capital with `source: "cache-stale"`
- **THEN** the UI SHALL show the data with a muted closing-snapshot label
