"use client";

import { useEffect, useState } from "react";
import {
  QUOTE_DISPLAY_CLOCK_EVENT,
  QUOTE_DISPLAY_CLOCK_KEY,
  readQuoteDisplayClockMode,
  type QuoteDisplayClockMode,
} from "@/lib/quote-display-clock";

/** Live quote/chart clock mode; syncs footer toggle + cross-tab storage. */
export function useQuoteDisplayClockMode(): QuoteDisplayClockMode {
  const [mode, setMode] = useState<QuoteDisplayClockMode>("eastern");

  useEffect(() => {
    setMode(readQuoteDisplayClockMode());

    const onCustom = (ev: Event) => {
      const detail = (ev as CustomEvent<QuoteDisplayClockMode>).detail;
      if (detail === "local" || detail === "eastern") setMode(detail);
      else setMode(readQuoteDisplayClockMode());
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== QUOTE_DISPLAY_CLOCK_KEY) return;
      setMode(readQuoteDisplayClockMode());
    };

    window.addEventListener(QUOTE_DISPLAY_CLOCK_EVENT, onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(QUOTE_DISPLAY_CLOCK_EVENT, onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return mode;
}
