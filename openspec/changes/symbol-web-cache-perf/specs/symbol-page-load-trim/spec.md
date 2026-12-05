# symbol-page-load-trim

## ADDED Requirements

### Requirement: Shell ScopedMessages stay minimal

The symbol page shell SHALL load only namespaces required for the default chart/plan/quote chrome. AI, trading, settings, alerts, and other heavy namespaces SHALL load when their panel or modal mounts (nested ScopedMessages or equivalent), not on every symbol page hydrate.

#### Scenario: Cold symbol page without AI open

- **WHEN** a user lands on the symbol page and does not open AI or trade docks
- **THEN** the page-level message provider does not include the full AI and trading namespace set used today
- **AND** opening AI or trade still shows localized copy without MISSING_MESSAGE for those panels

### Requirement: Quote ticks stay in quote islands

Live quote updates SHALL not cause the chart tab body or non-quote tab chrome to re-render solely because the last trade price changed. Quote display consumers remain in dedicated islands (quote bar, rail header, dock trade, derivatives spot display, ref sync).

#### Scenario: Price tick does not remount chart

- **WHEN** a WebSocket or poll quote tick updates the live price
- **THEN** the candle chart section does not re-render solely due to that price change
- **AND** quote bar (or equivalent island) updates to show the new price
