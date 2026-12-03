"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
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

/** 市场涨跌分布 — plate up/flat/down from industry ranks (bounded). */
export function DeskMarketBreadthWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const ranks = useIndustryRanks(market, { limit: 40 });
  const industries =
    ((ranks.data as RanksPayload | undefined)?.industries ?? []).slice(0, 40);

  const stats = useMemo(() => {
    let up = 0;
    let down = 0;
    let flat = 0;
    for (const row of industries) {
      if (row.percentChange > 0.02) up += 1;
      else if (row.percentChange < -0.02) down += 1;
      else flat += 1;
    }
    const total = Math.max(1, up + down + flat);
    return { up, down, flat, total };
  }, [industries]);

  const onMarket = useCallback(
    (next: Exclude<AssetType, "crypto">) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={market} onChange={onMarket} />
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 px-3 py-3">
        {ranks.isLoading && industries.length === 0 ? (
          <p className="text-center text-[12px] text-[var(--muted)]">
            {t("loading")}
          </p>
        ) : industries.length === 0 ? (
          <p className="text-center text-[12px] text-[var(--muted)]">
            {t("marketEmpty")}
          </p>
        ) : (
          <>
            <div className="flex h-3 w-full overflow-hidden border border-[var(--border)]">
              <div
                className="h-full bg-[var(--up)]"
                style={{ width: `${(stats.up / stats.total) * 100}%` }}
                title={t("breadthUp", { count: stats.up })}
              />
              <div
                className="h-full bg-[color-mix(in_srgb,var(--muted)_35%,transparent)]"
                style={{ width: `${(stats.flat / stats.total) * 100}%` }}
                title={t("breadthFlat", { count: stats.flat })}
              />
              <div
                className="h-full bg-[var(--down)]"
                style={{ width: `${(stats.down / stats.total) * 100}%` }}
                title={t("breadthDown", { count: stats.down })}
              />
            </div>
            <dl className="grid grid-cols-3 gap-2 text-center text-[11px]">
              <div>
                <dt className="text-[var(--muted)]">{t("breadthUpLabel")}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-[var(--up)]">
                  {stats.up}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">{t("breadthFlatLabel")}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-[var(--foreground)]">
                  {stats.flat}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--muted)]">{t("breadthDownLabel")}</dt>
                <dd className="mt-0.5 text-[15px] font-semibold tabular-nums text-[var(--down)]">
                  {stats.down}
                </dd>
              </div>
            </dl>
            <p className="text-center text-[11px] text-[var(--muted)]">
              {t("breadthHint", { total: industries.length })}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
