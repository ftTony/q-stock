# Design: Ask 语音输入 / 语音播放 / 图片识别 / K 线回放

**日期：** 2026-12-14  
**状态：** 调研定稿 · 未开实现（本文件只落技术实现方式）  
**关联：** [`ai-chart-region-read`](../../../openspec/changes/ai-chart-region-read/)（框选读图已做；语音/相册/vision 标为 Non-Goals）、[`行情AI功能.md`](../../行情AI功能.md)、[`financial-chart-tech.md`](../../financial-chart-tech.md)

## Intent

把近期对竞品与浏览器能力的调研写成可落地的技术选型说明，供后续 OpenSpec / 实现引用。服务「看盘 → 分析 → 模拟 → 复盘」；**不**用 TradingView Charting Library 抄 LHK；**不**把 vision 喊单当主路径。

## Goals

1. 说清四件事各自的**推荐实现、备选、成本与小机约束**。
2. 与现有 Ask（文本 + 框选特征）和 klinecharts 主图对齐。
3. 标明合规边界（TV 许可、投顾观感、麦克风/相册权限）。

## Non-goals

- 本文件不交付代码、不改产品默认路径。
- 不引入 TradingView Advanced Charts / Trading Platform。
- 不做相册任意传图的 vision 主路径（仍以结构化特征优先）。

---

## 1. 语音输入（STT → Ask 文本）

### 竞品 / 行业做法

| 方案 | 机制 | 优点 | 代价 |
|---|---|---|---|
| **A. Web Speech API** | `SpeechRecognition` / `webkitSpeechRecognition`；`lang=zh-CN`；interim → 填入 composer | 零后端、实现快 | Chrome/Edge 可用；Safari 有限；Firefox 弱；HTTPS + 麦克风授权；识别走厂商云端 |
| **B. 录音 + 云 ASR** | `getUserMedia` → `MediaRecorder` → Blob → Whisper / 阿里 / 讯飞 | 效果稳、可审计、跨浏览器一致 | 带宽、ASR 费用、上传链路；勿在 1GB 热路径解码超长音频 |

### Q-Stock 推荐

**P0：A（浏览器识别）→ 文本进现有 Ask。**  
失败或需统一中文质量时再上 **P1：B**，接口形如 `POST /api/ai/stt`（auth + 日限额），返回 `{ text }`，composer 只收文字。

### 接入点

- UI：Ask 底栏麦克风（按住/点按开始，结束填草稿；不自动发送）。
- 权限拒绝：一行中性提示，不弹情绪化文案。
- 与框选附件并存：语音只改文本；区间芯片逻辑不变。

### 费用

- A：无平台 ASR 账单（依赖用户浏览器）。
- B：按音频时长计费；进 LLM 后与纯文本 Ask 同量级。

---

## 2. 语音播放（TTS · AI 回复朗读）

### 浏览器零后端

```ts
const u = new SpeechSynthesisUtterance(replyText);
u.lang = "zh-CN";
speechSynthesis.speak(u);
// 停：speechSynthesis.cancel()
```

适合原型；中文音色参差；长文需按句切分排队。

### 云端分段（yi-tao.hk 实证）

观察路径（非我们仓库）：

1. **plan** — 按回复文本切段，得到 `audio_id` / segment 列表  
2. **segments / audio** — 按段拉 `audio/mpeg`（或等价）  
3. 前端 `Audio` / 队列顺序播放；支持暂停、跳段  

要点：

- **不要每个 LLM token 都合成**；至少攒到句号/换行或整段 `done`。
- 小机：合成与缓存放 Worker/短 TTL；请求路径只返回 URL 或短流。
- 费用与 **LLM token 分开**：按字符/分钟计 TTS；长回复分段可降首包延迟。

### Q-Stock 推荐

| 阶段 | 做法 |
|---|---|
| P0 | 气泡旁「朗读」→ `speechSynthesis`；再播前 `cancel()` |
| P1 | `POST /api/ai/tts`（auth + 限额）→ mp3 Blob / 短时 URL；可选 plan+segments 降延迟 |

默认关闭自动朗读；用户点击才播。流式回复：等 assistant 消息完成或攒满一句再送 TTS。

---

## 3. 图片识别（图表 / 相册）

### 产品已定方向（见 `ai-chart-region-read`）

**主路径：框选 → 时间窗 → `candle-features` JSON → `read_chart` / Ask。**  
不做「截图像素为主」的多模态识图。

### 若以后要「传图」

| 方案 | 机制 | 何时用 | 风险 |
|---|---|---|---|
| **C1. 本图导出** | canvas / 框选区域 → JPEG/WebP 压缩 → 可选附带 features | 用户要「看见同一张图」的辅助 | 带宽；若再走 vision 则 token 贵 |
| **C2. 相册任意图** | `<input type=file accept=image/*>` → 同上 | 竞品 parity | 内容不可控、胡编/喊单观感强 |
| **C3. Vision 模型** | 图 + 文多模态 | 仅实验开关 | 视觉 token 常抵数百～上千字；小机勿请求内解码大图 |

### Q-Stock 推荐

1. **默认继续特征路径**（已落地框选）。  
2. 若加「附图」：P2 仅允许 **当前图表导出缩略图作附件展示**，模型侧仍优先喂 features；vision 开关默认关。  
3. 文案写清「按区间数据解读」，避免暗示像素识图荐股。

### 费用 / 小机

| 路径 | 服务器 | Token |
|---|---|---|
| 框选 → features | 低（摘要有上限） | 低、可预测 |
| 传图 + vision | 中高 | **高** |
| 语音 → 文本 | ASR 中 | 文本级 |

---

## 4. K 线回放（Bar Replay）

### 竞品观察（lhk.ai）

- UI/能力与 **TradingView Charting Library 白标** 高度同构（含 Intrabar Evolution、选 Bar/Date/Random、0.5x～10x）。
- 数据走自有 Datafeed（`.../kline`、`kline/display`、`kline/details`）；另有 `kline-training` 训练线。
- **合规警示：** 公开 Free Advanced Charts 协议偏「免费公开产品」；Trading Platform 才有交易台类能力；官方 FAQ 写明 library **不提供**网站同款 Bar Replay。不可把 LHK 当可复制的许可先例。详见对话纪要；选型上 **禁止** 引入 TV Charting Library。

### Q-Stock 推荐（自研 · klinecharts）

核心不是录像，而是 **时间截断 + 定时推进**：

```text
fullBars = 已加载 OHLCV（可先拉够回放窗口）
cursor = startIndex
visible = fullBars.slice(0, cursor + 1)
chart.applyNewData(visible)   // 或等价增量 updateData
timer: cursor++ @ speed (0.5x…10x)
退出：恢复 fullBars + 清游标层
```

| 能力 | 实现要点 |
|---|---|
| 选起点 | 点击 bar / 日期；竖线游标 +「Replay」态（`qt-*` / `aw-*`，勿抄 TV 皮肤） |
| 播放 / 暂停 / 单步 | `setInterval` / `requestAnimationFrame`；倍速只调间隔 |
| 数据 | 复用现有 candles API；回放前确保 `start..end` 已在内存；禁止每根 bar 打风暴请求 |
| Intrabar（可选 P2） | 用更小周期 bars 合成当前日 K 的「演化」；无细周期则灰显 |
| 与模拟 | 回放价可作纸交易参考价；**不**自动真下单 |
| 与规则回放 | 本能力是「看盘训练」；策略实验室 `StrategyReplay` 仍是规则统计线，二者入口分开 |

### 文件拆分（落地时）

- `use-bar-replay.ts` — cursor、speed、playing  
- `bar-replay-toolbar.tsx` — 底栏控件  
- `candle-chart` 只接 `replayBars` / `onReplayBarClick`，保持 &lt;500 行  

### 小机

- 回放用已缓存数组切片，不在每步 `findMany`。  
- 细周期预取走 Worker / 显式「加载细周期」按钮，避免进入回放即并行风暴。

---

## 5. 分期建议（产品顺序）

| 期 | 内容 | 理由 |
|---|---|---|
| **已有** | Ask 文本 + 框选特征读图 | 冷静、便宜、闭环 |
| **P0** | STT（Web Speech）+ TTS（speechSynthesis） | 体验增益大、零/低后端 |
| **P1** | K 线回放 MVP（选点 + 倍速 + 单步） | 强化「规则 → 模拟 → 复盘」前的看盘训练 |
| **P2** | 云 ASR/TTS 分段；回放 Intrabar；图表缩略附图（非 vision 主路径） | 按用量与合规再开 |

切模型 / 深度推理：不在本文范围；若做，单独 OpenSpec，且默认模型策略保持中性输出。

---

## 6. 合规与产品自检

- 语音/图产出仍走现有 AI disclaimer；禁止「建议买入 X 手」实盘指令。  
- 麦克风、相册：系统权限说明一句话即可。  
- 回放与纸交易文案中性（训练 / 情景），不写成荐股回测承诺。  
- 图表库：继续 **klinecharts**（或已用栈），不引入 TV Advanced Charts。

## Open Questions（实现前再确认）

1. P0 语音是否仅 Ask，还是复盘笔记也要？  
2. 回放默认周期：跟当前主图，还是强制日 K？  
3. 云 TTS/ASR 用平台 Key 还是用户 BYOK？
