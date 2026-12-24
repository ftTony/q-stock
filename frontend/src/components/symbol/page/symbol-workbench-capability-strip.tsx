"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  notifyChartSettingsChanged,
  subscribeChartSettingsChanged,
} from "@/components/charts/chart-settings-events";
import {
  readChartUiSettings,
  writeChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import {
  prefetchDrawingToolsAndChrome,
  prefetchSymbolLayoutSettingsModal,
  prefetchSymbolShortcutsHelp,
} from "@/components/symbol/chart/symbol-chart-ui-prefetch";

import { chordLabelForAction } from "@/lib/shortcuts/chord-label-for-action";
import type { LayoutMode } from "@/components/symbol/hooks/use-symbol-layout-prefs";

type Props = {
  layoutMode: LayoutMode;
  onLayoutModeChange: (mode: LayoutMode) => void;
  onOpenShortcuts: () => void;
};

/**
 * Desktop topbar: discover layout / drawing / shortcuts without memorizing keys.
 */
export function SymbolWorkbenchCapabilityStrip({
  layoutMode,
  onLayoutModeChange,
  onOpenShortcuts,
}: Props) {
  const t = useTranslations("symbolLayout");
  const [drawingOn, setDrawingOn] = useState(false);
  const [layoutChord, setLayoutChord] = useState("");
  const [drawChord, setDrawChord] = useState("");
  const [helpChord, setHelpChord] = useState("");

  useEffect(() => {
    const sync = () => {
      setDrawingOn(readChartUiSettings().showDrawingTools);
      setLayoutChord(chordLabelForAction("toggleLayoutMode"));
      setDrawChord(chordLabelForAction("toggleDrawingTools"));
      setHelpChord(chordLabelForAction("help"));
    };
    sync();
    return subscribeChartSettingsChanged(sync);
  }, []);

  function toggleDrawing() {
    const cur = readChartUiSettings();
    if (!cur.showDrawingTools) {
      void prefetchDrawingToolsAndChrome();
    }
    const next = { ...cur, showDrawingTools: !cur.showDrawingTools };
    writeChartUiSettings(next);
    setDrawingOn(next.showDrawingTools);
    queueMicrotask(() => notifyChartSettingsChanged());
  }

  const nextLayout: LayoutMode = layoutMode === "stack" ? "side" : "stack";
  const layoutTitle =
    layoutMode === "stack"
      ? `${t("capSwitchToSide")} (${layoutChord})`
      : `${t("capSwitchToStack")} (${layoutChord})`;
  const drawingTitle = drawingOn
    ? `${t("capDrawingHide")} (${drawChord})`
    : `${t("capDrawingShow")} (${drawChord})`;

  return (
    <div
      className="flex shrink-0 items-center gap-0.5"
      role="group"
      aria-label={t("capGroup")}
    >
      <CapBtn
        title={layoutTitle}
        ariaLabel={layoutTitle}
        onClick={() => onLayoutModeChange(nextLayout)}
        active={layoutMode === "stack"}
        chord={layoutChord}
      >
        <IconLayout className="h-4 w-4" />
      </CapBtn>
      <CapBtn
        title={drawingTitle}
        ariaLabel={drawingTitle}
        onClick={toggleDrawing}
        onPrefetch={() => {
          void prefetchDrawingToolsAndChrome();
        }}
        active={drawingOn}
        chord={drawChord}
        dataTour="tutorial-draw-toggle"
      >
        <IconDraw className="h-4 w-4" />
      </CapBtn>
      <CapBtn
        title={`${t("capShortcuts")} (${helpChord})`}
        ariaLabel={`${t("capShortcuts")} (${helpChord})`}
        onClick={onOpenShortcuts}
        onPrefetch={() => {
          void prefetchSymbolLayoutSettingsModal();
          void prefetchSymbolShortcutsHelp();
        }}
        chord={helpChord}
      >
        <IconKeys className="h-4 w-4" />
      </CapBtn>
    </div>
  );
}

function CapBtn({
  title,
  ariaLabel,
  onClick,
  onPrefetch,
  active,
  chord,
  dataTour,
  children,
}: {
  title: string;
  ariaLabel: string;
  onClick: () => void;
  onPrefetch?: () => void;
  active?: boolean;
  chord: string;
  dataTour?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      aria-pressed={active}
      data-tour={dataTour}
      onMouseEnter={onPrefetch}
      onFocus={onPrefetch}
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1 rounded-none px-1.5 text-[11px] tabular-nums transition ${
        active
          ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
          : "text-[var(--aw-ink-muted-80)] hover:bg-[var(--aw-parchment,var(--surface-2))] hover:text-[var(--foreground)]"
      }`}
    >
      {children}
      {chord ? (
        <span className="hidden max-w-[4.5rem] truncate text-[10px] opacity-80 xl:inline">
          {chord}
        </span>
      ) : null}
    </button>
  );
}

function IconLayout({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M9 4v16M3 10h6" />
    </svg>
  );
}

function IconDraw({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden
    >
      <path d="M4 20l4.5-1.5L19 8l-3-3L5.5 15.5 4 20z" />
      <path d="M14.5 6.5l3 3" />
    </svg>
  );
}

function IconKeys({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden
    >
      <rect x="3" y="7" width="18" height="12" rx="1" />
      <path d="M7 11h2M11 11h2M15 11h2M8 15h8" />
    </svg>
  );
}
