"use client";

import type { ComponentType, ReactNode } from "react";
import type { TutorialFigureId } from "@/components/symbol/tutorial/symbol-tutorial-model";

/** Wireframes of the real symbol page. Theme tokens only, no hardcoded colors. */

const ink = "var(--foreground)";
const muted = "var(--muted)";
const line = "var(--aw-hairline, var(--border))";
const panel = "var(--panel)";
const parch = "var(--aw-parchment, var(--surface-2))";
const brand = "var(--brand)";
const soft = "var(--brand-soft)";

type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  fill?: string;
  stroke?: string;
  hi?: boolean;
  fs?: number;
};

function Boxes({ items }: { items: Box[] }) {
  return (
    <>
      {items.map((b, i) => (
        <g key={i}>
          <rect
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            fill={b.fill ?? parch}
            stroke={b.hi ? brand : (b.stroke ?? line)}
            strokeWidth={b.hi ? 1.5 : 0.6}
          />
          {b.label ? (
            <text
              x={b.x + 7}
              y={b.y + b.h / 2 + 3.5}
              fill={b.hi ? brand : ink}
              fontSize={b.fs ?? 10}
              fontFamily="var(--font-sans, sans-serif)"
            >
              {b.label}
            </text>
          ) : null}
        </g>
      ))}
    </>
  );
}

function Candles({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const bars = [0.62, 0.4, 0.72, 0.34, 0.55, 0.28, 0.66, 0.46, 0.8, 0.38];
  const step = (w - 16) / bars.length;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={panel} stroke={line} strokeWidth={0.6} />
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={x + 6}
          y1={y + h * f}
          x2={x + w - 6}
          y2={y + h * f}
          stroke={line}
          strokeWidth={0.5}
          strokeDasharray="3 4"
        />
      ))}
      {bars.map((v, i) => {
        const bh = h * v * 0.55;
        const bx = x + 8 + i * step;
        const by = y + h * (0.35 + (i % 3) * 0.06);
        return (
          <g key={i}>
            <line x1={bx + step / 2} y1={by - 6} x2={bx + step / 2} y2={by + bh} stroke={ink} strokeWidth={0.8} />
            <rect x={bx} y={by} width={Math.max(4, step - 4)} height={bh} fill={i % 3 === 0 ? soft : parch} stroke={ink} strokeWidth={0.7} />
          </g>
        );
      })}
    </g>
  );
}

function Frame({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/40">
      <div className="bg-[var(--panel)] px-2 pt-2 sm:px-3 sm:pt-3">
        <svg viewBox="0 0 560 220" className="h-auto w-full" role="img" aria-label={caption}>
          {children}
        </svg>
      </div>
      <figcaption className="border-t border-[var(--aw-hairline,var(--border))] px-3 py-2 text-[12px] leading-snug text-[var(--muted)]">
        {caption}
      </figcaption>
    </figure>
  );
}

function QuoteBar() {
  return (
    <>
      <rect x="8" y="8" width="544" height="34" fill={panel} stroke={line} strokeWidth={0.6} />
      <text x="18" y="30" fill={ink} fontSize={13}>AAPL</text>
      <text x="66" y="30" fill={muted} fontSize={9}>Apple Inc.</text>
      <text x="140" y="30" fill={ink} fontSize={12}>231.45</text>
      <text x="196" y="30" fill={ink} fontSize={9}>+1.24  +0.54%</text>
      <text x="268" y="30" fill={muted} fontSize={8}>● 实时</text>
      <Boxes
        items={[
          { x: 306, y: 17, w: 40, h: 16, label: "教程", hi: true, fs: 9 },
          { x: 350, y: 17, w: 40, h: 16, label: "计划", fs: 9 },
          { x: 394, y: 17, w: 60, h: 16, label: "交易 ▾", fill: brand, stroke: brand, fs: 9 },
          { x: 458, y: 17, w: 40, h: 16, label: "分享", fs: 9 },
        ]}
      />
      <Boxes
        items={[
          { x: 8, y: 46, w: 544, h: 20, fs: 8 },
        ]}
      />
      <text x="14" y="60" fill={muted} fontSize={8}>主 Tab：图表 · 衍生品 · 新闻 · 基本面 · 公告（指数另有成份股）</text>
      <Candles x={8} y={70} w={544} h={142} />
    </>
  );
}

function ChartPeriod() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 8, w: 280, h: 26, label: "分时  1分  5分  日  周  月  季  年", hi: true, fs: 9 },
          { x: 292, y: 8, w: 66, h: 26, label: "盘前盘后", fs: 8 },
          { x: 362, y: 8, w: 52, h: 26, label: "样式 ▾", fs: 9 },
          { x: 418, y: 8, w: 44, h: 26, label: "更多", fs: 9 },
          { x: 466, y: 8, w: 42, h: 26, label: "截图", fs: 9 },
          { x: 512, y: 8, w: 40, h: 26, label: "设置", fs: 9 },
        ]}
      />
      <text x={10} y={48} fill={muted} fontSize={8}>样式：实心/空心/平均K · 折线/标记/面积/基准 · 美国线/高低/柱状　｜　复权：前/后/不复权（日线以上）</text>
      <Candles x={8} y={54} w={544} h={158} />
    </>
  );
}

function DrawingToolbar() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 8, w: 40, h: 204, label: "", hi: true },
          { x: 12, y: 14, w: 32, h: 18, label: "拖", fill: soft, stroke: brand, fs: 9 },
          { x: 12, y: 34, w: 32, h: 18, label: "磁吸", fs: 8 },
          { x: 12, y: 54, w: 32, h: 18, label: "连续", fs: 8 },
          { x: 12, y: 78, w: 32, h: 24, label: "趋势12", fs: 8 },
          { x: 12, y: 104, w: 32, h: 24, label: "斐波4", fs: 8 },
          { x: 12, y: 130, w: 32, h: 24, label: "形状9", fs: 8 },
          { x: 12, y: 156, w: 32, h: 24, label: "文字6", fs: 8 },
          { x: 12, y: 188, w: 32, h: 18, label: "清除", fs: 8 },
        ]}
      />
      <Candles x={52} y={8} w={500} h={204} />
      <line x1={92} y1={170} x2={500} y2={70} stroke={brand} strokeWidth={1.6} />
      <circle cx={92} cy={170} r={3.5} fill={brand} />
      <circle cx={500} cy={70} r={3.5} fill={brand} />
    </>
  );
}

function DrawingEdit() {
  return (
    <>
      <Boxes
        items={[
          { x: 120, y: 8, w: 320, h: 28, label: "颜色   线型   文字   锁定   删除", hi: true, fs: 9 },
        ]}
      />
      <Candles x={8} y={42} w={544} h={170} />
      <line x1={70} y1={170} x2={480} y2={80} stroke={brand} strokeWidth={2} />
      <circle cx={70} cy={170} r={4} fill={panel} stroke={brand} strokeWidth={1.5} />
      <circle cx={480} cy={80} r={4} fill={panel} stroke={brand} strokeWidth={1.5} />
    </>
  );
}

function IndicatorLibrary() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 8, w: 118, h: 204, label: "", fs: 9 },
          { x: 14, y: 12, w: 106, h: 18, label: "搜索名称/缩写  /", fs: 8 },
          { x: 14, y: 34, w: 106, h: 20, label: "收藏", fill: soft, stroke: brand, fs: 9 },
          { x: 14, y: 56, w: 106, h: 20, label: "趋势  30", fs: 8 },
          { x: 14, y: 78, w: 106, h: 20, label: "动量  20", fs: 8 },
          { x: 14, y: 100, w: 106, h: 20, label: "波动  16", fs: 8 },
          { x: 14, y: 122, w: 106, h: 20, label: "成交量与资金流 19", fs: 8 },
          { x: 14, y: 144, w: 106, h: 20, label: "自定义", fs: 9 },
          { x: 14, y: 180, w: 106, h: 22, label: "↑↓ Enter F Esc", fs: 8 },
          { x: 130, y: 8, w: 160, h: 204, label: "指标 · 共 85 个", hi: true, fs: 9 },
          { x: 138, y: 36, w: 144, h: 22, label: "MA  7/25/99  ☆", fs: 8 },
          { x: 138, y: 64, w: 144, h: 22, label: "MACD  12/26/9  ☆", fs: 8 },
          { x: 138, y: 92, w: 144, h: 22, label: "RSI  6/12/24  ☆", fs: 8 },
          { x: 138, y: 120, w: 144, h: 22, label: "BOLL  20/2  ☆", fs: 8 },
        ]}
      />
      <Candles x={296} y={8} w={256} h={128} />
      <Boxes items={[{ x: 296, y: 140, w: 256, h: 72, label: "副图 · MACD / VOL（VOL 常驻不可关）", fs: 8 }]} />
    </>
  );
}

function CustomIndicator() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 8, w: 280, h: 204, label: "自定义 · TypeScript", hi: true, fs: 9 },
          { x: 16, y: 34, w: 264, h: 18, label: "位置  主图 ▾   （覆盖 meta 声明）", fs: 8 },
          { x: 16, y: 56, w: 264, h: 18, label: "calc(bars, api) → 每行一值", fs: 8 },
          { x: 16, y: 80, w: 264, h: 18, label: "api.sma/ema/highest/atr…", fs: 8 },
          { x: 16, y: 104, w: 264, h: 18, label: "meta.figures = [{ key, title }]", fs: 8 },
          { x: 16, y: 130, w: 264, h: 18, label: "Python 即将支持（不可校验）", fs: 8 },
          { x: 16, y: 176, w: 264, h: 22, label: "校验并保存", fill: soft, stroke: brand, fs: 9 },
        ]}
      />
      <Candles x={296} y={8} w={256} h={204} />
    </>
  );
}

function AiPanel() {
  return (
    <>
      <Candles x={8} y={8} w={330} h={204} />
      <Boxes
        items={[
          { x: 344, y: 8, w: 208, h: 204, label: "", hi: true, fs: 10 },
          { x: 352, y: 12, w: 192, h: 20, label: "AI 问股  剩余 8/10 次", fs: 8 },
          { x: 352, y: 36, w: 192, h: 20, label: "开始读图 · 重新读图 · 清除", fill: soft, stroke: brand, fs: 8 },
          { x: 352, y: 60, w: 192, h: 22, label: "结构：高点下移", fs: 8 },
          { x: 352, y: 84, w: 192, h: 22, label: "关键价位 228 / 236", fs: 8 },
          { x: 352, y: 108, w: 192, h: 22, label: "什么会改变判断", fs: 8 },
          { x: 352, y: 134, w: 192, h: 22, label: "新对话 · 历史 · 续问", fs: 8 },
          { x: 352, y: 162, w: 192, h: 38, label: "问 AI：近期主要风险？ ↵", fs: 8 },
        ]}
      />
    </>
  );
}

function StrategyLab() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 8, w: 200, h: 204, label: "规则实验室", hi: true, fs: 10 },
          { x: 16, y: 34, w: 184, h: 20, label: "入场  均线交叉 / 突破新高", fs: 8 },
          { x: 16, y: 56, w: 184, h: 20, label: "出场  止损% / 止盈% / 价位", fs: 8 },
          { x: 16, y: 78, w: 184, h: 20, label: "仓位  固定额 / 风险% / 股数", fs: 8 },
          { x: 16, y: 104, w: 184, h: 22, label: "对比 · 参数 · 多标的", fs: 8 },
          { x: 16, y: 130, w: 184, h: 20, label: "单参数 2–5 档 · 跑参数", fs: 8 },
          { x: 16, y: 162, w: 184, h: 22, label: "运行回放", fill: soft, stroke: brand, fs: 9 },
          { x: 16, y: 188, w: 184, h: 18, label: "绑定规则 → 去交易", fs: 8 },
        ]}
      />
      <Boxes items={[{ x: 216, y: 8, w: 336, h: 104, label: "权益曲线 · 最大回撤", fs: 9 }]} />
      <polyline points="228,96 270,78 312,86 354,52 396,64 438,34 480,44 540,22" fill="none" stroke={brand} strokeWidth={1.8} />
      <Boxes
        items={[
          { x: 216, y: 118, w: 160, h: 22, label: "收益 / 买入持有", fs: 8 },
          { x: 380, y: 118, w: 172, h: 22, label: "胜率 / 夏普 / 卡玛", fs: 8 },
        ]}
      />
      <Boxes items={[{ x: 216, y: 146, w: 336, h: 66, label: "成交明细 · 交易次数", fs: 9 }]} />
    </>
  );
}

function OptionChain() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 6, w: 544, h: 24, label: "到期日  12/19 (6天) · 12/26 (13天) · 01/02 (20天) ›", hi: true, fs: 9 },
          { x: 8, y: 34, w: 150, h: 20, label: "全部 / 看涨 / 看跌", fs: 8 },
          { x: 162, y: 34, w: 140, h: 20, label: "全部 / 价内 / 价外", fs: 8 },
          { x: 306, y: 34, w: 120, h: 20, label: "⚙ 列表设置", fill: soft, stroke: brand, fs: 8 },
          { x: 430, y: 34, w: 122, h: 20, label: "全屏 · 期权工具", fs: 8 },
          { x: 8, y: 60, w: 244, h: 22, label: "CALL  买入 卖出 最新 IV Δ Γ Θ", fs: 8 },
          { x: 256, y: 60, w: 48, h: 22, label: "行权价", fill: soft, stroke: brand, fs: 8 },
          { x: 308, y: 60, w: 244, h: 22, label: "PUT  最新 IV Δ Γ Θ  买入 卖出", fs: 8 },
        ]}
      />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <line x1={8} y1={84 + i * 24} x2={552} y2={84 + i * 24} stroke={line} strokeWidth={0.5} />
          <text x={266} y={100 + i * 24} fill={ink} fontSize={9}>{230 + i * 5}</text>
        </g>
      ))}
      <Boxes
        items={[
          { x: 150, y: 100, w: 260, h: 20, label: "点一行 → 期权策略工具抽屉", hi: true, fs: 8 },
        ]}
      />
      <text x={8} y={211} fill={muted} fontSize={8}>
        抽屉：单腿 / 股票担保 / 垂直 / 跨式 / 宽跨式 / 日历 / 对角 / 领口 / 蝶式 · 盈亏平衡点 · ±σ 情景
      </text>
    </>
  );
}

function OptionsTool() {
  return (
    <>
      <Boxes
        items={[
          { x: 8, y: 8, w: 544, h: 204, label: "期权策略工具 · AAPL · 12/19", hi: true, fs: 10 },
          { x: 16, y: 34, w: 88, h: 20, label: "看涨 ▾", fs: 8 },
          { x: 110, y: 34, w: 76, h: 20, label: "230 ▾", fs: 8 },
          { x: 192, y: 34, w: 176, h: 20, label: "最新价 6.82 · IV 28%", fs: 8 },
          { x: 374, y: 34, w: 168, h: 20, label: "合约行情 ▸", fs: 8 },
          {
            x: 16,
            y: 60,
            w: 528,
            h: 20,
            label: "盈亏工具： 单腿  股票担保  垂直  跨式  宽跨式  日历  对角  领口  蝶式",
            fill: soft,
            stroke: brand,
            fs: 7.5,
          },
          { x: 16, y: 86, w: 300, h: 118, label: "到期盈亏图", fs: 9 },
          { x: 324, y: 86, w: 220, h: 52, label: "风险摘要 · 最大亏损 / 打和点", fs: 8 },
          { x: 324, y: 144, w: 106, h: 60, label: "±σ 情景表", fs: 8 },
          { x: 436, y: 144, w: 108, h: 60, label: "期权计算器", fs: 8 },
        ]}
      />
      <line x1={28} y1={188} x2={304} y2={188} stroke={ink} strokeWidth={0.6} />
      <line x1={28} y1={108} x2={28} y2={188} stroke={ink} strokeWidth={0.6} />
      <polyline points="28,182 150,182 220,142 304,116" fill="none" stroke={brand} strokeWidth={1.6} />
      <line x1={124} y1={108} x2={124} y2={188} stroke={line} strokeWidth={0.8} strokeDasharray="3 3" />
      <line x1={208} y1={108} x2={208} y2={188} stroke={brand} strokeWidth={0.8} strokeDasharray="3 3" />
      <text x={28} y={202} fill={muted} fontSize={7.5}>到期标的价 →    虚线：现价 / 打和点</text>
    </>
  );
}

const FIGURES: Record<TutorialFigureId, ComponentType> = {
  "quote-bar": QuoteBar,
  "chart-period": ChartPeriod,
  "drawing-toolbar": DrawingToolbar,
  "drawing-edit": DrawingEdit,
  "indicator-library": IndicatorLibrary,
  "custom-indicator": CustomIndicator,
  "ai-panel": AiPanel,
  "strategy-lab": StrategyLab,
  "option-chain": OptionChain,
  "options-tool": OptionsTool,
};

export function SymbolTutorialFigure({
  id,
  caption,
}: {
  id: TutorialFigureId;
  caption: string;
}) {
  const Body = FIGURES[id];
  return (
    <Frame caption={caption}>
      <Body />
    </Frame>
  );
}
