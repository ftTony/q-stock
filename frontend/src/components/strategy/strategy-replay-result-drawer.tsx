"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import { SideDrawer } from "@/components/ui/side-drawer";
import {
  StrategyReplayPanel,
  type ReplayResultView,
} from "@/components/strategy/strategy-replay-panel";
import { StrategyReplayActions } from "@/components/strategy/strategy-replay-actions";
import {
  StrategyReplayShadowPanel,
  toShadowInput,
} from "@/components/strategy/strategy-replay-shadow-panel";
import {
  draftFromReplayTrades,
  writePaperDraft,
} from "@/lib/trading/paper-draft-storage";
import type { AssetType } from "@/lib/types";

export type ReplayDrawerItem = {
  id: string;
  status: string;
  symbol: string;
  assetType?: string;
  error: string | null;
  result: ReplayResultView | null;
  shareToken?: string | null;
  strategyId?: string | null;
  rangeFrom?: string | Date | null;
  rangeTo?: string | Date | null;
};

/**
 * Detail drawer for a selected replay. Opened from the recent-list row —
 * no duplicate summary trigger card in the aside.
 */
export function StrategyReplayResultDrawer({
  replay,
  openKey = 0,
  onShareChange,
}: {
  replay: ReplayDrawerItem | null;
  /** Bumped on each list select so re-clicking the same row reopens. */
  openKey?: number;
  onShareChange?: (token: string | null) => void;
}) {
  const t = useTranslations("strategies");
  const [open, setOpen] = useState(false);
  const [draftReady, setDraftReady] = useState(false);

  useEffect(() => {
    if (replay?.id) setOpen(true);
    setDraftReady(false);
  }, [replay?.id, openKey]);

  const shadow = useMemo(() => {
    if (!replay || replay.status !== "done") return null;
    return toShadowInput({
      replayId: replay.id,
      strategyId: replay.strategyId,
      symbol: replay.symbol,
      assetType: replay.assetType,
      rangeFrom: replay.rangeFrom,
      rangeTo: replay.rangeTo,
      trades: replay.result?.trades,
    });
  }, [replay]);

  if (!replay) return null;
  const item = replay;

  const done = item.status === "done";
  /** Pending / running / failed: sparse body — center in drawer (empty-state rule). */
  const sparse = !done;
  const assetType = (item.assetType ?? "stock") as AssetType;
  const canDraft =
    done &&
    Boolean(item.result?.trades?.length) &&
    Boolean(draftFromReplayTrades(item.result!.trades!));
  const statusKey =
    item.status === "done"
      ? "statusDone"
      : item.status === "failed"
        ? "statusFailed"
        : item.status === "running"
          ? "statusRunning"
          : "statusPending";

  function handlePaperDraft() {
    const base = draftFromReplayTrades(item.result?.trades ?? []);
    if (!base) return;
    writePaperDraft({
      symbol: item.symbol,
      assetType,
      ...base,
      strategyId: item.strategyId ?? null,
      source: "replay",
    });
    setDraftReady(true);
  }

  const symbolHref = `/symbol/${assetType}/${encodeURIComponent(item.symbol)}`;

  return (
    <SideDrawer
      open={open}
      onClose={() => setOpen(false)}
      title={t("replayResult")}
      titleAside={`${replay.symbol} · ${t(statusKey)}`}
      widthClassName="w-full max-w-[min(100vw,36rem)] sm:max-w-[36rem]"
    >
      <div
        className={
          sparse
            ? "flex min-h-0 flex-1 flex-col justify-center px-4 py-8 sm:px-5"
            : "space-y-3 px-4 py-4 sm:px-5"
        }
      >
        <StrategyReplayPanel
          status={replay.status}
          error={replay.error}
          result={replay.result}
        />
        {done && shadow ? (
          <StrategyReplayShadowPanel
            input={shadow.input}
            degradeReason={shadow.degradeReason}
            canDraft={canDraft}
            draftReady={draftReady}
            onPaperDraft={handlePaperDraft}
            symbolHref={shadow.symbolHref}
          />
        ) : null}
        {canDraft ? (
          <div className="rounded-none border border-[var(--border)] bg-[var(--panel)] px-3 py-3">
            <p className="text-[12px] leading-relaxed text-[var(--muted)]">
              {t("paperDraftHint")}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="qt-btn qt-btn-primary h-8 px-3 text-[12px]"
                onClick={handlePaperDraft}
              >
                {t("paperDraftCta")}
              </button>
              {draftReady ? (
                <Link
                  href={symbolHref}
                  className="qt-btn qt-btn-ghost h-8 px-3 text-[12px] text-[var(--brand-text)]"
                >
                  {t("paperDraftOpen")}
                </Link>
              ) : null}
            </div>
            <p className="mt-2 text-[11px] text-[var(--muted)]">
              {t("paperDraftNote")}
            </p>
          </div>
        ) : null}
        {onShareChange ? (
          <StrategyReplayActions
            replayId={replay.id}
            status={replay.status}
            shareToken={replay.shareToken ?? null}
            onShareChange={onShareChange}
          />
        ) : null}
      </div>
    </SideDrawer>
  );
}
