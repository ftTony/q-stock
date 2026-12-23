"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import {
  useReplayPaperShadow,
  type ReplayShadowInput,
} from "@/hooks/query/use-replay-paper-shadow";
import type { ShadowItem } from "@/lib/strategy/replay-paper-shadow";
import type { AssetType } from "@/lib/types";

type Props = {
  input: ReplayShadowInput | null;
  /** Missing range / strategy — show soft degrade instead of query. */
  degradeReason?: "noStrategy" | "noRange" | null;
  canDraft?: boolean;
  draftReady?: boolean;
  onPaperDraft?: () => void;
  symbolHref?: string;
};

type StrategiesT = ReturnType<typeof useTranslations>;

function kindLabel(kind: ShadowItem["kind"], t: StrategiesT) {
  switch (kind) {
    case "missed":
      return t("shadowMissed");
    case "extra":
      return t("shadowExtra");
    case "sideMismatch":
      return t("shadowSideMismatch");
    case "matched":
      return t("shadowMatched");
  }
}

export function StrategyReplayShadowPanel({
  input,
  degradeReason,
  canDraft,
  draftReady,
  onPaperDraft,
  symbolHref,
}: Props) {
  const t = useTranslations("strategies");
  const q = useReplayPaperShadow(input, !degradeReason && Boolean(input));

  return (
    <div className="rounded-none border border-[var(--border)] bg-[var(--panel)] px-3 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[12px] font-medium">{t("shadowTitle")}</h3>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
        {t("shadowHint")}
      </p>

      {degradeReason === "noStrategy" ? (
        <p className="mt-2 text-[12px] text-[var(--muted)]">
          {t("shadowNoStrategy")}
        </p>
      ) : null}
      {degradeReason === "noRange" ? (
        <p className="mt-2 text-[12px] text-[var(--muted)]">
          {t("shadowNoRange")}
        </p>
      ) : null}

      {!degradeReason && q.isLoading ? (
        <p className="mt-2 text-[12px] text-[var(--muted)]">…</p>
      ) : null}

      {!degradeReason && q.isError ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="text-[12px] text-[var(--danger)]">{t("shadowLoadFailed")}</p>
          <button
            type="button"
            className="qt-btn qt-btn-ghost h-7 px-2 text-[11px]"
            onClick={() => void q.refetch()}
          >
            {t("shadowRetry")}
          </button>
        </div>
      ) : null}

      {!degradeReason && q.data ? (
        <>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums text-[var(--muted)]">
            <span>
              {t("shadowCountMissed")}: {q.data.counts.missed}
            </span>
            <span>
              {t("shadowCountExtra")}: {q.data.counts.extra}
            </span>
            <span>
              {t("shadowCountSide")}: {q.data.counts.sideMismatch}
            </span>
            <span>
              {t("shadowCountMatched")}: {q.data.counts.matched}
            </span>
          </div>

          {(() => {
            const flags =
              q.data.counts.missed +
              q.data.counts.extra +
              q.data.counts.sideMismatch;
            if (flags === 0 && q.data.counts.matched === 0) {
              return (
                <div className="mt-2 space-y-2">
                  <p className="text-[12px] text-[var(--muted)]">
                    {t("shadowEmpty")}
                  </p>
                  <ShadowCtas
                    canDraft={canDraft}
                    draftReady={draftReady}
                    onPaperDraft={onPaperDraft}
                    symbolHref={symbolHref}
                  />
                </div>
              );
            }
            if (flags === 0) {
              return (
                <p className="mt-2 text-[12px] text-[var(--muted)]">
                  {t("shadowAligned", { n: q.data.counts.matched })}
                </p>
              );
            }
            return (
              <>
                <ul className="qt-scroll mt-2 max-h-40 divide-y divide-[var(--border)] overflow-y-auto text-[12px]">
                  {q.data.items
                    .filter((it) => it.kind !== "matched")
                    .slice(0, 40)
                    .map((it, idx) => (
                      <li
                        key={`${it.kind}-${it.day}-${it.replaySide ?? ""}-${it.paperSide ?? ""}-${it.paperOrderId ?? idx}`}
                        className="flex items-center justify-between gap-2 py-1.5"
                      >
                        <span className="text-[var(--muted)]">{it.day}</span>
                        <span>{kindLabel(it.kind, t)}</span>
                        <span className="tabular-nums text-[var(--muted)]">
                          {it.replaySide
                            ? `${t("shadowRule")}:${it.replaySide}`
                            : "—"}
                          {" / "}
                          {it.paperSide
                            ? `${t("shadowPaper")}:${it.paperSide}`
                            : "—"}
                        </span>
                      </li>
                    ))}
                </ul>
                {q.data.counts.matched > 0 ? (
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    {t("shadowMatchedNote", { n: q.data.counts.matched })}
                  </p>
                ) : null}
              </>
            );
          })()}
        </>
      ) : null}
    </div>
  );
}

function ShadowCtas({
  canDraft,
  draftReady,
  onPaperDraft,
  symbolHref,
}: {
  canDraft?: boolean;
  draftReady?: boolean;
  onPaperDraft?: () => void;
  symbolHref?: string;
}) {
  const t = useTranslations("strategies");
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canDraft && onPaperDraft ? (
        <button
          type="button"
          className="qt-btn qt-btn-primary h-8 px-3 text-[12px]"
          onClick={onPaperDraft}
        >
          {t("paperDraftCta")}
        </button>
      ) : null}
      {draftReady && symbolHref ? (
        <Link
          href={symbolHref}
          className="qt-btn qt-btn-ghost h-8 px-3 text-[12px] text-[var(--brand-text)]"
        >
          {t("paperDraftOpen")}
        </Link>
      ) : symbolHref ? (
        <Link
          href={symbolHref}
          className="qt-btn qt-btn-ghost h-8 px-3 text-[12px] text-[var(--brand-text)]"
        >
          {t("shadowGoSymbol")}
        </Link>
      ) : null}
    </div>
  );
}

export function toShadowInput(opts: {
  replayId: string;
  strategyId?: string | null;
  symbol: string;
  assetType?: string;
  rangeFrom?: string | Date | null;
  rangeTo?: string | Date | null;
  trades?: Array<{ side: string; time: number; price: number; qty: number }>;
}): {
  input: ReplayShadowInput | null;
  degradeReason: "noStrategy" | "noRange" | null;
  symbolHref: string;
} {
  const assetType = (opts.assetType ?? "stock") as AssetType;
  const symbolHref = `/symbol/${assetType}/${encodeURIComponent(opts.symbol)}`;
  if (!opts.strategyId) {
    return { input: null, degradeReason: "noStrategy", symbolHref };
  }
  const from =
    opts.rangeFrom instanceof Date
      ? opts.rangeFrom.toISOString()
      : opts.rangeFrom;
  const to =
    opts.rangeTo instanceof Date ? opts.rangeTo.toISOString() : opts.rangeTo;
  if (!from || !to) {
    return { input: null, degradeReason: "noRange", symbolHref };
  }
  return {
    input: {
      replayId: opts.replayId,
      strategyId: opts.strategyId,
      symbol: opts.symbol,
      assetType,
      rangeFrom: from,
      rangeTo: to,
      trades: opts.trades ?? [],
    },
    degradeReason: null,
    symbolHref,
  };
}
