# Spec Delta

## Purpose

组合页模拟账户的挂单与成交列表：终端密度展示、改单与撤单，以及通向更完整订单视图的导航，不另建独立订单中心页。

## ADDED Requirements

### Requirement: Orders area uses tabs
The portfolio paper section SHALL present pending orders and order history in one tabbed area (pending | history), not as two side-by-side panels. Tabs MUST keep the two intents separate (no single merged status table).

#### Scenario: Switch tabs
- **WHEN** the user selects the history tab
- **THEN** the order-history table is shown and the pending table is hidden

#### Scenario: Default tab with pending
- **WHEN** the user has at least one pending order
- **THEN** the pending tab is selected by default on first render

### Requirement: Pending orders table on portfolio
The portfolio paper section SHALL present pending orders in a compact table with symbol, side (up/down color), type, quantity, price (limit or stop), and actions.

#### Scenario: Pending orders with rows
- **WHEN** the signed-in user has one or more pending paper orders
- **THEN** each order appears as a table row with the fields above and action controls

#### Scenario: Empty pending
- **WHEN** the signed-in user has no pending paper orders
- **THEN** the section shows a muted empty message and no action controls

### Requirement: Amend pending order from portfolio
The portfolio pending list SHALL allow amending quantity and, for limit/stop orders, the limit or stop price, using the existing modify-order API. Side and order type MUST NOT be editable.

#### Scenario: Enter amend mode
- **WHEN** the user activates amend on a pending order
- **THEN** the row shows editable fields for quantity and (when applicable) price, with save and cancel

#### Scenario: Successful amend
- **WHEN** the user submits valid quantity (and price if required)
- **THEN** the system persists the change via modify-order and the row returns to read mode with updated values

#### Scenario: Invalid amend input
- **WHEN** the user submits non-positive quantity or an invalid price for limit/stop
- **THEN** the system shows an inline error and does not call modify-order

#### Scenario: Amend failure
- **WHEN** modify-order fails (network or server)
- **THEN** the system shows a failure message and keeps the row in edit mode with the draft values

### Requirement: Cancel pending order from portfolio
The portfolio pending list SHALL continue to allow canceling a pending order via the existing cancel-order flow.

#### Scenario: Cancel
- **WHEN** the user activates cancel on a pending order
- **THEN** the system runs the existing cancel-order path and removes the order from the pending list on success

### Requirement: Order history table on portfolio
The portfolio paper section SHALL present filled orders as “order history” in a compact table with symbol, side (up/down color), quantity, filled price, and fill time when available. The list MUST remain bounded (not unbounded fetch-all).

#### Scenario: History rows shown
- **WHEN** the signed-in user has filled orders
- **THEN** filled orders appear in the order-history table with the fields above

#### Scenario: Empty history
- **WHEN** the signed-in user has no filled orders
- **THEN** the section shows a muted empty message for order history

### Requirement: Order history pagination
The portfolio order-history table SHALL paginate client-side when there are more filled orders than one page. The product MUST NOT rely on a “view more” Desk link for this list, and MUST NOT introduce a new standalone `/orders` route in this change.

#### Scenario: Single page
- **WHEN** filled orders fit on one page
- **THEN** no pager controls are shown

#### Scenario: Multiple pages
- **WHEN** filled orders exceed the page size
- **THEN** the section shows previous/next (or equivalent) controls and the current page indicator, and changing page updates the visible rows
