"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@/i18n/routing";
import { SubmitButton } from "@/components/ui/submit-button";
import { apiFetchJson } from "@/lib/api/client";
import { fetchJson } from "@/lib/query/fetch-json";
import { reviewAtLocalYmd } from "@/lib/research/due-cards";
import type { AssetType } from "@/lib/types";

type Card = {
  id: string;
  symbol: string;
  assetType: AssetType;
  whyWatch: string;
  question: string;
  watchConditions: string;
  risks: string;
  reviewAt: string | null;
};

/** Compact research card editor for a symbol (Free: 1 card total). */
export function ResearchCardPanel({
  symbol,
  assetType,
  expandToken,
}: {
  symbol: string;
  assetType: AssetType;
  /** When this number changes, expand the editor (deep link / parent). */
  expandToken?: number;
}) {
  const t = useTranslations("researchCard");
  const qc = useQueryClient();
  const [whyWatch, setWhyWatch] = useState("");
  const [question, setQuestion] = useState("");
  const [watchConditions, setWatchConditions] = useState("");
  const [risks, setRisks] = useState("");
  const [reviewAt, setReviewAt] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [messageKind, setMessageKind] = useState<"ok" | "err">("ok");
  const [busy, setBusy] = useState(false);
  // Collapsed by default: four textareas on first load crowd the rail and
  // bury the price action. Keep a one-line summary so the card is discoverable.
  const [expanded, setExpanded] = useState(false);

  const query = useQuery({
    queryKey: ["research-card", assetType, symbol],
    queryFn: () =>
      fetchJson<{ card: Card | null }>(
        `/api/research-cards?symbol=${encodeURIComponent(symbol)}&assetType=${assetType}`,
      ),
  });

  useEffect(() => {
    const card = query.data?.card;
    if (!card) {
      setWhyWatch("");
      setQuestion("");
      setWatchConditions("");
      setRisks("");
      setReviewAt("");
      return;
    }
    setWhyWatch(card.whyWatch);
    setQuestion(card.question);
    setWatchConditions(card.watchConditions);
    setRisks(card.risks);
    setReviewAt(reviewAtLocalYmd(card.reviewAt) ?? "");
  }, [query.data?.card]);

  useEffect(() => {
    if (expandToken == null) return;
    setExpanded(true);
  }, [expandToken]);

  async function invalidateCards() {
    await qc.invalidateQueries({ queryKey: ["research-card"] });
    await qc.invalidateQueries({ queryKey: ["research-cards"] });
  }

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await apiFetchJson("/api/research-cards", {
        method: "POST",
        body: JSON.stringify({
          symbol,
          assetType,
          whyWatch,
          question,
          watchConditions,
          risks,
          reviewAt: reviewAt.trim() ? reviewAt.trim() : null,
        }),
      });
      setMessageKind("ok");
      setMessage(t("saved"));
      await invalidateCards();
    } catch (err) {
      setMessageKind("err");
      const e = err as Error & { code?: string; details?: { limit?: number } };
      setMessage(
        e.code === "PLAN_LIMIT_EXCEEDED"
          ? t("limitReached", { limit: e.details?.limit ?? 1 })
          : t("saveError"),
      );
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(t("deleteConfirm"))) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetchJson("/api/research-cards", {
        method: "DELETE",
        body: JSON.stringify({ symbol, assetType }),
      });
      setWhyWatch("");
      setQuestion("");
      setWatchConditions("");
      setRisks("");
      setReviewAt("");
      setExpanded(false);
      setMessageKind("ok");
      setMessage(t("deleted"));
      await invalidateCards();
    } catch {
      setMessageKind("err");
      setMessage(t("deleteError"));
    } finally {
      setBusy(false);
    }
  }

  const hasCard = Boolean(whyWatch || question || watchConditions || risks || reviewAt);

  return (
    <section className="space-y-2 border-t border-[var(--aw-hairline,var(--border))] pt-3 pb-1">
      <div className="flex items-baseline justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="flex min-w-0 items-center gap-1.5 text-left aw-caption-strong"
        >
          <span aria-hidden className="text-[var(--muted)]">
            {expanded ? "▾" : "▸"}
          </span>
          {t("title")}
          <span className="truncate text-[11px] font-normal text-[var(--muted)]">
            · {expanded ? t("cardCollapse") : hasCard ? t("cardFilledHint") : t("cardEmptyHint")}
          </span>
        </button>
        <Link
          href="/pricing"
          className="aw-h5-field-note shrink-0 text-[11px] text-[var(--brand-text)] underline"
        >
          {t("proHint")}
        </Link>
      </div>
      {expanded ? (
        <>
          <p className="aw-caption leading-relaxed">{t("body")}</p>
          <form onSubmit={onSave} className="flex flex-col gap-2">
            <Field
              label={t("whyWatch")}
              value={whyWatch}
              onChange={setWhyWatch}
              placeholder={t("whyWatchPh")}
            />
            <Field
              label={t("question")}
              value={question}
              onChange={setQuestion}
              placeholder={t("questionPh")}
            />
            <Field
              label={t("watchConditions")}
              value={watchConditions}
              onChange={setWatchConditions}
              placeholder={t("watchConditionsPh")}
            />
            <Field
              label={t("risks")}
              value={risks}
              onChange={setRisks}
              placeholder={t("risksPh")}
            />
            <label className="aw-h5-field flex flex-col gap-0.5 text-[11px] text-[var(--muted)]">
              {t("reviewAt")}
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={reviewAt}
                  onChange={(e) => setReviewAt(e.target.value)}
                  className="aw-h5-field-input min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1.5 text-[12px] text-[var(--foreground)]"
                />
                <button
                  type="button"
                  onClick={() => setReviewAt("")}
                  disabled={!reviewAt || busy}
                  className="shrink-0 text-[11px] text-[var(--brand-text)] underline disabled:opacity-40"
                >
                  {t("reviewAtClear")}
                </button>
              </div>
            </label>
            {message ? (
              <p
                role="status"
                className="aw-h5-field-note text-[11px] leading-snug"
                style={{
                  color: messageKind === "ok" ? "var(--up)" : "var(--down)",
                }}
              >
                {messageKind === "err" && message.includes("limit") ? (
                  <>
                    {message}{" "}
                    <Link href="/pricing" className="underline">
                      {t("upgrade")}
                    </Link>
                  </>
                ) : (
                  message
                )}
              </p>
            ) : null}
            <div className="mt-1 flex gap-2">
              <SubmitButton
                type="submit"
                className="qt-btn-primary h-9 flex-1 text-[13px] font-medium"
                disabled={busy}
                loading={busy}
              >
                {t("save")}
              </SubmitButton>
              <button
                type="button"
                onClick={() => void onDelete()}
                disabled={busy || !query.data?.card}
                className="h-9 shrink-0 rounded-md border border-[var(--border)] px-3 text-[12px] text-[var(--muted)] disabled:opacity-40"
              >
                {t("delete")}
              </button>
            </div>
          </form>
        </>
      ) : null}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="aw-h5-field flex flex-col gap-0.5 text-[11px] text-[var(--muted)]">
      {label}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={2}
        className="aw-h5-field-input w-full resize-y rounded-md border border-[var(--border)] bg-[var(--panel)] px-2 py-1.5 text-[12px] leading-relaxed text-[var(--foreground)]"
      />
    </label>
  );
}
