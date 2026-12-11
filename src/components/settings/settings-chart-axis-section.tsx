"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  DRAWING_LINE_WIDTHS,
  DRAWING_STYLE_COLORS,
} from "@/components/charts/drawing/chart-user-drawing";
import type {
  ChartCrosshairStyle,
  ChartUiSettings,
  ChartYAxisSideScale,
} from "@/components/charts/candle-chart-settings";
import { QtSwitch } from "@/components/ui/qt-switch";

const SIDE_SCALE_OPTIONS: readonly ChartYAxisSideScale[] = [
  "normal",
  "percentage",
  "off",
];

/** Segmented chips: one outer hairline + internal dividers (no double borders). */
function SegmentRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const cols =
    options.length <= 2
      ? "grid-cols-2"
      : options.length === 3
        ? "grid-cols-3"
        : "grid-cols-4";
  return (
    <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
      <span className="block text-[13px] text-[var(--foreground)]">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className={`grid ${cols} divide-x divide-[var(--aw-hairline,var(--border))] border border-[var(--aw-hairline,var(--border))]`}
      >
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt.value)}
              className={`inline-flex h-9 items-center justify-center px-2 text-[12px] ${
                selected
                  ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                  : "bg-transparent text-[var(--muted)] hover:text-[var(--foreground)]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Props = {
  prefs: ChartUiSettings;
  onPatch: (partial: Partial<ChartUiSettings>) => void;
};

function ToggleRow({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[var(--aw-hairline,var(--border))] py-3 last:border-b-0">
      <p className="min-w-0 text-[13px] text-[var(--foreground)]">{label}</p>
      <QtSwitch checked={checked} onChange={onChange} aria-label={label} />
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="pb-1.5 pt-3 text-[11px] font-medium text-[var(--muted)]">
      {children}
    </p>
  );
}

function ColorRow({
  label,
  value,
  onChange,
  autoLabel,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  autoLabel: string;
}) {
  const auto = value.length === 0;
  return (
    <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
      <span className="block text-[13px] text-[var(--foreground)]">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={auto}
          onClick={() => onChange("")}
          className={`inline-flex h-7 items-center rounded-none border border-[var(--aw-hairline,var(--border))] px-2 text-[11px] ${
            auto
              ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
              : "text-[var(--muted)] hover:text-[var(--foreground)]"
          }`}
        >
          {autoLabel}
        </button>
        {DRAWING_STYLE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={!auto && value.toLowerCase() === c.toLowerCase()}
            onClick={() => onChange(c)}
            className={`h-5 w-5 rounded-none border ${
              !auto && value.toLowerCase() === c.toLowerCase()
                ? "border-[var(--foreground)]"
                : "border-transparent"
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );
}

function sideScaleLabel(
  scale: ChartYAxisSideScale,
  t: (key: string) => string,
): string {
  if (scale === "percentage") return t("chartYAxisScalePercent");
  if (scale === "off") return t("chartYAxisScaleOff");
  return t("chartYAxisScaleNormal");
}

/** Axis / crosshair / last-price prefs for chart settings. */
export function SettingsChartAxisSection({ prefs, onPatch }: Props) {
  const t = useTranslations("symbol");

  const sideOptions = SIDE_SCALE_OPTIONS.map((value) => ({
    value,
    label: sideScaleLabel(value, t),
  }));

  const patchSide = (
    side: "yAxisLeftScale" | "yAxisRightScale",
    next: ChartYAxisSideScale,
  ) => {
    const other =
      side === "yAxisLeftScale" ? prefs.yAxisRightScale : prefs.yAxisLeftScale;
    // Keep at least one axis visible.
    if (next === "off" && other === "off") return;
    onPatch({ [side]: next });
  };

  return (
    <section className="pt-1">
      <SectionTitle>{t("chartAxisSection")}</SectionTitle>

      <SegmentRow<ChartYAxisSideScale>
        label={t("chartYAxisRightScale")}
        value={prefs.yAxisRightScale}
        onChange={(v) => patchSide("yAxisRightScale", v)}
        options={sideOptions}
      />
      <SegmentRow<ChartYAxisSideScale>
        label={t("chartYAxisLeftScale")}
        value={prefs.yAxisLeftScale}
        onChange={(v) => patchSide("yAxisLeftScale", v)}
        options={sideOptions}
      />

      <ToggleRow
        checked={prefs.yAxisReverse}
        onChange={(v) => onPatch({ yAxisReverse: v })}
        label={t("chartAxisReverse")}
      />
      <ToggleRow
        checked={prefs.showLastPriceLine}
        onChange={(v) => onPatch({ showLastPriceLine: v })}
        label={t("chartLastPriceLine")}
      />
      <ToggleRow
        checked={prefs.showLastPriceLabel}
        onChange={(v) => onPatch({ showLastPriceLabel: v })}
        label={t("chartLastPriceLabel")}
      />
      <ToggleRow
        checked={prefs.showYAxisTickLabels}
        onChange={(v) => onPatch({ showYAxisTickLabels: v })}
        label={t("chartYAxisTickLabels")}
      />
      <ToggleRow
        checked={prefs.showIndicatorLastValue}
        onChange={(v) => onPatch({ showIndicatorLastValue: v })}
        label={t("chartIndicatorLastValue")}
      />

      <ColorRow
        label={t("chartYAxisBorderColor")}
        value={prefs.yAxisBorderColor}
        onChange={(v) => onPatch({ yAxisBorderColor: v })}
        autoLabel={t("chartColorAuto")}
      />

      <SectionTitle>{t("chartCrosshairSection")}</SectionTitle>

      <ColorRow
        label={t("chartCrosshairColor")}
        value={prefs.crosshairColor}
        onChange={(v) => onPatch({ crosshairColor: v })}
        autoLabel={t("chartColorAuto")}
      />

      <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
        <span className="block text-[13px] text-[var(--foreground)]">
          {t("chartCrosshairWidth")}
        </span>
        <div
          role="radiogroup"
          aria-label={t("chartCrosshairWidth")}
          className="flex divide-x divide-[var(--aw-hairline,var(--border))] border border-[var(--aw-hairline,var(--border))]"
        >
          {DRAWING_LINE_WIDTHS.map((w) => {
            const selected = prefs.crosshairSize === w;
            return (
              <button
                key={w}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onPatch({ crosshairSize: w })}
                className={`inline-flex h-8 min-w-8 flex-1 items-center justify-center px-2 text-[12px] tabular-nums ${
                  selected
                    ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {w}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5 border-b border-[var(--aw-hairline,var(--border))] py-3">
        <span className="block text-[13px] text-[var(--foreground)]">
          {t("chartCrosshairStyle")}
        </span>
        <div
          role="radiogroup"
          aria-label={t("chartCrosshairStyle")}
          className="grid grid-cols-2 divide-x divide-[var(--aw-hairline,var(--border))] border border-[var(--aw-hairline,var(--border))]"
        >
          {(
            [
              { value: "solid" as ChartCrosshairStyle, labelKey: "drawStyleSolid" },
              {
                value: "dashed" as ChartCrosshairStyle,
                labelKey: "drawStyleDashed",
              },
            ] as const
          ).map((opt) => {
            const selected = prefs.crosshairStyle === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onPatch({ crosshairStyle: opt.value })}
                className={`inline-flex h-9 items-center justify-center px-2 text-[12px] ${
                  selected
                    ? "bg-[var(--brand-soft)] text-[var(--brand-text)]"
                    : "text-[var(--muted)] hover:text-[var(--foreground)]"
                }`}
              >
                {t(opt.labelKey)}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
