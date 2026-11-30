"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import {
  DEFAULT_CHART_UI_SETTINGS,
  readChartUiSettings,
  writeChartUiSettings,
  type ChartPriceAdjust,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import { QtSelect } from "@/components/ui/qt-select";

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
    <div className="flex items-start justify-between gap-3 border-b border-[var(--aw-hairline,var(--border))] py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-[13px] text-[var(--foreground)]">{label}</p>
        {hint ? (
          <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--muted)]">
            {hint}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-none border transition ${
          checked
            ? "border-[var(--brand)] bg-[var(--brand)]"
            : "border-[var(--border)] bg-[var(--surface-2)]"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3.5 w-3.5 bg-[var(--panel)] transition ${
            checked ? "left-[1.05rem]" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}

const CHART_SETTINGS_EVENT = "qstock-chart-settings";

export function notifyChartSettingsChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CHART_SETTINGS_EVENT));
}

export function subscribeChartSettingsChanged(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHART_SETTINGS_EVENT, handler);
  return () => window.removeEventListener(CHART_SETTINGS_EVENT, handler);
}

/** Chart display prefs (localStorage) — used by workbench settings → 图表设置. */
export function SettingsChartForm() {
  const t = useTranslations("symbolLayout");
  const tSymbol = useTranslations("symbol");
  const [prefs, setPrefs] = useState<ChartUiSettings>(() =>
    readChartUiSettings(),
  );

  const patch = useCallback((partial: Partial<ChartUiSettings>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...partial };
      writeChartUiSettings(next);
      notifyChartSettingsChanged();
      return next;
    });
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
        checked={prefs.includeExtendedHours}
        onChange={(v) => patch({ includeExtendedHours: v })}
        label={tSymbol("chartExtendedHours")}
        hint={tSymbol("chartExtendedHoursHint")}
      />

      <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
        <span className="block text-[13px] text-[var(--foreground)]">
          {tSymbol("chartAdjustLabel")}
        </span>
        <QtSelect
          value={prefs.priceAdjust}
          onChange={(v) => patch({ priceAdjust: v as ChartPriceAdjust })}
          options={[
            { value: "forward", label: tSymbol("chartAdjustForward") },
            { value: "backward", label: tSymbol("chartAdjustBackward") },
            { value: "none", label: tSymbol("chartAdjustNone") },
          ]}
        />
      </div>

      <button
        type="button"
        className="mt-3 text-[12px] text-[var(--muted)] hover:text-[var(--foreground)]"
        onClick={() => {
          writeChartUiSettings({ ...DEFAULT_CHART_UI_SETTINGS });
          setPrefs({ ...DEFAULT_CHART_UI_SETTINGS });
          notifyChartSettingsChanged();
        }}
      >
        {t("chartSettingsReset")}
      </button>
    </div>
  );
}
