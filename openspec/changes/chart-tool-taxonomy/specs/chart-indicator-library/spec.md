# Spec Delta

## Purpose

Defines a curated, family-classified indicator browse shell so users discover and add chart indicators without a community script marketplace or an undifferentiated toggle wall.

## ADDED Requirements

### Requirement: Indicator catalog is organized by family
The product SHALL expose a static curated catalog of indicators, each assigned to exactly one primary family among: Trend, Momentum, Volatility, Volume & Flow, and Structure (or an equivalent locale-facing set covering these concepts). Community / third-party scripts are out of scope.

#### Scenario: Browse by family
- **WHEN** the user opens the indicator library and selects a family
- **THEN** only catalog entries tagged with that family are listed

#### Scenario: Empty family
- **WHEN** a family has no catalog entries yet
- **THEN** the UI shows an empty state without inventing fake scripts

### Requirement: Browse shell supports add-to-chart
From the indicator library, the user SHALL be able to add or remove a catalog indicator on the active chart. The resulting on-chart state MUST stay consistent with any quick-toggle chips that represent the same indicator.

#### Scenario: Add from library
- **WHEN** the user chooses add-to-chart for an off indicator
- **THEN** the indicator appears on the chart and matching quick toggles show on

#### Scenario: Remove from library
- **WHEN** the user removes an on indicator from the library
- **THEN** the indicator leaves the chart and matching quick toggles show off

### Requirement: Library entry shows neutral description
Each catalog entry in the detail pane SHALL show a short neutral description (what the series measures). Copy MUST NOT recommend buying or selling.

#### Scenario: Open detail
- **WHEN** the user selects a catalog entry
- **THEN** the detail pane shows its name, family, and neutral description

### Requirement: Quick chips remain for common indicators
The chart toolbar SHALL keep a small set of primary quick toggles for the most common indicators and provide an explicit control to open the indicator library browse shell.

#### Scenario: Open library from toolbar
- **WHEN** the user activates the more/library control on the indicator strip
- **THEN** the browse shell opens with family navigation visible

### Requirement: Favorites are optional and local
The library MAY let the user favorite catalog entries. Favorites, if implemented, SHALL persist in client storage only and MUST NOT require a server round-trip on the chart request path.

#### Scenario: Favorite without network
- **WHEN** the user favorites an entry while offline from the app API
- **THEN** the favorite still appears under a Yours/Favorites section after reload of the same browser profile

### Requirement: Concurrent indicators stay bounded
The system SHALL keep a documented upper bound on concurrently enabled user indicators so chart panes do not grow without limit on a small host.

#### Scenario: At capacity
- **WHEN** the user tries to enable another indicator while already at the bound
- **THEN** the UI refuses or asks to turn one off, and does not silently add unbounded panes
