"use client";

import { useTranslations } from "next-intl";

/** Catalog placeholder for trade tools not yet wired. */
export function DeskSoonWidget() {
  const t = useTranslations("desk");
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center">
      <p className="text-[13px] font-medium text-[var(--foreground)]">
        {t("placeholderSoon")}
      </p>
      <p className="max-w-[16rem] text-[12px] leading-relaxed text-[var(--muted)]">
        {t("placeholderBody")}
      </p>
    </div>
  );
}
