/** Browser-side funnel clicks → `/api/billing/events` (FastAPI via toV1). */

import { apiFetch } from "@/lib/api/client";

export async function trackBillingClick(
  event: "click_invite" | "click_byok" | "click_upgrade",
  meta?: Record<string, unknown>,
): Promise<void> {
  try {
    await apiFetch("/api/billing/events", {
      method: "POST",
      body: JSON.stringify({ event, meta }),
    });
  } catch {
    /* ignore */
  }
}
