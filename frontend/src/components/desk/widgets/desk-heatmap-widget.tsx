"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  DeskMarketScope,
  resolveDeskMarket,
} from "@/components/desk/widgets/desk-market-scope";
import { useIndustryRanks } from "@/hooks/query/use-market";
import { squarify } from "@/lib/market/treemap";
import type { IndustryHeatCell } from "@/lib/market/industry";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = { widget: DeskWidget };
type RanksPayload = { industries?: IndustryHeatCell[] };

function tileColor(pct: number): string {
  if (pct > 0.02) return "var(--up)";
  if (pct < -0.02) return "var(--down)";
  return "color-mix(in srgb, var(--muted) 45%, var(--panel))";
}

/** 热力图 — industry treemap filling the widget (no markets-page chrome). */
export function DeskHeatmapWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const ranks = useIndustryRanks(market, { limit: 36 });
  const industries =
    ((ranks.data as RanksPayload | undefined)?.industries ?? []).slice(0, 36);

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
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, [market, industries.length]);

  const rects = useMemo(() => {
    if (!size.w || !size.h || !industries.length) return [];
    const seen = new Set<string>();
    const nodes = [];
    for (const c of industries) {
      if (!c.id || seen.has(c.id)) continue;
      seen.add(c.id);
      nodes.push({ id: c.id, weight: c.weight, data: c });
    }
    return squarify(nodes, size.w, size.h, 1);
  }, [industries, size.h, size.w]);

  const onMarket = useCallback(
    (next: Exclude<AssetType, "crypto">) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={market} onChange={onMarket} />
      <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden bg-[var(--background)]">
        {ranks.isLoading && industries.length === 0 ? (
          <p className="flex h-full items-center justify-center text-[12px] text-[var(--muted)]">
            {t("loading")}
          </p>
        ) : industries.length === 0 ? (
          <p className="flex h-full items-center justify-center text-[12px] text-[var(--muted)]">
            {t("marketEmpty")}
          </p>
        ) : (
          rects.map((r) => {
            const cell = r.data as IndustryHeatCell;
            const up = cell.percentChange >= 0;
            const showLabel = r.w >= 48 && r.h >= 28;
            const showPct = r.w >= 36 && r.h >= 22;
            return (
              <div
                key={r.id}
                className="absolute flex flex-col items-center justify-center overflow-hidden px-0.5 text-center text-white"
                style={{
                  left: r.x,
                  top: r.y,
                  width: r.w,
                  height: r.h,
                  backgroundColor: tileColor(cell.percentChange),
                }}
                title={`${cell.name} ${up ? "+" : ""}${cell.percentChange.toFixed(2)}%`}
              >
                {showLabel ? (
                  <div className="w-full truncate text-[10px] font-medium leading-tight">
                    {cell.name}
                  </div>
                ) : null}
                {showPct ? (
                  <div className="text-[10px] font-semibold tabular-nums">
                    {up ? "+" : ""}
                    {cell.percentChange.toFixed(2)}%
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
