"use client";

import { useEffect } from "react";

/** Idle-warm chart chunks after first paint — avoid racing quote + page JS. */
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
      idleId = ric(warm, { timeout: 2200 });
    } else {
      timer = window.setTimeout(warm, 900);
    }
    return () => {
      if (idleId && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timer) window.clearTimeout(timer);
    };
  }, []);
}
