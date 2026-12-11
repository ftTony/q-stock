"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { IndustryHeatmapSkeleton } from "@/components/market/industry-heatmap-skeleton";
import { IndustryHeatmapTooltip } from "@/components/market/industry-heatmap-tooltip";
import { Skel } from "@/components/ui/panel-skeleton";
import type { IndustryHeatCell } from "@/lib/market/providers/longbridge-industry";
import { squarify, type TreemapRect } from "@/lib/market/treemap";
import type { AssetType } from "@/lib/types";

function tileTone(pct: number): "up" | "down" | "flat" {
  if (pct > 0.02) return "up";
  if (pct < -0.02) return "down";
  return "flat";
}

function tileColor(tone: "up" | "down" | "flat"): string {
  if (tone === "up") return "var(--up)";
  if (tone === "down") return "var(--down)";
  // Flat tiles need visible contrast on light parchment (not near-white).
  return "color-mix(in srgb, var(--muted) 22%, var(--surface-2))";
}

function useContainerSize(remeasureKey?: string | number | boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const apply = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w <= 0 || h <= 0) return;
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    apply();
    const raf = requestAnimationFrame(apply);

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", apply);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("resize", apply);
      };
    }

    // Prefer clientWidth/Height (content box) so tile layout matches the
    // visible area — borderBoxSize can be wider and spill horizontally.
    const ro = new ResizeObserver(() => apply());
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [remeasureKey]);
  return { ref, ...size };
}

export function IndustryHeatmap({
  assetType,
}: {
  assetType: Exclude<AssetType, "crypto">;
}) {
  const t = useTranslations("market");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [items, setItems] = useState<IndustryHeatCell[]>([]);
  const [loading, setLoading] = useState(true);
  const [degraded, setDegraded] = useState(false);
  const [hover, setHover] = useState<{
    cell: IndustryHeatCell;
    x: number;
    y: number;
  } | null>(null);
  /** Plate id → member stocks while / after on-demand enrich. */
  const [stockCache, setStockCache] = useState<
    Record<string, IndustryHeatCell["stocks"] | "loading">
  >({});
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enrichGen = useRef(0);
  const { ref, w, h } = useContainerSize(
    `${assetType}:${loading}:${items.length}`,
  );

  function resolveCell(cell: IndustryHeatCell): {
    cell: IndustryHeatCell;
    stocksLoading: boolean;
  } {
    if (cell.stocks.length > 0) {
      return { cell, stocksLoading: false };
    }
    const cached = stockCache[cell.id];
    if (Array.isArray(cached)) {
      return { cell: { ...cell, stocks: cached }, stocksLoading: false };
    }
    // "loading" or not yet requested → show skeleton until enrich finishes
    return { cell, stocksLoading: true };
  }

  function ensureStocks(cell: IndustryHeatCell) {
    if (cell.stocks.length > 0) return;
    const cached = stockCache[cell.id];
    if (cached === "loading" || Array.isArray(cached)) return;

    setStockCache((prev) => ({ ...prev, [cell.id]: "loading" }));
    const gen = ++enrichGen.current;
    void (async () => {
      try {
        const res = await fetch(
          `/api/industry-ranks?assetType=${assetType}&limit=40`,
        );
        const data = (await res.json()) as {
          industries?: IndustryHeatCell[];
        };
        if (gen !== enrichGen.current) return;
        const hit = (data.industries ?? []).find((c) => c.id === cell.id);
        setStockCache((prev) => ({
          ...prev,
          [cell.id]: hit?.stocks ?? [],
        }));
      } catch {
        if (gen !== enrichGen.current) return;
        setStockCache((prev) => ({ ...prev, [cell.id]: [] }));
      }
    })();
  }

  function clearHideTimer() {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }

  function scheduleHide() {
    clearHideTimer();
    hideTimer.current = setTimeout(() => setHover(null), 120);
  }

  useEffect(() => () => clearHideTimer(), []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setHover(null);
    setStockCache({});
    enrichGen.current += 1;
    (async () => {
      try {
        const res = await fetch(
          `/api/industry-ranks?assetType=${assetType}&limit=40`,
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          industries?: IndustryHeatCell[];
          degraded?: boolean;
        };
        if (cancelled) return;
        setItems(data.industries ?? []);
        setDegraded(Boolean(data.degraded) || !(data.industries ?? []).length);
      } catch {
        if (!cancelled) {
          setItems([]);
          setDegraded(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [assetType]);

  const overall = useMemo(() => {
    const totalW = items.reduce((a, c) => a + Math.max(0, c.weight), 0);
    if (!items.length || totalW <= 0) return 0;
    return items.reduce(
      (a, c) => a + c.percentChange * (Math.max(0, c.weight) / totalW),
      0,
    );
  }, [items]);

  const rects: TreemapRect[] = useMemo(() => {
    if (!w || !h || !items.length) return [];
    const seen = new Set<string>();
    const nodes = [];
    for (const c of items) {
      if (!c.id || seen.has(c.id)) continue;
      seen.add(c.id);
      nodes.push({ id: c.id, weight: c.weight, data: c });
    }
    return squarify(nodes, w, h, 2);
  }, [items, w, h]);

  const overallUp = overall >= 0;

  return (
    <section className="flex min-h-0 min-w-0 w-full flex-1 flex-col">
      <div className="qt-panel mx-3 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:mx-0">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              {t("industryAllSectors")}
            </h2>
            {!loading && items.length > 0 && (
              <span
                className={`text-sm font-semibold tabular-nums ${
                  overallUp ? "text-[var(--up)]" : "text-[var(--down)]"
                }`}
              >
                {overallUp ? "+" : ""}
                {overall.toFixed(2)}%
              </span>
            )}
          </div>
          <span className="text-xs text-[var(--muted)]">
            {loading ? (
              <Skel className="inline-block h-3 w-14 align-middle" />
            ) : degraded ? (
              t("unavailable")
            ) : (
              t("industryHeatmap")
            )}
          </span>
        </div>

        <div
          ref={ref}
          className="relative min-h-[max(280px,calc(100dvh-13.5rem))] w-full min-w-0 flex-1 overflow-hidden bg-[var(--panel)] sm:min-h-[max(320px,calc(100dvh-14.5rem))] lg:min-h-[max(360px,calc(100dvh-15rem))]"
          onMouseLeave={scheduleHide}
        >
          {loading && <IndustryHeatmapSkeleton label={tCommon("loading")} />}
          {!loading && items.length === 0 && (
            <div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">
              {t("unavailable")}
            </div>
          )}
          {!loading &&
            rects.map((r) => {
              const cell = r.data as IndustryHeatCell;
              const tone = tileTone(cell.percentChange);
              const up = cell.percentChange >= 0;
              const showLabel = r.w >= 48 && r.h >= 32;
              const showPct = r.w >= 36 && r.h >= 26;
              const textClass =
                tone === "flat"
                  ? "text-[var(--foreground)]"
                  : "text-white";
              return (
                <div
                  key={r.id}
                  className={`absolute flex cursor-default flex-col items-center justify-center overflow-hidden px-1 text-center ${textClass}`}
                  style={{
                    left: r.x,
                    top: r.y,
                    width: r.w,
                    height: r.h,
                    backgroundColor: tileColor(tone),
                  }}
                  onMouseEnter={(e) => {
                    clearHideTimer();
                    ensureStocks(cell);
                    setHover({ cell, x: e.clientX, y: e.clientY });
                  }}
                  onMouseMove={(e) => {
                    clearHideTimer();
                    setHover({ cell, x: e.clientX, y: e.clientY });
                  }}
                >
                  {showLabel && (
                    <div className="w-full truncate text-[11px] font-medium leading-tight sm:text-xs">
                      {cell.name}
                    </div>
                  )}
                  {showPct && (
                    <div
                      className={`mt-0.5 text-[11px] font-semibold tabular-nums sm:text-sm ${
                        tone === "flat"
                          ? up
                            ? "text-[var(--up)]"
                            : "text-[var(--down)]"
                          : ""
                      }`}
                    >
                      {up ? "+" : ""}
                      {cell.percentChange.toFixed(2)}%
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      </div>

      {hover &&
        (() => {
          const resolved = resolveCell(hover.cell);
          return (
            <IndustryHeatmapTooltip
              cell={resolved.cell}
              assetType={assetType}
              x={hover.x}
              y={hover.y}
              locale={locale}
              stocksLoading={resolved.stocksLoading}
              labels={{
                change: t("industryChange"),
                volume: t("industryVolume"),
                loading: tCommon("loading"),
              }}
              onEnter={clearHideTimer}
              onLeave={scheduleHide}
            />
          );
        })()}
    </section>
  );
}
