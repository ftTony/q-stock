"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { prefetchGlobalSymbolSearchPalette } from "@/components/layout/shell-ui-prefetch";
import { eventToChord } from "@/lib/shortcuts/chord";
import {
  isEditableKeyboardTarget,
  isModalKeyboardContext,
} from "@/lib/shortcuts/guard";
import { actionForChord, readEffectiveKeymap } from "@/lib/shortcuts/storage";
import { useGlobalSearchStore } from "@/stores/global-search-store";

const GlobalSymbolSearchPalette = dynamic(
  () =>
    prefetchGlobalSymbolSearchPalette().then((m) => ({
      default: m.GlobalSymbolSearchPalette,
    })),
  { ssr: false },
);

/**
 * App-wide search palette + Ctrl/Cmd+K.
 * Palette chunk loads only on first open — keeps symbol-page first paint light.
 */
export function GlobalSymbolSearchHost() {
  const open = useGlobalSearchStore((s) => s.open);
  const openSearch = useGlobalSearchStore((s) => s.openSearch);
  const closeSearch = useGlobalSearchStore((s) => s.closeSearch);
  const [paletteReady, setPaletteReady] = useState(false);

  useEffect(() => {
    if (open) setPaletteReady(true);
  }, [open]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.repeat) return;
      if (isEditableKeyboardTarget(e.target)) return;
      if (isModalKeyboardContext(e.target)) return;

      const chord = eventToChord(e);
      if (!chord) return;
      const map = readEffectiveKeymap();
      if (actionForChord(map, chord) !== "search") return;

      e.preventDefault();
      e.stopPropagation();
      void prefetchGlobalSymbolSearchPalette();
      openSearch();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);

  if (!paletteReady) return null;

  return (
    <GlobalSymbolSearchPalette open={open} onClose={closeSearch} />
  );
}
