"use client";

import { Link } from "@/i18n/routing";
import {
  formatCompactAmount,
  formatPrice as formatPriceLocale,
} from "@/lib/format-number";
import type { IndustryHeatCell } from "@/lib/market/providers/longbridge-industry";
import type { AssetType } from "@/lib/types";

function formatVolume(n: number, locale: string): string {
  return formatCompactAmount(n, { locale, empty: "—" });
}

function formatPrice(n: number, locale: string): string {
  if (!Number.isFinite(n)) return "—";
  const digits = n >= 1000 ? 2 : n >= 1 ? 3 : 4;
  return formatPriceLocale(n, digits, { locale });
}

function pctClass(pct: number): string {
  if (pct > 0.005) return "text-[var(--up)]";
  if (pct < -0.005) return "text-[var(--down)]";
  return "text-[var(--fg)]";
}

function formatPct(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  return `${sign}${pct.toFixed(2)}%`;
}

function StocksSkeleton({ label }: { label: string }) {
  return (
    <div className="mt-2.5 border-t border-[var(--border)] pt-2.5">
      <div className="mb-2 text-[11px] text-[var(--muted)]">{label}</div>
      <ul
        className="max-h-56 space-y-1.5"
        aria-busy="true"
        aria-live="polite"
      >
        {Array.from({ length: 5 }).map((_, i) => (
          <li
            key={i}
            className="grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem] items-center gap-x-2"
          >
            <span className="h-3 animate-pulse rounded bg-[var(--surface-2)]" />
            <span className="h-3 animate-pulse rounded bg-[var(--surface-2)]" />
            <span className="h-3 animate-pulse rounded bg-[var(--surface-2)]" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function IndustryHeatmapTooltip({
  cell,
  assetType,
  x,
  y,
  labels,
  locale,
  stocksLoading = false,
  onEnter,
  onLeave,
}: {
  cell: IndustryHeatCell;
  assetType: Exclude<AssetType, "crypto">;
  x: number;
  y: number;
  labels: { change: string; volume: string; loading: string };
  locale: string;
  /** True while member stocks are still being fetched. */
  stocksLoading?: boolean;
  onEnter?: () => void;
  onLeave?: () => void;
}) {
  const width = 280;
  const left = Math.min(
    Math.max(8, x + 14),
    typeof window !== "undefined" ? window.innerWidth - width - 8 : x,
  );
  const top = Math.min(
    Math.max(8, y + 14),
    typeof window !== "undefined" ? window.innerHeight - 320 : y,
  );

  return (
    <div
      className="fixed z-50 w-[280px] rounded-none border border-[var(--border)] bg-[var(--panel)] px-3.5 py-3 shadow-lg"
      style={{ left, top }}
      role="tooltip"
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
    >
      <div className="text-sm font-semibold text-[var(--fg)]">{cell.name}</div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
        <span>
          <span className="text-[var(--muted)]">{labels.change} </span>
          <span
            className={`font-semibold tabular-nums ${pctClass(cell.percentChange)}`}
          >
            {formatPct(cell.percentChange)}
          </span>
        </span>
        {cell.volume != null && cell.volume > 0 && (
          <span>
            <span className="text-[var(--muted)]">{labels.volume} </span>
            <span className="font-medium tabular-nums text-[var(--fg)]">
              {formatVolume(cell.volume, locale)}
            </span>
          </span>
        )}
      </div>

      {stocksLoading ? (
        <StocksSkeleton label={labels.loading} />
      ) : cell.stocks.length > 0 ? (
        <ul className="qt-scroll mt-2.5 max-h-56 space-y-1 overflow-y-auto overscroll-contain border-t border-[var(--border)] pt-2.5 pr-0.5">
          {cell.stocks.map((s) => (
            <li
              key={s.symbol}
              className="grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem] items-baseline gap-x-2 text-xs"
            >
              <Link
                href={`/symbol/${assetType}/${s.symbol}`}
                className="min-w-0 truncate text-[var(--fg)] hover:underline"
              >
                {s.name}
              </Link>
              <span className="text-right tabular-nums text-[var(--fg)]">
                {formatPrice(s.price, locale)}
              </span>
              <span
                className={`text-right font-medium tabular-nums ${pctClass(s.percentChange)}`}
              >
                {formatPct(s.percentChange)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
