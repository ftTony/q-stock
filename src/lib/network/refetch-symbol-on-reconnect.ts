import type { QueryClient } from "@tanstack/react-query";
import { useSymbolWorkbenchStore } from "@/stores/symbol-workbench-store";

let lastReconnectRefetchAt = 0;

export function resetReconnectRefetchForTest(): void {
  lastReconnectRefetchAt = 0;
}

/**
 * After browser reconnect: refetch only the active symbol's quote + candles.
 * Avoids a fan-out storm across watchlist / search / other pages' caches.
 */
export function refetchActiveSymbolOnReconnect(qc: QueryClient): void {
  const now = Date.now();
  if (now - lastReconnectRefetchAt < 2000) return;
  lastReconnectRefetchAt = now;
  const { symbol, assetType } = useSymbolWorkbenchStore.getState().identity;
  const sym = symbol?.toUpperCase().trim();
  if (!sym || !assetType) return;

  void qc.refetchQueries({
    type: "active",
    predicate: (query) => {
      const key = query.queryKey;
      if (!Array.isArray(key) || key[0] !== "symbol") return false;
      const kind = key[1];
      if (kind !== "quote" && kind !== "candles") return false;
      if (key[2] !== assetType) return false;
      return String(key[3] ?? "").toUpperCase() === sym;
    },
  });
}
