import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import react from "@vitejs/plugin-react-swc";
import { build, type Plugin, type ResolvedConfig } from "vite";
import { sitemapPaths } from "./seo-files";

/**
 * Puts the finished page into the HTML, so that a visitor sees it as soon as the HTML and the style file are there.
 * Before, the page was empty until 510 KB of script had arrived and run (3.5 seconds on a middle phone).
 * The script then takes over the same elements (hydrateRoot in src/main.tsx).
 *
 * Only pages without a form. Something typed before the script is ready could be lost, and here numbers count.
 * The other pages get their script file announced in the HTML, so that both files travel at the same time.
 */
export const hasFirstView = (path: string) => ["/", "/workout-plans", "/methodology", "/free-fitness-calculators"].includes(path) || path.startsWith("/workout-plans/");

/** Which file under src/pages shows an address. "/" is part of the main file. */
export function pageFile(path: string): string | null {
  if (path.startsWith("/workout-plans/")) return "ProgrammaticSEOPage";
  return {
    "/build-my-plan": "BodyRecompWizard",
    "/workout-plans": "PlansHub",
    "/methodology": "Methodology",
    "/free-fitness-calculators": "ToolsHub",
    "/free-fitness-calculators/tdee-calculator": "TDEECalculator",
    "/free-fitness-calculators/macro-calculator": "MacroCalculator",
    "/free-fitness-calculators/protein-calculator": "ProteinCalculator",
    "/free-fitness-calculators/one-rep-max-calculator": "OneRepMaxCalculator",
    "/free-fitness-calculators/body-fat-calculator": "BodyFatCalculator",
  }[path] ?? null;
}

const EMPTY = '<div id="root"></div>';

export function withFirstView(html: string, path: string, view: string): string {
  if (html.split(EMPTY).length !== 2) throw new Error(`first-view: ${EMPTY} must stand once in the page ${path}`);
  if (!/<h1[\s>]/.test(view)) throw new Error(`first-view: the page ${path} came out without a headline`);
  // The server answers every unknown address, and the private result page, with the start page. There it must stay empty.
  const onlyHere = path === "/" ? `<script>if(location.pathname!=="/")document.getElementById("root").textContent=""</script>` : "";
  return html.replace(EMPTY, () => `<div id="root">${view}</div>${onlyHere}`);
}

export function withFiles(html: string, files: string[]): string {
  const links = files.filter((file) => !html.includes(`/${file}"`)).map((file) => `<link rel="modulepreload" crossorigin href="/${file}">`);
  return links.length ? html.replace("</head>", () => `  ${links.join("\n    ")}\n  </head>`) : html;
}

export default function firstView(): Plugin {
  let config: ResolvedConfig;
  const chunks = new Map<string, string[]>();
  return {
    name: "first-view",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    writeBundle(_, bundle) {
      for (const part of Object.values(bundle)) {
        if (part.type === "chunk" && part.isDynamicEntry && part.facadeModuleId) chunks.set(basename(part.facadeModuleId).replace(/\.tsx$/, ""), [part.fileName, ...part.imports]);
      }
    },
    closeBundle: {
      order: "post", // after seo-files (one HTML file per address) and offline-files (which keeps the empty page)
      sequential: true,
      async handler() {
        const out = join(config.root, config.build.outDir), work = join(config.root, ".first-view");
        const file = (path: string) => join(out, path === "/" ? "index.html" : `${path.slice(1)}.html`);
        await build({
          configFile: false,
          root: config.root,
          logLevel: "warn",
          plugins: [react()],
          resolve: { alias: config.resolve.alias, dedupe: config.resolve.dedupe },
          build: { ssr: "src/first-view.tsx", outDir: work, emptyOutDir: true, minify: false },
        });
        let written = 0;
        try {
          const { firstView: view } = (await import(pathToFileURL(join(work, "first-view.js")).href)) as { firstView: (path: string) => Promise<string> };
          for (const path of ["/", ...sitemapPaths(config.root).filter((p) => p !== "/")]) {
            let html = readFileSync(file(path), "utf8");
            const page = pageFile(path), files = page ? chunks.get(page) : [];
            if (!files) throw new Error(`first-view: no script file for ${path}`);
            html = withFiles(html, files);
            if (hasFirstView(path)) {
              html = withFirstView(html, path, await view(path));
              for (const [, asset] of html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) if (!existsSync(join(out, asset))) throw new Error(`first-view: ${path} asks for ${asset}, which is not there`);
              written++;
            }
            writeFileSync(file(path), html);
          }
        } finally {
          rmSync(work, { recursive: true, force: true });
        }
        console.log(`first-view: ${written} pages are readable before the script runs`);
      },
    },
  };
}
