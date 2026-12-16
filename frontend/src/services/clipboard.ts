/**
 * Copy text to the clipboard across desktop and mobile browsers.
 *
 * The async Clipboard API is preferred, but it is unavailable in insecure
 * contexts and can reject inside embedded webviews or when permission is
 * revoked. The legacy selection fallback must run inside the user gesture, so
 * it is attempted immediately after the async API fails. Selection, focus and
 * styles are restored afterwards to avoid breaking CodeMirror or inputs.
 */
function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || !document.body) return false;
  const focused = document.activeElement as (HTMLElement & { focus?: (options?: FocusOptions) => void }) | null;
  const active = focused && typeof focused.focus === 'function' ? focused : null;
  const selection = typeof document.getSelection === 'function' ? document.getSelection() : null;
  const ranges: Range[] = [];
  if (selection) {
    for (let index = 0; index < selection.rangeCount; index += 1) {
      ranges.push(selection.getRangeAt(index).cloneRange());
    }
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.setAttribute('tabindex', '-1');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '-9999px';
  area.style.width = '1px';
  area.style.height = '1px';
  area.style.opacity = '0';
  area.style.fontSize = '16px';
  area.style.pointerEvents = 'none';
  document.body.appendChild(area);
  let copied = false;
  try {
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, text.length);
    copied = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    copied = false;
  } finally {
    area.remove();
    if (active && typeof active.focus === 'function') {
      try { active.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    if (selection) {
      try {
        selection.removeAllRanges();
        ranges.forEach((range) => selection.addRange(range));
      } catch { /* ignore */ }
    }
  }
  return copied;
}

/** Returns true only when the text was actually copied. */
export async function copyText(text: string): Promise<boolean> {
  if (typeof text !== 'string' || text.length === 0) return false;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy path within the same user gesture.
    }
  }
  return legacyCopy(text);
}
