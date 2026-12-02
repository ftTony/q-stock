"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useSession } from "next-auth/react";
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
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setDismissed(readDismissed());
  }, [dismissVer]);

  const excluded = pathExcluded(pathname);
  const authed = sessionStatus === "authenticated";
  const sessionReady = sessionStatus !== "loading";
  // Let symbol quote/candles claim bandwidth before BYOK status.
  const credsIdle = useDeferredReady(2600, sessionReady && authed && !excluded);
  const credsEnabled =
    sessionReady && authed && !excluded && !dismissed && credsIdle;

  const { data: creds, isLoading: credsLoading } =
    useMarketCredentials(credsEnabled);

  const dismiss = useCallback(() => {
    dismissMarketCredsPrompt();
  }, []);

  if (!sessionReady || excluded || dismissed) {
    return { visible: false, dismiss };
  }

  if (!authed) {
    return { visible: true, dismiss };
  }

  // Wait for idle gate before deciding — avoid a false "needs setup" flash.
  if (!credsIdle || (credsLoading && creds == null)) {
    return { visible: false, dismiss };
  }

  return { visible: !hasAnyBrokerCreds(creds), dismiss };
}
