import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Plugin } from "vite";
import { seoPages } from "./src/lib/seo-pages";

/**
 * Every address in public/sitemap.xml gets its own HTML file with its own title,
 * description and canonical address. Without it the server sends the home page's
 * head for every address, and that head says "the real page is the home page",
 * so search engines leave all other pages out.
 *
 * Titles come from the same places the app uses: <SEOHead … /> in src/pages and
 * src/lib/seo-pages.ts. An address without a title stops the build.
 */
const BASE = "https://fitness-plan.gearuptofit.com";

export interface PageHead {
  title: string;
  description: string;
  heading?: string;
  text?: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function collectHeads(root: string): Map<string, PageHead> {
  const heads = new Map<string, PageHead>();
  for (const file of readdirSync(join(root, "src/pages"), { recursive: true }).map(String).filter((f) => f.endsWith(".tsx"))) {
    const code = readFileSync(join(root, "src/pages", file), "utf8");
    for (const [tag] of code.matchAll(/<SEOHead\s[^>]*?\/>/g)) {
      const value = (name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];
      const path = value("path"), title = value("title"), description = value("description");
      if (path && title && description && !/\bnoindex\b/.test(tag)) heads.set(path, { title, description });
    }
  }
  for (const [slug, page] of seoPages) {
    heads.set(`/workout-plans/${slug}`, { title: page.metaTitle, description: page.metaDesc, heading: page.title, text: page.quickAnswer });
  }
  return heads;
}

export function withHead(shell: string, path: string, head: PageHead): string {
  let html = shell;
  const put = (pattern: RegExp, text: string) => {
    if (!pattern.test(html)) throw new Error(`seo-files: ${pattern} is not in index.html`);
    html = html.replace(pattern, () => text);
  };
  const title = esc(head.title.trim()), description = esc(head.description), url = BASE + path;
  put(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
  put(/<meta name="description"[^>]*>/, `<meta name="description" content="${description}">`);
  put(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}">`);
  put(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}">`);
  put(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${description}">`);
  put(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}">`);
  put(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${title}">`);
  put(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${description}">`);
  put(/<noscript><main><h1>[\s\S]*?<\/h1><p>[\s\S]*?<\/p>/, `<noscript><main><h1>${esc(head.heading ?? head.title.split(" | ")[0])}</h1><p>${esc(head.text ?? head.description)}</p>`);
  return html;
}

export function sitemapPaths(root: string): string[] {
  const xml = readFileSync(join(root, "public/sitemap.xml"), "utf8");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
    if (!url.startsWith(BASE + "/")) throw new Error(`seo-files: address of another site in the site map: ${url}`);
    return url.slice(BASE.length);
  });
}

export default function seoFiles(): Plugin {
  let root = "", out = "";
  return {
    name: "seo-files",
    apply: "build",
    configResolved(config) {
      root = config.root;
      out = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const shell = readFileSync(join(out, "index.html"), "utf8"), heads = collectHeads(root);
      let written = 0;
      for (const path of sitemapPaths(root)) {
        if (path === "/") continue;
        const head = heads.get(path);
        if (!head) throw new Error(`seo-files: no title for ${path}`);
        const file = join(out, `${path.slice(1)}.html`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, withHead(shell, path, head));
        written++;
      }
      console.log(`seo-files: ${written} pages with their own title and address`);
    },
  };
}
