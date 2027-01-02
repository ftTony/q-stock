"use client";

import { useTranslations } from "next-intl";
import { PaginatedList } from "@/components/ui/paginated-list";
import { coerceErrorText } from "@/lib/strategy/replay-errors";

const TRADE_PAGE_SIZE = 10;

export type ReplayEvidenceView = {
  symbol?: string;
  assetType?: string;
  rangeFrom?: string;
  rangeTo?: string;
  adjust?: string;
  fill?: string;
  slipBps?: number;
  initialCash?: number;
  barCount?: number;
  maxBars?: number;
  generatedAt?: string;
  disclaimer?: string;
};

export type ReplayResultView = {
  totalReturnPct?: number;
  maxDrawdownPct?: number;
  tradeCount?: number;
  winRate?: number | null;
  buyHoldReturnPct?: number;
  sharpeRatio?: number | null;
  calmarRatio?: number | null;
  assumptions?: Record<string, unknown>;
  evidence?: ReplayEvidenceView;
  walkForward?: {
    status?: string;
    foldCount?: number;
    folds?: Array<{
      fold: number;
      metrics?: { totalReturnPct?: number; maxDrawdownPct?: number };
    }>;
    message?: string;
  };
  equityCurve?: Array<{ t: number; equity: number; buyHold: number }>;
  trades?: Array<{
    side: string;
    time: number;
    price: number;
    qty: number;
  }>;
};

function fmtPct(n?: number) {
  if (n == null || !Number.isFinite(n)) return "—";
  const s = `${n.toFixed(2)}%`;
  return n > 0 ? `+${s}` : s;
}

function fmtRatio(n?: number | null) {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(2);
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down" | "neutral";
}) {
  const color =
    tone === "up"
      ? "text-[var(--up)]"
      : tone === "down"
        ? "text-[var(--down)]"
        : "text-[var(--foreground)]";
  return (
    <div className="border-b border-[var(--border)] px-3 py-3 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
      <div className="text-[11px] text-[var(--muted)]">{label}</div>
      <div className={`mt-1 text-xl font-semibold tabular-nums ${color}`}>
        {value}
      </div>
    </div>
  );
}

function EquityChart({
  equity,
  buyHold,
}: {
  equity: number[];
  buyHold: number[];
}) {
  const w = 560;
  const h = 160;
  const all = [...equity, ...buyHold];
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const path = (arr: number[]) =>
    arr
      .map((v, i) => {
        const x = (i / Math.max(1, arr.length - 1)) * w;
        const y = h - ((v - min) / span) * (h - 8) - 4;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-40 w-full text-[var(--brand)]">
      <path
        d={path(buyHold)}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.28}
        strokeWidth={1.4}
        strokeDasharray="4 3"
      />
      <path d={path(equity)} fill="none" stroke="currentColor" strokeWidth={1.8} />
    </svg>
  );
}

export function StrategyReplayPanel({
  status,
  error,
  result,
}: {
  status: string;
  error: string | null | unknown;
  result: ReplayResultView | null;
}) {
  const t = useTranslations("strategies");

  if (status === "pending" || status === "running") {
    return (
      <div className="flex flex-col items-center gap-4 px-2 py-2">
        <div className="max-w-sm text-center">
          <p className="text-[13px] font-medium text-[var(--foreground)]">
            {t("replayRunning")}
          </p>
          <p className="mt-1 text-[12px] leading-snug text-[var(--muted)]">
            {t("replayRunningHint")}
          </p>
        </div>
        <div
          className="h-[2px] w-full max-w-[16rem] overflow-hidden bg-[var(--border)]"
          role="progressbar"
          aria-busy="true"
          aria-valuetext={t("replayRunning")}
        >
          <div className="qt-indeterminate-bar" />
        </div>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <p className="px-2 py-2 text-center text-[13px] text-[var(--down)]">
        {coerceErrorText(error, t("replayFailed"))}
      </p>
    );
  }

  if (!result) return null;

  const ret = result.totalReturnPct ?? 0;
  const dd = result.maxDrawdownPct ?? 0;

  return (
    <div className="space-y-3">
      <div className="rounded-none border border-[var(--border)] bg-[var(--panel)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[13px] font-medium">{t("equityCurve")}</h3>
          <span className="text-[10px] text-[var(--muted)]">
            {t("vsBuyHold")}
          </span>
        </div>
        {result.equityCurve && result.equityCurve.length > 1 ? (
          <EquityChart
            equity={result.equityCurve.map((p) => p.equity)}
            buyHold={result.equityCurve.map((p) => p.buyHold)}
          />
        ) : (
          <p className="py-8 text-center text-xs text-[var(--muted)]">—</p>
        )}
        <p className="mt-2 rounded-none bg-[var(--brand-soft)] px-2.5 py-1.5 text-[11px] text-[var(--brand-text)]">
          {t("maxDd")}: {fmtPct(dd)}
        </p>
      </div>

      <div className="overflow-hidden rounded-none border border-[var(--border)] bg-[var(--panel)]">
        <div className="grid grid-cols-2 sm:grid-cols-3">
          <Metric
            label={t("return")}
            value={fmtPct(result.totalReturnPct)}
            tone={ret >= 0 ? "up" : "down"}
          />
          <Metric
            label={t("maxDd")}
            value={fmtPct(result.maxDrawdownPct)}
            tone="down"
          />
          <Metric
            label={t("winRate")}
            value={
              result.winRate != null ? `${result.winRate.toFixed(1)}%` : "—"
            }
          />
          <Metric
            label={t("trades")}
            value={String(result.tradeCount ?? 0)}
          />
          <Metric label={t("sharpe")} value={fmtRatio(result.sharpeRatio)} />
          <Metric label={t("calmar")} value={fmtRatio(result.calmarRatio)} />
        </div>
        <div className="border-t border-[var(--border)] px-3 py-2 text-[11px] text-[var(--muted)]">
          {t("buyHold")}:{" "}
          <span
            className={`font-medium tabular-nums ${
              (result.buyHoldReturnPct ?? 0) >= 0
                ? "text-[var(--up)]"
                : "text-[var(--down)]"
            }`}
          >
            {fmtPct(result.buyHoldReturnPct)}
          </span>
          <span className="mx-1.5 text-[var(--border)]">·</span>
          {t("riskRatioHint")}
        </div>
      </div>

      {result.evidence ? (
        <div className="rounded-none border border-[var(--border)] bg-[var(--panel)] px-3 py-2.5 text-[11px] leading-relaxed text-[var(--muted)]">
          <div className="mb-1 font-medium text-[var(--foreground)]">
            {t("evidenceTitle")}
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
            <div>
              <dt className="inline text-[var(--muted)]">{t("symbol")}: </dt>
              <dd className="inline tabular-nums">
                {String(result.evidence.symbol ?? "—")}
              </dd>
            </div>
            <div>
              <dt className="inline">{t("from")}/{t("to")}: </dt>
              <dd className="inline tabular-nums">
                {String(result.evidence.rangeFrom ?? "—").slice(0, 10)} →{" "}
                {String(result.evidence.rangeTo ?? "—").slice(0, 10)}
              </dd>
            </div>
            <div>
              <dt className="inline">{t("evidenceAdjust")}: </dt>
              <dd className="inline">{String(result.evidence.adjust ?? "forward")}</dd>
            </div>
            <div>
              <dt className="inline">{t("assumptions")}: </dt>
              <dd className="inline">
                fill={String(result.evidence.fill ?? "signal_close")}, slip=
                {String(result.evidence.slipBps ?? 5)}bps
              </dd>
            </div>
            <div>
              <dt className="inline">{t("evidenceBars")}: </dt>
              <dd className="inline tabular-nums">
                {String(result.evidence.barCount ?? "—")} / max{" "}
                {String(result.evidence.maxBars ?? 800)}
              </dd>
            </div>
            <div>
              <dt className="inline">{t("evidenceGenerated")}: </dt>
              <dd className="inline tabular-nums">
                {String(result.evidence.generatedAt ?? "—").slice(0, 19)}
              </dd>
            </div>
          </dl>
        </div>
      ) : result.assumptions ? (
        <p className="text-[11px] text-[var(--muted)]">
          {t("assumptions")}: fill=
          {String(result.assumptions.fill ?? "signal_close")}, slip=
          {String(result.assumptions.slipBps ?? 5)}bps, bars=
          {String(result.assumptions.barCount ?? "—")}
          <span className="mt-1 block text-[var(--brand-text)]">
            {t("evidenceRerunHint")}
          </span>
        </p>
      ) : (
        <p className="text-[11px] text-[var(--muted)]">{t("evidenceRerunHint")}</p>
      )}

      {result.walkForward?.folds?.length ? (
        <div className="rounded-none border border-[var(--border)] bg-[var(--panel)] px-3 py-2.5">
          <div className="mb-1.5 text-[12px] font-medium">
            {t("miningWalkForward")}
          </div>
          <ul className="space-y-1 text-[11px] text-[var(--muted)]">
            {result.walkForward.folds.map((f) => (
              <li key={f.fold} className="flex justify-between tabular-nums">
                <span>{t("miningFold", { n: f.fold })}</span>
                <span>
                  {fmtPct(f.metrics?.totalReturnPct)} / DD{" "}
                  {fmtPct(f.metrics?.maxDrawdownPct)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {result.trades && result.trades.length > 0 ? (
        <div className="overflow-hidden rounded-none border border-[var(--border)] bg-[var(--panel)]">
          <div className="border-b border-[var(--border)] px-3 py-2.5 text-[14px] font-medium">
            {t("tradeList")}
            <span className="ml-2 text-[13px] font-normal text-[var(--muted)]">
              {result.trades.length}
            </span>
          </div>
          <div className="px-1 pb-2 pt-0 sm:px-2">
            <PaginatedList
              items={result.trades}
              pageSize={TRADE_PAGE_SIZE}
              resetKey={`${result.trades.length}-${result.trades[0]?.time ?? 0}`}
              variant="compact"
              dense
              listClassName="divide-y divide-[var(--border)]"
              renderItem={(tr, i) => {
                const isBuy = tr.side.toLowerCase() === "buy";
                return (
                  <li
                    key={`${tr.time}-${tr.side}-${i}`}
                    className="flex items-baseline justify-between gap-3 px-2 py-2.5 text-[13px] sm:px-3"
                  >
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="w-7 shrink-0 tabular-nums text-[var(--muted)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={
                          isBuy ? "text-[var(--up)]" : "text-[var(--down)]"
                        }
                      >
                        {isBuy ? t("sideBuy") : t("sideSell")}
                      </span>
                      <span className="tabular-nums text-[var(--muted)]">
                        {tr.qty} @ {tr.price.toFixed(2)}
                      </span>
                    </div>
                    <span className="shrink-0 tabular-nums text-[12px] text-[var(--muted)]">
                      {new Date(tr.time).toISOString().slice(0, 10)}
                    </span>
                  </li>
                );
              }}
            />
          </div>
        </div>
      ) : null}

      <p className="rounded-none border border-[color-mix(in_srgb,#ca8a04_35%,var(--border))] bg-[color-mix(in_srgb,#ca8a04_8%,var(--panel))] px-3 py-2 text-[11px] leading-relaxed text-[var(--muted)]">
        {t("disclaimer")}
      </p>
    </div>
  );
}
