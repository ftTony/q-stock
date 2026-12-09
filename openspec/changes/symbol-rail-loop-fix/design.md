# Design

## Context

See proposal.md — Why. Today `SymbolRailGuide` `onGoOrder` is wired to `setTab("plan")` while `SymbolPlanPanel` correctly uses `onRequestOrder`. Review footer `reviewRevise` only calls `onOpenPlan`. Bound id lives in `getBoundStrategyId`; fills expose `strategyId` on review rows. Strategy edit already exists at `/strategies/[id]`.

## Goals / Non-Goals

**Goals:**
- Guide order prepare = open trade dock; spotlight still works via quote-bar `data-tour="rail-order"`.
- Revise CTA resolves strategy id (bound → latest tagged fill) then `router.push` / Link; else Plan tab.
- i18n footnote/CTA aligned with behavior.

**Non-Goals:**
- H5 chrome; true「开新版本」API; version diff UI on symbol page.

## Decisions

1. **Guide prepare = `onRequestOrder`**  
   Reuse existing dock open path from quote bar / plan CTA. Alternative: only scroll to quote trade button — weaker (ticket not open). Index: filter STEPS or no-op prepare + auto-advance when measure fails / `isIndex`.

2. **Skip order step when `!onRequestOrder` / index**  
   Pass capability into guide (`canOrder`) and omit order step from STEPS when false. Avoids empty spotlight.

3. **Revise navigation**  
   Resolve id in `SymbolReviewRail` (has orders + can read binding). Prefer `getBoundStrategyId` then newest order with `strategyId` (by `filledAt || createdAt`). Use `useRouter().push`. Fallback `onOpenPlan`. No new API.

4. **Copy**  
   Keep `reviewRevise` short; tweak `reviewFootnote` so it does not promise lab-only when fallback is Plan.

## Risks / Trade-offs

- [Guide + dock] Dock may cover tip → Mitigation: tip already repositions; quote-bar `rail-order` stays visible.  
- [Revise leaves workbench] Expected for edit depth; return is browser back / strategies nav.  
- [Stale binding] Bound id deleted in lab → 404 page already handled by strategies route.

## Migration Plan

Deploy as pure client UX. Force guide with `?guide=1` to retest. No data migration. Rollback = revert wiring + copy.

## Open Questions

无（「开新版本」留待后续策略版本能力）。
