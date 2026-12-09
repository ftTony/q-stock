# Spec Delta: chart-drawing-interaction

## Purpose

Defines magnet snap and continuous drawing modes on the symbol chart drawing strip so users can place plan-relevant levels more precisely and repeat the same tool without re-selecting.

## ADDED Requirements

### Requirement: Magnet mode is user-toggleable
When drawing tools are visible, the drawing strip SHALL expose a magnet control that toggles whether new point placement snaps to nearby OHLC prices on the main candle pane. The chosen preference SHALL persist in local chart UI settings across reloads.

#### Scenario: Enable magnet then draw
- **WHEN** the user turns magnet on and starts a live drawing tool
- **THEN** the chart creates the overlay with a non-normal magnet mode so points attract to nearby candle prices while drawing

#### Scenario: Magnet off
- **WHEN** magnet is off
- **THEN** new overlays use normal (no-snap) placement mode

#### Scenario: Preference survives reload
- **WHEN** the user enables magnet and reloads the page with drawing tools available
- **THEN** magnet remains enabled without the user toggling again

### Requirement: Continuous drawing restarts the same tool after draw end
When continuous drawing is enabled and the user finishes an interactive overlay draw for a live tool (not pointer), the workbench SHALL immediately start another create-overlay session for the **same** tool until continuous is turned off, the user selects pointer/pan, drawing tools are hidden, or clear-all is used.

#### Scenario: Continuous on — second stroke
- **WHEN** continuous is on, the user selects segment, and completes one segment
- **THEN** a new segment drawing session begins without the user re-opening the trend flyout

#### Scenario: Continuous off — return to idle tool state
- **WHEN** continuous is off and the user completes a drawing
- **THEN** the workbench does not auto-start another overlay of that tool (existing selection chrome for the finished overlay MAY still appear)

#### Scenario: Escape continuous via pointer
- **WHEN** continuous is on and the user selects pointer/pan
- **THEN** no further auto-createOverlay runs until they pick a tool again

### Requirement: Magnet and continuous do not change the tool catalog
Enabling magnet or continuous SHALL NOT add, remove, or rename drawing catalog tools; they only change placement/session behavior for existing live tools.

#### Scenario: Catalog unchanged
- **WHEN** magnet or continuous is toggled
- **THEN** the four strip groups and live tool ids remain the same set

### Requirement: Modes respect drawing tools gate
Magnet and continuous controls SHALL only appear (or only apply) when the drawing strip is shown. Read-only / multi-chart panes without drawing tools SHALL NOT show these controls.

#### Scenario: Drawing tools disabled
- **WHEN** `showDrawingTools` is false or the pane disables the strip
- **THEN** magnet/continuous strip controls are not shown and no continuous auto-restart runs

### Requirement: Freehand continuous path is out of scope for this toggle
The continuous-drawing **toggle** SHALL mean “stay in the same tool after draw end”, not KLineCharts `drawingMode: 'continuous'` freehand path semantics (already used by brush/highlighter templates). Brush/highlighter keep their existing path drawingMode regardless of this toggle.

#### Scenario: Brush path mode unchanged
- **WHEN** the user draws with brush while the continuous-drawing toggle is on or off
- **THEN** brush still uses its registered freehand path behavior; the toggle only controls whether another brush session starts after draw end
