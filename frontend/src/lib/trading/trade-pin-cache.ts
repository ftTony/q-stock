/**
 * Short-lived trade-PIN memory for consecutive writes in one tab.
 * sessionStorage only — never localStorage; cleared on tab close or bad PIN.
 */
const PIN_CACHE_KEY = "qs-trade-pin-cache";
/** No re-prompt window after a successful verification. */
export const TRADE_PIN_CACHE_TTL_MS = 10 * 60 * 1000;

export function readCachedTradePin(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PIN_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { pin?: unknown; at?: unknown };
    if (
      typeof parsed.pin !== "string" ||
      typeof parsed.at !== "number" ||
      Date.now() - parsed.at > TRADE_PIN_CACHE_TTL_MS
    ) {
      window.sessionStorage.removeItem(PIN_CACHE_KEY);
      return null;
    }
    return parsed.pin;
  } catch {
    return null;
  }
}

export function cacheTradePin(pin: string) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      PIN_CACHE_KEY,
      JSON.stringify({ pin, at: Date.now() }),
    );
  } catch {
    // Storage full/unavailable — verification still works, just re-prompts.
  }
}

export function clearCachedTradePin() {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PIN_CACHE_KEY);
  } catch {
    // Ignore.
  }
}
