import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

/**
 * Writes offline-sw.js: the list of this release's files and its page, put into offline-sw.template.js.
 * The PDF maker is left out of the list (about 250 KB); it is kept once it has been used.
 */
const NOT_AT_ONCE = /^(pdf-generator|html2canvas|purify|index\.es)[.-]/;

export function offlineWorker(template: string, page: string, assets: string[]): string {
  const files = assets.filter((name) => !NOT_AT_ONCE.test(name)).sort().map((name) => `/assets/${name}`);
  for (const [, path] of page.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) if (!files.includes(path)) throw new Error(`offline-files: the page asks for ${path}, which is not in the list`);
  const release = createHash("sha256").update(JSON.stringify([page, files])).digest("hex").slice(0, 12);
  let code = template;
  for (const [mark, value] of [["'__RELEASE__'", release], ["'__FILES__'", files], ["'__PAGE__'", page]] as const) {
    if (code.split(mark).length !== 2) throw new Error(`offline-files: ${mark} must stand once in the template`);
    code = code.replace(mark, () => JSON.stringify(value));
  }
  return code;
}

export default function offlineFiles(): Plugin {
  let root = "", out = "";
  return {
    name: "offline-files",
    apply: "build",
    configResolved(config) {
      root = config.root;
      out = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const code = offlineWorker(readFileSync(join(root, "offline-sw.template.js"), "utf8"), readFileSync(join(out, "index.html"), "utf8"), readdirSync(join(out, "assets")));
      writeFileSync(join(out, "offline-sw.js"), code);
      console.log(`offline-files: offline-sw.js, ${Math.round(code.length / 1024)} KB`);
    },
  };
}
