"use client";

import { create } from "zustand";

type WorkbenchGuideState = {
  open: boolean;
  openGuide: () => void;
  closeGuide: () => void;
};

export const useWorkbenchGuideStore = create<WorkbenchGuideState>((set) => ({
  open: false,
  openGuide: () => set({ open: true }),
  closeGuide: () => set({ open: false }),
}));
