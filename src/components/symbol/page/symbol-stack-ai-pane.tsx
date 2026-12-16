"use client";

import { useState } from "react";
import { useSession } from "@/lib/auth/react";
import { useTranslations } from "next-intl";
import { AiLoginGate } from "@/components/ai/ai-login-gate";
import { AiQuotaBadge } from "@/components/ai/ai-quota-badge";
import { AiChartReadPanel } from "@/components/market/ai-chart-read-panel";
import { AiChatHistoryPanel } from "@/components/market/ai-chat-history-panel";
import { AiChatPanel } from "@/components/market/ai-chat-panel";
import { useAiChartRead } from "@/components/market/use-ai-chart-read";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { SymbolRailCloseButton } from "@/components/symbol/rail/symbol-rail-close-button";
import { InlineLoading, PanelSkeleton } from "@/components/ui/panel-skeleton";
import { useMounted } from "@/hooks/use-mounted";
import { SYMBOL_PAGE_AI_NAMESPACES } from "@/i18n/symbol-page-namespaces";
import type { AssetType } from "@/lib/types";

type Props = {
  symbol: string;
  assetType: AssetType;
  /** Side-rail embed: title + ✕; tools live under composer「更多」. */
  onClose?: () => void;
};

/** Inline AI desk for desktop stack bottom / side rail (no SideDrawer). */
export function SymbolStackAiPane(props: Props) {
  return (
    <LazyMergeMessages namespaces={SYMBOL_PAGE_AI_NAMESPACES}>
      <SymbolStackAiPaneInner {...props} />
    </LazyMergeMessages>
  );
}

function SymbolStackAiPaneInner({ symbol, assetType, onClose }: Props) {
  const t = useTranslations("symbol");
  const tChat = useTranslations("aiChat");
  const tCommon = useTranslations("common");
  const mounted = useMounted();
  const { status } = useSession();
  const [view, setView] = useState<"desk" | "history">("desk");
  const [loadSessionId, setLoadSessionId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const chart = useAiChartRead(symbol, assetType);
  const rail = Boolean(onClose);

  if (!mounted || status === "loading") {
    return (
      <div className="flex min-h-[12rem] flex-col gap-4 p-4">
        <InlineLoading label={t("openAi")} />
        <PanelSkeleton rows={4} />
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <AiLoginGate className="min-h-full py-10" />;
  }

  if (view === "history") {
    return (
      <div className="aw-stack-ai aw-ai-desk flex min-h-0 flex-1 flex-col overflow-hidden">
        {rail ? (
          <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3">
            <span className="text-[12px] font-medium text-[var(--foreground)]">
              {tChat("history")}
            </span>
            <SymbolRailCloseButton
              label={tCommon("close")}
              onClose={onClose!}
            />
          </div>
        ) : null}
        <div className="aw-stack-ai-pad aw-ai-desk-body min-h-0 flex-1 overflow-y-auto py-2 qt-scroll">
          <AiChatHistoryPanel
            symbol={symbol}
            assetType={assetType}
            activeSessionId={activeSessionId}
            onClose={() => setView("desk")}
            onSelect={(id) => {
              setActiveSessionId(id);
              setLoadSessionId(id);
              setView("desk");
            }}
            onDeleted={(id) => {
              if (activeSessionId === id) {
                setActiveSessionId(null);
                setLoadSessionId(null);
              }
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="aw-stack-ai aw-ai-desk flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Title row: identity · quota (stack) · ✕ only — tools under composer「更多」 */}
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-[var(--aw-hairline,var(--border))] px-3">
        <span className="min-w-0 shrink-0 text-[12px] font-medium text-[var(--foreground)]">
          {rail ? t("openAi") : null}
        </span>
        {!rail ? <AiQuotaBadge className="aw-ai-quota-inline min-w-0 truncate" /> : null}
        {onClose ? (
          <div className="ml-auto flex shrink-0 items-center">
            <SymbolRailCloseButton
              label={tCommon("close")}
              onClose={onClose}
            />
          </div>
        ) : null}
      </div>

      {/* Quota / exhausted CTA — own row; collapses when badge is null */}
      {rail ? (
        <div className="shrink-0 border-b border-[var(--aw-hairline,var(--border))] px-3 py-1.5 empty:hidden">
          <AiQuotaBadge className="aw-ai-quota-inline text-[11px] leading-snug" />
        </div>
      ) : null}

      <div className="aw-ai-desk-body flex min-h-0 flex-1 flex-col overflow-hidden">
        <AiChartReadPanel
          key={`chart-${assetType}-${symbol}`}
          symbol={symbol}
          assetType={assetType}
          layout="page"
          chart={chart}
        />
        <div className="aw-stack-ai-chat-host flex min-h-0 flex-1 flex-col overflow-hidden">
          <AiChatPanel
            key={`chat-${assetType}-${symbol}`}
            symbol={symbol}
            assetType={assetType}
            layout="page"
            historyInComposer={false}
            composerChart={chart}
            onOpenHistory={() => setView("history")}
            loadSessionId={loadSessionId}
            onLoadSessionDone={() => setLoadSessionId(null)}
            onReadRegion={() => void chart.run()}
          />
        </div>
      </div>
    </div>
  );
}
