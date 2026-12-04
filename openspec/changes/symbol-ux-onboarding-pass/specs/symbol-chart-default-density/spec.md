# Spec Delta

## Purpose

Keeps the symbol chart default indicator set lean for first paint while preserving full indicator access and remembering the user’s expanded preferences.

## ADDED Requirements

### Requirement: Default indicator set is primary-only for new prefs
For users without a stored indicator preference override, the chart MUST enable at most the primary indicator set on first load (MA on; secondary indicators such as EMA/BOLL/RSI/MACD off unless already saved by the user).

#### Scenario: Fresh prefs enable MA only among common overlays
- **WHEN** chart UI settings have never stored indicator flags for the user
- **THEN** MA is on and EMA, BOLL, RSI, and MACD are off by default

#### Scenario: Existing stored flags are preserved
- **WHEN** the user already has indicator flags saved in chart UI settings
- **THEN** those stored flags load unchanged

### Requirement: Secondary indicators remain reachable
The chart toolbar or an overflow control MUST allow enabling any supported secondary indicator without opening a separate product surface.

#### Scenario: User turns on a secondary indicator
- **WHEN** the user enables MACD (or another secondary indicator) from chart controls
- **THEN** the indicator becomes active and the preference is persisted with other chart UI settings
