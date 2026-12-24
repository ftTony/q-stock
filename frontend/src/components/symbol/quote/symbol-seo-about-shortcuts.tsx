"use client";

import { useTranslations } from "next-intl";
import { prefetchSymbolShortcutsHelp } from "@/components/symbol/chart/symbol-chart-ui-prefetch";
import { formatChordLabel } from "@/lib/shortcuts/chord";
import { readEffectiveKeymap } from "@/lib/shortcuts/storage";


type Props = {
  onOpenFullHelp: () => void;
};

const TEASER_IDS = [
  "toggleWatchlist",
  "toggleRail",
  "search",
  "help",
] as const;

/**
 * Desktop-only teaser inside the SEO about drawer — not a full cheatsheet.
 * Full list stays on Shift+/ (SymbolShortcutsHelp).
 */
export function SymbolSeoAboutShortcuts({ onOpenFullHelp }: Props) {
  const t = useTranslations("seo");
  const tSc = useTranslations("shortcuts");
  const map = readEffectiveKeymap();

  const rows: { chord: string; label: string }[] = [];
  for (const id of TEASER_IDS) {
    const chord = map[id];
    if (!chord) continue;
    const labelKey =
      id === "toggleWatchlist"
        ? "actionToggleWatchlist"
        : id === "toggleRail"
          ? "actionToggleRail"
          : id === "search"
            ? "actionSearch"
            : "actionHelp";
    rows.push({
      chord: formatChordLabel(chord),
      label: tSc(labelKey),
    });
  }

  if (rows.length === 0) return null;

  return (
    <div className="border-t border-[var(--aw-hairline,var(--border))] pt-3">
      <p className="mb-1.5 text-[11px] font-medium text-[var(--foreground)]/80">
        {t("shortcutsTitle")}
      </p>
      <ul className="space-y-1">
        {rows.map((row) => (
          <li
            key={row.chord + row.label}
            className="flex items-baseline justify-between gap-3 text-[12px] leading-snug"
          >
            <span className="min-w-0 text-[var(--muted)]">{row.label}</span>
            <kbd className="shrink-0 rounded-none border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[var(--foreground)]">
              {row.chord}
            </kbd>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onMouseEnter={() => {
          void prefetchSymbolShortcutsHelp();
        }}
        onFocus={() => {
          void prefetchSymbolShortcutsHelp();
        }}
        onClick={onOpenFullHelp}
        className="aw-text-link mt-2 text-[12px]"
      >
        {t("shortcutsMore")}
      </button>
    </div>
  );
}
