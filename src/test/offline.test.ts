import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { offlineWorker } from '../../offline-files';

const template = readFileSync('offline-sw.template.js', 'utf8');
const pageOf = (n: string) => `<!doctype html><title>Release ${n}</title><script type="module" src="/assets/index-${n}.js"></script>`;
type Handler = (event: Record<string, unknown>) => void;
type Req = { url: string; method: string; mode: string };

/** A phone: its store stays, workers come and go, and the network answers with what is released right now, or not at all. */
function phone() {
  const stores = new Map<string, Map<string, Response>>();
  const abs = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, 'https://plan.test').href;
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return { put: async (r: string | Req, res: Response) => { store.set(abs(r), res); } };
    },
    match: async (r: string | Req) => { for (const store of stores.values()) if (store.has(abs(r))) return store.get(abs(r))!.clone(); },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const net = { page: '', files: new Map<string, string>(), up: true, asked: [] as { path: string; cache?: string }[] };
  const answer = (body: string, type: string) => Object.defineProperty(new Response(body, { headers: { 'content-type': type } }), 'type', { value: 'basic' });
  const fetch = async (r: string | Req, init?: { cache?: string }) => {
    const path = new URL(abs(r)).pathname;
    net.asked.push({ path, cache: init?.cache });
    if (!net.up) throw new TypeError('Failed to fetch');
    return net.files.has(path) ? answer(net.files.get(path)!, 'text/javascript') : answer(net.page, 'text/html; charset=utf-8'); // like the live server: a missing file is answered with the page
  };
  let handlers: Record<string, Handler> = {};
  const wait = async (type: string) => { const jobs: Promise<unknown>[] = []; handlers[type]({ waitUntil: (p: Promise<unknown>) => jobs.push(p) }); await Promise.all(jobs); };
  return {
    net, stores,
    release(n: string, extra: string[] = []) {
      net.page = pageOf(n);
      net.files = new Map([`index-${n}.js`, 'Results-same.js', ...extra].map((f) => ['/assets/' + f, `code of ${f}`]));
      return offlineWorker(template, net.page, [...net.files.keys()].map((f) => f.slice(8)));
    },
    async install(code: string) {
      const before = handlers;
      handlers = {};
      const self = { addEventListener: (t: string, h: Handler) => { handlers[t] = h; }, location: { origin: 'https://plan.test' }, skipWaiting: async () => {}, clients: { claim: async () => {} } };
      new Function('self', 'caches', 'fetch', code)(self, caches, fetch);
      try { await wait('install'); } catch (e) { handlers = before; throw e; }
      await wait('activate');
    },
    async ask(path: string, mode = 'no-cors', method = 'GET') {
      let given: Promise<Response> | undefined;
      const jobs: Promise<unknown>[] = [], request = { url: abs(path), method, mode };
      handlers.fetch({ request, respondWith: (p: Promise<Response>) => { given = p; }, waitUntil: (p: Promise<unknown>) => jobs.push(p) });
      const text = given ? await (await given).text() : null;
      await Promise.all(jobs);
      return text;
    },
  };
}

describe('opening without a connection', () => {
  it('opens every address of the app and its files after one visit', async () => {
    const p = phone();
    await p.install(p.release('one'));
    p.net.up = false;
    expect(await p.ask('/build-my-plan/results', 'navigate')).toContain('Release one');
    expect(await p.ask('/assets/index-one.js')).toBe('code of index-one.js');
    expect(await p.ask('/assets/Results-same.js')).toBe('code of Results-same.js');
  });

  it('never shows the old page when there is a connection, even with an old worker', async () => {
    const p = phone();
    await p.install(p.release('one'));
    p.release('two'); // the new release is out, this phone still has the old worker
    p.net.asked.length = 0;
    expect(await p.ask('/', 'navigate')).toContain('Release two');
    expect(p.net.asked).toEqual([{ path: '/', cache: 'no-cache' }]);
    expect(await p.ask('/assets/index-two.js')).toBe('code of index-two.js');
  });

  it('changes the kept copy with the release and throws the old one away', async () => {
    const p = phone();
    await p.install(p.release('one'));
    const two = p.release('two');
    p.net.asked.length = 0;
    await p.install(two);
    expect(p.net.asked.map((a) => a.path)).toEqual(['/assets/index-two.js']); // the file that did not change is not asked for again
    expect(p.stores.size).toBe(1);
    p.net.up = false;
    expect(await p.ask('/', 'navigate')).toContain('Release two');
    expect(await p.ask('/assets/Results-same.js')).toBe('code of Results-same.js');
  });

  it('keeps the working copy when a file of the new release is missing', async () => {
    const p = phone();
    await p.install(p.release('one'));
    const two = p.release('two');
    p.net.files.delete('/assets/index-two.js'); // the server answers with the page instead
    await expect(p.install(two)).rejects.toThrow('/assets/index-two.js');
    p.net.up = false;
    expect(await p.ask('/', 'navigate')).toContain('Release one');
    expect(await p.ask('/assets/index-one.js')).toBe('code of index-one.js');
  });

  it('does not keep the page under the name of a script', async () => {
    const p = phone();
    await p.install(p.release('one'));
    expect(await p.ask('/assets/gone.js')).toContain('Release one');
    p.net.up = false;
    await expect(p.ask('/assets/gone.js')).rejects.toThrow();
  });

  it('leaves everything else alone', async () => {
    const p = phone();
    await p.install(p.release('one'));
    expect(await p.ask('https://gearuptofit.com/', 'navigate')).toBeNull();
    expect(await p.ask('/sitemap.xml', 'navigate')).toBeNull();
    expect(await p.ask('/anything', 'cors')).toBeNull();
    expect(await p.ask('/', 'navigate', 'POST')).toBeNull();
    expect(template).not.toMatch(/\.navigate\(|location\.reload/);
  });

  it('is written with the files of the release, without the PDF maker', () => {
    const code = offlineWorker(template, pageOf('one'), ['index-one.js', 'pdf-generator-x.js', 'html2canvas.esm-x.js', 'purify.es-x.js', 'index.es-x.js', 'index-a.css']);
    expect(code).toContain('const FILES = ["/assets/index-a.css","/assets/index-one.js"];');
    expect(code).not.toMatch(/__(RELEASE|FILES|PAGE)__/);
    expect(offlineWorker(template, pageOf('one'), ['index-one.js'])).not.toBe(offlineWorker(template, pageOf('one'), ['index-one.js', 'b.js']));
    expect(() => offlineWorker(template, pageOf('one'), ['other.js'])).toThrow('index-one.js');
  });
});
