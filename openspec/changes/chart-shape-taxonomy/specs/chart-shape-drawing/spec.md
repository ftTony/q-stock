# Spec Delta: chart-shape-drawing

## Purpose

Defines brush, arrow, and geometric shape drawing tools on the symbol chart strip: group taxonomy, creatable overlays, and neutral labeling so users can mark plans and reviews without a mixed catch-all menu.

## ADDED Requirements

### Requirement: Strip exposes separate brush, arrow, and shape groups
When drawing tools are visible, the drawing strip SHALL list three distinct groups for brush tools, arrow tools, and geometric shape tools (in addition to existing trend, fibonacci, annotate, and measure groups). Each group SHALL open a flyout that lists only that group's tools.

#### Scenario: Brush group contents
- **WHEN** the user opens the brush group
- **THEN** the flyout lists brush and highlighter as creatable tools and does not list arrow or geometry tools

#### Scenario: Arrow group contents
- **WHEN** the user opens the arrow group
- **THEN** the flyout lists arrow marker, arrow, up arrow, and down arrow as creatable tools

#### Scenario: Shape group contents
- **WHEN** the user opens the shape group
- **THEN** the flyout lists rectangle, rotated rectangle, path, circle, ellipse, polyline, triangle, arc, curve, and double curve as creatable tools

### Requirement: New geometry and arrow-marker tools are creatable
Arrow marker, rotated rectangle, path, circle, arc, curve, and double curve SHALL be live drawing tools: selecting one starts overlay placement on the main candle pane when drawings are enabled.

#### Scenario: Start arrow marker
- **WHEN** the user chooses arrow marker from the arrow group
- **THEN** the chart enters drawing mode for that tool

#### Scenario: Start rotated rectangle
- **WHEN** the user chooses rotated rectangle from the shape group
- **THEN** the chart enters drawing mode for that tool

#### Scenario: Start path, circle, arc, curve, or double curve
- **WHEN** the user chooses any of those tools from the shape group
- **THEN** the chart enters drawing mode for that tool

### Requirement: Completed figures match intended geometry
Completed overlays SHALL render geometry consistent with their tool role: arrow marker as a directed marker; rotated rectangle as a rectangle that may be tilted from the chart axes; path as a multi-point polyline with a terminal arrowhead; circle as equal-radius from center; arc as a circular arc through its control points; curve and double curve as smooth curved polylines through their control points.

#### Scenario: Circle is round
- **WHEN** the user completes a circle with center and rim points
- **THEN** the figure uses a single radius (not independent x/y radii like ellipse)

#### Scenario: Path shows direction
- **WHEN** the user completes a path with at least two points
- **THEN** the figure shows connected segments and an arrowhead at the end

#### Scenario: Rotated rectangle tilts with base edge
- **WHEN** the user completes a rotated rectangle with a non-axis-aligned base edge
- **THEN** the figure's sides follow that base orientation rather than remaining axis-aligned

### Requirement: Shape and arrow tools follow shared drawing chrome
Brush, arrow, and shape overlays SHALL participate in clear-all, selection, style bar (where applicable), magnet, and continuous-drawing modes like other live drawing tools.

#### Scenario: Clear drawings
- **WHEN** the user clears user drawings
- **THEN** completed brush, arrow, and shape overlays are removed with other user drawings

#### Scenario: Read-only pane
- **WHEN** drawing tools are hidden by chart settings or the pane is read-only
- **THEN** the new groups and tools are not offered
