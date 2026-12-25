# Spec Delta

## Purpose

Defines Futu cloud Quote WebSocket as the upstream for Worker quote-ws, with REST poll fallback when push is unavailable.

## ADDED Requirements

### Requirement: Worker authenticates to Futu Quote WS
The Worker quote hub SHALL connect to the Futu cloud Quote WebSocket and authenticate with platform Futu credentials (appkey or bearer) before subscribing.

#### Scenario: Auth success enables push flag
- **WHEN** Futu Quote WS authentication succeeds
- **THEN** new browser clients receive `hello.push: true`

#### Scenario: Auth failure soft-degrades
- **WHEN** Futu Quote WS cannot authenticate or stays disconnected
- **THEN** browser clients receive `hello.push: false` and symbol quotes MAY still update via REST poll fallback

### Requirement: Browser channel subscriptions drive upstream sets
Visible browser subscriptions for `symbol`, `indices`, `depth`, and `trades` MUST be coalesced into Futu `quote` / `order_book` / `ticker` subscription sets with a bounded max size.

#### Scenario: Symbol subscribe maps to quote
- **WHEN** a client subscribes to `{ type: "symbol", assetType, symbol }`
- **THEN** the hub includes the corresponding Futu code in the upstream `quote` set (subject to caps)

#### Scenario: Depth and trades map when supported
- **WHEN** a client subscribes to depth or trades for a symbol
- **THEN** the hub requests `order_book` or `ticker` for that Futu code; permission failures MUST NOT crash the hub

### Requirement: Upstream frames map to existing browser ops
QUOTE, ORDER_BOOK, and TICKER frames MUST be forwarded as `op: quote`, `op: depth`, and `op: trades` (append mode for ticker batches) using the existing client protocol shapes.

#### Scenario: Quote tick reaches subscribers
- **WHEN** a QUOTE frame arrives for a subscribed symbol
- **THEN** all browser sockets subscribed to that symbol channel receive `op: quote`

#### Scenario: Indices aggregation
- **WHEN** clients subscribe to `indices` and index QUOTE frames arrive
- **THEN** the hub emits `op: indices` (or equivalent snapshot merge) for the affected market without requiring a separate REST poll for that update
