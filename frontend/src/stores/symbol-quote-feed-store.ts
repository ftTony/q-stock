import { create } from "zustand";
import {
  type FeedStatusKind,
} from "@/components/symbol/quote/symbol-feed-status";
import { classifyQuoteFreshness } from "@/lib/market/quote-freshness";

type WsBits = {
  enabled: boolean;
  connected: boolean;
  degraded: boolean;
  push: boolean;
};

type State = {
  status: FeedStatusKind;
  lastValidRxAt: number;
  quoteTimestamp: number;
  source: "ws" | "rest" | "cache" | null;
  tickCount: number;
  ws: WsBits;
  offline: boolean;
  setFromWs: (bits: WsBits) => void;
  setValidQuote: (opts: {
    timestamp: number;
    receivedAt: number;
    source: "ws" | "rest" | "cache";
  }) => void;
  setOffline: (offline: boolean) => void;
  refreshFreshness: () => void;
  reset: () => void;
};

/**
 * Feed chip status for the symbol page — updated only when WS health changes,
 * not on every price tick. QuoteBar / consumers subscribe here instead of
 * forcing the workbench shell to re-render for chrome that only needs status.
 */
export const useSymbolQuoteFeedStore = create<State>((set, get) => ({
  status: "delayed",
  lastValidRxAt: 0,
  quoteTimestamp: 0,
  source: null,
  tickCount: 0,
  ws: { enabled: false, connected: false, degraded: true, push: false },
  offline: false,
  setFromWs: (bits) => {
    const state = get();
    const next = classifyQuoteFreshness({
      quoteTimestamp: state.quoteTimestamp,
      lastValidRxAt: state.lastValidRxAt,
      now: Date.now(),
      online: !state.offline,
      wsConnected: bits.connected,
      wsPush: bits.push,
      wsDegraded: bits.degraded,
    });
    set({ ws: bits });
    if (get().status === next) return;
    set({ status: next });
  },
  setValidQuote: ({ timestamp, receivedAt, source }) => {
    const state = get();
    const next = classifyQuoteFreshness({
      quoteTimestamp: timestamp,
      lastValidRxAt: receivedAt,
      now: Date.now(),
      online: !state.offline,
      wsConnected: state.ws.connected,
      wsPush: state.ws.push,
      wsDegraded: state.ws.degraded,
    });
    set({
      status: next,
      lastValidRxAt: receivedAt,
      quoteTimestamp: timestamp,
      source,
      tickCount: state.tickCount + 1,
    });
  },
  setOffline: (offline) => {
    const state = get();
    set({
      offline,
      status: offline
        ? "offline"
        : classifyQuoteFreshness({
            quoteTimestamp: state.quoteTimestamp,
            lastValidRxAt: state.lastValidRxAt,
            now: Date.now(),
            online: true,
            wsConnected: state.ws.connected,
            wsPush: state.ws.push,
            wsDegraded: state.ws.degraded,
          }),
    });
  },
  refreshFreshness: () => {
    const state = get();
    const next = classifyQuoteFreshness({
      quoteTimestamp: state.quoteTimestamp,
      lastValidRxAt: state.lastValidRxAt,
      now: Date.now(),
      online: !state.offline,
      wsConnected: state.ws.connected,
      wsPush: state.ws.push,
      wsDegraded: state.ws.degraded,
    });
    if (state.status !== next) set({ status: next });
  },
  reset: () =>
    set({
      status: "delayed",
      lastValidRxAt: 0,
      quoteTimestamp: 0,
      source: null,
      tickCount: 0,
      ws: { enabled: false, connected: false, degraded: true, push: false },
      offline: false,
    }),
}));
