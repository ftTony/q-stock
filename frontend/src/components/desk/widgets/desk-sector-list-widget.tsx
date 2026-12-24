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

const TAKE = 40;

/** 板块列表 — industry roster sorted by daily change. */
export function DeskSectorListWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const ranks = useIndustryRanks(market, { limit: TAKE });
  const industries =
    (ranks.data as RanksPayload | undefined)?.industries ?? [];

  const rows = useMemo(
    () =>
      [...industries]
        .sort((a, b) => b.percentChange - a.percentChange)
        .slice(0, TAKE),
    [industries],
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
      <div className="qt-scroll min-h-0 flex-1 overflow-auto">
        <table className="w-full text-[12px]">
          <thead className="sticky top-0 bg-[var(--panel)]">
            <tr className="border-b border-[var(--border)] text-left text-[10px] text-[var(--muted)]">
              <th className="px-3 py-1.5 font-medium">{t("sectorName")}</th>
              <th className="px-3 py-1.5 text-right font-medium">
                {t("sectorChange")}
              </th>
            </tr>
          </thead>
          <tbody>
            {ranks.isLoading && rows.length === 0
              ? Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-[var(--border)]/60">
                    <td className="px-3 py-2">
                      <span className="block h-3 w-20 animate-pulse bg-[var(--surface-2)]" />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span className="ml-auto block h-3 w-10 animate-pulse bg-[var(--surface-2)]" />
                    </td>
                  </tr>
                ))
              : null}
            {!ranks.isLoading && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={2}
                  className="px-3 py-6 text-center text-[12px] text-[var(--muted)]"
                >
                  {t("marketEmpty")}
                </td>
              </tr>
            ) : null}
            {rows.map((row) => (
              <tr
                key={row.id}
                className="border-b border-[var(--border)]/70 last:border-0 hover:bg-black/[0.02]"
              >
                <td className="max-w-[10rem] truncate px-3 py-1.5 font-medium text-[var(--foreground)]">
                  {row.name}
                </td>
                <td className="px-3 py-1.5 text-right tabular-nums">
                  <ChangePct value={row.percentChange} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
