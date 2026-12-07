"use client";

import { useTranslations } from "next-intl";
import { useMarketSessionEquity } from "@/hooks/query/use-market-session";
import { useMounted } from "@/hooks/use-mounted";

/**
 * Compact equity session chip (US / HK / CN).
 * Prefer `/api/market/session` so Futu trading-days holidays apply; clock fallback.
 */
export function MarketSessionStatus({
  className = "",
}: {
  className?: string;
}) {
  const t = useTranslations("nav");
  const ready = useMounted();
  const session = useMarketSessionEquity();

  let open = false;
  let label = t("marketClosed");
  if (ready) {
    const { usOpen, hkOpen, cnOpen } = session;
    open = usOpen || hkOpen || cnOpen;
    if (usOpen && hkOpen && cnOpen) label = t("marketOpenMulti");
    else if (usOpen && hkOpen) label = t("marketOpenBoth");
    else if (usOpen && cnOpen) label = t("marketOpenUsCn");
    else if (hkOpen && cnOpen) label = t("marketOpenHkCn");
    else if (usOpen) label = t("marketOpenUs");
    else if (hkOpen) label = t("marketOpenHk");
    else if (cnOpen) label = t("marketOpenCn");
    else label = t("marketClosed");
  }

  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center gap-[6px] text-[12px] leading-none tracking-[-0.08px] ${className}`}
      title={label}
      role="status"
    >
      {/* Brand pulse — not --up/--down (those follow 涨跌色). */}
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
          open
            ? "bg-[var(--brand)] shadow-[0_0_6px_var(--brand)]"
            : "bg-[var(--muted)]"
        }`}
        aria-hidden
      />
      <span
        className={`truncate font-medium ${
          open ? "text-[var(--foreground)]" : "text-[var(--muted)]"
        }`}
      >
        {label}
      </span>
    </span>
  );
}
