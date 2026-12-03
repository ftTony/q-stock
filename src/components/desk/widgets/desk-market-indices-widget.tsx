"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { ChangePct, PriceText } from "@/components/market/price";
import {
  DeskMarketScope,
  resolveDeskMarket,
} from "@/components/desk/widgets/desk-market-scope";
import { useMarketIndices } from "@/hooks/query/use-market";
import {
  mergeIndexQuotes,
  seedIndexQuotes,
} from "@/lib/market/index-quotes";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = { widget: DeskWidget };

/** 大盘指数 — three major indices for the selected market. */
export function DeskMarketIndicesWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const tMarket = useTranslations("market");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const query = useMarketIndices(market, { refetchInterval: 30_000 });

  const rows = useMemo(() => {
    const live = query.data?.indices ?? [];
    const seed = seedIndexQuotes(market);
    return mergeIndexQuotes(seed, live as typeof seed).slice(0, 3);
  }, [market, query.data?.indices]);

  const onMarket = useCallback(
    (next: Exclude<AssetType, "crypto">) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={market} onChange={onMarket} />
      <ul className="qt-scroll min-h-0 flex-1 divide-y divide-[var(--border)] overflow-auto">
        {rows.map((row) => {
          const pct = row.percentChange;
          const href = `/symbol/${encodeURIComponent(row.symbol)}?assetType=${market}`;
          return (
            <li key={row.id}>
              <Link
                href={href}
                className="flex items-center gap-2 px-3 py-2.5 no-underline transition hover:bg-black/[0.03]"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12px] font-semibold text-[var(--foreground)]">
                    {row.nameKey ? tMarket(row.nameKey as "indexSpx") : row.symbol}
                  </div>
                  <div className="truncate text-[10px] text-[var(--muted)]">
                    {row.symbol}
                  </div>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  {row.price != null ? (
                    <div className="text-[13px] font-semibold">
                      <PriceText
                        value={row.price}
                        change={pct ?? undefined}
                      />
                    </div>
                  ) : (
                    <div className="text-[12px] text-[var(--muted)]">
                      {t("loading")}
                    </div>
                  )}
                  {pct != null ? (
                    <div className="text-[11px]">
                      <ChangePct value={pct} />
                    </div>
                  ) : null}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
