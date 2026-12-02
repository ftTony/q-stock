"use client";

import type { GuideFigureId } from "@/components/guide/workbench-guide-types";

/** Labeled UI wireframes for the workbench handbook (theme tokens). */

const ink = "var(--foreground)";
const muted = "var(--muted)";
const line = "var(--aw-hairline, var(--border))";
const panel = "var(--panel)";
const parch = "var(--aw-parchment, var(--surface-2))";
const brand = "var(--brand)";

type FigProps = { caption: string };

function Frame({
  caption,
  children,
  viewBox = "0 0 560 220",
}: {
  caption: string;
  children: React.ReactNode;
  viewBox?: string;
}) {
  return (
    <figure className="overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--aw-parchment,var(--surface-2))]/40">
      <div className="bg-[var(--panel)] px-2 pt-2 sm:px-3 sm:pt-3">
        <svg
          viewBox={viewBox}
          className="h-auto w-full"
          role="img"
          aria-label={caption}
        >
          {children}
        </svg>
      </div>
      <figcaption className="border-t border-[var(--aw-hairline,var(--border))] px-3 py-2 text-[11px] leading-snug text-[var(--muted)]">
        {caption}
      </figcaption>
    </figure>
  );
}

function LoopFigure({ caption }: FigProps) {
  const steps = [
    { x: 40, label: "行情" },
    { x: 160, label: "分析/个股" },
    { x: 300, label: "模拟" },
    { x: 420, label: "复盘" },
  ];
  return (
    <Frame caption={caption} viewBox="0 0 560 120">
      <rect x="8" y="8" width="544" height="104" fill={panel} stroke={line} />
      {steps.map((s, i) => (
        <g key={s.label}>
          <rect
            x={s.x}
            y="36"
            width="100"
            height="44"
            fill={parch}
            stroke={i === 1 ? brand : line}
            strokeWidth={i === 1 ? 2 : 1}
          />
          <text
            x={s.x + 50}
            y="63"
            textAnchor="middle"
            fill={ink}
            fontSize="13"
            fontFamily="system-ui,sans-serif"
          >
            {s.label}
          </text>
          {i < steps.length - 1 ? (
            <path
              d={`M${s.x + 104} 58 H${steps[i + 1]!.x - 4}`}
              stroke={muted}
              strokeWidth="1.5"
              markerEnd="url(#arrow)"
            />
          ) : null}
        </g>
      ))}
      <defs>
        <marker
          id="arrow"
          markerWidth="6"
          markerHeight="6"
          refX="5"
          refY="3"
          orient="auto"
        >
          <path d="M0,0 L6,3 L0,6 Z" fill={muted} />
        </marker>
      </defs>
    </Frame>
  );
}

function ShellFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 200">
      <rect x="8" y="8" width="544" height="184" fill={panel} stroke={line} />
      <rect x="8" y="8" width="48" height="184" fill={parch} stroke={line} />
      {[28, 56, 84, 112, 140, 168].map((y) => (
        <rect
          key={y}
          x="18"
          y={y}
          width="28"
          height="18"
          rx="1"
          fill={panel}
          stroke={line}
        />
      ))}
      <rect x="56" y="8" width="496" height="28" fill={parch} stroke={line} />
      <text x="72" y="27" fill={muted} fontSize="11" fontFamily="system-ui,sans-serif">
        搜索 · 指数条 · 账户
      </text>
      <rect x="56" y="36" width="496" height="140" fill={panel} />
      <text
        x="304"
        y="110"
        textAnchor="middle"
        fill={muted}
        fontSize="12"
        fontFamily="system-ui,sans-serif"
      >
        主内容区
      </text>
      <rect x="56" y="176" width="496" height="16" fill={parch} stroke={line} />
      <text x="72" y="188" fill={muted} fontSize="10" fontFamily="system-ui,sans-serif">
        状态条（开闭市）
      </text>
    </Frame>
  );
}

function MarketsFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 200">
      <rect x="8" y="8" width="544" height="184" fill={panel} stroke={line} />
      <rect x="20" y="20" width="160" height="48" fill={parch} stroke={line} />
      <rect x="192" y="20" width="160" height="48" fill={parch} stroke={line} />
      <rect x="364" y="20" width="172" height="48" fill={parch} stroke={line} />
      <text x="100" y="48" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        指数卡
      </text>
      <text x="272" y="48" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        榜单
      </text>
      <text x="450" y="48" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        热门
      </text>
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x="20"
          y={88 + i * 24}
          width="516"
          height="20"
          fill={i % 2 ? parch : panel}
          stroke={line}
        />
      ))}
      <text x="36" y="102" fill={muted} fontSize="10" fontFamily="system-ui,sans-serif">
        点击行 → 进入个股工作台
      </text>
    </Frame>
  );
}

function SymbolLayoutFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 240">
      <rect x="8" y="8" width="544" height="224" fill={panel} stroke={line} />
      {/* watchlist */}
      <rect x="8" y="8" width="72" height="224" fill={parch} stroke={line} />
      <text
        x="44"
        y="120"
        textAnchor="middle"
        fill={ink}
        fontSize="11"
        fontFamily="system-ui,sans-serif"
        transform="rotate(-90 44 120)"
      >
        自选 W
      </text>
      {/* quote */}
      <rect x="80" y="8" width="400" height="36" fill={parch} stroke={brand} strokeWidth="1.5" />
      <text x="92" y="30" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        报价条 · 说明 · 提醒 · 加自选
      </text>
      {/* chart */}
      <rect x="80" y="44" width="400" height="120" fill={panel} stroke={line} />
      <path
        d="M100 140 L160 100 L220 115 L280 70 L340 90 L420 55"
        fill="none"
        stroke={brand}
        strokeWidth="2"
      />
      <text x="280" y="110" textAnchor="middle" fill={muted} fontSize="11" fontFamily="system-ui,sans-serif">
        K 线 / 指标 / 画线
      </text>
      {/* below */}
      <rect x="80" y="164" width="400" height="68" fill={parch} stroke={line} />
      <text x="92" y="200" fill={muted} fontSize="11" fontFamily="system-ui,sans-serif">
        图下：概览 · 基本面 · 新闻深度 · 期权…
      </text>
      {/* plan */}
      <rect x="480" y="8" width="40" height="224" fill={parch} stroke={line} />
      <text
        x="500"
        y="110"
        textAnchor="middle"
        fill={ink}
        fontSize="10"
        fontFamily="system-ui,sans-serif"
        transform="rotate(-90 500 110)"
      >
        计划 \\
      </text>
      {/* icon rail */}
      <rect x="520" y="8" width="32" height="224" fill={panel} stroke={line} />
      {[28, 64, 100, 136].map((y) => (
        <rect key={y} x="526" y={y} width="20" height="20" fill={parch} stroke={line} />
      ))}
    </Frame>
  );
}

function QuoteBarFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 100">
      <rect x="8" y="16" width="544" height="68" fill={panel} stroke={brand} strokeWidth="1.5" />
      <text x="24" y="44" fill={ink} fontSize="16" fontFamily="system-ui,sans-serif" fontWeight="600">
        NVDA
      </text>
      <text x="90" y="44" fill={ink} fontSize="14" fontFamily="system-ui,sans-serif">
        128.40
      </text>
      <text x="170" y="44" fill={brand} fontSize="12" fontFamily="system-ui,sans-serif">
        +1.2%
      </text>
      <text x="240" y="44" fill={muted} fontSize="11" fontFamily="system-ui,sans-serif">
        买一/卖一 · 量 · 市值…
      </text>
      <rect x="400" y="30" width="48" height="24" fill={parch} stroke={line} />
      <text x="424" y="46" textAnchor="middle" fill={ink} fontSize="10" fontFamily="system-ui,sans-serif">
        说明
      </text>
      <rect x="456" y="30" width="40" height="24" fill={parch} stroke={line} />
      <text x="476" y="46" textAnchor="middle" fill={ink} fontSize="10" fontFamily="system-ui,sans-serif">
        提醒
      </text>
      <rect x="504" y="30" width="36" height="24" fill={parch} stroke={line} />
      <text x="522" y="46" textAnchor="middle" fill={ink} fontSize="10" fontFamily="system-ui,sans-serif">
        自选
      </text>
    </Frame>
  );
}

function ChartFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 200">
      <rect x="8" y="8" width="544" height="184" fill={panel} stroke={line} />
      <rect x="8" y="8" width="544" height="28" fill={parch} stroke={line} />
      {["日", "周", "月", "指标", "画线", "全屏"].map((t, i) => (
        <g key={t}>
          <rect
            x={20 + i * 70}
            y="12"
            width={58}
            height="20"
            fill={i === 0 ? panel : "transparent"}
            stroke={line}
          />
          <text
            x={49 + i * 70}
            y="26"
            textAnchor="middle"
            fill={ink}
            fontSize="10"
            fontFamily="system-ui,sans-serif"
          >
            {t}
          </text>
        </g>
      ))}
      <path
        d="M40 160 L80 140 L120 150 L160 100 L200 120 L240 90 L280 110 L320 70 L360 95 L400 60 L440 80 L500 50"
        fill="none"
        stroke={brand}
        strokeWidth="2"
      />
      <line x1="40" y1="50" x2="500" y2="50" stroke={muted} strokeDasharray="4 3" />
      <text x="508" y="54" fill={muted} fontSize="9" fontFamily="system-ui,sans-serif">
        画线
      </text>
    </Frame>
  );
}

function WatchlistFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 280 220">
      <rect x="8" y="8" width="120" height="204" fill={parch} stroke={brand} strokeWidth="1.5" />
      <text x="68" y="28" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        自选 (W)
      </text>
      {["NVDA", "AAPL", "00700", "600519"].map((s, i) => (
        <g key={s}>
          <rect
            x="16"
            y={44 + i * 36}
            width="104"
            height="28"
            fill={i === 0 ? panel : "transparent"}
            stroke={line}
          />
          <text x="28" y={62 + i * 36} fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
            {s}
          </text>
        </g>
      ))}
      <rect x="140" y="60" width="120" height="100" fill={panel} stroke={line} />
      <text x="200" y="115" textAnchor="middle" fill={muted} fontSize="11" fontFamily="system-ui,sans-serif">
        点行切换标的
      </text>
    </Frame>
  );
}

function SideRailFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 200">
      <rect x="8" y="8" width="400" height="184" fill={panel} stroke={line} />
      <text x="208" y="100" textAnchor="middle" fill={muted} fontSize="12" fontFamily="system-ui,sans-serif">
        图表主区
      </text>
      <rect x="408" y="8" width="100" height="184" fill={parch} stroke={brand} strokeWidth="1.5" />
      <text x="458" y="36" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        计划栏
      </text>
      <text x="458" y="56" textAnchor="middle" fill={muted} fontSize="9" fontFamily="system-ui,sans-serif">
        显隐 \\
      </text>
      {["入场", "止损", "目标", "备注"].map((t, i) => (
        <rect
          key={t}
          x="420"
          y={72 + i * 28}
          width="76"
          height="22"
          fill={panel}
          stroke={line}
        />
      ))}
      <rect x="508" y="8" width="44" height="184" fill={panel} stroke={line} />
      {["交易", "新闻", "评论", "AI"].map((t, i) => (
        <g key={t}>
          <rect x="516" y={28 + i * 36} width="28" height="28" fill={parch} stroke={line} />
          <text
            x="530"
            y={46 + i * 36}
            textAnchor="middle"
            fill={ink}
            fontSize="8"
            fontFamily="system-ui,sans-serif"
          >
            {t}
          </text>
        </g>
      ))}
    </Frame>
  );
}

function PortfolioFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 160">
      <rect x="8" y="8" width="544" height="144" fill={panel} stroke={line} />
      {[
        { x: 24, label: "自选" },
        { x: 156, label: "提醒" },
        { x: 288, label: "模拟持仓" },
        { x: 420, label: "去复盘" },
      ].map((c) => (
        <g key={c.label}>
          <rect x={c.x} y="40" width="116" height="80" fill={parch} stroke={line} />
          <text
            x={c.x + 58}
            y="84"
            textAnchor="middle"
            fill={ink}
            fontSize="12"
            fontFamily="system-ui,sans-serif"
          >
            {c.label}
          </text>
        </g>
      ))}
    </Frame>
  );
}

function ReviewFigure({ caption }: FigProps) {
  return (
    <Frame caption={caption} viewBox="0 0 560 180">
      <rect x="8" y="8" width="544" height="164" fill={panel} stroke={line} />
      <rect x="20" y="20" width="200" height="140" fill={parch} stroke={line} />
      <text x="120" y="48" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        成交事实
      </text>
      <text x="120" y="72" textAnchor="middle" fill={muted} fontSize="10" fontFamily="system-ui,sans-serif">
        时间 · 方向 · 价格
      </text>
      <rect x="240" y="20" width="296" height="64" fill={parch} stroke={line} />
      <text x="388" y="56" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        对照计划
      </text>
      <rect x="240" y="96" width="296" height="64" fill={parch} stroke={brand} strokeWidth="1.5" />
      <text x="388" y="132" textAnchor="middle" fill={ink} fontSize="11" fontFamily="system-ui,sans-serif">
        再写心得（先事实后总结）
      </text>
    </Frame>
  );
}

const FIGURES: Record<
  GuideFigureId,
  (p: FigProps) => React.ReactElement
> = {
  loop: LoopFigure,
  shell: ShellFigure,
  markets: MarketsFigure,
  "symbol-layout": SymbolLayoutFigure,
  "quote-bar": QuoteBarFigure,
  chart: ChartFigure,
  watchlist: WatchlistFigure,
  "side-rail": SideRailFigure,
  portfolio: PortfolioFigure,
  review: ReviewFigure,
};

export function WorkbenchGuideFigure({
  id,
  caption,
}: {
  id: GuideFigureId;
  caption: string;
}) {
  const Comp = FIGURES[id];
  return <Comp caption={caption} />;
}
