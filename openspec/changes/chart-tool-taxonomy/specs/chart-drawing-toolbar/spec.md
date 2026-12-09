# Spec Delta

## Purpose

Defines the categorized left drawing toolbar on the symbol chart so users pick drawing tools from groups (starting with trend lines) instead of a flat icon list.

## ADDED Requirements

### Requirement: Drawing strip exposes a trend-line group
When drawing tools are visible, the strip SHALL show a trend-line group control that opens a flyout of trend-line sub-tools rather than listing every trend tool as a top-level icon.

#### Scenario: Open trend-line flyout
- **WHEN** the user activates the trend-line group control
- **THEN** a flyout lists available trend-line sub-tools with labels

#### Scenario: Select a trend-line sub-tool
- **WHEN** the user chooses a trend-line sub-tool from the flyout
- **THEN** the chart enters drawing mode for that tool and the group control reflects the active tool

### Requirement: Trend-line group covers core line overlays
The trend-line group SHALL include at least: segment, ray, straight line, horizontal straight line, vertical straight line, parallel lines, and price line. Additional built-in horizontal/vertical ray and segment variants MAY be included when the chart engine already supports them.

#### Scenario: Horizontal line available
- **WHEN** the user opens the trend-line flyout
- **THEN** horizontal straight line is listed and can start a drawing

### Requirement: Pointer and clear remain reachable
The drawing strip SHALL keep a pointer/pan mode and a clear-all-user-drawings action outside the trend-line flyout.

#### Scenario: Clear drawings
- **WHEN** the user activates clear drawings
- **THEN** user drawings are removed and drawing mode returns to pointer

#### Scenario: Pointer mode
- **WHEN** the user selects pointer mode
- **THEN** no new overlay drawing is started until another tool is chosen

### Requirement: Ungrouped tools stay usable without fake empty groups
Tools that are not part of the trend-line group in this phase (for example fibonacci or brush) SHALL remain available as direct strip controls or under a clearly labeled group that contains at least one real tool. The strip MUST NOT present empty groups that imply unavailable TradingView-scale categories.

#### Scenario: Fibonacci still reachable
- **WHEN** drawing tools are visible and fibonacci remains a product tool
- **THEN** the user can start a fibonacci drawing without opening the trend-line flyout

### Requirement: Multi-chart and settings gate still apply
Drawing strip visibility SHALL continue to respect chart settings and multi-chart / read-only panes that disable drawing tools.

#### Scenario: Drawing tools disabled
- **WHEN** drawing tools are turned off in chart settings or the pane is read-only
- **THEN** the grouped drawing strip is not shown
