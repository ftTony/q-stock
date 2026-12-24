"use client";

import { useTranslations } from "next-intl";
import { AiQuotaBadge } from "@/components/ai/ai-quota-badge";
import { LazyMergeMessages } from "@/components/providers/lazy-merge-messages";
import { SYMBOL_PAGE_AI_NAMESPACES } from "@/i18n/symbol-page-namespaces";
import type { AiTrendAnalysis } from "@/components/market/ai-analysis-panel";
import { SubmitButton } from "@/components/ui/submit-button";
import { TopToast } from "@/components/ui/top-toast";
import dynamic from "next/dynamic";
import { PanelSkeleton } from "@/components/ui/panel-skeleton";

const AiAnalysisPanel = dynamic(
  () =>
    import("@/components/market/ai-analysis-panel").then((m) => ({
      default: m.AiAnalysisPanel,
    })),
  {
    ssr: false,
    loading: () => <PanelSkeleton rows={4} />,
  },
);

type Props = {
  degraded: boolean;
  aiAvailable: boolean | null;
  aiMessage: string | null;
  aiAnalysis: AiTrendAnalysis | null;
  aiDisclaimer: string | null;
  aiCached: boolean;
  aiLoading: boolean;
  aiRefreshing?: boolean;
  aiToast: string | null;
  aiToastKey?: number;
  onClearAiToast?: () => void;
  onRegenerateAi?: () => void;
  aiRegenerateLabel?: string;
};

function SymbolAiTabPanelInner({
  degraded,
  aiAvailable,
  aiMessage,
  aiAnalysis,
  aiDisclaimer,
  aiCached,
  aiLoading,
  aiRefreshing = false,
  aiToast,
  aiToastKey,
  onClearAiToast,
  onRegenerateAi,
  aiRegenerateLabel,
}: Props) {
  const tAi = useTranslations("ai");

  return (
    <div className="space-y-3">
      <TopToast
        key={aiToastKey ?? 0}
        message={aiToast ?? null}
        tone="error"
        onDismiss={onClearAiToast}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <AiQuotaBadge />
        {onRegenerateAi &&
        aiRegenerateLabel &&
        (aiAnalysis || !aiLoading) ? (
          <SubmitButton
            type="button"
            loading={aiRefreshing}
            showElapsed={(sec) => tAi("elapsed", { seconds: sec })}
            onClick={() => onRegenerateAi()}
            className="qt-btn-ghost border border-[var(--border)] px-3 py-1.5"
          >
            {aiRegenerateLabel}
          </SubmitButton>
        ) : null}
      </div>
      <AiAnalysisPanel
        available={aiAvailable}
        message={aiMessage}
        analysis={aiAnalysis}
        disclaimer={aiDisclaimer}
        cached={aiCached}
        degraded={degraded}
        loading={aiLoading && !aiAnalysis && !aiRefreshing}
      />
    </div>
  );
}

/** AI tab body — defers ai* message namespaces until the tab mounts. */
export function SymbolAiTabPanel(props: Props) {
  return (
    <LazyMergeMessages namespaces={SYMBOL_PAGE_AI_NAMESPACES}>
      <SymbolAiTabPanelInner {...props} />
    </LazyMergeMessages>
  );
}
