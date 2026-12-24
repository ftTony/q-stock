"use client";

import { create } from "zustand";
import type { ChartRegion } from "@/components/charts/chart-region-select";

type ChartRegionAskState = {
  selectActive: boolean;
  region: ChartRegion | null;
  startSelect: () => void;
  cancelSelect: () => void;
  confirmRegion: (region: ChartRegion) => void;
  clearRegion: () => void;
};

/** Bridge Ask composer ↔ main CandleChart region drag (no prop drilling). */
export const useChartRegionAskStore = create<ChartRegionAskState>((set) => ({
  selectActive: false,
  region: null,
  startSelect: () => set({ selectActive: true }),
  cancelSelect: () => set({ selectActive: false }),
  confirmRegion: (region) => set({ selectActive: false, region }),
  clearRegion: () => set({ region: null, selectActive: false }),
}));
