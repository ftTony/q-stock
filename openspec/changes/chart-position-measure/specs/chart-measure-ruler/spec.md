# Spec Delta

## Purpose

Improves on-chart measurement so users can read price change, percent change, and bar span for plan checks and factual review without leaving the chart.

## ADDED Requirements

### Requirement: Date-price range label includes bar count
A completed date-and-price-range measure drawing SHALL show bar count in its label when both endpoints map to chart candles, in addition to price delta and percent change.

#### Scenario: Both ends on candles
- **WHEN** the user completes a date-and-price-range drawing between two timestamps present on the loaded main-pane candles
- **THEN** the label includes a non-negative bar count spanning those candles

#### Scenario: Bar count unavailable
- **WHEN** either endpoint cannot be mapped to loaded candles
- **THEN** the label still shows price delta and percent when computable and omits or zeros bar count without failing the drawing

### Requirement: Measure ruler tool is creatable
The measure group SHALL expose a measure-ruler tool that lets the user drag or place two points and see a TradingView-style summary: tinted measure box, price delta and percent, bar count and day span, and range volume when candles provide volume.

#### Scenario: Start measure ruler
- **WHEN** the user selects measure ruler from the measure flyout
- **THEN** the chart enters drawing mode for that tool

#### Scenario: Complete measure ruler
- **WHEN** the user finishes two points for the measure ruler
- **THEN** the chart shows a filled measure box with a direction cue and a badge including price delta, percent change, and bar/day span when available

#### Scenario: Volume in range
- **WHEN** loaded candles in the measure span include volume
- **THEN** the badge includes a compact volume total for that span
- **WHEN** volume is missing
- **THEN** the badge omits the volume line without failing the drawing

### Requirement: Measure tools respect drawing gates
Measure ruler and enhanced date-price range behavior SHALL only apply when the drawing strip is available; read-only panes SHALL NOT expose new measure tools.

#### Scenario: Drawing tools disabled
- **WHEN** `showDrawingTools` is false or the pane disables the strip
- **THEN** measure ruler is not shown and no new measure overlay create session starts from the strip
