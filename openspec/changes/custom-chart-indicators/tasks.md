# Tasks

- [x] Prisma `UserChartIndicator` + migration
- [x] API GET/PUT/DELETE `/api/user/chart-indicators`
- [x] Client store (cache + cloud LWW)
- [x] Runtime compile + dynamic register (sync calc; Worker deferred — klinecharts sync API)
- [x] syncCandleIndicators + candle-chart ensure
- [x] Library custom tab + editor UI
- [x] i18n + tests
- [x] Fixed helper API (`calc(bars, api)`) + template + editor hint

## Ruling

Chart path uses main-thread sandboxed `Function` compile (not per-bar Worker) because klinecharts `calc` is synchronous. Validation runs the same path before add-to-chart. Users compose with injected `api` helpers (`sma`/`ema`/`atr`/`lines`/…), not free-form loops.
