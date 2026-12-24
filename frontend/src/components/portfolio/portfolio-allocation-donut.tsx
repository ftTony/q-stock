"use client";

import { useLocale } from "next-intl";
import { formatNumber } from "@/lib/format-number";
import { fmtMoney } from "@/components/portfolio/format";
import type { PaperPosition } from "@/components/portfolio/types";

const SIZE = 140;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R_OUT = 52;
const R_IN = 30;
const GAP = 0.04;

/** Limited palette — mixes brand / muted for N symbols without new theme tokens. */
const SLICE_COLORS = [
  "color-mix(in srgb, var(--brand) 88%, #000)",
  "color-mix(in srgb, var(--brand) 62%, white)",
  "color-mix(in srgb, var(--muted) 55%, var(--brand))",
  "color-mix(in srgb, var(--foreground) 42%, var(--brand))",
  "color-mix(in srgb, var(--brand) 40%, var(--muted))",
  "color-mix(in srgb, var(--muted) 70%, #000)",
  "color-mix(in srgb, var(--up) 55%, var(--brand))",
  "color-mix(in srgb, var(--down) 45%, var(--brand))",
];

type Slice = {
  id: string;
  symbol: string;
  value: number;
  pct: number;
  color: string;
  start: number;
  end: number;
};

function positionValue(p: PaperPosition): number {
  if (p.marketValue != null && Number.isFinite(p.marketValue)) {
    return Math.max(0, p.marketValue);
  }
  return Math.max(0, p.qty * p.avgCost);
}

function polar(cx: number, cy: number, r: number, angle: number) {
  return {
    x: cx + r * Math.cos(angle),
    y: cy + r * Math.sin(angle),
  };
}

function donutPath(
  cx: number,
  cy: number,
  rOut: number,
  rIn: number,
  start: number,
  end: number,
): string {
  const sweep = end - start;
  // Full ring: two semicircle arcs (SVG cannot arc a full 2π in one command).
  if (sweep >= Math.PI * 2 - 1e-6) {
    const mid = start + Math.PI;
    const a0 = polar(cx, cy, rOut, start);
    const a1 = polar(cx, cy, rOut, mid);
    const a2 = polar(cx, cy, rOut, start + Math.PI * 2);
    const b0 = polar(cx, cy, rIn, start + Math.PI * 2);
    const b1 = polar(cx, cy, rIn, mid);
    const b2 = polar(cx, cy, rIn, start);
    return [
      `M ${a0.x} ${a0.y}`,
      `A ${rOut} ${rOut} 0 1 1 ${a1.x} ${a1.y}`,
      `A ${rOut} ${rOut} 0 1 1 ${a2.x} ${a2.y}`,
      `L ${b0.x} ${b0.y}`,
      `A ${rIn} ${rIn} 0 1 0 ${b1.x} ${b1.y}`,
      `A ${rIn} ${rIn} 0 1 0 ${b2.x} ${b2.y}`,
      "Z",
    ].join(" ");
  }
  const large = sweep > Math.PI ? 1 : 0;
  const p0 = polar(cx, cy, rOut, start);
  const p1 = polar(cx, cy, rOut, end);
  const p2 = polar(cx, cy, rIn, end);
  const p3 = polar(cx, cy, rIn, start);
  return [
    `M ${p0.x} ${p0.y}`,
    `A ${rOut} ${rOut} 0 ${large} 1 ${p1.x} ${p1.y}`,
    `L ${p2.x} ${p2.y}`,
    `A ${rIn} ${rIn} 0 ${large} 0 ${p3.x} ${p3.y}`,
    "Z",
  ].join(" ");
}

function buildSlices(positions: PaperPosition[]): Slice[] {
  const items = positions
    .map((p) => ({
      id: p.id,
      symbol: p.symbol,
      value: positionValue(p),
    }))
    .filter((x) => x.value > 0);
  const total = items.reduce((s, x) => s + x.value, 0);
  if (!(total > 0)) return [];

  // Single name: full ring, no gap wedge.
  if (items.length === 1) {
    const item = items[0]!;
    return [
      {
        ...item,
        pct: 100,
        color: SLICE_COLORS[0]!,
        start: -Math.PI / 2,
        end: -Math.PI / 2 + Math.PI * 2,
      },
    ];
  }

  const usable = Math.PI * 2 - GAP * items.length;
  let angle = -Math.PI / 2;
  return items.map((item, i) => {
    const sweep = (item.value / total) * usable;
    const start = angle + GAP / 2;
    const end = start + sweep;
    angle = end + GAP / 2;
    return {
      ...item,
      pct: (item.value / total) * 100,
      color: SLICE_COLORS[i % SLICE_COLORS.length]!,
      start,
      end,
    };
  });
}

type Props = {
  positions: PaperPosition[];
  ariaLabel: string;
};

export function PortfolioAllocationDonut({ positions, ariaLabel }: Props) {
  const locale = useLocale();
  const slices = buildSlices(positions);
  if (!slices.length) return null;

  return (
    <div className="mx-auto flex h-[160px] w-full max-w-[320px] items-center justify-center gap-4">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        width={SIZE}
        height={SIZE}
        className="shrink-0"
        role="img"
        aria-label={ariaLabel}
      >
        {slices.map((s) => (
          <path
            key={s.id}
            d={donutPath(CX, CY, R_OUT, R_IN, s.start, s.end)}
            fill={s.color}
            stroke="var(--panel, var(--background))"
            strokeWidth={1.5}
          >
            <title>
              {`${s.symbol}: $${fmtMoney(s.value, locale)} (${formatNumber(
                s.pct,
                { minimumFractionDigits: 1, maximumFractionDigits: 1, locale },
              )}%)`}
            </title>
          </path>
        ))}
        {slices.length === 1 ? (
          <text
            x={CX}
            y={CY}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-[var(--foreground)]"
            fontSize={13}
            fontWeight={600}
          >
            {formatNumber(100, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
              locale,
            })}
            %
          </text>
        ) : null}
      </svg>
      <ul className="flex min-w-0 max-w-[140px] flex-col justify-center gap-1.5 text-[12px] leading-tight">
        {slices.map((s) => (
          <li
            key={s.id}
            className="flex min-w-0 items-center justify-between gap-2"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 shrink-0"
                style={{ background: s.color }}
              />
              <span className="truncate font-medium text-[var(--foreground)]">
                {s.symbol}
              </span>
            </span>
            <span className="shrink-0 tabular-nums text-[var(--muted)]">
              {formatNumber(s.pct, {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
                locale,
              })}
              %
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
