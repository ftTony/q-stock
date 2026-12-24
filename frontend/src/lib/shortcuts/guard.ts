/** True when shortcuts should not steal the key (typing / editable). */
export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.closest("[contenteditable='true']")) return true;
  if (target.closest("[role='textbox']")) return true;
  return false;
}

/** True when a modal/dialog layer should own Esc (and usually block chords). */
export function isModalKeyboardContext(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return Boolean(document.querySelector("[aria-modal='true']"));
  }
  return Boolean(
    target.closest("[role='dialog'], [role='alertdialog'], [aria-modal='true']"),
  );
}
