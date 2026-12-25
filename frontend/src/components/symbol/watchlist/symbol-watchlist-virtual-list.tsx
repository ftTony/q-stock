"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { ChangeAbs, ChangePct, PriceText } from "@/components/market/price";
import {
  isSymbolNavActive,
  useSymbolNavPending,
} from "@/components/symbol/page/symbol-nav-pending";
import type { WatchlistItem } from "@/hooks/query/use-watchlist";
import {
  regularQuoteDisplay,
  watchlistExtendedQuote,
} from "@/lib/market/extended-hours";
import { displayName, localizedNameFromQuote } from "@/lib/market-names";
import type { AssetType } from "@/lib/types";

/** Fixed row height — keep in sync with `.aw-watchlist-row` min-height. */
export const WATCHLIST_ROW_H = 44;
const OVERSCAN = 8;
/** Below this count, render a plain list (no virtual window). */
const VIRTUAL_THRESHOLD = 40;

type Props = {
  rows: WatchlistItem[];
  currentSymbol: string;
  currentAssetType: AssetType;
  onRowContextMenu?: (
    e: React.MouseEvent,
    row: WatchlistItem,
  ) => void;
};

type RowProps = {
  row: WatchlistItem;
  active: boolean;
  style?: CSSProperties;
  onNavigate: (symbol: string, assetType: AssetType) => void;
  onContextMenu?: (e: React.MouseEvent, row: WatchlistItem) => void;
};

const WatchlistRow = memo(function WatchlistRow({
  row,
  active,
  style,
  onNavigate,
  onContextMenu,
}: RowProps) {
  const t = useTranslations("symbol");
  const locale = useLocale();
  const quote = row.quote;
  const isUs = row.assetType === "stock";
  /** Keep 最新价 as regular/last close; put 盘前/盘后 on the second line. */
  const regular = quote
    ? isUs
      ? regularQuoteDisplay(quote)
      : {
          price: quote.price,
          change: quote.change,
          percentChange: quote.percentChange,
        }
    : null;
  const extended = isUs && quote ? watchlistExtendedQuote(quote) : null;
  const ch = regular?.percentChange ?? null;
  const chAmt = regular?.change ?? null;
  const name = displayName(
    row.symbol,
    row.assetType,
    localizedNameFromQuote(quote, locale),
    locale,
  );
  const extLabel =
    extended?.session === "pre"
      ? t("quoteSessionPre")
      : extended?.session === "post"
        ? t("quoteSessionPost")
        : extended
          ? t("quoteSessionOvernight")
          : null;

  return (
    <Link
      href={`/symbol/${row.assetType}/${encodeURIComponent(row.symbol)}`}
      data-active={active || undefined}
      onClick={() => onNavigate(row.symbol, row.assetType)}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu?.(e, row);
      }}
      className="aw-watchlist-row grid h-full items-center transition-colors hover:bg-[var(--aw-parchment,var(--surface-2))]"
      style={{
        ...style,
        ...(active
          ? {
              background:
                "color-mix(in srgb, var(--aw-primary) 8%, transparent)",
            }
          : null),
      }}
    >
      <div className="min-w-0">
        <div className="h-[14px] truncate text-[12px] font-semibold leading-[14px] text-[var(--foreground)]">
          {name}
        </div>
        <div className="mt-px h-[12px] truncate text-[10px] leading-[12px] text-[var(--muted)]">
          {row.symbol}
        </div>
      </div>
      <div className="min-w-0 text-right tabular-nums">
        <div className="h-[14px] truncate text-[12px] font-medium leading-[14px]">
          {regular ? (
            <PriceText value={regular.price} change={ch ?? undefined} />
          ) : (
            <span className="text-[var(--muted)]">—</span>
          )}
        </div>
        {/* US: always reserve 盘前/盘后 row so late extended quotes don't reflow. */}
        {isUs ? (
          <div className="mt-px h-[12px] truncate text-[10px] font-medium leading-[12px]">
            {extended ? (
              <PriceText
                value={extended.quote.price}
                change={extended.quote.percentChange}
              />
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="min-w-0 text-right tabular-nums">
        <div className="h-[14px] truncate text-[12px] leading-[14px]">
          {ch != null ? (
            <ChangePct value={ch} />
          ) : (
            <span className="text-[var(--muted)]">—</span>
          )}
        </div>
        {/* Session chip sits with extended 涨跌幅 (ref: 24h next to chg%). */}
        {isUs ? (
          <div className="mt-px flex h-[12px] items-center justify-end gap-0.5">
            {extended ? (
              <span className="shrink-0 text-[10px] leading-[12px] tabular-nums">
                <ChangePct value={extended.quote.percentChange} />
              </span>
            ) : null}
            {extLabel ? (
              <span className="inline-flex h-3.5 shrink-0 items-center rounded border border-[var(--border)] px-0.5 text-[9px] font-medium leading-none text-[var(--muted)]">
                {extLabel}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="aw-watchlist-chg-amt min-w-0 text-right tabular-nums">
        <div className="h-[14px] truncate text-[12px] leading-[14px]">
          {chAmt != null && Number.isFinite(chAmt) ? (
            <ChangeAbs value={chAmt} />
          ) : (
            <span className="text-[var(--muted)]">—</span>
          )}
        </div>
        {isUs ? (
          <div className="mt-px h-[12px] truncate text-[10px] font-medium leading-[12px]">
            {extended && Number.isFinite(extended.quote.change) ? (
              <ChangeAbs value={extended.quote.change} />
            ) : null}
          </div>
        ) : null}
      </div>
    </Link>
  );
});

/** Virtualized (or plain) watchlist body for large lists. */
export function SymbolWatchlistVirtualList({
  rows,
  currentSymbol,
  currentAssetType,
  onRowContextMenu,
}: Props) {
  const { pending, setPending } = useSymbolNavPending();
  const parentRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(0);

  const onNavigate = useCallback(
    (symbol: string, assetType: AssetType) => {
      if (symbol === currentSymbol && assetType === currentAssetType) return;
      setPending({ symbol, assetType });
    },
    [currentSymbol, currentAssetType, setPending],
  );

  const useVirtual = rows.length >= VIRTUAL_THRESHOLD;

  useEffect(() => {
    if (!useVirtual) return;
    const el = parentRef.current;
    if (!el) return;
    const measure = () => setViewportH(el.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [useVirtual]);

  const activeIndex = useMemo(() => {
    return rows.findIndex((row) =>
      isSymbolNavActive(
        row.symbol,
        row.assetType,
        currentSymbol,
        currentAssetType,
        pending,
      ),
    );
  }, [rows, currentSymbol, currentAssetType, pending]);

  useEffect(() => {
    if (!useVirtual || activeIndex < 0) return;
    const el = parentRef.current;
    if (!el) return;
    const top = activeIndex * WATCHLIST_ROW_H;
    const bottom = top + WATCHLIST_ROW_H;
    if (top < el.scrollTop) {
      el.scrollTop = top;
    } else if (bottom > el.scrollTop + el.clientHeight) {
      el.scrollTop = bottom - el.clientHeight;
    }
  }, [useVirtual, activeIndex, currentSymbol, currentAssetType]);

  const { start, end } = useMemo(() => {
    if (!useVirtual || viewportH <= 0) {
      return { start: 0, end: rows.length };
    }
    const first = Math.max(
      0,
      Math.floor(scrollTop / WATCHLIST_ROW_H) - OVERSCAN,
    );
    const visible = Math.ceil(viewportH / WATCHLIST_ROW_H) + OVERSCAN * 2;
    return {
      start: first,
      end: Math.min(rows.length, first + visible),
    };
  }, [useVirtual, viewportH, scrollTop, rows.length]);

  if (!useVirtual) {
    return (
      <div className="qt-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        <ul>
          {rows.map((row) => {
            const active = isSymbolNavActive(
              row.symbol,
              row.assetType,
              currentSymbol,
              currentAssetType,
              pending,
            );
            return (
              <li key={row.id} className="h-[44px]">
                <WatchlistRow
                  row={row}
                  active={active}
                  onNavigate={onNavigate}
                  onContextMenu={onRowContextMenu}
                />
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div
      ref={parentRef}
      className="qt-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      <ul
        className="relative m-0 list-none p-0"
        style={{ height: rows.length * WATCHLIST_ROW_H }}
      >
        {rows.slice(start, end).map((row, i) => {
          const index = start + i;
          const active = isSymbolNavActive(
            row.symbol,
            row.assetType,
            currentSymbol,
            currentAssetType,
            pending,
          );
          return (
            <li
              key={row.id}
              className="absolute right-0 left-0"
              style={{
                top: index * WATCHLIST_ROW_H,
                height: WATCHLIST_ROW_H,
              }}
            >
              <WatchlistRow
                row={row}
                active={active}
                onNavigate={onNavigate}
                onContextMenu={onRowContextMenu}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
