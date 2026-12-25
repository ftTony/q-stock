# node-market-retirement

## Requirements

### Requirement: Python is the only market implementation

The system SHALL implement quote, candle, search, ranks, and IPO market data in FastAPI `services/market`. The Next.js process MUST NOT import `frontend/src/lib/market/providers/*` or execute a Node market provider REGISTRY for live data.

#### Scenario: No provider imports

- **WHEN** the frontend codebase is searched for `lib/market/providers`
- **THEN** there are no runtime imports (types may live under `lib/types`)

### Requirement: OKX crypto provider

When crypto failover includes OKX, the system SHALL fetch public OKX v5 ticker/candles/search from Python and expose OKX in provider status / hop lists.

#### Scenario: Quote via OKX

- **WHEN** crypto primary/secondary selects OKX and Binance fails or is secondary
- **THEN** `get_quote` for a crypto symbol MAY succeed via OKX without requiring an API key

### Requirement: Fuyao A-share provider

When `FUYAO_API_KEY` or user BYOK is configured, Fuyao SHALL be enabled for `cn` quotes/candles/search. When not configured, Fuyao SHALL remain off without hardcoding a permanent disable independent of credentials.

#### Scenario: Configured Fuyao

- **WHEN** a valid Fuyao API key is present
- **THEN** `list_providers_for("cn")` includes `fuyao` and quote/candle paths may use it

### Requirement: IPO lists

`GET /api/v1/ipo` SHALL return HK IPO items from Longbridge and/or Futu when those brokers are configured, instead of an empty stub with `degraded: true` solely due to missing implementation.

#### Scenario: Listed IPOs

- **WHEN** Longbridge or Futu credentials are available and upstream returns rows
- **THEN** the response includes a non-empty `items` array with `source` set
