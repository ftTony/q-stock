# Tasks

## 1. Foundation

- [x] 1.1 Add `react-grid-layout` (+ types) and verify install succeeds
- [x] 1.2 Create `src/lib/desk/{types,presets,limits,widget-registry}.ts` with caps 8/12/4 and verify unit tests for caps/presets parse
- [x] 1.3 Implement `src/stores/desk-workspace-store.ts` (hydrate/persist/create/close/addWidget) and verify store tests for caps + corrupt storage fallback

## 2. Shell UI

- [x] 2.1 Add `/desk` page + `desk-page` / `desk-tab-bar` / `desk-layout-gallery` and verify tab plus opens gallery and template creates layout
- [x] 2.2 Implement `desk-canvas` + `desk-widget-frame` with RGL drag/resize/persist and empty-state CTAs; verify drag updates stored grid
- [x] 2.3 Implement `desk-component-toolbox` + placeholder widgets; verify chart/quote add respects caps

## 3. Real widgets and shell integration

- [x] 3.1 Implement Chart and Quote desk widgets (thin wrappers, dynamic import chart) and verify they render for a symbol without mounting symbol-page-client
- [x] 3.2 Wire sidebar + `main-app-shell` fluid path + `desk` i18n (zh-CN at minimum, keep other locales in sync) and verify desktop nav reaches `/desk`
- [x] 3.3 Add narrow-viewport fallback on `/desk` and verify no drag canvas below desktop breakpoint

## 4. Verification

- [x] 4.1 Run targeted unit tests + `tsc --noEmit` / lint on touched files and fix failures

## Workflow follow-up

- Archive the change after review when the user requests it.
