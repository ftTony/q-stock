"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { getEquitySession } from "@/lib/market/session";
import { useMounted } from "@/hooks/use-mounted";

/**
 * Compact equity session chip (US / HK / CN clocks).
 * Local venue clocks — no holiday calendar; Futu global-state not wired yet.
 */
export function MarketSessionStatus({
  className = "",
}: {
  className?: string;
}) {
  const t = useTranslations("nav");
  const ready = useMounted();
  const [session, setSession] = useState(() => ({
    usOpen: false,
    hkOpen: false,
    cnOpen: false,
    anyOpen: false,
  }));

  useEffect(() => {
    const tick = () => setSession(getEquitySession());
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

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
