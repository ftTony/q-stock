"use client";

import { useLocale } from "next-intl";
import { formatNumber } from "@/lib/format-number";
import { fmtMoney } from "@/components/portfolio/format";
import type { PaperPosition } from "@/components/portfolio/types";

type Props = {
  positions: PaperPosition[];
  ariaLabel: string;
};

export function PortfolioPnlBars({ positions, ariaLabel }: Props) {
  const locale = useLocale();
  const rows = positions.map((p) => ({
    id: p.id,
    symbol: p.symbol,
    pnl: p.unrealizedPnl ?? 0,
    pct: p.unrealizedPnlPct,
  }));

  const w = 360;
  const h = 160;
  const padL = 4;
  const padR = 4;
  const padT = 16;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const vals = rows.map((r) => r.pnl);
  const minV = Math.min(0, ...vals);
  const maxV = Math.max(0, ...vals);
  const span = Math.max(maxV - minV, 0.01);
  const yScale = (v: number) => padT + ((maxV - v) / span) * plotH;
  const zeroY = yScale(0);
  const groupW = plotW / Math.max(rows.length, 1);
  const barW = Math.min(
    rows.length === 1 ? 48 : 32,
    Math.max(12, groupW * 0.5),
  );

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="block h-[160px] w-full"
        role="img"
        aria-label={ariaLabel}
        preserveAspectRatio="xMidYMid meet"
      >
        <line
          x1={padL}
          y1={zeroY}
          x2={w - padR}
          y2={zeroY}
          stroke="var(--border)"
          strokeWidth={1}
        />
        {rows.map((r, i) => {
          const cx = padL + groupW * i + groupW / 2;
          const y = yScale(r.pnl);
          const barH = Math.max(2, Math.abs(y - zeroY));
          const fill = r.pnl >= 0 ? "var(--up)" : "var(--down)";
          const tip =
            r.pct != null
              ? `${r.symbol}: ${r.pnl >= 0 ? "+" : ""}$${fmtMoney(
                  r.pnl,
                  locale,
                )} (${formatNumber(r.pct, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                  locale,
                })}%)`
              : `${r.symbol}: ${r.pnl >= 0 ? "+" : ""}$${fmtMoney(
                  r.pnl,
                  locale,
                )}`;
          const labelY =
            r.pnl >= 0
              ? Math.min(y, zeroY) - 4
              : Math.max(y, zeroY) + 11;
          return (
            <g key={r.id}>
              <rect
                x={cx - barW / 2}
                y={Math.min(y, zeroY)}
                width={barW}
                height={barH}
                fill={fill}
                opacity={0.92}
              >
                <title>{tip}</title>
              </rect>
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                className="fill-[var(--muted)]"
                fontSize={10}
              >
                {r.symbol.length > 6 ? `${r.symbol.slice(0, 5)}…` : r.symbol}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
