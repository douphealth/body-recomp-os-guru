/* Opens the fitness plan without a connection. offline-files.ts fills in the three values below at every build.
 *
 * Rules, so that an old copy can never hide a new release:
 * 1. The page itself always comes from the network, past the browser's own store. The kept page is used only when the network gives no answer.
 * 2. Only files whose name changes with their content (/assets/) are answered from the store.
 * 3. This worker never reloads or moves an open page.
 * If anything fails here, the site works as it does without this file. */
const RELEASE = '__RELEASE__';
const FILES = '__FILES__';
const PAGE = '__PAGE__';
const STORE = 'fitness-plan-';

const isFile = (r) => r.status === 200 && r.type === 'basic' && !/text\/html/.test(r.headers.get('content-type') || ''); // the server answers a missing file with the page

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const store = await caches.open(STORE + RELEASE);
    await Promise.all(FILES.map(async (path) => {
      let file = await caches.match(path); // the same name is the same file: taken over from the release before
      if (!file) {
        file = await fetch(path);
        if (!isFile(file)) throw new Error('not there: ' + path);
      }
      await store.put(path, file);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(STORE) && name !== STORE + RELEASE) await caches.delete(name);
    await self.clients.claim();
  })());
});

async function kept(event) {
  const file = await caches.match(event.request, { ignoreVary: true });
  if (file) return file;
  const fresh = await fetch(event.request);
  if (isFile(fresh)) {
    const copy = fresh.clone();
    event.waitUntil(caches.open(STORE + RELEASE).then((store) => store.put(event.request, copy)).catch(() => {}));
  }
  return fresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    if (/\.\w+$/.test(url.pathname)) return; // robots.txt, sitemap.xml, a picture
    event.respondWith(fetch(request, { cache: 'no-cache' }).catch(() => new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8' } })));
  } else if (url.pathname.startsWith('/assets/')) {
    event.respondWith(kept(event));
  }
});
