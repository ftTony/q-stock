# Spec Delta

## Purpose

让用户在个股 Ask 中框选图表区间，把该区间裁成结构化 K 线特征后再读图或提问，强化看盘→分析闭环，且不做像素识图或荐股话术。

## ADDED Requirements

### Requirement: Ask composer exposes chart region select
The Ask composer SHALL provide a control that starts chart region selection on the current symbol chart without leaving the Ask session.

#### Scenario: Start region select from Ask
- **WHEN** the user activates the chart-region control in Ask while a symbol chart is available
- **THEN** the product enters region-select mode on that chart and the Ask session remains open or resumable

#### Scenario: Chart unavailable
- **WHEN** the user activates the chart-region control but no chart data is available
- **THEN** the system MUST show a calm empty/error hint and MUST NOT start a vision or tipster flow

### Requirement: Region select yields a bounded time window
Region selection SHALL resolve to a finite time window over loaded candles (optional price bounds MAY be recorded for display). The system MUST reject or ignore empty and inverted ranges.

#### Scenario: Confirm a valid drag
- **WHEN** the user finishes a drag that covers at least one candle timestamp range
- **THEN** the system stores a confirmed region with from/to timestamps derived from chart data

#### Scenario: Cancel or escape
- **WHEN** the user cancels region select (explicit cancel or Escape) before confirm
- **THEN** no region is attached and Ask returns to normal text input behavior

### Requirement: Region feeds feature-based chart read only
Confirmed regions SHALL be converted into candle features for the sliced bars (or an equivalent bounded summary). The system MUST NOT send raw chart bitmaps as the primary analysis input in this capability. Outputs MUST remain neutral (no buy/sell instructions).

#### Scenario: Ask with attached region
- **WHEN** the user sends a message or starts chart-read with a confirmed region attached
- **THEN** the model context includes features computed from bars inside that time window and the reply path uses the existing calm guardrails

#### Scenario: Too few bars in region
- **WHEN** the confirmed region contains fewer bars than the feature layer can interpret reliably
- **THEN** the system marks the read as degraded (or equivalent) and still avoids inventing prices outside provided features

### Requirement: Unscoped Ask unchanged
When no region is attached, Ask and full-chart chart-read behavior SHALL remain equivalent to the pre-change product for the same symbol session.

#### Scenario: Text-only Ask
- **WHEN** the user sends Ask text without a region attachment
- **THEN** the request proceeds without region-scoped features and without requiring region select

### Requirement: Small-server bounded payload
Region-scoped feature payloads MUST stay bounded (summary / capped recent bars), not an unbounded dump of every bar in memory.

#### Scenario: Large visible history
- **WHEN** the user selects a wide region over a long loaded series
- **THEN** the system still sends a capped feature summary suitable for the existing candle-features contract
