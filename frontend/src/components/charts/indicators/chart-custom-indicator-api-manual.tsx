"use client";

type Row = { sig: string; descKey: string };

const CONTRACT: Row[] = [
  { sig: "export const meta", descKey: "indicatorCustomManualMeta" },
  {
    sig: "export function calc(bars, api)",
    descKey: "indicatorCustomManualCalc",
  },
];

const SERIES: Row[] = [
  {
    sig: "api.close / open / high / low / volume(bars)",
    descKey: "indicatorCustomManualSeries",
  },
  { sig: "api.hl2 / hlc3(bars)", descKey: "indicatorCustomManualHl" },
];

const TRANSFORMS: Row[] = [
  { sig: "api.sma(series, period)", descKey: "indicatorCustomManualSma" },
  { sig: "api.ema(series, period)", descKey: "indicatorCustomManualEma" },
  {
    sig: "api.highest / lowest(series, period)",
    descKey: "indicatorCustomManualHlWin",
  },
  {
    sig: "api.change(series, period?)",
    descKey: "indicatorCustomManualChange",
  },
  { sig: "api.roc(series, period)", descKey: "indicatorCustomManualRoc" },
  { sig: "api.atr(bars, period)", descKey: "indicatorCustomManualAtr" },
  { sig: "api.lines(bars, map)", descKey: "indicatorCustomManualLines" },
];

const EXAMPLE = `export const meta = {
  pane: "separate",
  figures: [{ key: "sma", title: "SMA: ", type: "line" }],
};

export function calc(bars, api) {
  const c = api.close(bars);
  return api.lines(bars, { sma: api.sma(c, 20) });
}`;

type Props = {
  title: string;
  closeLabel: string;
  t: (key: string) => string;
  onClose: () => void;
};

function Section({
  heading,
  rows,
  t,
}: {
  heading: string;
  rows: Row[];
  t: (key: string) => string;
}) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[11px] font-medium text-[var(--foreground)]">
        {heading}
      </h3>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li key={row.sig} className="text-[11px] leading-snug">
            <code className="font-mono text-[var(--brand-text)]">{row.sig}</code>
            <p className="mt-0.5 text-[var(--muted)]">{t(row.descKey)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Dock-side API reference — fixed helpers only, not a free-form IDE. */
export function ChartCustomIndicatorApiManual({
  title,
  closeLabel,
  t,
  onClose,
}: Props) {
  return (
    <aside
      className="flex w-[min(100%,16.5rem)] shrink-0 flex-col border-l border-[var(--aw-hairline,var(--border))] bg-[var(--panel)]"
      aria-label={title}
    >
      <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-2.5">
        <span className="min-w-0 truncate text-[11px] font-medium text-[var(--foreground)]">
          {title}
        </span>
        <span className="shrink-0 text-[10px] tabular-nums text-[var(--muted)]">
          F1
        </span>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--foreground)]"
          aria-label={closeLabel}
        >
          <svg
            className="h-3 w-3"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-2.5 py-2 qt-scroll">
        <p className="text-[11px] leading-relaxed text-[var(--muted)]">
          {t("indicatorCustomManualIntro")}
        </p>
        <Section
          heading={t("indicatorCustomManualContract")}
          rows={CONTRACT}
          t={t}
        />
        <Section
          heading={t("indicatorCustomManualSeriesH")}
          rows={SERIES}
          t={t}
        />
        <Section
          heading={t("indicatorCustomManualTransformH")}
          rows={TRANSFORMS}
          t={t}
        />
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-medium text-[var(--foreground)]">
            {t("indicatorCustomManualExample")}
          </h3>
          <pre className="overflow-x-auto border border-[var(--aw-hairline,var(--border))] bg-[var(--surface-2)] p-2 font-mono text-[10px] leading-relaxed text-[var(--foreground)]">
            {EXAMPLE}
          </pre>
        </section>
      </div>
    </aside>
  );
}
