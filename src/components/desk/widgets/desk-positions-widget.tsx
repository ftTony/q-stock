"use client";

import { useSession } from "@/lib/auth/react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import { useTradingPositions } from "@/hooks/query/use-trading";
import { formatNumber } from "@/lib/format-number";

type PositionRow = {
  symbol?: string;
  assetType?: string;
  qty?: number;
  marketValue?: number | null;
  unrealizedPnl?: number | null;
};

export function DeskPositionsWidget() {
  const t = useTranslations("desk");
  const locale = useLocale();
  const { status } = useSession();
  const enabled = status === "authenticated";
  const query = useTradingPositions({ quotes: true, enabled });

  if (status === "loading") {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  if (!enabled) {
    return (
      <div className="flex h-full items-center justify-center p-3">
        <AuthLoginGate compact title={t("positionsLogin")} />
      </div>
    );
  }

  const raw = query.data as { positions?: PositionRow[] } | undefined;
  const rows = Array.isArray(raw?.positions) ? raw.positions : [];

  if (query.isLoading) {
    return (
      <p className="px-3 py-6 text-center text-[12px] text-[var(--muted)]">
        {t("loading")}
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center">
        <p className="text-[12px] text-[var(--muted)]">{t("positionsEmpty")}</p>
        <Link
          href="/portfolio"
          className="text-[12px] text-[var(--brand-text)] no-underline hover:underline"
        >
          {t("openPortfolio")}
        </Link>
      </div>
    );
  }

  return (
    <div className="qt-scroll h-full min-h-0 overflow-y-auto">
      <table className="w-full border-collapse text-[11px]">
        <thead className="sticky top-0 bg-[var(--panel)] text-[10px] text-[var(--muted)]">
          <tr className="border-b border-[var(--border)]">
            <th className="px-2 py-1.5 text-left font-medium">{t("posSymbol")}</th>
            <th className="px-2 py-1.5 text-right font-medium">{t("posQty")}</th>
            <th className="px-2 py-1.5 text-right font-medium">{t("posValue")}</th>
            <th className="px-2 py-1.5 text-right font-medium">{t("posPnl")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const symbol = row.symbol ?? "—";
            const assetType = row.assetType ?? "stock";
            const pnl = row.unrealizedPnl ?? 0;
            const up = pnl >= 0;
            return (
              <tr
                key={`${assetType}:${symbol}:${i}`}
                className="border-b border-[var(--border)]"
              >
                <td className="px-2 py-1.5">
                  <Link
                    href={`/symbol/${assetType}/${encodeURIComponent(symbol)}`}
                    className="font-medium tabular-nums text-[var(--foreground)] no-underline hover:underline"
                  >
                    {symbol}
                  </Link>
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {formatNumber(row.qty ?? 0, {
                    maximumFractionDigits: 4,
                    locale,
                  })}
                </td>
                <td className="px-2 py-1.5 text-right tabular-nums">
                  {row.marketValue == null
                    ? "—"
                    : formatNumber(row.marketValue, {
                        maximumFractionDigits: 2,
                        locale,
                      })}
                </td>
                <td
                  className={`px-2 py-1.5 text-right tabular-nums ${
                    row.unrealizedPnl == null
                      ? "text-[var(--muted)]"
                      : up
                        ? "text-[var(--up)]"
                        : "text-[var(--down)]"
                  }`}
                >
                  {row.unrealizedPnl == null
                    ? "—"
                    : `${up ? "+" : ""}${formatNumber(pnl, {
                        maximumFractionDigits: 2,
                        locale,
                      })}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
