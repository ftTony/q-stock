"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import {
  catalogByFamily,
  familiesWithEntries,
  getCatalogEntry,
  type IndicatorCatalogEntry,
  type IndicatorFamily,
} from "@/components/charts/chart-indicator-catalog";
import {
  isIndicatorFavorite,
  listIndicatorFavorites,
  toggleIndicatorFavorite,
} from "@/components/charts/chart-indicator-favorites";

type Props = {
  open: boolean;
  onClose: () => void;
  flags: IndicatorFlags;
  onFlagToggle: (key: keyof IndicatorFlags) => void;
};

const FAMILY_LABEL_KEY: Record<IndicatorFamily, string> = {
  trend: "indicatorFamilyTrend",
  momentum: "indicatorFamilyMomentum",
  volatility: "indicatorFamilyVolatility",
  volume: "indicatorFamilyVolume",
  structure: "indicatorFamilyStructure",
};

function flagOn(flags: IndicatorFlags, id: string): boolean {
  return Boolean((flags as Record<string, boolean | undefined>)[id]);
}

function isToggleKey(id: string): id is keyof IndicatorFlags {
  return id in { ma: 1, ema: 1, boll: 1, rsi: 1, macd: 1, kdj: 1, sar: 1 };
}

function navItemClass(active: boolean) {
  return `flex h-8 w-full items-center border-l-2 px-2.5 text-left text-[12px] ${
    active
      ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
      : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
  }`;
}

/** Family browse shell — App terminal chrome (直角 / hairline / dense). */
export function ChartIndicatorLibraryPanel({
  open,
  onClose,
  flags,
  onFlagToggle,
}: Props) {
  const t = useTranslations("symbol");
  const families = useMemo(() => familiesWithEntries(), []);
  const [family, setFamily] = useState<IndicatorFamily | "favorites">(
    () => families[0] ?? "trend",
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [favTick, setFavTick] = useState(0);

  const list = useMemo(() => {
    void favTick;
    if (family === "favorites") {
      return listIndicatorFavorites()
        .map((id) => getCatalogEntry(id))
        .filter((row): row is IndicatorCatalogEntry => Boolean(row));
    }
    return catalogByFamily(family);
  }, [family, favTick]);

  const selected =
    (selectedId && list.find((r) => r.id === selectedId)) || list[0] || null;

  if (!open) return null;

  return (
    <div className="qt-portal-shell fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5">
      <button
        type="button"
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        aria-label={t("indicatorLibraryClose")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("indicatorLibraryTitle")}
        className="relative z-10 flex h-[min(85vh,32rem)] w-full max-w-3xl flex-col overflow-hidden rounded-none border border-[var(--aw-hairline,var(--border))] bg-[var(--panel)] shadow-[0_24px_80px_rgba(15,23,42,0.28)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--aw-hairline,var(--border))] px-5 py-3">
          <h2 className="text-[16px] font-semibold tracking-tight text-[var(--foreground)]">
            {t("indicatorLibraryTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-none text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
            aria-label={t("indicatorLibraryClose")}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <nav
            className="flex w-[8.5rem] shrink-0 flex-col gap-0.5 border-r border-[var(--aw-hairline,var(--border))] py-2"
            aria-label={t("indicatorLibraryFamilies")}
          >
            <button
              type="button"
              onClick={() => setFamily("favorites")}
              className={navItemClass(family === "favorites")}
            >
              {t("indicatorLibraryFavorites")}
            </button>
            {families.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFamily(f)}
                className={navItemClass(family === f)}
              >
                {t(FAMILY_LABEL_KEY[f])}
              </button>
            ))}
          </nav>

          <div className="flex min-w-0 flex-1 flex-col border-r border-[var(--aw-hairline,var(--border))]">
            <div className="flex h-9 shrink-0 items-center border-b border-[var(--aw-hairline,var(--border))] px-3 text-[12px] font-medium text-[var(--muted)]">
              {family === "favorites"
                ? t("indicatorLibraryFavorites")
                : t(FAMILY_LABEL_KEY[family])}
            </div>
            <ul className="min-h-0 flex-1 overflow-y-auto qt-scroll">
              {list.length === 0 ? (
                <li className="px-3 py-8 text-center text-[12px] text-[var(--muted)]">
                  {t("indicatorLibraryEmpty")}
                </li>
              ) : (
                list.map((row) => {
                  const on = selected?.id === row.id;
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(row.id)}
                        className={`flex h-9 w-full items-center justify-between gap-2 px-3 text-left text-[12px] ${
                          on
                            ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                            : "text-[var(--foreground)] hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <span className="truncate">
                          {row.shortLabel}
                          <span className="text-[var(--muted)]">
                            {" "}
                            · {t(row.nameKey)}
                          </span>
                        </span>
                        {row.comingSoon ? (
                          <span className="shrink-0 text-[11px] text-[var(--muted)]">
                            {t("indicatorLibraryComingSoon")}
                          </span>
                        ) : flagOn(flags, row.id) || row.alwaysOn ? (
                          <span className="shrink-0 text-[11px] text-[var(--brand-text)]">
                            {t("indicatorLibraryOn")}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="flex w-56 shrink-0 flex-col sm:w-64">
            <div className="flex min-h-0 flex-1 flex-col px-3 py-3">
              <h3 className="truncate text-[13px] font-semibold tracking-tight text-[var(--foreground)]">
                {selected ? selected.shortLabel : "—"}
              </h3>
              {selected ? (
                <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                  {t(FAMILY_LABEL_KEY[selected.family])}
                </p>
              ) : null}
              <div className="mt-2 min-h-0 flex-1 overflow-y-auto qt-scroll">
                <p className="text-[12px] leading-relaxed text-[var(--muted)]">
                  {selected
                    ? t(selected.descriptionKey)
                    : t("indicatorLibraryEmpty")}
                </p>
                {selected?.comingSoon ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-[var(--muted)]">
                    {t("indicatorLibraryComingSoonHint")}
                  </p>
                ) : null}
              </div>
              {selected ? (
                <div className="mt-3 flex flex-col gap-1.5 border-t border-[var(--aw-hairline,var(--border))] pt-3">
                  <button
                    type="button"
                    disabled={
                      selected.alwaysOn || Boolean(selected.comingSoon)
                    }
                    onClick={() => {
                      if (
                        selected.alwaysOn ||
                        selected.comingSoon ||
                        !isToggleKey(selected.id)
                      ) {
                        return;
                      }
                      onFlagToggle(selected.id);
                    }}
                    className="qt-btn qt-btn-primary inline-flex h-8 w-full items-center justify-center rounded-none px-3 text-[12px] font-medium disabled:opacity-50"
                  >
                    {selected.comingSoon
                      ? t("indicatorLibraryComingSoon")
                      : selected.alwaysOn
                        ? t("indicatorLibraryAlwaysOn")
                        : flagOn(flags, selected.id)
                          ? t("indicatorLibraryRemove")
                          : t("indicatorLibraryAdd")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      toggleIndicatorFavorite(selected.id);
                      setFavTick((n) => n + 1);
                    }}
                    className="qt-btn qt-btn-ghost inline-flex h-8 w-full items-center justify-center rounded-none border border-[var(--aw-hairline,var(--border))] px-3 text-[12px] font-medium"
                  >
                    {isIndicatorFavorite(selected.id)
                      ? t("indicatorLibraryUnfavorite")
                      : t("indicatorLibraryFavorite")}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
