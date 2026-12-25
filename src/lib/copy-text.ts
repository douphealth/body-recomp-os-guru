/** Copies plain text and says whether it worked. Some browsers, and pages opened inside another app, refuse the clipboard; the older way often still works there. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* refused, or not there at all */ }
  const before = document.activeElement as HTMLElement | null;
  const box = document.createElement('textarea');
  box.value = text;
  box.readOnly = true;
  box.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.append(box);
  box.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { /* not there either */ }
  box.remove();
  before?.focus?.({ preventScroll: true });
  return copied;
}
