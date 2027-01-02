"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { fmtMoney } from "@/components/portfolio/format";
import type { PaperOrder } from "@/components/portfolio/types";
import { EmptyStateBlock } from "@/components/symbol/shared/symbol-empty-art";

const td =
  "py-2.5 pr-6 text-left text-[13px] tabular-nums whitespace-nowrap text-[var(--foreground)]";
const PAGE_SIZE = 5;

function formatFillTime(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type Props = {
  fills: PaperOrder[];
  hideTitle?: boolean;
};

export function PortfolioRecentFills({ fills, hideTitle = false }: Props) {
  const t = useTranslations("trading");
  const tMarket = useTranslations("market");
  const locale = useLocale();
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(fills.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [fills.length]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const slice = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return fills.slice(start, start + PAGE_SIZE);
  }, [fills, page]);

  return (
    <div>
      {!hideTitle ? (
        <h3 className="mb-2 text-sm font-semibold tracking-tight">
          {t("recentFills")}
        </h3>
      ) : null}
      {fills.length === 0 ? (
        <EmptyStateBlock art="history" label={t("emptyFills")} compact />
      ) : (
        <>
          <div className="overflow-x-auto qt-scroll">
            <table className="w-max min-w-full text-left">
              <thead>
                <tr className="border-b border-[var(--border)] text-[12px] text-[var(--muted)]">
                  <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                    {tMarket("symbol")}
                  </th>
                  <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                    {t("side")}
                  </th>
                  <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                    {t("qty")}
                  </th>
                  <th className="pb-2 pr-6 font-medium whitespace-nowrap">
                    {t("filledPrice")}
                  </th>
                  <th className="pb-2 font-medium whitespace-nowrap text-left">
                    {t("fillTime")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {slice.map((o) => (
                  <tr
                    key={o.id}
                    className="border-b border-[var(--border)]/70 last:border-0"
                  >
                    <td className={`${td} font-medium`}>
                      <Link
                        href={`/symbol/${o.assetType}/${o.symbol}`}
                        className="hover:text-[var(--brand-text)]"
                        style={{ color: "inherit" }}
                      >
                        {o.symbol}
                      </Link>
                    </td>
                    <td
                      className={`${td} font-medium ${
                        o.side === "buy"
                          ? "!text-[var(--up)]"
                          : "!text-[var(--down)]"
                      }`}
                    >
                      {t(o.side)}
                    </td>
                    <td className={td}>{o.qty}</td>
                    <td className={td}>
                      {o.filledPrice != null
                        ? `$${fmtMoney(o.filledPrice, locale)}`
                        : "—"}
                    </td>
                    <td className={`${td} !pr-0 text-[var(--muted)]`}>
                      {formatFillTime(o.filledAt ?? o.createdAt, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 ? (
            <div className="mt-2 flex items-center justify-center gap-2">
              <button
                type="button"
                className="qt-btn qt-btn-ghost h-7 px-2.5 text-[12px] disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t("fillsPrevPage")}
              </button>
              <span className="text-[12px] tabular-nums text-[var(--muted)]">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                className="qt-btn qt-btn-ghost h-7 px-2.5 text-[12px] disabled:opacity-40"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t("fillsNextPage")}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
