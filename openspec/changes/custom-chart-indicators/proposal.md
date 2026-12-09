# Change: Custom chart indicators (TS + cloud sync)

## Why

Users need personal indicators beyond the curated catalog. Scripts must sync across devices via the account, while chart calc stays client-side for the 1GB host.

## What Changes

- Indicator library gains a **自定义** section: create/edit/delete TypeScript indicator scripts.
- Scripts persist in DB (`UserChartIndicator`) and sync via `/api/user/chart-indicators`; localStorage caches for optimistic UI.
- Runtime: browser Web Worker sandbox; dynamic `registerIndicator`; shares `MAX_USER_INDICATORS` (8).
- Python language option is UI placeholder only (coming soon); no Pyodide in this change.

## Non-goals

- Server-side script execution, script marketplace, Pyodide, full IDE/LSP.

## Impact

- Specs: chart-indicator-library (delta), new user-chart-indicators capability
- Code: prisma, API, library panel, candle sync/runtime
