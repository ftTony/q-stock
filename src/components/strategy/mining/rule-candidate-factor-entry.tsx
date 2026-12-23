"use client";

import { useTranslations } from "next-intl";

type Props = {
  labels: string[];
  count: number;
  max: number;
  onOpen: () => void;
};

/**
 * One-line selected-factor chips in the ranking header (12px, no wrap).
 */
export function RuleCandidateFactorEntry({
  labels,
  count,
  max,
  onOpen,
}: Props) {
  const t = useTranslations("strategies");

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full min-w-0 items-center gap-2 rounded-none border-0 bg-transparent p-0 text-left hover:opacity-90"
    >
      <div className="qt-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto whitespace-nowrap">
        {count === 0 ? (
          <span className="text-[12px] text-[var(--muted)]">
            {t("miningFactorsNone")}
          </span>
        ) : (
          labels.map((label) => (
            <span
              key={label}
              className="shrink-0 border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[12px] leading-none text-[var(--foreground)]"
            >
              {label}
            </span>
          ))
        )}
      </div>
      <span className="shrink-0 text-[12px] tabular-nums text-[var(--muted)]">
        {count}/{max}
        <span className="ml-1.5">
          {t("miningFactorsEdit")}
          <span className="ml-0.5" aria-hidden>
            ›
          </span>
        </span>
      </span>
    </button>
  );
}
