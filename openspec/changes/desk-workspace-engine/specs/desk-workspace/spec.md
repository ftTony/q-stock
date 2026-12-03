# Spec Delta

## Purpose

Desktop `/desk` multi-layout workspace: tabbed layouts, template gallery, snap-to-grid canvas, and component toolbox with bounded local persistence.

## ADDED Requirements

### Requirement: Desk route and desktop shell entry
The system SHALL provide a desktop route `/desk` reachable from the app sidebar. Narrow viewports MUST show a non-canvas fallback (message or link to symbol), not a full drag canvas.

#### Scenario: Open desk from sidebar
- **WHEN** a desktop user opens `/desk` from the sidebar
- **THEN** the desk workspace page loads inside the main app shell

#### Scenario: Narrow viewport fallback
- **WHEN** viewport is below the desktop breakpoint on `/desk`
- **THEN** the system shows a fallback without enabling drag/resize canvas editing

### Requirement: Layout tabs and template gallery
The system SHALL show layout tabs for saved layouts and a tab-adjacent control that opens a layout template gallery. Choosing a template SHALL create a new layout, activate it, and respect a maximum of 8 layouts.

#### Scenario: Create layout from template
- **WHEN** the user clicks the tab plus control and selects a template
- **THEN** a new layout is created from that template and becomes active

#### Scenario: Layout cap reached
- **WHEN** 8 layouts already exist and the user attempts to create another
- **THEN** creation is blocked and the user is informed

### Requirement: Snap-to-grid canvas
The active layout SHALL render widgets on a snap-to-grid canvas where the user can drag and resize frames. Closing a widget SHALL remove it from the active layout. An empty layout SHALL show a grid background and CTAs to open templates or the component toolbox.

#### Scenario: Drag and resize widget
- **WHEN** the user drags or resizes a widget frame on the canvas
- **THEN** the widget snaps to the grid and the new geometry is persisted for that layout

#### Scenario: Empty layout
- **WHEN** the active layout has zero widgets
- **THEN** the canvas shows a grid background and actions to start from a template or open the component toolbox

### Requirement: Component toolbox
The system SHALL provide a component toolbox grouped by category. Selecting an available component SHALL add a widget to the active layout. Adding MUST be blocked when the layout already has 12 widgets, or when adding a chart would exceed 4 chart widgets.

#### Scenario: Add chart widget under cap
- **WHEN** the active layout has fewer than 12 widgets and fewer than 4 charts and the user picks Chart from the toolbox
- **THEN** a chart widget is added in a free grid slot

#### Scenario: Chart cap reached
- **WHEN** the active layout already has 4 chart widgets and the user tries to add another chart
- **THEN** the add is blocked and the user is informed

### Requirement: Local persistence
The system SHALL persist layouts, active layout id, widgets, and grid geometry in local storage on the device. Cloud sync is out of scope. Corrupt stored data MUST fall back to an empty or default desk state without crashing.

#### Scenario: Reload restores layouts
- **WHEN** the user reloads `/desk` after editing layouts
- **THEN** previously saved layouts and the last active layout are restored

#### Scenario: Corrupt storage fallback
- **WHEN** stored desk data cannot be parsed
- **THEN** the system loads a safe empty/default state and remains usable

### Requirement: First-wave widgets
The system SHALL support real Chart and Quote widgets bound to a symbol identity. Other toolbox entries MAY render as placeholders until implemented. Chart and Quote MUST NOT mount the full symbol page client.

#### Scenario: Chart and quote render
- **WHEN** a layout contains chart and quote widgets with a symbol
- **THEN** each widget shows its content inside a frame without loading the full symbol workbench page
