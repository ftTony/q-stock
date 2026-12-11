# Tasks

## 1. Coalesce helper + tests (TDD)

- [x] 1.1 新增 `live-bar-paint-coalesce` 模块：latest-wins、单 rAF、cancel、visible 门控
- [x] 1.2 Vitest：同帧多 push 只 flush 一次；hidden 不 flush；visible 后补一次

## 2. Wire chart

- [x] 2.1 `candle-chart` live quote 路径经 coalesce 再调 `subscribeBar` callback
- [x] 2.2 卸载 / symbol·resolution 变更时 cancel；监听 `visibilitychange`

## 3. Depth hidden poll

- [x] 3.1 `use-rail-depth`：hidden 时 REST wait ≥60s；可见恢复前台节奏

## 4. Docs + verify

- [x] 4.1 更新 `docs/symbol-page-performance.md` §7
- [x] 4.2 跑相关 Vitest；确认现有 `candle-chart-live-tick` 测试通过
