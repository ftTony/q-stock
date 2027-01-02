"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { useResearchCards } from "@/hooks/query/use-research-cards";
import {
  cardSummary,
  filterAndSortDueCards,
  reviewAtLocalYmd,
} from "@/lib/research/due-cards";
import type { AssetType } from "@/lib/types";

/** Watchlist strip: research cards whose review date is today or overdue. */
export function ResearchDueStrip({ enabled }: { enabled: boolean }) {
  const t = useTranslations("researchCard");
  const [open, setOpen] = useState(false);
  const query = useResearchCards({ enabled });

  const due = useMemo(() => {
    const cards = query.data?.cards ?? [];
    return filterAndSortDueCards(cards);
  }, [query.data?.cards]);

  if (!enabled || due.length === 0) return null;

  const todayYmd = (() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  })();

  return (
    <section className="shrink-0 border-b border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[13px] font-medium text-[var(--foreground)]"
      >
        <span>
          {t("dueCount", { count: due.length })}
          <span aria-hidden className="ml-1.5 text-[var(--muted)]">
            {open ? "▾" : "▸"}
          </span>
        </span>
      </button>
      {open ? (
        <ul className="space-y-0 border-t border-[var(--aw-hairline,var(--border))] pb-2">
          {due.map((card) => {
            const ymd = reviewAtLocalYmd(card.reviewAt) ?? card.reviewAt;
            const overdue = ymd < todayYmd;
            const href = `/symbol/${card.assetType as AssetType}/${encodeURIComponent(card.symbol)}?plan=research`;
            return (
              <li key={card.id}>
                <Link
                  href={href}
                  className="flex items-baseline gap-2 px-3 py-2 text-[12px] hover:bg-[var(--muted)]/10"
                >
                  <span className="shrink-0 font-medium tabular-nums">
                    {card.symbol}
                  </span>
                  <span
                    className={`shrink-0 text-[11px] ${
                      overdue ? "text-[var(--down)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {overdue ? t("dueOverdue") : t("dueToday")}
                  </span>
                  <span className="min-w-0 truncate text-[var(--muted)]">
                    {cardSummary(card)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
