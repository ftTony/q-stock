/** One-way signals from the tutorial center into the live symbol page. */

export const OPEN_INDICATOR_LIBRARY_EVENT =
  "qstock:tutorial:open-indicator-library";

export function requestIndicatorLibrary(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(OPEN_INDICATOR_LIBRARY_EVENT));
}

export const OPEN_OPTION_TOOL_EVENT = "qstock:tutorial:open-option-tool";

let optionToolPending = false;

/**
 * Ask the derivatives panel to open its strategy drawer. The panel may mount
 * after the signal (tab switch), so keep a pending flag until it consumes it.
 */
export function requestOptionTool(): void {
  if (typeof window === "undefined") return;
  optionToolPending = true;
  window.dispatchEvent(new Event(OPEN_OPTION_TOOL_EVENT));
}

export function consumeOptionToolRequest(): boolean {
  if (!optionToolPending) return false;
  optionToolPending = false;
  return true;
}

/**
 * The spotlight guide has finished and the tutorial drawer is coming back.
 * Close overlays that 「动手试试」 opened so two modals never stack.
 */
export const FINISH_TUTORIAL_GUIDE_EVENT =
  "qstock:tutorial:finish-guide";

export function finishTutorialGuide(): void {
  if (typeof window === "undefined") return;
  optionToolPending = false;
  window.dispatchEvent(new Event(FINISH_TUTORIAL_GUIDE_EVENT));
}
