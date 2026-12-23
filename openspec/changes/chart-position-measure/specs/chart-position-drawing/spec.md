# Spec Delta

## Purpose

Lets users draw long/short position boxes on the symbol chart so entry, stop, and target levels stay visible with a neutral risk/reward summary for plan and review.

## ADDED Requirements

### Requirement: Measure group exposes long and short position tools
When drawing tools are visible, the measure group flyout SHALL list creatable long-position and short-position tools alongside existing measure tools.

#### Scenario: Open measure flyout
- **WHEN** the user opens the measure group on the drawing strip
- **THEN** long position and short position tools are listed with labels and can start a drawing

#### Scenario: Drawing tools gated off
- **WHEN** drawing tools are hidden by chart settings or the pane is read-only
- **THEN** position tools are not available

### Requirement: Position box marks entry stop and target
A completed position drawing SHALL show three horizontal price levels for entry, stop, and target, with a filled risk zone between entry and stop and a filled reward zone between entry and target.

#### Scenario: Complete long position
- **WHEN** the user finishes placing a long position with entry, stop below entry, and target above entry
- **THEN** the chart shows the three levels and colored risk/reward zones for that drawing

#### Scenario: Complete short position
- **WHEN** the user finishes placing a short position with entry, stop above entry, and target below entry
- **THEN** the chart shows the three levels and colored risk/reward zones for that drawing

### Requirement: Position box shows risk reward summary
A completed position drawing SHALL display a neutral numeric summary that includes risk/reward ratio (or clear unavailable state) and price deltas, without advisory language.

#### Scenario: Valid R:R
- **WHEN** entry, stop, and target yield finite non-zero risk and reward distances
- **THEN** the summary shows risk/reward as a ratio derived from those distances

#### Scenario: Invalid geometry
- **WHEN** stop or target coincides with entry or distances are not finite
- **THEN** the drawing still renders levels when possible and the summary does not invent a misleading ratio

### Requirement: Position drawings follow shared drawing chrome
Position overlays SHALL participate in clear-all, selection, style bar (where applicable), magnet, and continuous-drawing modes like other live drawing tools.

#### Scenario: Clear drawings
- **WHEN** the user clears user drawings
- **THEN** position boxes are removed with other user overlays

#### Scenario: Magnet on
- **WHEN** magnet is enabled and the user places position points
- **THEN** new points snap using the same magnet mode as other live tools
