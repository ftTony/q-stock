"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { AiLoginGate } from "@/components/ai/ai-login-gate";
import { AiQuotaBadge } from "@/components/ai/ai-quota-badge";
import { AiQuotaExhaustedHint } from "@/components/ai/ai-quota-exhausted";
import { useAiAccess } from "@/components/ai/use-ai-access";
import { ReviewAiBody } from "@/components/review/review-ai-body";
import { ReviewCandidateRules } from "@/components/review/review-candidate-rules";
import { ReviewEmptyNext } from "@/components/review/review-empty-next";
import {
  ReviewFillsList,
  type FillFilter,
} from "@/components/review/review-fills-list";
import { ReviewNotesAside } from "@/components/review/review-notes-aside";
import { ReviewProcessSummary } from "@/components/review/review-process-summary";
import { SubmitButton } from "@/components/ui/submit-button";
import { QtSelect } from "@/components/ui/qt-select";
import { TopToast } from "@/components/ui/top-toast";
import {
  ReviewHttpError,
  useReviewNotes,
  useRunReview,
  type ReviewContent,
  type ReviewResult,
} from "@/hooks/query/use-review-notes";
import { useReviewProcess } from "@/hooks/query/use-review-process";

export function ReviewDesk() {
  const t = useTranslations("review");
  const tAi = useTranslations("ai");
  const locale = useLocale();
  const access = useAiAccess();
  const [period, setPeriod] = useState<"day" | "week">("day");
  const [filter, setFilter] = useState<FillFilter>("all");
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<ReviewResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const notesQuery = useReviewNotes(access.loggedIn);
  const processQuery = useReviewProcess(period, access.loggedIn);
  const runReviewMut = useRunReview();

  const notes = notesQuery.data?.notes ?? [];
  const process = processQuery.data;
  const busy = runReviewMut.isPending;
  const fills = process?.fills ?? [];
  const fillCount = process?.summary.fillCount ?? 0;
  const processLoading = processQuery.isLoading && !process;
  const hasFills = fillCount > 0;

  const deviationLine = useMemo(() => {
    if (!hasFills) return null;
    const flagged = fills.filter((f) => f.flags.length > 0).length;
    const untagged = process?.summary.untaggedCount ?? 0;
    if (flagged === 0 && untagged === 0) return null;
    return t("deviationLine", { flagged, untagged });
  }, [fills, hasFills, process?.summary.untaggedCount, t]);

  async function runReview() {
    if (!access.loggedIn || !hasFills) return;
    if (!(await access.ensureQuota())) return;
    setError(null);
    setSelectedId(null);
    try {
      const data = await runReviewMut.mutateAsync({
        period,
        locale,
        save: true,
      });
      setLatest(data);
      if (data.noteId) setSelectedId(data.noteId);
      void access.refreshQuota();
    } catch (err) {
      if (
        err instanceof ReviewHttpError &&
        access.handleAiHttpError(err.status)
      ) {
        return;
      }
      setError(err instanceof Error ? err.message : t("error"));
    }
  }

  const selected =
    selectedId != null
      ? (notes.find((n) => n.id === selectedId) ?? null)
      : null;

  const display: ReviewContent | null = selected
    ? selected.content
    : latest
      ? latest
      : null;

  const displayNoteId = selected?.id ?? latest?.noteId ?? selectedId ?? null;

  const sectionLabels = {
    summary: t("summary"),
    well: t("well"),
    improve: t("improve"),
    emotions: t("emotions"),
    checklist: t("checklist"),
  };

  if (!access.loggedIn && !access.sessionLoading) {
    return (
      <section className="qt-panel">
        <AiLoginGate className="min-h-[22rem]" />
      </section>
    );
  }

  const untaggedHint =
    process &&
    process.summary.fillCount > 0 &&
    process.summary.untaggedCount === process.summary.fillCount;

  return (
    <div className="grid items-start gap-2 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 space-y-2">
        <section className="qt-panel space-y-3 p-3 sm:p-4">
          <TopToast
            key={access.toastKey}
            message={access.toastMsg}
            tone={access.toastTone}
            onDismiss={access.dismissToast}
          />

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{t("processTitle")}</h2>
              <p className="text-sm text-[var(--muted)]">{t("processHint")}</p>
            </div>
            <QtSelect
              value={period}
              onChange={(v) => setPeriod(v as "day" | "week")}
              className="w-32"
              triggerClassName="h-9 px-2.5 text-sm"
              options={[
                { value: "day", label: t("periodDay") },
                { value: "week", label: t("periodWeek") },
              ]}
            />
          </div>

          <ReviewProcessSummary
            summary={process?.summary}
            loading={processLoading}
          />

          {!processLoading && !hasFills ? (
            <ReviewEmptyNext />
          ) : (
            <>
              {hasFills ? (
                <div
                  role="tablist"
                  className="aw-chip-tabs aw-chip-tabs--flush"
                >
                  {(
                    [
                      ["all", t("filterAll")],
                      ["tagged", t("filterTagged")],
                      ["flags", t("filterFlags")],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={filter === value}
                      data-active={filter === value}
                      onClick={() => setFilter(value)}
                      className="aw-chip"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ) : null}

              {deviationLine ? (
                <p className="text-[12px] leading-snug text-[var(--muted)]">
                  {deviationLine}
                  {filter !== "flags" &&
                  fills.some((f) => f.flags.length > 0) ? (
                    <>
                      {" · "}
                      <button
                        type="button"
                        className="text-[var(--brand-text)] hover:underline"
                        onClick={() => setFilter("flags")}
                      >
                        {t("filterFlags")}
                      </button>
                    </>
                  ) : null}
                </p>
              ) : null}

              {untaggedHint ? (
                <p className="text-xs text-[var(--muted)]">
                  {t("untaggedHint")}
                </p>
              ) : null}

              <div>
                <h3 className="mb-0.5 text-[13px] font-semibold tracking-tight">
                  {t("fillsTitle")}
                </h3>
                <ReviewFillsList
                  fills={fills}
                  filter={filter}
                  loading={processLoading}
                />
              </div>

              <ReviewCandidateRules fills={fills} />

              <p className="text-[11px] leading-snug text-[var(--muted)]">
                {t("footnote")}
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <Link
                  href="/strategies"
                  className="qt-link-brand text-[13px] font-medium"
                >
                  {t("ctaStrategies")}
                </Link>
                <Link
                  href="/portfolio"
                  className="qt-link-brand text-[13px] font-medium"
                >
                  {t("ctaPortfolio")}
                </Link>
              </div>
            </>
          )}
        </section>

        <section className="qt-panel space-y-3 p-3 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{t("generateTitle")}</h2>
              <p className="text-sm text-[var(--muted)]">
                {hasFills ? t("generateHint") : t("emptyAiLocked")}
              </p>
              {hasFills && access.quota && access.quota.remaining > 0 ? (
                <AiQuotaBadge className="mt-1" />
              ) : null}
            </div>
            <SubmitButton
              type="button"
              loading={busy}
              showElapsed={(s) => tAi("elapsed", { seconds: s })}
              onClick={() => void runReview()}
              className="qt-btn-primary h-9 px-3"
              disabled={
                !hasFills ||
                Boolean(access.quota && access.quota.remaining <= 0)
              }
            >
              {t("run")}
            </SubmitButton>
          </div>

          {!hasFills ? (
            <p className="text-sm text-[var(--muted)]">{t("emptyAiHint")}</p>
          ) : (
            <>
              {access.quota && access.quota.remaining <= 0 ? (
                <AiQuotaExhaustedHint />
              ) : null}

              {error && <p className="text-sm text-[var(--down)]">{error}</p>}

              {display ? (
                <>
                  <ReviewAiBody
                    content={display}
                    noteId={displayNoteId}
                    labels={sectionLabels}
                  />
                  <p className="text-[11px] text-[var(--muted)]">
                    {latest?.disclaimer || tAi("disclaimer")}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[var(--muted)]">{t("emptyLatest")}</p>
              )}
            </>
          )}
        </section>
      </div>

      <ReviewNotesAside
        notes={notes}
        loading={notesQuery.isLoading}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          setLatest(null);
        }}
      />
    </div>
  );
}
