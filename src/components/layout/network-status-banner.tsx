"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { useNetworkOnline } from "@/hooks/use-network-online";
import { refetchActiveSymbolOnReconnect } from "@/lib/network/refetch-symbol-on-reconnect";

type Phase = "online" | "offline" | "syncing";

/**
 * App-wide connectivity strip.
 * Offline → persistent warn; reconnect → brief sync, scoped symbol refetch only.
 */
export function NetworkStatusBanner() {
  const t = useTranslations("common");
  const qc = useQueryClient();
  const online = useNetworkOnline();
  const wasOfflineRef = useRef(false);
  const [phase, setPhase] = useState<Phase>(() =>
    online ? "online" : "offline",
  );

  useEffect(() => {
    if (!online) {
      wasOfflineRef.current = true;
      setPhase("offline");
      return;
    }
    if (!wasOfflineRef.current) {
      setPhase("online");
      return;
    }
    wasOfflineRef.current = false;
    setPhase("syncing");
    refetchActiveSymbolOnReconnect(qc);
    const timer = window.setTimeout(() => setPhase("online"), 2800);
    return () => window.clearTimeout(timer);
  }, [online, qc]);

  if (phase === "online") return null;

  const offline = phase === "offline";
  const message = offline
    ? t.has("networkOfflineBanner")
      ? t("networkOfflineBanner")
      : "You are offline. Showing cached data."
    : t.has("networkOnlineSyncing")
      ? t("networkOnlineSyncing")
      : "Back online — syncing quotes…";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`z-[80] flex shrink-0 items-center justify-center border-b px-3 py-1.5 text-center text-[11px] leading-snug ${
        offline
          ? "border-[color-mix(in_srgb,var(--danger)_35%,var(--border))] bg-[color-mix(in_srgb,var(--danger)_12%,var(--panel))] text-[var(--foreground)]"
          : "border-[color-mix(in_srgb,var(--brand)_35%,var(--border))] bg-[color-mix(in_srgb,var(--brand)_10%,var(--panel))] text-[var(--foreground)]"
      }`}
    >
      {message}
    </div>
  );
}
