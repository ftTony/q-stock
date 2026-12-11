"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { PortfolioPendingOrders } from "@/components/portfolio/portfolio-pending-orders";
import { PortfolioRecentFills } from "@/components/portfolio/portfolio-recent-fills";
import type { PaperOrder } from "@/components/portfolio/types";

type Tab = "pending" | "history";

type ModifyPatch = {
  id: string;
  qty: number;
  limitPrice?: number | null;
  stopPrice?: number | null;
};

type Props = {
  pendingOrders: PaperOrder[];
  fills: PaperOrder[];
  busy?: boolean;
  onCancel: (id: string) => void;
  onModify: (patch: ModifyPatch) => Promise<void>;
};

function tabClass(active: boolean) {
  return [
    "relative -mb-px inline-flex h-9 items-center gap-1.5 px-3 text-[13px] transition-colors",
    active
      ? "font-medium text-[var(--foreground)] after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-[var(--brand-text)]"
      : "text-[var(--muted)] hover:text-[var(--foreground)]",
  ].join(" ");
}

/** Hairline underline tabs — shell language, not SegmentedControl pills. */
export function PortfolioOrdersTabs({
  pendingOrders,
  fills,
  busy,
  onCancel,
  onModify,
}: Props) {
  const t = useTranslations("trading");
  const [tab, setTab] = useState<Tab>("pending");
  const [userPicked, setUserPicked] = useState(false);

  useEffect(() => {
    if (userPicked) return;
    setTab(pendingOrders.length > 0 ? "pending" : "history");
  }, [pendingOrders.length, userPicked]);

  function pick(next: Tab) {
    setUserPicked(true);
    setTab(next);
  }

  return (
    <div className="border-t border-[var(--border)] pt-3">
      <div
        role="tablist"
        aria-label={t("pendingOrders")}
        className="flex border-b border-[var(--border)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "pending"}
          className={tabClass(tab === "pending")}
          onClick={() => pick("pending")}
        >
          {t("pendingOrders")}
          {pendingOrders.length > 0 ? (
            <span className="tabular-nums text-[12px] text-[var(--muted)]">
              {pendingOrders.length}
            </span>
          ) : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={tabClass(tab === "history")}
          onClick={() => pick("history")}
        >
          {t("recentFills")}
          {fills.length > 0 ? (
            <span className="tabular-nums text-[12px] text-[var(--muted)]">
              {fills.length}
            </span>
          ) : null}
        </button>
      </div>
      <div className="pt-3">
        {tab === "pending" ? (
          <PortfolioPendingOrders
            orders={pendingOrders}
            busy={busy}
            onCancel={onCancel}
            onModify={onModify}
            hideTitle
          />
        ) : (
          <PortfolioRecentFills fills={fills} hideTitle />
        )}
      </div>
    </div>
  );
}
