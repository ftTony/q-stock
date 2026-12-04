export type SymbolShortcutCommand =
  | "search"
  | "chartSettings"
  | "clearDrawings"
  | "toggleFullscreen"
  | "screenshot"
  | "alert"
  | "strategyPick"
  | "openShortcutsSettings"
  /** Workbench settings modal → 图表设置 tab. */
  | "openChartWorkbenchSettings"
  /** Stack layout: expand / collapse bottom strip. */
  | "toggleStackBottom"
  /** Show / hide left drawing strip. */
  | "toggleDrawingTools";

const EVENT = "qstock-symbol-shortcut";

export function emitSymbolShortcut(cmd: SymbolShortcutCommand): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: cmd }));
}

export function subscribeSymbolShortcut(
  handler: (cmd: SymbolShortcutCommand) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const fn = (e: Event) => {
    const detail = (e as CustomEvent<SymbolShortcutCommand>).detail;
    if (detail) handler(detail);
  };
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
