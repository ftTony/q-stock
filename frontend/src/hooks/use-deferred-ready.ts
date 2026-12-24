"use client";

import { useEffect, useState } from "react";

/** Optional session latches so symbol soft-nav remounts do not re-wait. */
const sessionLatches = new Set<string>();

/**
 * Flip to true after the main thread is idle (or after `timeoutMs`).
 * Use to keep first-paint bandwidth for quote + candles on the symbol page.
 *
 * `latchKey`: once ready in this tab session, stay ready across remounts
 * (recent-tab soft-nav should not re-skeleton the rail for 2s).
 */
export function useDeferredReady(
  timeoutMs = 2000,
  enabled = true,
  latchKey?: string,
): boolean {
  const latched = Boolean(latchKey && sessionLatches.has(latchKey));
  const [ready, setReady] = useState(() => latched || !enabled);

  useEffect(() => {
    if (latchKey && sessionLatches.has(latchKey)) {
      setReady(true);
      return;
    }
    if (!enabled) {
      setReady(true);
      return;
    }
    setReady(false);
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      if (latchKey) sessionLatches.add(latchKey);
      setReady(true);
    };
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
  }, [enabled, timeoutMs, latchKey]);

  return ready;
}
