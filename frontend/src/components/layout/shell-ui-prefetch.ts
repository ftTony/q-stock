/**
 * Hover / focus prefetch for app-shell click-opened chunks.
 * Same import paths as next/dynamic — does not enlarge first paint.
 */

type SettingsModalMod = typeof import("@/components/settings/settings-modal");
type LoginModalMod = typeof import("@/components/auth/login-modal");
type SearchPaletteMod =
  typeof import("@/components/layout/global-symbol-search-palette");
type SearchSheetMod =
  typeof import("@/components/layout/global-symbol-search-mobile-sheet");
type GuideModalMod = typeof import("@/components/guide/workbench-guide-modal");

let settingsModal: Promise<SettingsModalMod> | null = null;
let loginModal: Promise<LoginModalMod> | null = null;
let searchPalette: Promise<SearchPaletteMod> | null = null;
let searchSheet: Promise<SearchSheetMod> | null = null;
let guideModal: Promise<GuideModalMod> | null = null;

export function prefetchSettingsModal() {
  if (!settingsModal) {
    settingsModal = import("@/components/settings/settings-modal");
  }
  return settingsModal;
}

export function prefetchLoginModal() {
  if (!loginModal) {
    loginModal = import("@/components/auth/login-modal");
  }
  return loginModal;
}

export function prefetchGlobalSymbolSearchPalette() {
  if (!searchPalette) {
    searchPalette = import(
      "@/components/layout/global-symbol-search-palette"
    );
  }
  return searchPalette;
}

export function prefetchGlobalSymbolSearchMobileSheet() {
  if (!searchSheet) {
    searchSheet = import(
      "@/components/layout/global-symbol-search-mobile-sheet"
    );
  }
  return searchSheet;
}

export function prefetchWorkbenchGuideModal() {
  if (!guideModal) {
    guideModal = import("@/components/guide/workbench-guide-modal");
  }
  return guideModal;
}
