"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  DEFAULT_CHART_UI_SETTINGS,
  readChartUiSettings,
  resolveCandleType,
  writeChartUiSettings,
  type ChartCandleType,
  type ChartPriceAdjust,
  type ChartUiSettings,
} from "@/components/charts/candle-chart-settings";
import type { IndicatorFlags } from "@/components/charts/candle-chart-overlays";
import {
  CHART_TYPE_LABEL_KEY,
  CHART_TYPE_OPTIONS,
} from "@/components/charts/candle-chart-type-options";
import { ChartTypeIcon } from "@/components/charts/candle-chart-type-icons";
import { usePreference } from "@/components/providers/preference-provider";
import { ChangeColorSchemeIcon } from "@/components/settings/change-color-scheme-icon";
import { QtSelect } from "@/components/ui/qt-select";
import { QtSwitch } from "@/components/ui/qt-switch";
import { emitSymbolShortcut } from "@/lib/shortcuts/bus";

const INDICATOR_KEYS = [
  ["ma", "MA"],
  ["ema", "EMA"],
  ["boll", "BOLL"],
  ["rsi", "RSI"],
  ["macd", "MACD"],
] as const;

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

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="pb-1.5 pt-1 text-[11px] font-medium text-[var(--muted)]">
      {children}
    </p>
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

const chipClass =
  "border px-2.5 py-1.5 text-[12px] border-[var(--border)] text-[var(--muted)] data-[active=true]:border-[var(--brand)] data-[active=true]:bg-[var(--brand-soft)] data-[active=true]:text-[var(--brand-text)]";

type SettingsChartFormProps = {
  /** When true, omit in-form reset (modal footer owns it). */
  hideReset?: boolean;
};

/** Chart display prefs (localStorage) — used by workbench settings → 图表设置. */
export function SettingsChartForm({ hideReset = false }: SettingsChartFormProps = {}) {
  const t = useTranslations("symbolLayout");
  const tSymbol = useTranslations("symbol");
  const { changeColorScheme, setChangeColorScheme } = usePreference();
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

  const toggleIndicator = useCallback((key: keyof IndicatorFlags) => {
    setPrefs((prev) => {
      const next: ChartUiSettings = {
        ...prev,
        indicators: { ...prev.indicators, [key]: !prev.indicators[key] },
      };
      writeChartUiSettings(next);
      return next;
    });
    queueMicrotask(() => notifyChartSettingsChanged());
  }, []);

  const activeChartType = resolveCandleType(prefs, "D");

  return (
    <div className="settings-ui space-y-1">
      <div className="pb-2">
        <p className="text-[12px] leading-relaxed text-[var(--muted)]">
          {t("chartSettingsHint")}
        </p>
      </div>

      <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
        <span className="block text-[13px] text-[var(--foreground)]">
          {tSymbol("chartTypeLabel")}
        </span>
        <QtSelect
          value={activeChartType}
          onChange={(v) => patch({ chartType: v as ChartCandleType })}
          aria-label={tSymbol("chartTypeLabel")}
          options={CHART_TYPE_OPTIONS.map((type) => ({
            value: type,
            label: tSymbol(CHART_TYPE_LABEL_KEY[type].full),
            icon: <ChartTypeIcon type={type} className="h-3.5 w-3.5" />,
          }))}
        />
      </div>

      <section className="border-b border-[var(--aw-hairline,var(--border))] py-3">
        <SectionTitle>{tSymbol("chartSettingsColors")}</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: "cn" as const, label: tSymbol("chartColorCn") },
              { id: "us" as const, label: tSymbol("chartColorUs") },
            ] as const
          ).map((opt) => {
            const selected = changeColorScheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setChangeColorScheme(opt.id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-none border px-2.5 py-2 text-[12px] transition ${
                  selected
                    ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "border-[var(--border)] text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                <ChangeColorSchemeIcon scheme={opt.id} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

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

      <section className="border-b border-[var(--aw-hairline,var(--border))] py-3">
        <SectionTitle>{tSymbol("indicators")}</SectionTitle>
        <div className="flex flex-wrap gap-1.5">
          {INDICATOR_KEYS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleIndicator(key)}
              data-active={prefs.indicators[key]}
              className={chipClass}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <div className="border-b border-[var(--aw-hairline,var(--border))] py-1">
        <button
          type="button"
          onClick={() => emitSymbolShortcut("clearDrawings")}
          className="flex w-full py-2.5 text-left text-[13px] text-[var(--foreground)] hover:text-[var(--brand-text)]"
        >
          {tSymbol("drawClear")}
        </button>
        <button
          type="button"
          onClick={() => {
            emitSymbolShortcut("toggleFullscreen");
          }}
          className="flex w-full py-2.5 text-left text-[13px] text-[var(--foreground)] hover:text-[var(--brand-text)]"
        >
          {tSymbol("fullscreen")}
        </button>
      </div>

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
