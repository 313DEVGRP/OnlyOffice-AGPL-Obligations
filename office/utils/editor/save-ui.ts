/**
 * Ctrl+S / ⌘S without Shift or Alt. e.key is the letter of the keyboard layout: "s" is the shortcut,
 * another Latin letter is that letter's own (Dvorak, Colemak). During Hangul input it is not a
 * Latin letter ("ㄴ", "Process"): then e.code, the key position, decides.
 */
export function isSaveShortcut(
  e: Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "shiftKey" | "altKey" | "code" | "key">,
): boolean {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return false;
  const key = e.key?.toLowerCase() ?? "";
  if (/^[a-z]$/.test(key)) return key === "s";
  return e.code === "KeyS";
}

/**
 * Show text in the host page's notice slot: the parent page's global showServerAlert (wikiof and
 * arms dwrChat.js), which draws into ".notifications.pull-right" and does nothing without it.
 * False when there is no such parent (editor opened on its own, another origin, no function, no
 * slot, or it threw): the caller shows the text itself.
 */
export function showParentAlert(win: Window, text: string): boolean {
  try {
    const parent = win.parent as Window & { showServerAlert?: unknown };
    if (parent === win || typeof parent.showServerAlert !== "function") return false;
    if (!parent.document.querySelector(".notifications.pull-right")) return false;
    parent.showServerAlert(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Have the editor (win: its iframe window) send its pending edits to its document server now:
 * asc_Save(true), the call its own timer makes every 2 s. Until they are sent the editor calls the
 * document modified and reports no further edit (onDocumentStateChange). False when nothing was
 * sent (no editor there, nothing pending, the editor is busy, or it threw): nothing else changes.
 */
export function sendPendingEdits(win: Window | null | undefined): boolean {
  try {
    const editor = (win as { Asc?: { editor?: { asc_Save?: unknown } } } | null | undefined)?.Asc?.editor;
    return typeof editor?.asc_Save === "function" && editor.asc_Save(true) === true;
  } catch {
    return false;
  }
}
