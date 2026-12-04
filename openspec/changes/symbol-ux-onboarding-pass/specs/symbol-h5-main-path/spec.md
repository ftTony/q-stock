# Spec Delta

> **DEFERRED (2026-12-04):** Implementation postponed per product owner; do not archive this capability into main specs with this change. Keep draft for a later H5-focused change.

## Purpose

Ensures the mobile symbol page keeps a short reachable path from viewing the chart to Plan and paper-order entry, with the same empty-state next-step semantics as desktop where those surfaces exist.

## ADDED Requirements

### Requirement: H5 exposes Plan from the chart-centric path
On mobile symbol view, while the chart segment is active, the user MUST have a visible control that opens Plan (drawer or equivalent) without first switching to an unrelated full-page tab.

#### Scenario: Open plan from chart segment
- **WHEN** a mobile user is on the chart segment of a symbol page
- **THEN** a visible control opens the Plan surface

### Requirement: H5 exposes trade entry when trading is allowed
On mobile symbol view for a tradeable (non-index) symbol, the user MUST have a visible control that opens the paper-order entry path.

#### Scenario: Tradeable symbol shows order entry
- **WHEN** a mobile user views a non-index symbol
- **THEN** a visible control opens the order ticket / trade entry

#### Scenario: Index hides trade entry
- **WHEN** a mobile user views an index symbol
- **THEN** the order entry control is not offered

### Requirement: H5 Plan empty state mirrors next-step rules
Mobile Plan MUST reuse the unbound next-step and sample-apply behaviors defined for Plan guidance (login gate when signed out; template/lab next step when signed in and unbound).

#### Scenario: Unbound H5 plan shows next step
- **WHEN** a signed-in mobile user opens Plan with no bound strategy
- **THEN** next-step copy and apply/lab actions are shown as on desktop Plan
