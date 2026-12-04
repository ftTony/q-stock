# Spec Delta

## Purpose

Defines empty-state next steps and discoverability of layout, drawing tools, and shortcuts on the symbol workbench so first-time users can progress without prior key knowledge.

## ADDED Requirements

### Requirement: Plan empty state exposes a next step
When the user is signed in and no strategy is bound to the current symbol, the plan surface MUST show a short next-step message and at least one primary action that starts binding or applying a rule template. Copy MUST remain process-neutral (no buy/sell advice).

#### Scenario: Unbound plan shows template apply path
- **WHEN** a signed-in user opens Plan with no bound strategy
- **THEN** the UI shows next-step copy and at least one control to apply a template or open the strategy lab

#### Scenario: Signed-out plan still gates login
- **WHEN** a signed-out user opens Plan
- **THEN** the existing login gate remains and no fake bound state is shown

### Requirement: Review empty state exposes a next step
When review has no records for the current filter, the review surface MUST offer a next step that routes the user toward Plan (or an equivalent bind/simulate entry), not only a static empty label.

#### Scenario: Empty review links to plan
- **WHEN** review loads successfully with zero items for the active filter
- **THEN** the empty state includes a control that opens Plan

### Requirement: Desktop exposes layout mode toggle with chord hint
On desktop symbol workbench, the user MUST be able to switch side ↔ stack layout from a visible control that shows the effective shortcut chord (default `shift+l` unless customized).

#### Scenario: Visible layout toggle
- **WHEN** a desktop user views the symbol workbench top chrome
- **THEN** a control toggles layout mode and displays the layout-toggle chord label

### Requirement: Desktop exposes drawing tools toggle with chord hint
On desktop symbol workbench, the user MUST be able to show/hide the drawing strip from a visible control that shows the effective shortcut chord (default `shift+d` unless customized).

#### Scenario: Visible drawing toggle
- **WHEN** a desktop user views chart-adjacent chrome
- **THEN** a control toggles drawing tools visibility and displays the drawing-toggle chord label

### Requirement: Desktop exposes shortcuts help entry with chord hint
On desktop symbol workbench, a visible control MUST open the shortcuts help or shortcuts settings tab and show the help chord (default `shift+/` unless customized).

#### Scenario: Visible shortcuts entry
- **WHEN** a desktop user views the symbol workbench top chrome
- **THEN** a control opens shortcuts help/settings and displays the help chord label
