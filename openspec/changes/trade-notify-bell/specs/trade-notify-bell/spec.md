# trade-notify-bell

## ADDED Requirements

### Requirement: Persist paper trade notify events

The system SHALL append a `TradeNotify` row when a paper order is successfully created (`placed`), filled (`filled`), or rejected (`rejected`). Cancel MUST NOT create a notify. Write failures MUST NOT block the trading primary path.

#### Scenario: Market order creates placed then filled

- **WHEN** a user places a market paper order that fills in the same flow
- **THEN** the system records a `placed` notify and a `filled` notify for that order

#### Scenario: Limit order parks as placed

- **WHEN** a user places a limit/stop order that remains pending
- **THEN** the system records a `placed` notify and does not record `filled` until a fill occurs

#### Scenario: Worker fill emits filled

- **WHEN** the worker fills a pending paper order
- **THEN** the system records a `filled` notify for that user and order

#### Scenario: Reject emits rejected

- **WHEN** a paper order is marked `rejected`
- **THEN** the system records a `rejected` notify including reject reason when available

### Requirement: List and mark trade notifies

Authenticated users SHALL list their recent trade notifies (newest first, `take ≤ 20`) with an unread count. They SHALL be able to mark notifies read by ids or all unread.

#### Scenario: List capped

- **WHEN** a user has more than 20 trade notifies
- **THEN** `GET /api/trade-notifies` returns at most 20 rows plus `unreadCount` for all unread

#### Scenario: Mark all read

- **WHEN** a user posts `{ "all": true }` to read endpoint
- **THEN** all of that user's unread trade notifies gain `readAt`

### Requirement: Topbar bell dual segments

The logged-in topbar bell popover SHALL offer **价格** and **下单** segments. Price segment keeps existing price-alert list and `/alerts` link. Trade segment lists trade notifies and links to portfolio. Badge count SHALL be active price alerts plus unread trade notifies (display capped at `9+`).

#### Scenario: Empty trade segment

- **WHEN** the user has no trade notifies
- **THEN** the trade segment shows an empty state distinct from the price empty copy

#### Scenario: Badge combines counts

- **WHEN** the user has 2 active price alerts and 3 unread trade notifies
- **THEN** the bell badge shows 5
