"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const NetworkStatusBanner = dynamic(
  () =>
    import("@/components/layout/network-status-banner").then((m) => ({
      default: m.NetworkStatusBanner,
    })),
  { ssr: false },
);

/**
 * Defers the connectivity strip chunk until idle (or immediate if already offline)
 * so symbol-page first paint is not charged for the banner module.
 */
export function NetworkStatusBannerHost() {
  const [mount, setMount] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine === false : false,
  );

  useEffect(() => {
    if (mount) return;
    function onOffline() {
      setMount(true);
    }
    window.addEventListener("offline", onOffline);
    let idleId = 0;
    let timer = 0;
    const arm = () => setMount(true);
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
      idleId = ric(arm, { timeout: 5000 });
    } else {
      timer = window.setTimeout(arm, 2500);
    }
    return () => {
      window.removeEventListener("offline", onOffline);
      if (idleId && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleId);
      }
      if (timer) window.clearTimeout(timer);
    };
  }, [mount]);

  if (!mount) return null;
  return <NetworkStatusBanner />;
}
