import { QueryClient } from "@tanstack/react-query";
import { networkRetryDelayMs } from "@/lib/network/request-budget";

/** Browser QueryClient defaults tuned for a 1GB / 1-core host (short cache, few retries). */
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        /** Browser back online — refresh stale queries without a full remount. */
        refetchOnReconnect: true,
        retry: 2,
        retryDelay: (attemptIndex, error) => {
          const retryAfter =
            error && typeof error === "object" && "retryAfterMs" in error
              ? Number(error.retryAfterMs)
              : 0;
          return retryAfter > 0
            ? retryAfter
            : networkRetryDelayMs(attemptIndex);
        },
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
