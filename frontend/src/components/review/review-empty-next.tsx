"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";

/** Empty process: one primary next step, not a link pile. */
export function ReviewEmptyNext() {
  const t = useTranslations("review");

  return (
    <div className="rounded-none border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-4 sm:px-4">
      <p className="text-[13px] font-medium text-[var(--foreground)]">
        {t("emptyNextTitle")}
      </p>
      <p className="mt-1 text-[12px] leading-snug text-[var(--muted)]">
        {t("emptyNextBody")}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link
          href="/portfolio"
          className="qt-btn qt-btn-primary h-8 px-3 text-[13px] font-medium leading-none no-underline"
        >
          {t("emptyNextPrimary")}
        </Link>
        <Link
          href="/strategies"
          className="qt-btn qt-btn-ghost h-8 px-3 text-[13px] font-medium leading-none no-underline"
        >
          {t("ctaStrategies")}
        </Link>
        <Link
          href="/markets"
          className="qt-btn qt-btn-ghost h-8 px-3 text-[13px] font-medium leading-none no-underline"
        >
          {t("ctaMarkets")}
        </Link>
      </div>
    </div>
  );
}
