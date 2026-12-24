"use client";

import { useTranslations } from "next-intl";

type Clause = Record<string, unknown>;

function clauseLine(c: Clause, t: (k: string, v?: Record<string, string | number>) => string): string {
  const type = String(c.type ?? "");
  if (type === "ma_cross") {
    return t("ruleMaCross", {
      fast: Number(c.fast),
      slow: Number(c.slow),
      dir: c.direction === "up" ? t("ruleUp") : t("ruleDown"),
    });
  }
  if (type === "break_high") {
    return t("ruleBreakHigh", { n: Number(c.lookback) });
  }
  if (type === "stop_pct") {
    return t("ruleStopPct", { pct: Number(c.pct) });
  }
  if (type === "take_profit_pct") {
    return t("ruleTakePct", { pct: Number(c.pct) });
  }
  if (type === "hold_bars") {
    return t("ruleHoldBars", { bars: Number(c.bars) });
  }
  if (type === "price_vs_ma") {
    return t("rulePriceVsMa", {
      period: Number(c.period),
      op: c.op === "gt" ? ">" : "<",
    });
  }
  if (type === "price_level") {
    return t("rulePriceLevel", {
      op: String(c.op),
      price: Number(c.price),
    });
  }
  return type || "—";
}

type RulesShape = {
  entry?: Clause[];
  exit?: Clause[];
  sizing?: { mode?: string; notional?: number; riskPercent?: number; qty?: number };
  market?: string;
};

type TFn = (k: string, v?: Record<string, string | number>) => string;

function sizingDetail(r: RulesShape["sizing"]): string {
  if (!r) return "—";
  if (r.notional != null) return `$${r.notional}`;
  if (r.riskPercent != null) return `${r.riskPercent}%`;
  if (r.qty != null) return String(r.qty);
  return "—";
}

/** Compact 2–3 lines for pickers / cards (entry · exit · sizing). */
export function StrategyRulesCompact({ rules }: { rules: unknown }) {
  const t = useTranslations("strategies");
  const r = (rules ?? {}) as RulesShape;
  const entry = (r.entry ?? []).slice(0, 2).map((c) => clauseLine(c, t as TFn));
  const exit = (r.exit ?? []).slice(0, 1).map((c) => clauseLine(c, t as TFn));
  const lines: Array<{ label: string; text: string }> = [];
  if (entry.length) {
    lines.push({ label: t("entryRules"), text: entry.join(" · ") });
  }
  if (exit.length) {
    lines.push({ label: t("exitRules"), text: exit.join(" · ") });
  }
  if (r.sizing) {
    lines.push({
      label: t("sizingShort"),
      text: `${r.sizing.mode ?? "—"} · ${sizingDetail(r.sizing)}`,
    });
  }
  if (!lines.length) {
    return (
      <p className="text-[11px] leading-snug text-[var(--muted)]">{t("rulesEmpty")}</p>
    );
  }
  return (
    <dl className="space-y-1">
      {lines.map((line) => (
        <div key={line.label} className="flex gap-2 text-[11px] leading-snug">
          <dt className="w-8 shrink-0 text-[var(--muted)]">{line.label}</dt>
          <dd className="min-w-0 text-[var(--foreground)]">{line.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StrategyRulesSummary({ rules }: { rules: unknown }) {
  const t = useTranslations("strategies");
  const r = (rules ?? {}) as RulesShape;

  return (
    <div className="space-y-3">
      <div>
        <p className="aw-caption">{t("entryRules")}</p>
        <ul className="mt-1.5 space-y-1">
          {(r.entry ?? []).map((c, i) => (
            <li
              key={i}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-2)]/40 px-2.5 py-1.5 text-[13px] leading-snug tracking-[-0.08px] text-[var(--aw-ink,var(--foreground))]"
            >
              {clauseLine(c, t)}
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="aw-caption">{t("exitRules")}</p>
        <ul className="mt-1.5 space-y-1">
          {(r.exit ?? []).map((c, i) => (
            <li
              key={i}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-2)]/40 px-2.5 py-1.5 text-[13px] leading-snug tracking-[-0.08px] text-[var(--aw-ink,var(--foreground))]"
            >
              {clauseLine(c, t)}
            </li>
          ))}
        </ul>
      </div>
      {r.sizing ? (
        <p className="aw-caption">
          {t("sizingLine", {
            mode: r.sizing.mode ?? "—",
            detail: sizingDetail(r.sizing),
          })}
        </p>
      ) : null}
    </div>
  );
}
