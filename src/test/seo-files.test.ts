import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { collectHeads, sitemapPaths, withHead } from "../../seo-files";

const root = process.cwd();
const shell = readFileSync("index.html", "utf8");

describe("search engine pages", () => {
  const heads = collectHeads(root), paths = sitemapPaths(root).filter((p) => p !== "/");

  it("has a title and description for every address in the site map", () => {
    expect(paths.length).toBeGreaterThan(100);
    expect(paths.filter((p) => !heads.get(p)?.title || !heads.get(p)?.description)).toEqual([]);
  });

  it("gives every page its own address and only one canonical link", () => {
    for (const path of paths) {
      const html = withHead(shell, path, heads.get(path)!);
      expect(html.match(/rel="canonical"/g)).toHaveLength(1);
      expect(html).toContain(`<link rel="canonical" href="https://fitness-plan.gearuptofit.com${path}">`);
    }
  });

  it("does not list the visitor's private result page", () => {
    expect(paths.some((p) => p.includes("results"))).toBe(false);
    expect(heads.has("/build-my-plan/results")).toBe(false);
  });
});
