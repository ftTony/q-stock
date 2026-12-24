"use client";

import type { IndicatorCatalogEntry } from "@/components/charts/indicators/chart-indicator-catalog";
import {
  FAMILY_LABEL_KEY,
  flagOn,
} from "@/components/charts/indicators/chart-indicator-library-helpers";
import {
  indicatorCalcKey,
  indicatorPurposeKey,
  indicatorWhenKey,
} from "@/components/charts/indicators/chart-indicator-catalog";
import { isIndicatorFavorite } from "@/components/charts/indicators/chart-indicator-favorites";

type Props = {
  selected: IndicatorCatalogEntry | null;
  flags: Record<string, boolean>;
  searching: boolean;
  t: (key: string) => string;
  tHas: (key: string) => boolean;
  onToggle: (row: IndicatorCatalogEntry) => void;
  onToggleFavorite: (id: string) => void;
};

function DetailBlock({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div>
      <p className="text-[12px] font-medium text-[var(--foreground)]">{title}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
        {body}
      </p>
    </div>
  );
}

/** Right detail column — purpose / when / calc / primary actions. */
export function ChartIndicatorLibraryDetail({
  selected,
  flags,
  searching,
  t,
  tHas,
  onToggle,
  onToggleFavorite,
}: Props) {
  const purposeKey = selected ? indicatorPurposeKey(selected) : null;
  const whenKey = selected ? indicatorWhenKey(selected) : null;
  const calcKey = selected ? indicatorCalcKey(selected) : null;

  return (
    <div className="flex w-56 shrink-0 flex-col sm:w-64">
      <div className="flex min-h-0 flex-1 flex-col px-3 py-3">
        <h3 className="truncate text-[13px] font-semibold tracking-tight text-[var(--foreground)]">
          {selected ? selected.shortLabel : "—"}
        </h3>
        {selected ? (
          <p className="mt-0.5 text-[11px] text-[var(--muted)]">
            {t(FAMILY_LABEL_KEY[selected.family])}
            <span className="text-[var(--muted)]">
              {" "}
              · {t(selected.nameKey)}
            </span>
          </p>
        ) : null}
        <div className="mt-2 min-h-0 flex-1 space-y-3 overflow-y-auto qt-scroll">
          {selected ? (
            <>
              <DetailBlock
                title={t("indicatorLibraryPurpose")}
                body={
                  purposeKey && tHas(purposeKey)
                    ? t(purposeKey)
                    : t(selected.descriptionKey)
                }
              />
              {whenKey && tHas(whenKey) ? (
                <DetailBlock
                  title={t("indicatorLibraryWhen")}
                  body={t(whenKey)}
                />
              ) : null}
              <DetailBlock
                title={t("indicatorLibraryCalc")}
                body={
                  calcKey && tHas(calcKey)
                    ? t(calcKey)
                    : t(selected.descriptionKey)
                }
              />
              {selected.comingSoon ? (
                <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                  {t("indicatorLibraryComingSoonHint")}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              {searching
                ? t("indicatorLibrarySearchEmpty")
                : t("indicatorLibraryEmpty")}
            </p>
          )}
        </div>
        {selected ? (
          <div className="mt-3 flex flex-col gap-1.5 border-t border-[var(--aw-hairline,var(--border))] pt-3">
            <button
              type="button"
              disabled={selected.alwaysOn || Boolean(selected.comingSoon)}
              onClick={() => onToggle(selected)}
              className="qt-btn qt-btn-primary inline-flex h-8 w-full items-center justify-center gap-2 rounded-none px-3 text-[12px] font-medium disabled:opacity-50"
            >
              <span>
                {selected.comingSoon
                  ? t("indicatorLibraryComingSoon")
                  : selected.alwaysOn
                    ? t("indicatorLibraryAlwaysOn")
                    : flagOn(flags, selected.id)
                      ? t("indicatorLibraryRemove")
                      : t("indicatorLibraryAdd")}
              </span>
              {!selected.comingSoon && !selected.alwaysOn ? (
                <kbd className="text-[10px] font-normal opacity-70">Enter</kbd>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(selected.id)}
              className="qt-btn qt-btn-ghost inline-flex h-8 w-full items-center justify-center gap-2 rounded-none border border-[var(--aw-hairline,var(--border))] px-3 text-[12px] font-medium"
            >
              <span>
                {isIndicatorFavorite(selected.id)
                  ? t("indicatorLibraryUnfavorite")
                  : t("indicatorLibraryFavorite")}
              </span>
              <kbd className="text-[10px] font-normal text-[var(--muted)]">
                F
              </kbd>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
