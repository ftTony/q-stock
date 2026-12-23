"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { AuthLoginGate } from "@/components/auth/auth-login-gate";
import { useStackBottomResize } from "@/components/symbol/hooks/use-stack-bottom-resize";
import { InlineLoading, PanelSkeleton } from "@/components/ui/panel-skeleton";
import type { AssetType } from "@/lib/types";

const SymbolTradeDesk = dynamic(
  () =>
    import("@/components/symbol/trade-desk/symbol-trade-desk").then((m) => ({
      default: m.SymbolTradeDesk,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-0 flex-1 p-4">
        <PanelSkeleton rows={4} />
      </div>
    ),
  },
);

type Props = {
  symbol: string;
  assetType: AssetType;
};

/**
 * Left-right layout: account desk only under the chart.
 * Order ticket replaces the right plan rail (not embedded here).
 */
export function SymbolSideTradeDeskStrip({ symbol, assetType }: Props) {
  const t = useTranslations("symbolLayout");
  const tTrading = useTranslations("trading");
  const { data: session, status: authStatus } = useSession();
  const tradeAuthed = authStatus === "authenticated" && Boolean(session?.user);
  const bottom = useStackBottomResize();

  useEffect(() => {
    if (bottom.collapsed) bottom.expand();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- open once on mount
  }, []);

  return (
    <div
      className="aw-stack-bottom flex shrink-0 flex-col overflow-hidden bg-[var(--aw-canvas)]"
      style={{ height: bottom.height }}
      data-resizing={bottom.dragging ? "true" : undefined}
      data-collapsed={bottom.collapsed ? "true" : undefined}
    >
      <button
        type="button"
        className="aw-stack-bottom-resizer"
        aria-label={t("resizeBottom")}
        data-dragging={bottom.dragging ? "true" : undefined}
        onPointerDown={bottom.onResizeStart}
      />

      <div
        className="aw-stack-tablist flex shrink-0 items-stretch border-b border-[var(--aw-hairline,var(--border))]"
        role="tablist"
        aria-label={t("tabTrade")}
      >
        <div className="flex min-w-0 flex-1 items-stretch">
          <button
            type="button"
            role="tab"
            aria-selected
            data-active="true"
            className="aw-tab aw-stack-tab shrink-0"
            onClick={() => {
              if (bottom.collapsed) bottom.expand();
            }}
          >
            {t("tabTrade")}
          </button>
        </div>
        <button
          type="button"
          className="aw-stack-collapse-btn"
          aria-expanded={!bottom.collapsed}
          aria-label={
            bottom.collapsed ? t("expandBottom") : t("collapseBottom")
          }
          title={bottom.collapsed ? t("expandBottom") : t("collapseBottom")}
          onClick={bottom.toggleCollapsed}
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden
          >
            {bottom.collapsed ? (
              <path
                d="M6 14.5L12 8.5l6 6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M6 9.5L12 15.5l6-6"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>
        </button>
      </div>

      {!bottom.collapsed ? (
        <div className="aw-stack-pane-trade flex min-h-0 flex-1 flex-col overflow-hidden">
          {authStatus === "loading" ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <InlineLoading label={tTrading("loading")} />
            </div>
          ) : !tradeAuthed ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <AuthLoginGate
                compact
                title={tTrading("loginTitle")}
                body={tTrading("loginBody")}
                hint={tTrading("loginHint")}
              />
            </div>
          ) : (
            <SymbolTradeDesk symbol={symbol} assetType={assetType} />
          )}
        </div>
      ) : null}
    </div>
  );
}
