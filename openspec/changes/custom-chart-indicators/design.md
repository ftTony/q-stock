# Design: Custom chart indicators

## Decisions

1. **Client calc only** — Main-thread sandboxed `calc(bars, api)`; API stores source text only (no server exec).
2. **Fixed helper API** — Inject `api` (`sma`/`ema`/`atr`/`lines`/OHLCV extractors). Users compose helpers; not a free-form quant IDE.
3. **Cloud + cache** — Prisma per-user rows; localStorage LWW by `updatedAt`; debounce PUT.
4. **Caps** — 16 scripts/account; 32KB source; 8 concurrent on chart (existing bound).
5. **Python** — Visible lang toggle; editor disabled with coming-soon copy.

## Sync flow

Editor → cache → debounce PUT → DB; open library / login → GET merge LWW → re-register USER_* templates → syncCandleIndicators.
