# Design

## Context

See proposal.md — Why。Ask 作曲器今日为纯文本（`ai-chat-panel`）；读图走 `fetchCandleFeatures` → `readChart` / tool `read_chart`，喂 JSON 特征而非截图像素。图表已有整图截图下载，未接入 Ask。框选可复用 K 线坐标换算（`convertFromPixel` / visible bars），不必新开视觉模型。

## Goals / Non-Goals

**Goals:**

- Ask 底栏「框选」→ 图表拖拽确认区间 → 附件芯片 → 「据此读图」或带区提问。
- 区间裁剪复用 `buildCandleFeaturesFromBars`；API/tool 增加可选 `fromMs`/`toMs`（价格界仅 UI 展示亦可）。
- 单文件继续 &lt;500 行；框选层与特征裁剪拆 sibling。

**Non-Goals:**

- 图内浮条、语音、相册传图、切模型、深度推理。
- 以截图像素为主输入的多模态识图。
- 改默认读图为强制框选。

> 上述后置能力的技术实现方式（STT/TTS、传图、自研 Bar Replay）已记在  
> [`docs/superpowers/specs/2026-12-14-ask-voice-vision-bar-replay-design.md`](../../../docs/superpowers/specs/2026-12-14-ask-voice-vision-bar-replay-design.md)，开做前再走独立 OpenSpec。

## Decisions

1. **特征优先，不做 vision 主路径**  
   框选 → 时间窗 → 现有 candle-features。备选（截图+多模态）成本高、易喊单，否决。

2. **框选态挂在个股 shell，结果回写 Ask session**  
   图表与 Ask 分属不同 DOM；用轻量回调/context（`onRegionSelectRequest` / `pendingChartRegion`）传递 `{ fromMs, toMs, barCount }`。备选（Ask 内嵌迷你图）工作量大，否决。

3. **拖拽矩形映射时间为主**  
   X→timestamp 必选；Y→price 可选展示。读图切片按时间过滤 bars。备选（只做价格通道）不满足「一段行情」。

4. **请求路径只送摘要**  
   宽区间仍走 features 的 recentBars 上限；不在请求里 `JSON.stringify` 全表。小机友好。

5. **文件拆分**  
   - `chart-region-select.ts`（纯函数：像素/点 → 区间）  
   - `use-chart-region-select.ts` 或薄 overlay 组件  
   - `ai-chat-panel` 只加按钮+芯片，过胖则抽 `ai-chat-composer.tsx`

## Risks / Trade-offs

- [框选与画线抢指针] → 进入框选时暂停 createOverlay / 或强制 drawing=none；Escape 统一退出。  
- [H5 小屏难拖] → 同手势；过小区间提示加宽；可后续加「用可见区」。  
- [旧 chart-read 缓存/历史] → 带区间的请求键包含 from/to；无区间路径不变。  
- [用户期望「看图说话」] → 文案写清「按区间数据解读」，避免暗示识图。

## Migration Plan

- 纯增量；无 DB 迁移。特性开关可选（默认开）。回滚：隐藏框选按钮即可。

## Open Questions

- 价格轴是否写入 features（当前设计：仅时间切片；价格界只做 UI 标注）。实现期若产品要「价区过滤」，再扩 spec。
