"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { fmtMiningNum } from "@/components/strategy/mining/rule-candidate-ui";
import type { MiningJob } from "@/hooks/query/use-strategy-mining";

type Props = {
  job: MiningJob | null | undefined;
  onAdopt: (factorId: string) => void;
  /** Selected chips + edit — nested under ranking title (same header block). */
  factorStrip?: ReactNode;
};

function CorrMatrixRow({
  rowId,
  cells,
}: {
  rowId: string;
  cells: Array<number | null | undefined>;
}) {
  return (
    <>
      <div
        className="flex items-center truncate pr-1 text-[var(--muted)]"
        title={rowId}
      >
        {rowId}
      </div>
      {cells.map((cell, j) => {
        const v = cell ?? 0;
        const intensity = Math.min(1, Math.abs(v));
        return (
          <div
            key={`${rowId}-${j}`}
            className="flex items-center justify-center"
            style={{
              background: `color-mix(in srgb, var(--down) ${Math.round(intensity * 45)}%, transparent)`,
            }}
          >
            {cell == null ? "—" : cell.toFixed(2)}
          </div>
        );
      })}
    </>
  );
}

export function RuleCandidateResults({ job, onAdopt, factorStrip }: Props) {
  const t = useTranslations("strategies");
  const ranking = job?.result?.ranking ?? [];
  const corr = job?.result?.correlation;
  const folds = job?.result?.walkForward?.folds ?? [];

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border)] px-3 py-2.5">
          <span className="shrink-0 text-[12px] font-medium">
            {t("miningRanking")}
          </span>
          {factorStrip ? (
            <div className="min-w-0 flex-1">{factorStrip}</div>
          ) : (
            <div className="min-w-0 flex-1" />
          )}
          {job ? (
            <span className="shrink-0 text-[11px] tabular-nums text-[var(--muted)]">
              {job.status === "done"
                ? t("statusDone")
                : job.status === "failed"
                  ? t("statusFailed")
                  : job.status === "running"
                    ? t("statusRunning")
                    : t("statusPending")}
            </span>
          ) : null}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {!job ? (
            <div className="flex min-h-0 flex-1 items-center justify-center px-3">
              <p className="text-center text-[12px] text-[var(--muted)]">
                {t("miningEmptyResult")}
              </p>
            </div>
          ) : job.status === "failed" ? (
            <div className="flex min-h-0 flex-1 items-center justify-center px-3">
              <p className="text-[12px] text-[var(--down)]">
                {job.error || t("miningFailed")}
              </p>
            </div>
          ) : job.status !== "done" ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6">
              <div className="max-w-sm text-center">
                <p className="text-[13px] font-medium text-[var(--foreground)]">
                  {job.status === "pending"
                    ? t("miningQueuedTitle")
                    : t("miningRunningTitle")}
                </p>
                <p className="mt-1 text-[12px] leading-snug text-[var(--muted)]">
                  {job.status === "pending"
                    ? t("miningQueuedHint")
                    : t("miningRunningHint")}
                </p>
              </div>
              <div
                className="h-0.5 w-full max-w-[16rem] overflow-hidden bg-[var(--border)]"
                role="progressbar"
                aria-busy="true"
                aria-valuetext={
                  job.status === "pending"
                    ? t("statusPending")
                    : t("statusRunning")
                }
              >
                <div className="qt-indeterminate-bar" />
              </div>
            </div>
          ) : (
            <>
              <p className="border-b border-[var(--border)] px-3 py-2 text-[11px] leading-relaxed text-[var(--muted)]">
                {job.result?.disclaimer || t("miningEduNote")}
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[12px]">
                  <thead className="text-[12px] text-[var(--muted)]">
                    <tr className="border-b border-[var(--border)]">
                      <th className="px-3 py-2 font-medium">{t("name")}</th>
                      <th className="px-2 py-2 font-medium">
                        {t("miningDirection")}
                      </th>
                      <th className="px-2 py-2 font-medium">
                        {t("miningScore")}
                      </th>
                      <th className="px-2 py-2 font-medium">IC</th>
                      <th className="px-2 py-2 font-medium">IR</th>
                      <th className="px-2 py-2 font-medium">
                        {t("miningCoverage")}
                      </th>
                      <th className="px-2 py-2 font-medium">{t("status")}</th>
                      <th className="px-3 py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {ranking.map((row) => (
                      <tr
                        key={row.id}
                        className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface-2)]"
                      >
                        <td className="px-3 py-2">{row.name || row.id}</td>
                        <td className="px-2 py-2 tabular-nums text-[var(--muted)]">
                          {row.direction ?? "—"}
                        </td>
                        <td className="px-2 py-2 tabular-nums">
                          {fmtMiningNum(row.score, 2)}
                        </td>
                        <td className="px-2 py-2 tabular-nums">
                          {fmtMiningNum(row.ic)}
                        </td>
                        <td className="px-2 py-2 tabular-nums">
                          {fmtMiningNum(row.ir)}
                        </td>
                        <td className="px-2 py-2 tabular-nums">
                          {row.coverage != null
                            ? `${(row.coverage * 100).toFixed(0)}%`
                            : "—"}
                        </td>
                        <td className="px-2 py-2 text-[var(--muted)]">
                          {row.status}
                          {row.selected ? ` · ${t("miningFinalist")}` : ""}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {row.selected ? (
                            <button
                              type="button"
                              className="qt-btn qt-btn-ghost h-7 px-2 text-[11px]"
                              onClick={() => onAdopt(row.id)}
                            >
                              {t("miningAdopt")}
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="grid min-h-0 flex-1 border-t border-[var(--border)] lg:grid-cols-2">
        <div className="flex min-h-0 min-w-0 flex-col border-b border-[var(--border)] lg:border-b-0 lg:border-r">
          <div className="shrink-0 border-b border-[var(--border)] px-3 py-2 text-[12px] font-medium">
            {t("miningCorrMatrix")}
          </div>
          {corr?.status === "ok" && corr.ids?.length ? (
            <div
              className="grid min-h-0 flex-1 gap-px overflow-auto p-2 text-[10px] tabular-nums"
              style={{
                gridTemplateColumns: `minmax(4.5rem, 7rem) repeat(${corr.ids.length}, minmax(0, 1fr))`,
                gridTemplateRows: `auto repeat(${corr.ids.length}, minmax(0, 1fr))`,
              }}
            >
              <div />
              {corr.ids.map((id) => (
                <div
                  key={`h-${id}`}
                  className="flex items-end justify-center truncate px-0.5 pb-1 text-center text-[var(--muted)]"
                  title={id}
                >
                  {id}
                </div>
              ))}
              {corr.ids.map((rowId, i) => (
                <CorrMatrixRow
                  key={rowId}
                  rowId={rowId}
                  cells={corr.matrix?.[i] ?? []}
                />
              ))}
            </div>
          ) : (
            <p className="flex flex-1 items-center justify-center px-3 py-4 text-center text-[12px] text-[var(--muted)]">
              {t("miningInsufficient")}
            </p>
          )}
        </div>

        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="shrink-0 border-b border-[var(--border)] px-3 py-2 text-[12px] font-medium">
            {t("miningWalkForward")}
          </div>
          {folds.length ? (
            <ul className="min-h-0 flex-1 divide-y divide-[var(--border)] overflow-y-auto text-[12px]">
              {folds.map((f) => (
                <li
                  key={f.fold}
                  className="flex items-center justify-between px-3 py-2"
                >
                  <span className="text-[var(--muted)]">
                    {t("miningFold", { n: f.fold })}
                  </span>
                  <span className="tabular-nums">
                    {fmtMiningNum(f.metrics.totalReturnPct, 2)}% / DD{" "}
                    {fmtMiningNum(f.metrics.maxDrawdownPct, 2)}%
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex flex-1 items-center justify-center px-3 py-4 text-center text-[12px] text-[var(--muted)]">
              {job?.result?.walkForward?.message || t("miningInsufficient")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
