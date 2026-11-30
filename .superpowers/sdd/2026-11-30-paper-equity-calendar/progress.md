# SDD ledger — plan: docs/superpowers/plans/2026-11-30-paper-equity-calendar.md

Pre-flight: T1 math → T2/T4/T5; T2 upsert → T3/T4; T3 cron → worker; T4 API → T5 UI. Aligned.

## Status: COMPLETE

| Task | Result |
|---|---|
| T1 Pure calendar math | PASS — 4 tests |
| T2 Schema + snapshot upsert | PASS — model + migration + ensureToday; 2 tests |
| T3 Cron batch job | PASS — batch 50, worker tick after UTC 00:05; 4 tests |
| T4 Equity calendar API | PASS — GET + today backfill, range ≤400 |
| T5 Calendar UI + mount | PASS — under equity strip; year fetch expands to yearRange |

Verification: `npx vitest run src/lib/trading/equity-*.test.ts` → 10/10; `npx tsc --noEmit` → 0.

Notes: `prisma generate` may EPERM while `npm run dev` locks query engine DLL — restart dev after generate if client stale. Fixed year period fetch so period P&L is not clipped to month±14.
