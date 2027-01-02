# Research revisit loop (calendar) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire research-card `reviewAt` + delete in the Plan rail, and show a watchlist 「待复查」strip that deep-links to `?plan=research`.

**Architecture:** Keep FastAPI CRUD as-is. Add a pure frontend due-filter helper, extend `ResearchCardPanel`, open Plan + expand the card from a URL search param, and mount a small due strip on the watchlist page.

**Tech Stack:** FastAPI (unchanged API), Next.js App Router, React Query, next-intl, Vitest.

**Spec:** `docs/superpowers/specs/2027-01-02-research-revisit-loop-design.md`

## Global Constraints

- Date-only `reviewAt`; clear sends `null`; omit anxiety / FOMO copy.
- Due list only when at least one card is due; never fake an empty “success” list.
- Deep link query is exactly `plan=research`.
- Reuse `GET/POST/DELETE /api/research-cards` (Next rewrite → FastAPI); no new backend route.
- Extend `researchCard` (and a small `watchlist` due strip) i18n in all `frontend/messages/*.json` locales that already have those namespaces.

## Review Focus

- Local timezone day boundary: a card due “today” in Asia/Shanghai is due — pinned in helper tests with fixed `now`.
- Card with `reviewAt: null` never appears in due list — helper test.
- `plan=research` on mobile opens mobile plan surface and expands research — manual / component wiring check.
- Delete then due strip disappears after invalidate — wiring + manual.
- Save without changing date keeps existing `reviewAt` (send current date string or null explicitly) — panel behavior.

## File map

| File | Role |
|---|---|
| `frontend/src/lib/research/due-cards.ts` | Pure due filter + sort + summary |
| `frontend/src/lib/research/due-cards.test.ts` | Vitest for due logic |
| `frontend/src/components/research/research-card-panel.tsx` | Date field, delete, expand-from-prop |
| `frontend/src/components/research/research-due-strip.tsx` | Watchlist due UI |
| `frontend/src/components/symbol/plan/symbol-plan-panel.tsx` | Pass `expandResearch` |
| `frontend/src/components/symbol/symbol-page-client.tsx` (and/or workbench panels) | Read `plan=research`, `openPlan`, pass expand flag |
| `frontend/src/app/[locale]/watchlist/page.tsx` | Mount due strip |
| `frontend/messages/*.json` | Copy keys |
| Hooks (optional thin): `frontend/src/hooks/query/use-research-cards.ts` | List query for due strip |

---

### Task 1: Due-card helper

**Files:**
- Create: `frontend/src/lib/research/due-cards.ts`
- Create: `frontend/src/lib/research/due-cards.test.ts`

**Interfaces:**
- Produces:
  - `type ResearchCardDueRow = { id: string; symbol: string; assetType: string; whyWatch: string; question: string; reviewAt: string }`
  - `isCardDue(reviewAt: string | null | undefined, now?: Date): boolean`
  - `cardSummary(card: Pick<ResearchCardDueRow, "whyWatch" | "question" | "symbol">): string`
  - `filterAndSortDueCards(cards: ResearchCardDueRow[], now?: Date): ResearchCardDueRow[]`
- Consumes: none

- [x] **Step 1: Write failing tests**

Cover: null/`undefined` not due; future date not due; today local due; yesterday due; sort overdue before today; summary prefers `whyWatch` then `question` then `symbol`.

- [x] **Step 2: Run tests — expect fail**

Run: `cd frontend && npx vitest run src/lib/research/due-cards.test.ts`  
Expected: FAIL (module missing)

- [x] **Step 3: Implement helpers**

Compare calendar dates in local TZ (`YYYY-MM-DD` of `reviewAt` vs `now`). Sort by `reviewAt` ascending. `cardSummary` as in Spec builder calls.

- [x] **Step 4: Run tests — expect pass**

Run: `cd frontend && npx vitest run src/lib/research/due-cards.test.ts`  
Expected: PASS

- [x] **Step 5: Commit**

```bash
git add frontend/src/lib/research/due-cards.ts frontend/src/lib/research/due-cards.test.ts docs/superpowers/specs/2027-01-02-research-revisit-loop-design.md docs/superpowers/plans/2027-01-02-research-revisit-loop.md
git commit -m "$(cat <<'EOF'
feat(research): add due-card date helpers for revisit loop

EOF
)"
```

---

### Task 2: ResearchCardPanel — reviewAt, delete, expand

**Files:**
- Modify: `frontend/src/components/research/research-card-panel.tsx`
- Modify: `frontend/messages/zh-CN.json` (and peer locales under `researchCard`)
- Modify: `frontend/src/components/symbol/plan/symbol-plan-panel.tsx` (pass-through prop only if needed this task)

**Interfaces:**
- Consumes: existing `POST/DELETE /api/research-cards`; `Card.reviewAt`
- Produces: `ResearchCardPanel` props `{ symbol; assetType; expandToken?: number }` — when `expandToken` increments (or is set from deep link), set `expanded` true
- Save body includes `reviewAt: string | null` (`YYYY-MM-DD` or `null`)
- Delete: `DELETE` with `{ symbol, assetType }`, then clear local fields + invalidate `["research-card"]` and `["research-cards"]`

- [x] **Step 1: Add i18n keys**

Keys: `reviewAt`, `reviewAtClear`, `delete`, `deleted`, `deleteError`, `deleteConfirm` (optional short confirm via `window.confirm` with translated string).

- [x] **Step 2: Wire date state + save/delete**

Load `reviewAt` from query into `YYYY-MM-DD` input; clear button sets local null; save sends it; delete button calls API.

- [x] **Step 3: Expand-from-token**

`useEffect` on `expandToken`: if defined/changed, `setExpanded(true)`.

- [x] **Step 4: Typecheck / lint touched files**

Run: `cd frontend && npm run typecheck` (or project’s equivalent scoped check)  
Expected: exit 0 for these changes

- [x] **Step 5: Commit**

```bash
git add frontend/src/components/research/research-card-panel.tsx frontend/messages/*.json frontend/src/components/symbol/plan/symbol-plan-panel.tsx
git commit -m "$(cat <<'EOF'
feat(research): edit reviewAt and delete research cards in Plan rail

EOF
)"
```

---

### Task 3: Deep link `?plan=research`

**Files:**
- Modify: `frontend/src/components/symbol/symbol-page-client.tsx` (and/or `use-symbol-workbench-panels.ts` as needed)
- Modify: `frontend/src/components/symbol/plan/symbol-plan-panel.tsx`
- Modify: `frontend/src/components/research/research-card-panel.tsx` (consume expandToken from parent)

**Interfaces:**
- Consumes: `useSearchParams().get("plan") === "research"`; existing `openPlan`
- Produces: on mount/param, call `openPlan` once and bump/pass `expandResearchToken` into `ResearchCardPanel`

- [x] **Step 1: Read param and open Plan**

When `plan=research`, call `openPlan` (desktop rail / mobile plan) once per navigation (guard with ref so Strict Mode double-invoke is safe).

- [x] **Step 2: Pass expand token into ResearchCardPanel**

Ensure Plan panel receives and forwards the token so the research section expands.

- [x] **Step 3: Manual check notes in commit body**

Verify desktop + narrow viewport: URL with `?plan=research` opens Plan and expands research fields.

- [x] **Step 4: Commit**

```bash
git add frontend/src/components/symbol/symbol-page-client.tsx frontend/src/components/symbol/plan/symbol-plan-panel.tsx frontend/src/components/symbol/hooks/use-symbol-workbench-panels.ts
git commit -m "$(cat <<'EOF'
feat(research): open Plan and expand card from plan=research

EOF
)"
```

---

### Task 4: Watchlist due strip

**Files:**
- Create: `frontend/src/hooks/query/use-research-cards.ts` (list all cards)
- Create: `frontend/src/components/research/research-due-strip.tsx`
- Modify: `frontend/src/app/[locale]/watchlist/page.tsx`
- Modify: `frontend/messages/*.json` (`researchCard` or `watchlist` keys: `dueTitle`, `dueCount`, `dueToday`, `dueOverdue`, `dueEmptyHidden` unused)

**Interfaces:**
- Consumes: `GET /api/research-cards` → `{ cards, limit, count }`; `filterAndSortDueCards`; `Link` to `/symbol/${assetType}/${symbol}?plan=research`
- Produces: strip UI; returns `null` when due list empty or logged-out
- Query key: `["research-cards"]`; invalidate from panel save/delete

- [x] **Step 1: Add list hook**

`useResearchCards({ enabled: signedIn })` via existing `fetchJson` / session patterns from watchlist hooks.

- [x] **Step 2: Implement strip**

Collapsed header `待复查 · N`; expand shows rows with summary + overdue/today label; links use i18n `Link`.

- [x] **Step 3: Mount on watchlist page**

Place above the rows list for signed-in users only.

- [x] **Step 4: Typecheck**

Run: `cd frontend && npm run typecheck`  
Expected: exit 0

- [x] **Step 5: Commit**

```bash
git add frontend/src/hooks/query/use-research-cards.ts frontend/src/components/research/research-due-strip.tsx frontend/src/app/[locale]/watchlist/page.tsx frontend/messages/*.json
git commit -m "$(cat <<'EOF'
feat(research): show due research cards on watchlist

EOF
)"
```

---

### Task 5: Smoke verification

**Files:** none new

- [x] **Step 1: Run unit tests**

Run: `cd frontend && npx vitest run src/lib/research/due-cards.test.ts`  
Expected: PASS

- [ ] **Step 2: Manual smoke** (user browser)

1. Save a research card with review date = today → watchlist shows due strip.  
2. Click row → Plan opens, research expanded, date filled.  
3. Clear date + save → strip hides.  
4. Delete card → strip hides; Plan form empty.

- [x] **Step 3: Final commit only if smoke fixed bugs** (otherwise skip empty commit)
