"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useSession } from "@/lib/auth/react";
import { usePathname } from "@/i18n/routing";
import {
  CREDS_DISMISS_KEY,
  hasAnyBrokerCreds,
} from "@/lib/market/creds-status-client";
import { useMarketCredentials } from "@/hooks/query/use-credentials";
import { useDeferredReady } from "@/hooks/use-deferred-ready";

const EXCLUDED_PREFIXES = [
  "/settings",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/auth/",
  "/about",
] as const;

function pathExcluded(pathname: string): boolean {
  return EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

let dismissVersion = 0;
const dismissListeners = new Set<() => void>();
/** Survives symbol-page remounts so the marquee idle gate does not re-hide. */
let credsIdleLatched = false;

function subscribeDismiss(listener: () => void): () => void {
  dismissListeners.add(listener);
  return () => {
    dismissListeners.delete(listener);
  };
}

function getDismissVersion(): number {
  return dismissVersion;
}

function readDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(CREDS_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissMarketCredsPrompt(): void {
  try {
    sessionStorage.setItem(CREDS_DISMISS_KEY, "1");
  } catch {
    /* ignore */
  }
  dismissVersion += 1;
  for (const listener of dismissListeners) listener();
}

/**
 * Shared visibility for the market-credentials marquee.
 * Multiple callers share React Query + dismiss version so topbar layout
 * and the prompt stay in sync without a second ad-hoc fetch.
 */
export function useMarketCredsPromptVisible(): {
  visible: boolean;
  dismiss: () => void;
} {
  const pathname = usePathname();
  const { status: sessionStatus } = useSession();
  const dismissVer = useSyncExternalStore(
    subscribeDismiss,
    getDismissVersion,
    () => 0,
  );
  const [dismissed, setDismissed] = useState(readDismissed);

  useEffect(() => {
    setDismissed(readDismissed());
  }, [dismissVer]);

  const excluded = pathExcluded(pathname);
  const authed = sessionStatus === "authenticated";
  const sessionReady = sessionStatus !== "loading";
  const canCheck = sessionReady && authed && !excluded && !dismissed;
  // First visit only: let symbol quote/candles claim bandwidth before BYOK fetch.
  // Latch across [symbol] remounts so the topbar half-width + marquee stay put.
  const deferredIdle = useDeferredReady(2600, canCheck && !credsIdleLatched);
  const credsIdle = credsIdleLatched || deferredIdle;
  useEffect(() => {
    if (credsIdle) credsIdleLatched = true;
  }, [credsIdle]);
  const { data: creds, isLoading: credsLoading } = useMarketCredentials(
    canCheck && credsIdle,
  );

  const dismiss = useCallback(() => {
    dismissMarketCredsPrompt();
  }, []);

  if (!sessionReady || excluded || dismissed) {
    return { visible: false, dismiss };
  }

  if (!authed) {
    return { visible: true, dismiss };
  }

  // Stable across [symbol] remounts: cached status wins over the idle gate.
  if (creds != null) {
    return { visible: !hasAnyBrokerCreds(creds), dismiss };
  }

  // Cold path: wait for idle + first fetch before a "needs setup" flash.
  if (!credsIdle || credsLoading) {
    return { visible: false, dismiss };
  }

  return { visible: !hasAnyBrokerCreds(creds), dismiss };
}
