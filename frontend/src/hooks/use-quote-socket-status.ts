"use client";

import { useEffect, useState } from "react";
import {
  getQuoteSocketClient,
  readQuoteWsUrl,
  type QuoteSocketStatus,
} from "@/lib/market/stream/quote-socket-client";

/** Observe quote-ws status without subscribing to any symbol channels. */
export function useQuoteSocketStatus(): {
  enabled: boolean;
  connected: boolean;
  status: QuoteSocketStatus;
} {
  const enabled = Boolean(readQuoteWsUrl());
  const [status, setStatus] = useState<QuoteSocketStatus>(
    enabled ? "connecting" : "disabled",
  );

  useEffect(() => {
    if (!enabled) {
      setStatus("disabled");
      return;
    }
    const client = getQuoteSocketClient();
    if (!client) {
      setStatus("disabled");
      return;
    }
    return client.onStatus(setStatus);
  }, [enabled]);

  return {
    enabled,
    connected: status === "connected",
    status,
  };
}
