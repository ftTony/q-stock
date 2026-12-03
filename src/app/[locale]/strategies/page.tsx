"use client";

import { useTranslations } from "next-intl";
import { StrategiesLab } from "@/components/strategy/strategies-lab";

export default function StrategiesPage() {
  const t = useTranslations("strategies");

  return (
    <div className="flex min-h-0 flex-1 animate-[qtFade_0.45s_ease] flex-col overflow-hidden max-lg:min-h-[70dvh]">
      <div className="mb-3 shrink-0 px-3 pt-3 lg:px-0 lg:pt-0">
        <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
          {t("title")}
        </h1>
        <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-[var(--muted)] sm:text-[13px]">
          {t("subtitle")}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        <StrategiesLab />
      </div>
    </div>
  );
}
