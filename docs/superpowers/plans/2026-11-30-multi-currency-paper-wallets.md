# Multi-currency paper wallets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paper cash/margin books use per-currency wallets with explicit FX and USD-only margin borrow so cross-market buys enforce real quote-currency cash.

**Architecture:** Keep `PaperAccount` (cash|margin). Add `PaperCashWallet`, daily `PaperFxRate`, and `PaperFxConversion`. Fills debit/credit quote currency only; FX and USD repay are separate APIs. Equity and buying power convert wallets + positions to reporting USD via teaching rates before existing `MARGIN_LEVERAGE` math.

**Tech Stack:** Prisma, Next.js route handlers, Vitest, existing `@/lib/trading/*`

**Spec:** `docs/superpowers/specs/2026-11-30-multi-currency-paper-wallets-design.md`

## Global Constraints

- Currencies v1: `USD`, `HKD`, `CNY`, `USDT` only; FX pairs only via USD hub.
- Quote map: `stock→USD`, `hk→HKD`, `cn→CNY`, `crypto→USDT`.
- Seed/reset: USD wallet = `INITIAL_CASH` (100000); other wallets 0.
- Teaching rates: UTC calendar day; missing today → latest `asOfDate ≤ today`; none → reject FX.
- Margin: borrow USD only; FX may borrow then convert; FX into USD does **not** auto-repay; repay is its own action.
- Sell fills: credit quote-currency wallet in full — **do not** auto-repay borrow (behavior change vs current USD sell path).
- Buy non-USD: never increase `borrowedBalance` on fill; insufficient quote wallet → `INSUFFICIENT_CURRENCY`.
- Buy USD on margin: existing cash-then-borrow still allowed.
- Files under `src/**/*.{ts,tsx}` stay &lt;500 lines; split rather than grow.
- Do **not** `git commit` unless the user explicitly asks (project rule overrides plan commit habits).
- Small server: no per-request external FX fetches; read DB/seed rates only.

## Review Focus

- Margin FX when USD wallet is 0: borrow then credit target currency; buying power cap must reject oversized FX.
- Cash-book FX with insufficient USD: reject; `borrowedBalance` stays 0.
- HK/CN/crypto buy with empty quote wallet: `INSUFFICIENT_CURRENCY` even if USD wallet and margin capacity are large.
- Sell HKD position: HKD wallet rises; `borrowedBalance` unchanged until explicit USD repay.
- Equity/risk after multi-currency wallets: percentages use reporting-USD totals, not raw mixed units.

---

## File map

| File | Responsibility |
|---|---|
| `src/lib/trading/currencies.ts` | `PAPER_CURRENCIES`, `QuoteCurrency`, `quoteCurrencyFor(assetType)` |
| `src/lib/trading/wallets.ts` | ensure wallets, get/credit/debit in tx, reset balances |
| `src/lib/trading/fx-rates.ts` | resolve teaching rate for pair + asOf |
| `src/lib/trading/fx-convert.ts` | explicit convert (+ optional USD borrow on margin) |
| `src/lib/trading/repay.ts` | margin repay from USD wallet |
| `src/lib/trading/reporting-equity.ts` | sum wallets + mark positions → reporting USD for metrics |
| `src/lib/trading/account.ts` | ensure/reset/serialize include wallets + reporting fields |
| `src/lib/trading/execute.ts` | fill against quote wallet; no auto-repay on sell |
| `src/lib/trading/orders.ts` / `assert-paper-risk.ts` | buying power / equity via reporting helpers |
| `src/lib/trading/margin.ts` | keep `accountMetrics`; callers pass reporting-USD cash/gross |
| `prisma/schema.prisma` + migration | wallets, rates, conversions; migrate `cashBalance` → USD wallet |
| `src/app/api/trading/account/route.ts` | GET wallets; reset clears wallets |
| `src/app/api/trading/fx/route.ts` | POST convert |
| `src/app/api/trading/repay/route.ts` | POST repay |
| `src/components/trading/*` + portfolio | quote-currency balance, FX CTA, repay entry |

---

### Task 1: Quote currency helpers

**Files:**
- Create: `src/lib/trading/currencies.ts`
- Test: `src/lib/trading/currencies.test.ts`

**Interfaces:**
- Produces: `export const PAPER_CURRENCIES = ["USD","HKD","CNY","USDT"] as const`; `export type PaperCurrency = typeof PAPER_CURRENCIES[number]`; `export function quoteCurrencyFor(assetType: AssetType): PaperCurrency`; `export function isUsdHubPair(from: PaperCurrency, to: PaperCurrency): boolean` (true iff exactly one side is USD and both are in `PAPER_CURRENCIES`)

- [ ] **Step 1: Write failing tests**

```ts
expect(quoteCurrencyFor("stock")).toBe("USD");
expect(quoteCurrencyFor("hk")).toBe("HKD");
expect(quoteCurrencyFor("cn")).toBe("CNY");
expect(quoteCurrencyFor("crypto")).toBe("USDT");
expect(isUsdHubPair("USD", "HKD")).toBe(true);
expect(isUsdHubPair("HKD", "CNY")).toBe(false);
```

- [ ] **Step 2: Run** `npx vitest run src/lib/trading/currencies.test.ts` — expect FAIL (module missing)

- [ ] **Step 3: Implement** `currencies.ts` to match assertions

- [ ] **Step 4: Run** same command — expect PASS

---

### Task 2: Prisma wallets + FX tables + migrate cash

**Files:**
- Modify: `prisma/schema.prisma` (`PaperAccount`, new models)
- Create: `prisma/migrations/<timestamp>_paper_multi_currency_wallets/migration.sql`
- Create: `src/lib/trading/wallets.ts`
- Test: `src/lib/trading/wallets.test.ts` (unit tests for pure helpers; DB ensure covered in Task 4/5 integration style if no test DB — prefer pure balance math helpers + `ensureWalletRows` signature tests with mocked prisma only if project already mocks; otherwise test reset math via exported `seedWalletBalances(initialUsd)` pure fn)

**Interfaces:**
- Schema: `PaperCashWallet { id, accountId, currency String, balance Decimal(18,4), @@unique([accountId,currency]) }`; `PaperFxRate { id, base, quote, rate Decimal, asOfDate DateTime @db.Date, source String, @@unique([base,quote,asOfDate]) }`; `PaperFxConversion { id, accountId, userId, accountType, fromCurrency, toCurrency, fromAmount, toAmount, rate, rateAsOf, borrowedUsdDelta Decimal default 0, createdAt }`
- `PaperAccount`: add `reportingCurrency String @default("USD")`; keep `cashBalance` through migration that copies into USD wallet; stop writing `cashBalance` in new code paths after Task 5 (column may remain until a follow-up drop)
- Produces: `ensureWalletsForAccount(accountId: string): Promise<void>`; `getWalletBalance(accountId: string, currency: PaperCurrency): Promise<number>`; `adjustWalletInTx(tx, accountId, currency, delta): Promise<number>` (throws if balance would go negative)

- [ ] **Step 1: Add schema + migration** that for each `PaperAccount` inserts USD wallet = `cashBalance` and HKD/CNY/USDT wallets at 0

- [ ] **Step 2: Write failing test** for `adjustWalletInTx` semantics via a small pure guard used inside it, e.g. `assertNonNegativeBalance(current, delta)` rejects `current=10, delta=-11`

- [ ] **Step 3: Implement** wallet helpers + run migration locally (`npm run db:migrate:dev` or project-equivalent)

- [ ] **Step 4: Run** `npx vitest run src/lib/trading/wallets.test.ts` — PASS

---

### Task 3: Teaching FX rate resolver

**Files:**
- Create: `src/lib/trading/fx-rates.ts`
- Create: `src/lib/trading/fx-rate-seed.ts` (static seed rows for USD↔HKD, USD↔CNY, USD↔USDT)
- Test: `src/lib/trading/fx-rates.test.ts`

**Interfaces:**
- Produces: `export type FxQuote = { base: PaperCurrency; quote: PaperCurrency; rate: number; asOfDate: string /* YYYY-MM-DD UTC */; source: string }`; `export function invertRate(rate: number): number`; `export async function resolveTeachingRate(from: PaperCurrency, to: PaperCurrency, onDay?: Date): Promise<FxQuote>` — requires USD hub; looks up DB then falls back to seed table; picks latest `asOfDate ≤ UTC day`; throws `TradingError(..., "NO_FX_RATE")` if none; if stored row is opposite direction, invert
- Seed at least: USD/HKD ≈ 7.8, USD/CNY ≈ 7.2, USD/USDT ≈ 1.0 with `source: "teaching-seed"`

- [ ] **Step 1: Write failing tests**

```ts
// with in-memory/seed-only path: resolveTeachingRate("USD","HKD") returns rate > 1 and asOfDate
// resolveTeachingRate("HKD","CNY") throws code NO_FX_RATE or invalid pair — use isUsdHubPair guard → TradingError "INVALID_FX_PAIR"
// invertRate(7.8) ≈ 1/7.8
```

- [ ] **Step 2: Run** vitest — FAIL

- [ ] **Step 3: Implement** resolver + seed; optional one-shot seed insert in `ensureAccounts` or migration SQL for today UTC

- [ ] **Step 4: Run** vitest — PASS

---

### Task 4: FX convert + USD repay

**Files:**
- Create: `src/lib/trading/fx-convert.ts`
- Create: `src/lib/trading/repay.ts`
- Test: `src/lib/trading/fx-convert.test.ts`, `src/lib/trading/repay.test.ts` (pure orchestration tests with injected balances/metrics where possible; otherwise integration)

**Interfaces:**
- Consumes: `resolveTeachingRate`, `accountMetrics`, wallet adjust, `quoteCurrencyFor` N/A
- Produces:
  - `convertFx(input: { userId: string; accountType: AccountType; from: PaperCurrency; to: PaperCurrency; fromAmount: number }): Promise<{ fromAmount; toAmount; rate; rateAsOf; borrowedUsdDelta: number }>`
  - Rules: USD hub only; cash: insufficient USD → `INSUFFICIENT_CASH`; margin: if `from==="USD"` and wallet short, `borrowDelta = min(need, buyingPowerInReportingUsd)` then credit USD wallet then debit; if still short → reject; never partial; write `PaperFxConversion`; **do not** reduce `borrowedBalance` when `to==="USD"`
  - `repayUsdDebt(input: { userId; accountType: "margin"; amount: number }): Promise<{ repaid: number; borrowedBalance: number }>` — debit USD wallet, reduce borrowed (and leave interest rules as today: do not invent interest payment split unless existing code already does on repay — if no prior repay API, reduce borrowed only up to `min(amount, borrowed, usdWallet)`)

- [ ] **Step 1: Write failing tests** covering Review Focus lines 1–2 and “FX to USD does not repay”

```ts
// margin, usdWallet=0, buyingPower ample, convertFx USD→HKD 1000 → borrowedUsdDelta≈1000, hkd credited
// cash, usdWallet=0, convertFx USD→HKD → throws INSUFFICIENT_CASH
// margin, borrowed=500, convertFx HKD→USD → borrowed stays 500
// repayUsdDebt amount 200 with usdWallet 200 borrowed 500 → borrowed 300
```

- [ ] **Step 2: Run** vitest — FAIL

- [ ] **Step 3: Implement** convert + repay; for buying power during FX use reporting-USD cash (USD wallet only is OK for Task 4 if Task 5 not done — document temporary: `cash = usdWallet` until Task 5 wires full wallet sum)

- [ ] **Step 4: Run** vitest — PASS

---

### Task 5: Fills + reporting equity + risk/orders wire-up

**Files:**
- Create: `src/lib/trading/reporting-equity.ts`
- Modify: `src/lib/trading/execute.ts`
- Modify: `src/lib/trading/orders.ts` (`buyingPowerInTx`)
- Modify: `src/lib/trading/assert-paper-risk.ts`
- Modify: `src/lib/trading/account.ts` (`ensureAccount` creates wallets; `resetAccount` reseeds; `serializeAccount` adds `wallets`, `reportingCurrency`; `cashBalance` in JSON = USD wallet for backward compat)
- Test: `src/lib/trading/reporting-equity.test.ts`, `src/lib/trading/execute-wallets.test.ts` (extract pure fill balance transitions if DB-heavy)

**Interfaces:**
- Produces: `sumWalletsInReportingUsd(wallets: {currency: PaperCurrency; balance: number}[], rates: Map<string, number>): number`; `positionNotionalReportingUsd(...)` helper as needed
- `applyFillInTx`: resolve `quoteCurrencyFor(assetType)`; buy cash: require quote wallet ≥ notional else `INSUFFICIENT_CURRENCY`; buy margin + quote USD: cash-then-borrow as today but against USD wallet; buy margin + non-USD: quote wallet only (no borrow); sell: credit quote wallet full amount; **never** auto-repay
- Update `buyingPowerInTx` / risk equity to use reporting-USD wallet sum + position notionals converted with teaching rates (positions without rate: fail soft for risk read — prefer reject order with `NO_FX_RATE` if conversion required and missing)

- [ ] **Step 1: Write failing tests** for Review Focus lines 3–5

```ts
// quoteCurrency hk buy with hkd=0 usd=1e9 → INSUFFICIENT_CURRENCY
// sell proceeds +100 HKD, borrowed unchanged
// sumWalletsInReportingUsd([{USD:1000},{HKD:780}], usdHkd=7.8) === 1100
```

- [ ] **Step 2: Run** vitest — FAIL

- [ ] **Step 3: Implement** execute/orders/account/risk wiring

- [ ] **Step 4: Run** `npx vitest run src/lib/trading/` — PASS for new + existing trading tests

---

### Task 6: HTTP APIs

**Files:**
- Modify: `src/app/api/trading/account/route.ts`
- Create: `src/app/api/trading/fx/route.ts`
- Create: `src/app/api/trading/repay/route.ts`

**Interfaces:**
- GET account: `account` includes `wallets: { currency, balance }[]`, `reportingCurrency`, `cashBalance` (= USD wallet), `borrowedBalance`
- POST `/api/trading/fx` body: `{ accountType, from, to, fromAmount, tradePin? }` → convert result; auth + trade password same pattern as account reset
- POST `/api/trading/repay` body: `{ amount, tradePin? }` margin-only
- Reset: wipe conversions optional (delete account conversions) + reset wallets to seed

- [ ] **Step 1: Implement routes** (no e2e required); smoke with typecheck

- [ ] **Step 2: Run** `npm run typecheck` — expect clean for touched APIs

---

### Task 7: Trade ticket + portfolio UI

**Files:**
- Modify: `src/components/trading/trade-ticket-account.tsx` (and callers in `trade-panel.tsx` / default layout) to show **quote-currency** available cash for current symbol’s `assetType`, not only USD
- Modify: insufficient-funds / order error path to surface `INSUFFICIENT_CURRENCY` with CTA toward FX
- Create: `src/components/trading/fx-convert-panel.tsx` (compact form: from/to/amount; call FX API) — mount from portfolio paper section and/or account strip
- Modify: `src/components/portfolio/portfolio-paper-section.tsx` (or sibling under 500 lines) to list wallets + FX + repay (margin)
- i18n: `messages/zh-CN.json` (+ en keys as project requires)

**Interfaces:**
- Consumes: account GET wallets; FX/repay POST
- UI rules: `qt-*` controls; no market-account switcher; App shell直角

- [ ] **Step 1: Wire quote-currency balance on ticket** for hk/cn/crypto/stock

- [ ] **Step 2: Add FX panel + repay entry** on portfolio paper section

- [ ] **Step 3: Run** `npm run typecheck` and `npx vitest run src/lib/trading/` — PASS

---

## Spec coverage check

| Spec item | Task |
|---|---|
| Multi-currency wallets on cash + margin | 2, 5 |
| Explicit FX, USD hub, teaching rates | 3, 4 |
| Borrow USD only; finance-then-FX | 4 |
| No auto-repay on FX to USD; separate repay | 4, 6 |
| Fill in quote currency; reject wrong-currency cash | 5 |
| Reporting USD equity / buying power | 5 |
| APIs + ticket/portfolio UX | 6, 7 |
| No per-market accounts / no silent FX | enforced throughout |
