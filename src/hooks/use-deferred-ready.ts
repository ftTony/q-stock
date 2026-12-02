"use client";

import { useEffect, useState } from "react";

/**
 * Flip to true after the main thread is idle (or after `timeoutMs`).
 * Use to keep first-paint bandwidth for quote + candles on the symbol page.
 */
export function useDeferredReady(timeoutMs = 2000, enabled = true): boolean {
  const [ready, setReady] = useState(!enabled);

  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }
    setReady(false);
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const run = () => setReady(true);
    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(run, { timeout: timeoutMs });
    } else {
      timeoutId = setTimeout(run, Math.min(timeoutMs, 1800));
    }
    return () => {
      if (idleId != null && "cancelIdleCallback" in window) {
        window.cancelIdleCallback(idleId);
      }
      if (timeoutId != null) clearTimeout(timeoutId);
    };
  }, [enabled, timeoutMs]);

  return ready;
}
