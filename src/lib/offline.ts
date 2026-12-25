/**
 * A page that was opened once also opens without a connection (a gym in a basement). The work is done by /offline-sw.js, which the build
 * writes from offline-sw.template.js.
 *
 * Its address carries the name of this release's main file. Cloudflare may keep a .js file for a long time; an address that is new with
 * every release can never be answered with last release's copy.
 */
export function startOffline(release = new URL(import.meta.url).pathname.replace(/^.*\/|\.js$/g, '')): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  // Someone who asked the browser to save data does not get extra files.
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const start = () => { navigator.serviceWorker.register('/offline-sw.js?v=' + encodeURIComponent(release)).catch(() => { /* works as before, only with a connection */ }); };
  const later = () => setTimeout(start, 2000); // the page itself comes first
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
}
