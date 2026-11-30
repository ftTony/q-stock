import { create } from "zustand";
import {
  feedStatusFromWs,
  type FeedStatusKind,
} from "@/components/symbol/quote/symbol-feed-status";

type WsBits = {
  enabled: boolean;
  connected: boolean;
  degraded: boolean;
  push: boolean;
};

type State = {
  status: FeedStatusKind;
  setFromWs: (bits: WsBits) => void;
  reset: () => void;
};

/**
 * Feed chip status for the symbol page — updated only when WS health changes,
 * not on every price tick. QuoteBar / consumers subscribe here instead of
 * forcing the workbench shell to re-render for chrome that only needs status.
 */
export const useSymbolQuoteFeedStore = create<State>((set, get) => ({
  status: "delayed",
  setFromWs: (bits) => {
    const next = feedStatusFromWs(bits);
    if (get().status === next) return;
    set({ status: next });
  },
  reset: () => set({ status: "delayed" }),
}));
