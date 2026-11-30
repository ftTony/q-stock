# Final review — paper equity calendar

## Spec alignment
- Cash book only; UTC day; cron = yesterday; page = today-only backfill (no-op if exists).
- dayPnl null when no prev day (UI shows · / —), never equity−0.
- Week/year sum skips null deltas.
- Batch ≤50; API range ≤400.

## Fixes in wrap-up
- Year period fetch now expands to `yearRange` so年盈亏 is not clipped to month±14.
- Restored `default.d.ts` re-export after botched copy; `tsc --noEmit` clean.

## Residual
- Live UI needs `npm run dev` restart if Prisma client was generated while DLL locked.
- Reset account does not wipe historical snapshots (by design; no delete on reset in this change).
