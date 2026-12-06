# Tasks

## 1. Cache keys and news/press

- [x] 1.1 Extend `symbol-json-cache` with news/press/options TTL + key helpers
- [x] 1.2 Hydrate + write + silent revalidate news/press in `use-symbol-tab-data`

## 2. Options IDB

- [x] 2.1 Wire `useMarketOptionsMeta` / `useMarketOptionsChain` to peek/read/write JSON cache (no spot in key)

## 3. ScopedMessages trim

- [x] 3.1 Shrink symbol `page.tsx` shell namespaces
- [x] 3.2 Nest LazyMergeMessages on AI / trading extras entry points
- [x] 3.3 Smoke: open AI + trade + settings — no MISSING_MESSAGE (`check:i18n`)
- [x] 3.4 Thin global `SHELL_NAMESPACES`; settings/auth/pathGuide via LazyMerge + `SHELL_SETTINGS_KEYS` slice
- [x] 3.5 Defer symbol `strategies` / `seo` / `shortcuts` from CORE; target ≤30KB page messages (~27KB zh-CN)

## 4. Quote tick isolation

- [x] 4.1 Audit subscribers; rail quote island + stack shell off ticks
- [x] 4.2 Trade/derivatives own lastPrice; chart/tabs stay off quote props

## 5. Docs / verify

- [x] 5.1 Update `docs/symbol-page-performance.md` §7
- [x] 5.2 Line-count check (&lt;500) on touched files; lint / i18n / tsc clean
