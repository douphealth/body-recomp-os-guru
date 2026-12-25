import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { firstView } from "../first-view";

const person = {
  age: 30, sex: "male", heightCm: 175, weightKg: 80, bodyFatPercent: 20, goal: "recomp", workoutFrequency: 3, stepCount: 7000,
  dietStyle: "standard", equipmentAccess: "gym", runningInterest: false, experience: "beginner", sessionMinutes: 45,
};

afterEach(() => { sessionStorage.clear(); localStorage.clear(); document.body.innerHTML = ""; vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe("the script takes the page over", () => {
  const take = async (path: string) => {
    const box = document.createElement("div");
    box.innerHTML = await firstView(path);
    document.body.append(box);
    const headline = box.querySelector("h1"), problems: unknown[] = [];
    window.history.replaceState({}, "", path);
    vi.spyOn(console, "error").mockImplementation((...e) => { if (/did not match|hydrat|Expected server HTML/i.test(String(e[0]))) problems.push(e); }); // two renderers in one process give other, harmless messages
    await act(async () => { hydrateRoot(box, <App />, { onRecoverableError: (e) => problems.push(e) }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    return { box, problems, kept: headline!.isConnected };
  };

  it("without building it again", async () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
    const { problems, kept } = await take("/");
    expect(problems).toEqual([]);
    expect(kept).toBe(true);
  });

  it("also for someone with a saved plan, who then reads Resume my plan", async () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
    localStorage.setItem("recomp-saved-profile-v1", JSON.stringify(person));
    const { box, problems, kept } = await take("/");
    expect(problems).toEqual([]);
    expect(kept).toBe(true);
    expect(box.textContent).toContain("Resume my plan");
  });
});
