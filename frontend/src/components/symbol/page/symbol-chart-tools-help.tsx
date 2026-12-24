"use client";

import { useTranslations } from "next-intl";

type Props = {
  /** Slightly denser for SEO drawer. */
  compact?: boolean;
};

/**
 * Short “how drawing + indicators work” copy for help / about surfaces.
 * Full product detail: docs/prd/symbol-workbench-chart-tools.md
 */
export function SymbolChartToolsHelp({ compact = false }: Props) {
  const t = useTranslations("shortcuts");
  const steps = [
    t("chartToolsStep1"),
    t("chartToolsStep2"),
    t("chartToolsStep3"),
    t("chartToolsStep4"),
  ] as const;

  return (
    <section
      className={
        compact
          ? "border-t border-[var(--aw-hairline,var(--border))] pt-3"
          : undefined
      }
      aria-labelledby="symbol-chart-tools-help-title"
    >
      <h3
        id="symbol-chart-tools-help-title"
        className={
          compact
            ? "mb-1.5 text-[11px] font-medium text-[var(--foreground)]/80"
            : "mb-2 text-[11px] font-medium text-[var(--muted)]"
        }
      >
        {t("chartToolsTitle")}
      </h3>
      <p
        className={
          compact
            ? "mb-1.5 text-[12px] leading-relaxed text-[var(--muted)]"
            : "mb-2 text-[12px] leading-relaxed text-[var(--muted)]"
        }
      >
        {t("chartToolsLede")}
      </p>
      <ol className="list-decimal space-y-0.5 pl-4 text-[12px] leading-snug text-[var(--foreground)]">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
        {t("chartToolsNote")}
      </p>
    </section>
  );
}
