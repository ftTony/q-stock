"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import { getCatalogEntry } from "@/components/charts/indicators/chart-indicator-catalog";
import { getUserChartIndicator } from "@/components/charts/indicators/chart-user-indicator-store";
import {
  isUserIndicatorFlagId,
  scriptIdFromFlagId,
} from "@/components/charts/indicators/chart-user-indicator-types";
import { prefetchIndicatorLibraryPanel } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import {
  FINISH_TUTORIAL_GUIDE_EVENT,
  OPEN_INDICATOR_LIBRARY_EVENT,
  TOGGLE_INDICATOR_LIBRARY_EVENT,
} from "@/components/symbol/tutorial/symbol-tutorial-bus";
import { NavIconTooltip } from "@/components/ui/nav-icon-tooltip";
import { chordLabelForAction } from "@/lib/shortcuts/chord-label-for-action";

/** Always-visible strip chip; other ons appear when enabled. */
export const PRIMARY_INDICATOR_KEYS = new Set<string>(["ma"]);

type KeyLabel = readonly [string, string, string];

type Props = {
  flags: IndicatorFlags;
  keys: readonly KeyLabel[];
  onFlagToggle: (key: string) => void;
  label: string;
};

const ChartIndicatorLibraryPanel = dynamic(
  () =>
    prefetchIndicatorLibraryPanel().then((m) => ({
      default: m.ChartIndicatorLibraryPanel,
    })),
  { ssr: false },
);

type ExtraChip = {
  key: string;
  text: string;
  tip: string;
};

/** Desktop chart toolbar indicator chips + indicator library entry. */
export function SymbolChartIndicatorStrip({
  flags,
  keys,
  onFlagToggle,
  label,
}: Props) {
  const t = useTranslations("symbol");
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [libraryChord, setLibraryChord] = useState("");

  const primary = keys.filter(([k]) => PRIMARY_INDICATOR_KEYS.has(k));

  const enabledExtras = useMemo(() => {
    const chips: ExtraChip[] = [];
    for (const [key, on] of Object.entries(flags)) {
      if (!on || PRIMARY_INDICATOR_KEYS.has(key)) continue;
      const entry = getCatalogEntry(key);
      if (entry?.alwaysOn) continue;
      if (entry) {
        chips.push({
          key,
          text: entry.shortLabel,
          tip: t(entry.nameKey),
        });
        continue;
      }
      if (isUserIndicatorFlagId(key)) {
        const script = getUserChartIndicator(scriptIdFromFlagId(key));
        chips.push({
          key,
          text: script?.shortLabel ?? "CUST",
          tip: script?.name ?? t("indicatorCustomTitle"),
        });
      }
    }
    return chips;
  }, [flags, t]);

  useEffect(() => {
    setMounted(true);
    setLibraryChord(chordLabelForAction("toggleIndicatorLibrary"));
    // Tutorial opens; shortcut toggles — avoid coupling to chart section state.
    const openFromTutorial = () => {
      void prefetchIndicatorLibraryPanel();
      setLibraryOpen(true);
    };
    const toggleFromShortcut = () => {
      setLibraryOpen((open) => {
        if (!open) void prefetchIndicatorLibraryPanel();
        return !open;
      });
    };
    const closeFromTutorial = () => setLibraryOpen(false);
    window.addEventListener(OPEN_INDICATOR_LIBRARY_EVENT, openFromTutorial);
    window.addEventListener(TOGGLE_INDICATOR_LIBRARY_EVENT, toggleFromShortcut);
    window.addEventListener(FINISH_TUTORIAL_GUIDE_EVENT, closeFromTutorial);
    return () => {
      window.removeEventListener(
        OPEN_INDICATOR_LIBRARY_EVENT,
        openFromTutorial,
      );
      window.removeEventListener(
        TOGGLE_INDICATOR_LIBRARY_EVENT,
        toggleFromShortcut,
      );
      window.removeEventListener(
        FINISH_TUTORIAL_GUIDE_EVENT,
        closeFromTutorial,
      );
    };
  }, []);

  return (
    <div
      className="hidden shrink-0 items-center gap-0.5 lg:flex"
      aria-label={label}
    >
      <span className="mx-1.5 h-3 w-px bg-[var(--border)]" aria-hidden />
      {primary.map(([key, text, nameKey]) => (
        <NavIconTooltip key={key} label={t(nameKey)} side="bottom">
          <button
            type="button"
            onClick={() => onFlagToggle(key)}
            data-active={flags[key]}
            aria-label={t(nameKey)}
            title={t(nameKey)}
            className="aw-toolbar-btn shrink-0"
          >
            {text}
          </button>
        </NavIconTooltip>
      ))}
      {enabledExtras.map((chip) => (
        <NavIconTooltip key={chip.key} label={chip.tip} side="bottom">
          <button
            type="button"
            onClick={() => onFlagToggle(chip.key)}
            data-active
            aria-label={chip.tip}
            title={chip.tip}
            className="aw-toolbar-btn shrink-0"
          >
            {chip.text}
          </button>
        </NavIconTooltip>
      ))}
      <button
        type="button"
        onClick={() => setLibraryOpen((v) => !v)}
        onMouseEnter={() => {
          void prefetchIndicatorLibraryPanel();
        }}
        onFocus={() => {
          void prefetchIndicatorLibraryPanel();
        }}
        data-active={libraryOpen || undefined}
        data-tour="tutorial-indicator-entry"
        className="aw-toolbar-btn shrink-0 text-[var(--muted)]"
        title={
          libraryChord
            ? `${t("indicatorLibraryTitle")} (${libraryChord})`
            : t("indicatorLibraryTitle")
        }
        aria-haspopup="dialog"
      >
        {t("chartIndicatorsMore")}
      </button>
      {mounted && libraryOpen
        ? createPortal(
            <ChartIndicatorLibraryPanel
              open={libraryOpen}
              onClose={() => setLibraryOpen(false)}
              flags={flags}
              onFlagToggle={onFlagToggle}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
