# Spec Delta

## Purpose

Defines desktop symbol right-rail onboarding prepare for paper trade and the review-rail path that takes users to editable rules after a fill.

## ADDED Requirements

### Requirement: Rail guide order step opens trade entry
On desktop, when the symbol rail first-run guide advances to the order step, the system SHALL prepare by opening the paper-trade entry (order ticket / dock), not merely switching to the Plan tab. The spotlight SHALL target a visible `[data-tour="rail-order"]` control. When the symbol cannot trade (e.g. index), the system SHALL skip the order step.

#### Scenario: Guide order step on tradable symbol
- **WHEN** the user is on a tradable symbol workbench and the rail guide reaches the order step
- **THEN** the paper-trade entry opens and a visible `rail-order` control is available for spotlight

#### Scenario: Guide order step on index
- **WHEN** the rail guide would enter the order step on an index (or other non-tradable) symbol
- **THEN** the order step is skipped and the guide continues without opening a trade ticket

### Requirement: Review revise opens editable rules
On the review rail footer, 「修正规则」SHALL take the user to an editable strategy when a strategy id is available: prefer the symbol’s currently bound strategy id; otherwise the most recent non-cancelled order on this symbol that carries a `strategyId`. If no strategy id is available, the system SHALL open the Plan tab so the user can bind or choose a rule. Copy SHALL describe this path without implying in-place versioning that does not exist yet.

#### Scenario: Revise with bound strategy
- **WHEN** the user clicks 「修正规则」and the symbol has a bound strategy id
- **THEN** the app navigates to that strategy’s edit page in the rules lab

#### Scenario: Revise with tagged fill only
- **WHEN** the user clicks 「修正规则」, there is no bound strategy, but a recent fill on this symbol has a `strategyId`
- **THEN** the app navigates to that strategy’s edit page

#### Scenario: Revise with no strategy
- **WHEN** the user clicks 「修正规则」and neither binding nor tagged fills provide a strategy id
- **THEN** the Plan tab opens so the user can bind or choose a rule
