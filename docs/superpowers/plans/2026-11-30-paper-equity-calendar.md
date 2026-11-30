# Paper equity calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist daily cash-book equity snapshots and show a month calendar with day/week/year P&L on `/portfolio` under the equity strip.

**Architecture:** `PaperEquitySnapshot` rows (cash only, UTC day). Shared `computeCashEquityUsd` + `upsertEquitySnapshot`. Worker writes **yesterday** in batches; portfolio open backfills **today** only. UI aggregates day deltas for week/year.

**Tech Stack:** Prisma, existing worker (`price-alerts` tick or sibling module), Vitest, React portfolio components

**Spec:** `docs/superpowers/specs/2026-11-30-paper-equity-calendar-design.md`

## Global Constraints

- Cash book only (`accountType: "cash"`).
- UTC calendar day for `asOfDate` (same as teaching FX).
- Page backfill writes **today** only; never invent yesterday from today’s marks.
- Cron writes **yesterday**; mark price preferred, else `avgCost`.
- Batch users (`take` ≤ 50); no full-table load on 1GB host.
- Files `src/**/*.{ts,tsx}` &lt; 500 lines; no `git commit` unless user asks.
- Neutral copy; no performance marketing.

## Review Focus

- Missing previous day → day cell shows no delta / "—", not `equity - 0`.
- Page open twice same UTC day → upsert idempotent (one row).
- Cron does not overwrite a richer same-day row incorrectly if re-run (upsert values OK).
- Week/year totals sum only days that have a previous snapshot for delta (skip orphan first day or treat as 0 delta per builder: **skip days with no prev**).
- Reset account does not delete historical snapshots (calendar remains; new days continue) — pin with test.

---

## File map

| File | Responsibility |
|---|---|
| `prisma/schema.prisma` + migration | `PaperEquitySnapshot` |
| `src/lib/trading/equity-snapshot.ts` | compute + upsert + backfillToday |
| `src/lib/trading/equity-calendar-math.ts` | day deltas, week/year aggregates (pure) |
| `src/lib/trading/equity-snapshot-cron.ts` | batched yesterday snapshots |
| `src/workers/price-alerts.ts` | call cron once per UTC day near 00:05 |
| `src/app/api/trading/equity-calendar/route.ts` | GET month range + optional backfill |
| `src/components/portfolio/equity-calendar.tsx` | month grid + period strip + day detail |
| `src/components/portfolio/portfolio-paper-section.tsx` | mount calendar under equity strip |
| `messages/*.json` | i18n |

---

### Task 1: Pure calendar math

**Files:**
- Create: `src/lib/trading/equity-calendar-math.ts`
- Test: `src/lib/trading/equity-calendar-math.test.ts`

**Interfaces:**
- Produces: `utcDayString(d?: Date): string`; `prevUtcDay(yyyyMmDd: string): string`; `dayPnl(snapshots: {asOfDate: string; equity: number}[]): Map<string, number | null>` where value is `equity[d]-equity[prev]` or `null` if no prev; `sumPnlInRange(pnlMap, startInclusive, endInclusive): number`; `isoWeekRangeContaining(day: string): {start,end}`; `yearRange(yyyy: number): {start,end}`

- [x] **Step 1: Write failing tests**

```ts
expect(prevUtcDay("2026-11-30")).toBe("2026-11-29");
const pnl = dayPnl([
  { asOfDate: "2026-11-28", equity: 100 },
  { asOfDate: "2026-11-29", equity: 110 },
  { asOfDate: "2026-11-30", equity: 105 },
]);
expect(pnl.get("2026-11-28")).toBeNull();
expect(pnl.get("2026-11-29")).toBe(10);
expect(pnl.get("2026-11-30")).toBe(-5);
expect(sumPnlInRange(pnl, "2026-11-29", "2026-11-30")).toBe(5);
```

- [x] **Step 2: Run** `npx vitest run src/lib/trading/equity-calendar-math.test.ts` — FAIL

- [x] **Step 3: Implement** math helpers

- [x] **Step 4: Run** same — PASS

---

### Task 2: Schema + snapshot upsert

**Files:**
- Modify: `prisma/schema.prisma`
- Create: migration `prisma/migrations/<ts>_paper_equity_snapshot/migration.sql`
- Create: `src/lib/trading/equity-snapshot.ts`
- Test: `src/lib/trading/equity-snapshot.test.ts` (pure packing / idempotent key helpers if DB-heavy; prefer testing `buildSnapshotPayload` from metrics)

**Interfaces:**
- Model: `PaperEquitySnapshot { id, userId, accountType AccountType, asOfDate Date @db.Date, equity Decimal, cashUsd Decimal, positionsValueUsd Decimal, borrowedUsd Decimal @default(0), source String, createdAt, updatedAt, @@unique([userId, accountType, asOfDate]) }`
- Produces: `computeCashBookSnapshot(userId: string): Promise<{ equity, cashUsd, positionsValueUsd, borrowedUsd }>` reusing `accountReportingMetrics` + mark fallback; `upsertCashSnapshot(userId, asOfDate: string, source: "cron"|"page_backfill"): Promise<void>`; `ensureTodayCashSnapshot(userId: string): Promise<void>` (no-op if today exists)

- [x] **Step 1: Migration + schema**

- [x] **Step 2: Failing test** — `dayPnl` integration fixture already in Task 1; add `expect(ensureToday…).` via unit: if row exists, `shouldWriteToday(existingAsOf)` false

```ts
expect(needsTodayBackfill(null)).toBe(true);
expect(needsTodayBackfill("2026-11-30")).toBe(false); // when utc today is 2026-11-30 — inject today string
```

- [x] **Step 3: Implement** snapshot module + `prisma generate` / migrate

- [x] **Step 4: Vitest PASS**

---

### Task 3: Cron batch job

**Files:**
- Create: `src/lib/trading/equity-snapshot-cron.ts`
- Modify: `src/workers/price-alerts.ts` (gate once per UTC day after ~00:05)
- Test: `src/lib/trading/equity-snapshot-cron.test.ts` (pure: `shouldRunDailyEquityJob(now, lastRunDay)` )

**Interfaces:**
- Produces: `runYesterdayCashEquitySnapshots(opts?: { batchSize?: number }): Promise<{ users: number }>` — page users with `PaperAccount` cash, upsert yesterday
- Worker: persist last run day in-memory (or env); call when `utcDay !== lastRun && hourUTC*60+min >= 5`

- [x] **Step 1: Failing tests** for schedule gate + batch size constant export `EQUITY_SNAPSHOT_BATCH = 50`

- [x] **Step 2: Implement** cron module + wire worker

- [x] **Step 3: Vitest PASS**

---

### Task 4: API

**Files:**
- Create: `src/app/api/trading/equity-calendar/route.ts`

**Interfaces:**
- `GET ?from=YYYY-MM-DD&to=YYYY-MM-DD` auth required; calls `ensureTodayCashSnapshot`; returns `{ snapshots: [...], pnlByDay: Record<string, number|null> }` for cash only
- Cap range ≤ 400 days

- [x] **Step 1: Implement route**

- [x] **Step 2: `npm run typecheck`** — clean for route

---

### Task 5: Calendar UI + mount

**Files:**
- Create: `src/components/portfolio/equity-calendar.tsx` (&lt;500 lines)
- Modify: `src/components/portfolio/portfolio-paper-section.tsx` — insert under equity metrics grid
- Modify: `messages/zh-CN.json` + `en.json` (+ other locales keys via same pattern as prior FX work)
- Optional hook: `src/hooks/query/use-equity-calendar.ts`

**Interfaces:**
- Props: none required if self-fetch; or `userReady: boolean`
- UI: period chips 日/周/年 summary; month grid; selected day detail (equity, cash, positions, day pnl)
- Colors: `--up` / `--down` / muted for empty

- [x] **Step 1: Build calendar component + fetch API**

- [x] **Step 2: Mount under equity strip in paper section**

- [x] **Step 3: i18n keys** `portfolio.equityCal*` or `trading.equityCal*`

- [x] **Step 4: `npx vitest run src/lib/trading/equity-*.test.ts` + typecheck** — PASS

---

## Spec coverage

| Spec | Task |
|---|---|
| Snapshot model + cash only | 2 |
| UTC day / day pnl math | 1 |
| Cron yesterday | 3 |
| Page today backfill | 2, 4 |
| Calendar under equity + week/year | 1, 5 |
