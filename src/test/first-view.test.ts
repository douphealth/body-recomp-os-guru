// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasFirstView, pageFile, withFiles, withFirstView } from "../../first-view";
import { sitemapPaths } from "../../seo-files";
import { firstView } from "../first-view";

const shell = readFileSync("index.html", "utf8"), paths = sitemapPaths(process.cwd());
const some = ["/", "/workout-plans", "/methodology", "/free-fitness-calculators", paths.find((p) => p.startsWith("/workout-plans/"))!];
describe("pages that stand in the HTML", () => {
  it("have a headline and no field to type into", async () => {
    for (const path of some) {
      const html = await firstView(path);
      expect(html.match(/<h1[\s>]/g), path).toHaveLength(1);
      expect(html, path).not.toMatch(/<(input|select|textarea|form)[\s>]/);
      expect(html, path).not.toContain("Loading…");
    }
  });

  it("leave out every page with a form", () => {
    expect(paths.filter((p) => !hasFirstView(p)).sort()).toEqual([
      "/build-my-plan",
      "/free-fitness-calculators/body-fat-calculator",
      "/free-fitness-calculators/macro-calculator",
      "/free-fitness-calculators/one-rep-max-calculator",
      "/free-fitness-calculators/protein-calculator",
      "/free-fitness-calculators/tdee-calculator",
    ]);
    expect(hasFirstView("/build-my-plan/results")).toBe(false);
  });

  it("know the script file of every address but the start page", () => {
    expect(paths.filter((p) => !pageFile(p))).toEqual(["/"]);
  });

  it("empty the start page when the server gives it for another address", () => {
    const start = withFirstView(shell, "/", "<h1>Start</h1>"), other = withFirstView(shell, "/methodology", "<h1>How</h1>");
    expect(start).toContain('location.pathname!=="/"');
    expect(other).not.toContain("location.pathname");
    expect(() => withFirstView(shell, "/", "<p>nothing</p>")).toThrow(/headline/);
    expect(() => withFirstView(other, "/methodology", "<h1>twice</h1>")).toThrow(/once/);
  });

  it("announce a script file once", () => {
    const once = withFiles(shell, ["assets/a.js"]);
    expect(withFiles(once, ["assets/a.js"])).toBe(once);
  });
});
