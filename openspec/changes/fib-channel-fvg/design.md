# Design

## Context

见 proposal.md — Why。现有 `chart-fib-overlays` 提供回撤/延伸/扇形/时区；`priceChannelLine` 为 KC 内置平行通道。本变更新增自定义 overlay，不改 KC 内置。

## Goals / Non-Goals

**Goals:**

- `fibChannel`：3 点 + fib 平行线/软带；进 FIB 组
- `fairValueGap`：2 点轴对齐矩形 + 软填 + 「FVG」标签；进 MEASURE 组
- 懒注册、单测、zh/en 等 locale 键

**Non-Goals:**

- 自动识别缺口 / 订单块 / 江恩 / 波浪
- 拆整份 `candle-chart.tsx`

## Decisions

1. **Fib 通道几何**  
   P0–P1 基边；P2 到基边的有符号垂距为通道高 `h`；比例 `r∈RETRACE_LEVELS` 的平行线为基边平移 `h*r`。线段沿基边方向按 bounding 延长。软带用相邻平行线四边形填充。  
   - 备选：复用 `priceChannelLine` 再叠水平 fib → 否（倾斜通道才是目标）

2. **模块拆分**  
   - `chart-fib-channel.ts`：builder + register 钩子，由 `ensureFibOverlays` 调用（或 ensure 内 import）  
   - `chart-price-action-overlays.ts`：FVG builder + `ensurePriceActionOverlays`  
   避免 `chart-fib-overlays.ts` 再涨破 500 行。

3. **FVG 放测量组**  
   定位为手动区间标注，与 `datePriceRange` 同组；不新建 strip 入口。

4. **totalStep**  
   - fibChannel：4（三点 + 完成）  
   - fairValueGap：3（两点 + 完成）

## Risks / Trade-offs

- [通道在 P0≈P1 时退化] → 返回空或仅预览线段  
- [FVG 被误解为自动信号] → 中性文案；不写多空默认色切换  
- [小机] → 按需 ensure，无服务端

## Migration Plan

纯前端。回滚：去掉 ids / 注册 / i18n 键即可。
