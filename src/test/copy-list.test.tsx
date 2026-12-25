import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { NutritionStudio } from '../components/results/ProgramStudio';
import { calculatePlan, type UserInputs } from '../lib/calculations';
import { getWeeklyMenu, shoppingList } from '../lib/weekly-menu';

const inputs: UserInputs = { age: 35, sex: 'male', heightCm: 180, weightKg: 80, bodyFatPercent: 20, goal: 'recomp', workoutFrequency: 3, stepCount: 7000, dietStyle: 'standard', equipmentAccess: 'gym', runningInterest: false, experience: 'beginner', sessionMinutes: 45 };
const plan = calculatePlan(inputs), grocery = shoppingList(getWeeklyMenu(plan, inputs));
let root: Root, box: HTMLElement;

async function openList(clipboard: unknown, oldWay: boolean) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
  document.execCommand = vi.fn(() => oldWay);
  box = document.createElement('div');
  document.body.append(box);
  root = createRoot(box);
  await act(async () => root.render(createElement(NutritionStudio, { plan, inputs })));
  await press('Shopping list');
}
const button = (text: string) => [...box.querySelectorAll('button')].find((b) => b.textContent!.startsWith(text))!;
const press = async (text: string) => {
  await act(async () => button(text).click());
  await act(async () => { await new Promise((r) => setTimeout(r, 120)); });
};
const said = () => box.querySelector('[role=status]')!.textContent;

afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.unstubAllGlobals(); });

describe('copying the shopping list', () => {
  it('says that it was copied, also after a second tap', async () => {
    const writeText = vi.fn(async (_: string) => {});
    await openList({ writeText }, false);
    expect(said()).toBe('');
    const heard: string[] = [];
    const ear = new MutationObserver(() => heard.push(said()!));
    ear.observe(box.querySelector('[role=status]')!, { childList: true, characterData: true, subtree: true });
    await press('Copy list');
    await press('Copy list');
    ear.disconnect();
    expect(said()).toMatch(/^Copied\./);
    expect(heard.filter((t) => t.startsWith('Copied')).length).toBe(2);
    expect(writeText.mock.calls[0][0].split('\n').length).toBe(grocery.length);
    expect(box.querySelector('textarea')).toBeNull();
    expect(document.activeElement?.tagName).not.toBe('TEXTAREA');
  });

  it('uses the older way where the clipboard is missing', async () => {
    await openList(undefined, true);
    await press('Copy list');
    expect(said()).toMatch(/^Copied\./);
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('shows the list as text and offers a file when copying is refused', async () => {
    await openList({ writeText: async () => { throw new DOMException('no', 'NotAllowedError'); } }, false);
    await press('Copy list');
    expect(said()).toMatch(/did not allow copying/);
    const text = box.querySelector('textarea')!;
    expect(text.value.split('\n').length).toBe(grocery.length);
    expect(text.value).toContain(grocery[0].name + ': ' + grocery[0].grams + ' g');
    expect(text.getAttribute('aria-label')).toBeTruthy();
    expect(button('Save as a file')).toBeTruthy();
    await press('Meal plan');
    await press('Shopping list');
    expect(said()).toBe('');
  });
});
