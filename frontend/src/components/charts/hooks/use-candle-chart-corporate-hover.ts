"use client";

import {
  useEffect,
  type Dispatch,
  type MutableRefObject,
  type RefObject,
  type SetStateAction,
} from "react";
import type { ChartInstance } from "@/components/charts/candle-chart-types";
import {
  syncCorporateEvents,
  type ChartCorporateMarker,
} from "@/components/charts/candle-chart-corporate-events";
import type { CorporatePopupState } from "@/components/charts/candle-chart-corporate-popup";

type Opts = {
  containerRef: RefObject<HTMLDivElement | null>;
  shellRef: RefObject<HTMLDivElement | null>;
  chartRef: MutableRefObject<ChartInstance | null>;
  corporateEventsRef: MutableRefObject<ChartCorporateMarker[]>;
  corpPopupActiveRef: MutableRefObject<string | null>;
  setCorpPopup: Dispatch<SetStateAction<CorporatePopupState | null>>;
  ready: boolean;
  corporateEventsKey: string;
};

/**
 * Futu-style corporate-action popup: hovering an X-axis gold coin shows a
 * card with every action clustered around that date.
 */
export function useCandleChartCorporateHover(opts: Opts): void {
  const {
    containerRef,
    shellRef,
    chartRef,
    corporateEventsRef,
    corpPopupActiveRef,
    setCorpPopup,
    ready,
    corporateEventsKey,
  } = opts;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !ready) return;
    const HIT_PX = 10; // horizontal tolerance around a coin
    const CLUSTER_MS = 5 * 24 * 3600 * 1000; // group actions within ~5 days

    /**
     * X-axis widget hardcodes `ew-resize` on its container. Toggle a CSS
     * data attr so `cursor: pointer !important` wins while over a coin.
     */
    const setCorpCursor = (on: boolean) => {
      if (on) el.dataset.corpHover = "true";
      else delete el.dataset.corpHover;
    };

    const clear = () => {
      setCorpCursor(false);
      if (corpPopupActiveRef.current === null) return;
      corpPopupActiveRef.current = null;
      setCorpPopup(null);
      const chart = chartRef.current;
      if (chart) syncCorporateEvents(chart, corporateEventsRef.current, null);
    };
    const onMove = (ev: MouseEvent) => {
      const chart = chartRef.current;
      if (!chart || !corporateEventsRef.current.length) {
        clear();
        return;
      }
      const rect = el.getBoundingClientRect();
      // Coins sit on the X axis strip — the bottom ~28px of the plot.
      const localY = ev.clientY - rect.top;
      if (localY < rect.height - 28) {
        clear();
        return;
      }
      const localX = ev.clientX - rect.left;
      let hit: ChartCorporateMarker | null = null;
      let hitX = 0;
      let best = HIT_PX;
      for (const m of corporateEventsRef.current) {
        const px = chart.convertToPixel?.({ timestamp: m.timeMs }) as
          | { x?: number }
          | undefined;
        if (typeof px?.x !== "number" || !Number.isFinite(px.x)) continue;
        const d = Math.abs(px.x - localX);
        if (d < best) {
          best = d;
          hit = m;
          hitX = px.x;
        }
      }
      if (!hit) {
        clear();
        return;
      }
      setCorpCursor(true);
      const cluster = corporateEventsRef.current
        .filter((m) => Math.abs(m.timeMs - hit!.timeMs) <= CLUSTER_MS)
        .sort((a, b) => a.timeMs - b.timeMs)
        .map((m) => ({
          id: m.id,
          dateText: m.dateText,
          actionText: m.actionText,
        }));
      const changed = corpPopupActiveRef.current !== hit.id;
      corpPopupActiveRef.current = hit.id;
      if (changed) syncCorporateEvents(chart, corporateEventsRef.current, hit.id);
      const shellLeft =
        shellRef.current?.getBoundingClientRect().left ?? rect.left;
      setCorpPopup({
        left: rect.left - shellLeft + hitX,
        rows: cluster,
        activeId: hit.id,
      });
    };
    const onLeave = clear;
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      setCorpCursor(false);
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
    // No `bars.length`: onMove converts pixels live from the current chart,
    // so history load-more doesn't need a listener rebind. The content key
    // already covers marker changes.
  }, [
    ready,
    corporateEventsKey,
    containerRef,
    shellRef,
    chartRef,
    corporateEventsRef,
    corpPopupActiveRef,
    setCorpPopup,
  ]);
}
