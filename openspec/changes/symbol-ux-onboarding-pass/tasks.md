# Tasks

## 1. i18n 与键位展示基础

- [x] 1.1 新增中性文案键（计划下一步/示例适用、复盘下一步强化、布局/画线/快捷键 aria 与 title）；至少写入 `zh-CN` + `en`，其余 locale 可先英文化；用 key 检索确认无买卖荐股措辞
- [x] 1.2 抽出读取有效 keymap + `formatChordLabel` 的小 helper（供顶栏能力条复用）；单测或手工：默认 `shift+l` / `shift+d` / `shift+/` 标签正确

## 2. A · 空态下一步

- [x] 2.1 强化 `symbol-plan-panel` 未绑定空态：下一步说明 + 主 CTA 指向适用/实验室；登录门控行为不变；桌面与 H5 同面板时一并覆盖
- [x] 2.2 核对 `symbol-review-rail`（及堆叠复盘若分文件）空态必有「去计划」；缺则补上；空态点击可打开计划

## 3. A · 能力可发现（桌面顶栏）

- [x] 3.1 新增 `symbol-workbench-capability-strip`（或等价 sibling）：布局切换、画线开关、快捷键入口，展示 chord；文件 &lt;500 行
- [x] 3.2 接入 `SymbolWorkbenchTopbar`：布局调 `onLayoutModeChange`，画线读写 chart UI settings 并 `notifyChartSettingsChanged`，快捷键打开 help/settings；桌面可见、`lg` 以下不渲染
- [x] 3.3 手工验证：点击与 `Shift+L` / `Shift+D` / `Shift+/` 行为一致

## 4. B · 压默认密度

- [x] 4.1 图表工具条：主条仅 primary + 已开启的次级；其余进「更多」overflow；展开偏好本地持久化
- [x] 4.2 确认新鲜用户默认 flags 仍为 MA on、常见次级 off；已存 prefs 不被覆盖；手工切换 MACD 可持久

## 5. C · 示例计划闭环

- [x] 5.1 未绑定时将 templates 第一项（无运营 ID 时）标为推荐第一步并强化主按钮；适用仍走现有 `copyTemplate` + bind
- [x] 5.2 无模板时仅显示实验室链接（无假成功）；适用成功后出现 replay / 下单 CTA（按现有产品规则）

## 6. D · H5 主路径（延期）

- [ ] 6.1 ~~图表 segment 计划入口~~ — **延期**，后续单独处理
- [ ] 6.2 ~~H5 计划空态专项~~ — **延期**；共享面板顺带生效不验收

## 7. 集成核对

- [x] 7.1 桌面：侧栏↔堆叠、画线、快捷键面板、计划示例适用、复盘空态去计划 — 走通一遍
- [x] 7.2 桌面相关文件行数 &lt;500；无新增请求风暴（H5 专项不纳入本轮）

## Workflow follow-up

- 规格确认后可用 `/openspec-write-plan` 再 `/openspec-executing-plans`，或直接 `/openspec-apply-change`
- 完成后 `/openspec-archive-change`
