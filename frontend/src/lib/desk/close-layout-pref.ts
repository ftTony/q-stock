import { DESK_SKIP_CLOSE_CONFIRM_KEY } from "@/lib/desk/limits";

export function readSkipCloseLayoutConfirm(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DESK_SKIP_CLOSE_CONFIRM_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSkipCloseLayoutConfirm(skip: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (skip) {
      window.localStorage.setItem(DESK_SKIP_CLOSE_CONFIRM_KEY, "1");
    } else {
      window.localStorage.removeItem(DESK_SKIP_CLOSE_CONFIRM_KEY);
    }
  } catch {
    /* ignore quota / private mode */
  }
}
