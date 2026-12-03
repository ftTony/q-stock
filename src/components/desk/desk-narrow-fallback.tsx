"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

/** H5 / narrow: /desk is not a product surface — tip + exit only. */
export function DeskNarrowFallback() {
  const t = useTranslations("desk");

  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3 px-4 py-10 text-center">
      <p className="text-[15px] font-semibold tracking-[-0.12px] text-[var(--foreground)]">
        {t("narrowTitle")}
      </p>
      <p className="max-w-sm text-[13px] leading-relaxed text-[var(--muted)]">
        {t("narrowBody")}
      </p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        <Link
          href="/markets"
          className="qt-btn qt-btn-primary h-9 px-3.5 text-[12px] no-underline"
        >
          {t("narrowCta")}
        </Link>
        <Link
          href="/symbol/stock/AAPL"
          className="qt-btn qt-btn-ghost h-9 px-3.5 text-[12px] no-underline"
        >
          {t("narrowSymbolCta")}
        </Link>
      </div>
    </div>
  );
}
