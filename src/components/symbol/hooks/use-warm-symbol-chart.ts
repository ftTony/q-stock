"use client";

import { useEffect } from "react";

/** Idle-warm chart chunks soon after first paint — overlap quote/candles fetch. */
export function useWarmSymbolChart() {
  useEffect(() => {
    let idleId = 0;
    let timer = 0;
    const warm = () => {
      void import("@/components/symbol/chart/symbol-chart-section");
      void import("klinecharts");
    };
    const ric = (
      window as Window & {
        requestIdleCallback?: (
          cb: () => void,
          opts?: { timeout: number },
        ) => number;
        cancelIdleCallback?: (id: number) => void;
      }
    ).requestIdleCallback;
    if (typeof ric === "function") {
      idleId = ric(warm, { timeout: 800 });
    } else {
      timer = window.setTimeout(warm, 200);
    }
    return () => {
      if (idleId && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timer) window.clearTimeout(timer);
    };
  }, []);
}
