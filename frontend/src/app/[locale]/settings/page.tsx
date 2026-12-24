"use client";

import { Suspense, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/routing";
import { useSettingsModalOptional } from "@/components/settings/settings-modal-context";
import { readLastAppPath } from "@/lib/settings/last-app-path";

/**
 * Deep-link entry (`/settings`, `/settings?section=account`).
 * Opens the shell settings modal, then leaves `/settings` for an app route
 * that still mounts SettingsModalHost.
 *
 * Do not `history.back()` — from marketing pages (e.g. `/mcp`) that returns
 * to MarketingAppShell and unmounts the modal, looking like a no-op bounce.
 */
function SettingsDeepLink() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const settingsModal = useSettingsModalOptional();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const setupKeys = searchParams.get("setupKeys") === "1";
    const sectionParam = searchParams.get("section");
    const section =
      sectionParam === "general" ||
      sectionParam === "trading" ||
      sectionParam === "market" ||
      sectionParam === "notifications" ||
      sectionParam === "account" ||
      sectionParam === "feedback" ||
      sectionParam === "about"
        ? sectionParam
        : undefined;
    const futu = searchParams.get("futu");
    const longbridge = searchParams.get("longbridge");
    if (futu) {
      try {
        sessionStorage.setItem("q-stock.futu-oauth", futu);
      } catch {
        /* ignore */
      }
    }
    if (longbridge) {
      try {
        sessionStorage.setItem("q-stock.lb-oauth", longbridge);
      } catch {
        /* ignore */
      }
    }
    settingsModal?.openSettings(
      setupKeys
        ? { setupKeys: true }
        : futu || longbridge
          ? { section: "market" }
          : section
            ? { section }
            : undefined,
    );
    // OAuth and marketing deep-links both need replace (not back).
    router.replace(
      futu || longbridge ? "/markets" : readLastAppPath("/markets"),
    );
  }, [router, searchParams, settingsModal]);

  return null;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsDeepLink />
    </Suspense>
  );
}
