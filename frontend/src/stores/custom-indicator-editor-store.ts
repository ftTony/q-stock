"use client";

import { create } from "zustand";

type OpenOpts = {
  /** Existing script id. */
  scriptId: string;
};

type CustomIndicatorEditorState = {
  open: boolean;
  scriptId: string | null;
  /** Bumps on every open so stack tab can re-focus even if same script. */
  focusSeq: number;
  openEditor: (opts: OpenOpts) => void;
  closeEditor: () => void;
};

/** Thin UI flag store — no indicator store/runtime imports (keeps chart first paint light). */
export const useCustomIndicatorEditorStore =
  create<CustomIndicatorEditorState>((set) => ({
    open: false,
    scriptId: null,
    focusSeq: 0,
    openEditor: (opts) => {
      set((s) => ({
        open: true,
        scriptId: opts.scriptId,
        focusSeq: s.focusSeq + 1,
      }));
    },
    closeEditor: () => set({ open: false, scriptId: null }),
  }));
