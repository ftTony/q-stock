"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  DEFAULT_CHART_UI_SETTINGS,
  readChartUiSettings,
  writeChartUiSettings,
  type ChartPriceAdjust,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import {
  notifyChartSettingsChanged,
  subscribeChartSettingsChanged,
} from "@/components/charts/chart-settings-events";
import { SettingsChartAxisSection } from "@/components/settings/settings-chart-axis-section";
import { QtSwitch } from "@/components/ui/qt-switch";

export {
  notifyChartSettingsChanged,
  subscribeChartSettingsChanged,
} from "@/components/charts/chart-settings-events";

const PRICE_ADJUST_OPTIONS: readonly {
  value: ChartPriceAdjust;
  labelKey: "chartAdjustForward" | "chartAdjustBackward" | "chartAdjustNone";
}[] = [
  { value: "forward", labelKey: "chartAdjustForward" },
  { value: "backward", labelKey: "chartAdjustBackward" },
  { value: "none", labelKey: "chartAdjustNone" },
];

function ToggleRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--aw-hairline,var(--border))] py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-[13px] text-[var(--foreground)]">{label}</p>
        {hint ? (
          <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--muted)]">
            {hint}
          </p>
        ) : null}
      </div>
      <QtSwitch checked={checked} onChange={onChange} aria-label={label} />
    </div>
  );
}

/** Read-only preference note (no control) — same density as ToggleRow. */
function HintRow({ label, hint }: { label: string; hint: string }) {
  return (
    <div className="border-b border-[var(--aw-hairline,var(--border))] py-3 last:border-b-0">
      <p className="text-[13px] text-[var(--foreground)]">{label}</p>
      <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--muted)]">
        {hint}
      </p>
    </div>
  );
}

type SettingsChartFormProps = {
  /** When true, omit in-form reset (modal footer owns it). */
  hideReset?: boolean;
};

/** Chart display prefs (localStorage) — used by workbench settings → 图表设置. */
export function SettingsChartForm({ hideReset = false }: SettingsChartFormProps = {}) {
  const t = useTranslations("symbolLayout");
  const tSymbol = useTranslations("symbol");
  const [prefs, setPrefs] = useState<ChartUiSettings>(() =>
    readChartUiSettings(),
  );

  useEffect(() => {
    return subscribeChartSettingsChanged(() => {
      setPrefs(readChartUiSettings());
    });
  }, []);

  const patch = useCallback((partial: Partial<ChartUiSettings>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...partial };
      writeChartUiSettings(next);
      return next;
    });
    // Never notify inside the setState updater — that updates SymbolChartSection
    // while React is still rendering SettingsChartForm.
    queueMicrotask(() => notifyChartSettingsChanged());
  }, []);

  return (
    <div className="settings-ui space-y-1">
      <div className="pb-2">
        <p className="text-[12px] leading-relaxed text-[var(--muted)]">
          {t("chartSettingsHint")}
        </p>
      </div>

      <ToggleRow
        checked={prefs.showTradeMarkers}
        onChange={(v) => patch({ showTradeMarkers: v })}
        label={tSymbol("chartShowTradeMarks")}
      />
      <ToggleRow
        checked={prefs.showCorporateEvents}
        onChange={(v) => patch({ showCorporateEvents: v })}
        label={tSymbol("chartShowCorpEvents")}
      />
      <ToggleRow
        checked={prefs.showDrawingTools}
        onChange={(v) => patch({ showDrawingTools: v })}
        label={tSymbol("chartShowDrawingTools")}
        hint={tSymbol("chartShowDrawingToolsHint")}
      />
      <ToggleRow
        checked={prefs.showWatermark}
        onChange={(v) => patch({ showWatermark: v })}
        label={tSymbol("chartShowWatermark")}
        hint={tSymbol("chartShowWatermarkHint")}
      />
      <ToggleRow
        checked={prefs.showViewControls}
        onChange={(v) => patch({ showViewControls: v })}
        label={tSymbol("chartShowViewControls")}
        hint={tSymbol("chartShowViewControlsHint")}
      />
      <ToggleRow
        checked={prefs.includeExtendedHours}
        onChange={(v) => patch({ includeExtendedHours: v })}
        label={tSymbol("chartExtendedHours")}
        hint={tSymbol("chartExtendedHoursHint")}
      />
      <HintRow
        label={tSymbol("chartTimeDisplay")}
        hint={tSymbol("chartTimeDisplayHint")}
      />

      <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
        <span className="block text-[13px] text-[var(--foreground)]">
          {tSymbol("chartAdjustLabel")}
        </span>
        <div
          role="radiogroup"
          aria-label={tSymbol("chartAdjustLabel")}
          className="grid grid-cols-3 gap-1.5"
        >
          {PRICE_ADJUST_OPTIONS.map((opt) => {
            const selected = prefs.priceAdjust === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => patch({ priceAdjust: opt.value })}
                className={`inline-flex h-9 items-center justify-center rounded-none border px-2 text-[12px] transition ${
                  selected
                    ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {tSymbol(opt.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      <SettingsChartAxisSection prefs={prefs} onPatch={patch} />

      {hideReset ? null : (
        <button
          type="button"
          className="mt-3 text-[12px] text-[var(--muted)] hover:text-[var(--foreground)]"
          onClick={() => {
            writeChartUiSettings({ ...DEFAULT_CHART_UI_SETTINGS });
            setPrefs({
              ...DEFAULT_CHART_UI_SETTINGS,
              indicators: { ...DEFAULT_CHART_UI_SETTINGS.indicators },
            });
            queueMicrotask(() => notifyChartSettingsChanged());
          }}
        >
          {t("chartSettingsReset")}
        </button>
      )}
    </div>
  );
}
