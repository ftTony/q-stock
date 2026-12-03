"use client";

import { useCallback, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { ChangePct, PriceText } from "@/components/market/price";
import {
  DeskMarketScope,
  resolveDeskMarket,
} from "@/components/desk/widgets/desk-market-scope";
import {
  useMarketBoards,
  type RankQuote,
} from "@/hooks/query/use-market";
import { displayName } from "@/lib/market-names";
import type { DeskWidget } from "@/lib/desk/types";
import type { AssetType } from "@/lib/types";
import { useDeskWorkspaceStore } from "@/stores/desk-workspace-store";

type Props = { widget: DeskWidget };

type PresetId = "gainers" | "losers" | "up3" | "down3" | "active";

const TAKE = 24;

function dedupeQuotes(rows: RankQuote[]): RankQuote[] {
  const seen = new Set<string>();
  const out: RankQuote[] = [];
  for (const row of rows) {
    const key = row.symbol?.toUpperCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

/** 选股器 — filter local rank boards (learning filter, not a recommendation engine). */
export function DeskScreenerWidget({ widget }: Props) {
  const t = useTranslations("desk");
  const updateWidget = useDeskWorkspaceStore((s) => s.updateWidget);
  const market = resolveDeskMarket(widget.assetType);
  const [preset, setPreset] = useState<PresetId>("up3");
  const boards = useMarketBoards(market, { refetchInterval: 60_000 });

  const pool = useMemo(() => {
    const b = boards.data?.boards;
    if (!b) return [] as RankQuote[];
    return dedupeQuotes([
      ...(b.gainers ?? []),
      ...(b.losers ?? []),
      ...(b.hot ?? []),
    ]);
  }, [boards.data?.boards]);

  const rows = useMemo(() => {
    let list = pool;
    if (preset === "gainers") {
      list = [...pool].sort(
        (a, b) => (b.percentChange ?? 0) - (a.percentChange ?? 0),
      );
    } else if (preset === "losers") {
      list = [...pool].sort(
        (a, b) => (a.percentChange ?? 0) - (b.percentChange ?? 0),
      );
    } else if (preset === "up3") {
      list = pool
        .filter((r) => (r.percentChange ?? 0) >= 3)
        .sort((a, b) => (b.percentChange ?? 0) - (a.percentChange ?? 0));
    } else if (preset === "down3") {
      list = pool
        .filter((r) => (r.percentChange ?? 0) <= -3)
        .sort((a, b) => (a.percentChange ?? 0) - (b.percentChange ?? 0));
    } else {
      list = boards.data?.boards.hot ?? pool;
    }
    return list.slice(0, TAKE);
  }, [boards.data?.boards.hot, pool, preset]);

  const onMarket = useCallback(
    (next: Exclude<AssetType, "crypto">) => {
      updateWidget(widget.id, { assetType: next });
    },
    [updateWidget, widget.id],
  );

  const presets: { id: PresetId; label: string }[] = [
    { id: "up3", label: t("screenerUp3") },
    { id: "down3", label: t("screenerDown3") },
    { id: "gainers", label: t("screenerGainers") },
    { id: "losers", label: t("screenerLosers") },
    { id: "active", label: t("screenerActive") },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden">
      <DeskMarketScope value={market} onChange={onMarket} />
      <div className="flex shrink-0 flex-wrap gap-0.5 border-b border-[var(--border)] px-2 py-1">
        {presets.map((p) => {
          const active = p.id === preset;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPreset(p.id)}
              className={`h-6 px-2 text-[11px] font-medium leading-none transition ${
                active
                  ? "bg-[color-mix(in_srgb,var(--brand-focus)_14%,transparent)] text-[var(--foreground)]"
                  : "text-[var(--muted)] hover:bg-black/[0.04] hover:text-[var(--foreground)]"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>
      <p className="shrink-0 border-b border-[var(--border)] px-3 py-1 text-[10px] text-[var(--muted)]">
        {t("screenerHint")}
      </p>
      <div className="qt-scroll min-h-0 flex-1 overflow-auto">
        <table className="w-full text-[12px]">
          <thead className="sticky top-0 bg-[var(--panel)]">
            <tr className="border-b border-[var(--border)] text-left text-[10px] text-[var(--muted)]">
              <th className="px-3 py-1.5 font-medium">{t("posSymbol")}</th>
              <th className="px-2 py-1.5 text-right font-medium">
                {t("screenerPrice")}
              </th>
              <th className="px-3 py-1.5 text-right font-medium">
                {t("sectorChange")}
              </th>
            </tr>
          </thead>
          <tbody>
            {boards.isLoading && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="px-3 py-6 text-center text-[12px] text-[var(--muted)]"
                >
                  {t("loading")}
                </td>
              </tr>
            ) : null}
            {!boards.isLoading && rows.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="px-3 py-6 text-center text-[12px] text-[var(--muted)]"
                >
                  {t("screenerEmpty")}
                </td>
              </tr>
            ) : null}
            {rows.map((row) => {
              const pct = row.percentChange ?? 0;
              const href = `/symbol/${encodeURIComponent(row.symbol)}?assetType=${market}`;
              return (
                <tr
                  key={row.symbol}
                  className="border-b border-[var(--border)]/70 last:border-0"
                >
                  <td className="px-3 py-1.5">
                    <Link
                      href={href}
                      className="block min-w-0 no-underline hover:underline"
                    >
                      <span className="block truncate font-semibold text-[var(--foreground)]">
                        {row.symbol}
                      </span>
                      <span className="block truncate text-[10px] text-[var(--muted)]">
                        {displayName(row.symbol, market, row.name)}
                      </span>
                    </Link>
                  </td>
                  <td className="px-2 py-1.5 text-right tabular-nums">
                    {row.price != null ? (
                      <PriceText value={row.price} change={pct} />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">
                    <ChangePct value={pct} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
