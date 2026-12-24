/** Device-local tutorial progress. No account sync — same pattern as chart UI prefs. */

const STORAGE_KEY = "qstock.symbolTutorial.progress.v1";

export function readTutorialProgress(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

export function writeTutorialProgress(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    /* storage disabled / quota — progress stays in memory for this session */
  }
}

export function markTutorialLessonDone(id: string, done: string[]): string[] {
  if (done.includes(id)) return done;
  const next = [...done, id];
  writeTutorialProgress(next);
  return next;
}

export function clearTutorialProgress(): void {
  writeTutorialProgress([]);
}
