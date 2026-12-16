# Proposal

## Why

Ask 读图今天只吃「整段可见/默认 K 线特征」，用户无法指定关心的一段行情；对照竞品「框选图表再问 AI」的缺口真实，但整页改成多模态智能体（传图/语音/浮条/切模型）会冲淡冷静看盘闭环并抬高小机与合规成本。现在补上**框选 → 特征 → 提问**即可闭环。

## What Changes

- Ask 输入条增加「框选图表」入口：进入图表框选模式，松手确认时间/价格（或仅时间）区间。
- 将框选区间裁成 candle features（复用 `buildCandleFeaturesFromBars` / `chart-read` 路径），附带到提问或一键「据此读图」；**不**做像素识图、不荐股。
- 框选取消 / Escape 退出后恢复普通输入；未框选时行为与现网一致。
- **不做（本变更）：** 图内 AI 浮条、语音、相册任意传图、切模型、深度推理开关。

## Capabilities

### New Capabilities

- `ai-chart-region-read`: 用户在个股 Ask 中框选图表区间，并将该区间结构化特征用于读图/提问（含入口、交互、特征裁剪与护栏）。

### Modified Capabilities

- （无；`openspec/specs/` 尚无已归档能力可改。）

## Impact

- UI：`ai-chat-panel` 作曲器、个股页图表框选层、侧栏/抽屉 Ask 共用会话状态。
- 数据：`candle-features` / `chart-read` / chat `read_chart` 支持可选时间（及可选价格）窗口；仍只送摘要，不送全量 K。
- 产品：对齐 `docs/行情AI功能.md` 二期「画线选区 → features」；遵守冷静文案与小机约束。
