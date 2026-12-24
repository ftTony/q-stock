"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { ChangePct } from "@/components/market/price";
import {
  DeskMarketScope,
  resolveDeskMarket,
} from "@/components/desk/widgets/desk-market-scope";
import { useIndustryRanks } from "@/hooks/query/use-market";
import type { IndustryHeatCell } from "@/lib/market/industry";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = { widget: DeskWidget };
type RanksPayload = { industries?: IndustryHeatCell[] };

const TAKE = 12;

/** 热门板块 — top industries by absolute daily move. */
export function DeskHotSectorsWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const ranks = useIndustryRanks(market, { limit: 40 });
  const industries =
    (ranks.data as RanksPayload | undefined)?.industries ?? [];

  const rows = useMemo(() => {
    return [...industries]
      .sort((a, b) => Math.abs(b.percentChange) - Math.abs(a.percentChange))
      .slice(0, TAKE);
  }, [industries]);

  const maxAbs = Math.max(
    0.01,
    ...rows.map((r) => Math.abs(r.percentChange)),
  );

  const onMarket = useCallback(
    (next: Exclude<AssetType, "crypto">) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={market} onChange={onMarket} />
      <ul className="qt-scroll min-h-0 flex-1 overflow-auto px-2 py-1.5">
        {ranks.isLoading && rows.length === 0 ? (
          <li className="px-1 py-6 text-center text-[12px] text-[var(--muted)]">
            {t("loading")}
          </li>
        ) : rows.length === 0 ? (
          <li className="px-1 py-6 text-center text-[12px] text-[var(--muted)]">
            {t("marketEmpty")}
          </li>
        ) : (
          rows.map((row) => {
            const up = row.percentChange >= 0;
            const width = `${Math.min(100, (Math.abs(row.percentChange) / maxAbs) * 100)}%`;
            return (
              <li key={row.id} className="px-1 py-1.5 hover:bg-black/[0.02]">
                <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="min-w-0 truncate font-medium text-[var(--foreground)]">
                    {row.name}
                  </span>
                  <ChangePct value={row.percentChange} />
                </div>
                <div className="h-1.5 w-full bg-[color-mix(in_srgb,var(--border)_70%,transparent)]">
                  <div
                    className="h-full"
                    style={{
                      width,
                      background: up ? "var(--up)" : "var(--down)",
                    }}
                  />
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
