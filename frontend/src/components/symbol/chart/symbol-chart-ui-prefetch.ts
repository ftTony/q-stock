/**
 * Idle / hover prefetch for chart chrome chunks — keeps symbol first paint thin.
 * Same import paths as next/dynamic so the bundler reuses one chunk.
 */

type LibraryPanelMod =
  typeof import("@/components/charts/indicators/chart-indicator-library-panel");
type LayoutSettingsMod =
  typeof import("@/components/symbol/page/symbol-layout-settings-modal");
type DrawingToolsMod =
  typeof import("@/components/charts/drawing/candle-chart-drawing-tools");
type DrawingStyleBarMod =
  typeof import("@/components/charts/drawing/chart-drawing-style-bar");
type AnnotateEditorMod =
  typeof import("@/components/charts/drawing/chart-annotation-text-editor");
type ShortcutsHelpMod =
  typeof import("@/components/symbol/page/symbol-shortcuts-help");
type SeoAboutDrawerMod =
  typeof import("@/components/symbol/quote/symbol-seo-about-drawer");
type ScreenerDockPanelMod =
  typeof import("@/components/symbol/dock/symbol-dock-screener-panel");
type CustomIndicatorEditorDockMod =
  typeof import("@/components/charts/indicators/chart-custom-indicator-editor-dock");

let libraryPanel: Promise<LibraryPanelMod> | null = null;
let layoutSettingsModal: Promise<LayoutSettingsMod> | null = null;
let drawingTools: Promise<DrawingToolsMod> | null = null;
let drawingStyleBar: Promise<DrawingStyleBarMod> | null = null;
let annotateEditor: Promise<AnnotateEditorMod> | null = null;
let shortcutsHelp: Promise<ShortcutsHelpMod> | null = null;
let seoAboutDrawer: Promise<SeoAboutDrawerMod> | null = null;
let screenerDockPanel: Promise<ScreenerDockPanelMod> | null = null;
let customIndicatorEditorDock: Promise<CustomIndicatorEditorDockMod> | null =
  null;

export function prefetchIndicatorLibraryPanel() {
  if (!libraryPanel) {
    libraryPanel = import("@/components/charts/indicators/chart-indicator-library-panel");
  }
  return libraryPanel;
}

export function prefetchSymbolLayoutSettingsModal() {
  if (!layoutSettingsModal) {
    layoutSettingsModal = import(
      "@/components/symbol/page/symbol-layout-settings-modal"
    );
  }
  return layoutSettingsModal;
}

export function prefetchCandleChartDrawingTools() {
  if (!drawingTools) {
    drawingTools = import("@/components/charts/drawing/candle-chart-drawing-tools");
  }
  return drawingTools;
}

/** Style bar + annotate editor — first select / edit after draw. */
export function prefetchChartDrawingChrome() {
  if (!drawingStyleBar) {
    drawingStyleBar = import("@/components/charts/drawing/chart-drawing-style-bar");
  }
  if (!annotateEditor) {
    annotateEditor = import(
      "@/components/charts/drawing/chart-annotation-text-editor"
    );
  }
  return Promise.all([drawingStyleBar, annotateEditor]);
}

export function prefetchChartDrawingStyleBar() {
  if (!drawingStyleBar) {
    drawingStyleBar = import("@/components/charts/drawing/chart-drawing-style-bar");
  }
  return drawingStyleBar;
}

export function prefetchChartAnnotationTextEditor() {
  if (!annotateEditor) {
    annotateEditor = import(
      "@/components/charts/drawing/chart-annotation-text-editor"
    );
  }
  return annotateEditor;
}

export function prefetchSymbolShortcutsHelp() {
  if (!shortcutsHelp) {
    shortcutsHelp = import("@/components/symbol/page/symbol-shortcuts-help");
  }
  return shortcutsHelp;
}

export function prefetchSymbolSeoAboutDrawer() {
  if (!seoAboutDrawer) {
    seoAboutDrawer = import(
      "@/components/symbol/quote/symbol-seo-about-drawer"
    );
  }
  return seoAboutDrawer;
}

/** Screener dock — hover/focus prefetch so the first open has no chunk gap. */
export function prefetchSymbolDockScreenerPanel() {
  if (!screenerDockPanel) {
    screenerDockPanel = import(
      "@/components/symbol/dock/symbol-dock-screener-panel"
    );
  }
  return screenerDockPanel;
}

/** CapBtn / context-menu: strip + selection chrome together. */
export function prefetchDrawingToolsAndChrome() {
  return Promise.all([
    prefetchCandleChartDrawingTools(),
    prefetchChartDrawingChrome(),
  ]);
}

/** Custom indicator editor dock — hover/open prefetch for stack bottom tab. */
export function prefetchCustomIndicatorEditorDock() {
  if (!customIndicatorEditorDock) {
    customIndicatorEditorDock = import(
      "@/components/charts/indicators/chart-custom-indicator-editor-dock"
    );
  }
  return customIndicatorEditorDock;
}
