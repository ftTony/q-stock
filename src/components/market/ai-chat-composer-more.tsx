"use client";

import { useTranslations } from "next-intl";
import type { AiChartReadController } from "@/components/market/use-ai-chart-read";
import { Spinner } from "@/components/ui/submit-button";
import { useChartRegionAskStore } from "@/stores/chart-region-ask-store";

function IconHistory({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 8v5l3 2"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 12a8.5 8.5 0 1 0 2.4-5.9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M3.5 5.5v3.8H7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconRegion({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7 4H4v3M17 4h3v3M7 20H4v-3M17 20h3v-3"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="8"
        y="8"
        width="8"
        height="8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeDasharray="2.5 2"
      />
    </svg>
  );
}

function IconChartRead({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 18V6M4 18h16"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M7 14l3.5-4 3 2.5L17 8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconMore({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="6" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="18" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function AiChatComposerMoreToggle(props: {
  open: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const t = useTranslations("aiChat");
  return (
    <button
      type="button"
      aria-expanded={props.open}
      aria-label={t("more")}
      title={t("more")}
      disabled={props.disabled}
      onClick={props.onToggle}
      className="aw-ai-composer-more shrink-0 disabled:opacity-50"
    >
      <IconMore className="h-[18px] w-[18px]" />
    </button>
  );
}

export function AiChatComposerMoreTools(props: {
  chart: AiChartReadController;
  onOpenHistory?: () => void;
  chartRegionEnabled?: boolean;
  disabled?: boolean;
}) {
  const tChat = useTranslations("aiChat");
  const tChart = useTranslations("aiChart");
  const selectActive = useChartRegionAskStore((s) => s.selectActive);
  const startSelect = useChartRegionAskStore((s) => s.startSelect);
  const cancelSelect = useChartRegionAskStore((s) => s.cancelSelect);
  const showRegion = props.chartRegionEnabled !== false;
  const { chart } = props;
  const busy = Boolean(props.disabled) || chart.busy;
  const iconClass = "h-5 w-5 shrink-0";

  return (
    <div className="aw-ai-composer-tools" role="toolbar" aria-label={tChat("more")}>
      <div className="aw-ai-composer-tools-row">
        {props.onOpenHistory ? (
          <button
            type="button"
            disabled={busy}
            onClick={props.onOpenHistory}
            className="aw-ai-composer-tool-item disabled:opacity-50"
          >
            <IconHistory className={iconClass} />
            <span>{tChat("history")}</span>
          </button>
        ) : null}
        {showRegion ? (
          <button
            type="button"
            title={tChat("regionSelect")}
            aria-label={tChat("regionSelect")}
            aria-pressed={selectActive}
            disabled={busy}
            onClick={() => (selectActive ? cancelSelect() : startSelect())}
            className="aw-ai-composer-tool-item disabled:opacity-50"
          >
            <IconRegion className={iconClass} />
            <span>
              {selectActive ? tChat("regionSelecting") : tChat("regionSelect")}
            </span>
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy}
          aria-busy={chart.busy || undefined}
          onClick={() => void chart.run()}
          className="aw-ai-composer-tool-item disabled:opacity-50"
        >
          {chart.busy ? (
            <Spinner className={iconClass} />
          ) : (
            <IconChartRead className={iconClass} />
          )}
          <span>{chart.data ? tChart("rerun") : tChart("run")}</span>
        </button>
        {chart.data ? (
          <button
            type="button"
            disabled={busy}
            onClick={chart.clear}
            className="aw-ai-composer-tool-item disabled:opacity-50"
          >
            <span>{tChart("clearHistory")}</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}
