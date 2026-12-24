/**
 * Remember the last MainAppShell route so `/settings` deep-links can leave
 * without `history.back()` onto marketing (which unmounts the settings modal).
 */
export const LAST_APP_PATH_KEY = "q-stock.last-app-path";

const APP_PREFIXES = [
  "/markets",
  "/watchlist",
  "/portfolio",
  "/alerts",
  "/review",
  "/analysis",
  "/symbol",
  "/multi-chart",
  "/desk",
  "/strategies",
  "/mine",
] as const;

export function isSettingsShellPath(pathname: string): boolean {
  return pathname === "/settings" || pathname.startsWith("/settings/");
}

export function isRememberableAppPath(pathname: string): boolean {
  if (isSettingsShellPath(pathname)) return false;
  return APP_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

export function rememberLastAppPath(pathname: string): void {
  if (!isRememberableAppPath(pathname)) return;
  try {
    sessionStorage.setItem(LAST_APP_PATH_KEY, pathname);
  } catch {
    /* ignore */
  }
}

export function readLastAppPath(fallback = "/markets"): string {
  try {
    const raw = sessionStorage.getItem(LAST_APP_PATH_KEY);
    if (raw && isRememberableAppPath(raw)) return raw;
  } catch {
    /* ignore */
  }
  return fallback;
}
