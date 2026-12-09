/** Thin bus for chart UI prefs — keep settings form out of first-paint graph. */

const CHART_SETTINGS_EVENT = "qstock-chart-settings";

export function notifyChartSettingsChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(CHART_SETTINGS_EVENT));
}

export function subscribeChartSettingsChanged(handler: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHART_SETTINGS_EVENT, handler);
  return () => window.removeEventListener(CHART_SETTINGS_EVENT, handler);
}
