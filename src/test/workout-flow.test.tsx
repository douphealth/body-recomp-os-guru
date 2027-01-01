import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BodyRecompWizard from '../pages/BodyRecompWizard';
import Results from '../pages/Results';
import type { Journal } from '../lib/plan-storage';

// What the live version had stored on a device on 1 January 2027.
const PROFILE = '{"age":30,"sex":"male","heightCm":175,"weightKg":80,"bodyFatPercent":20,"goal":"recomp","workoutFrequency":3,"stepCount":7000,"dietStyle":"standard","equipmentAccess":"gym","runningInterest":false,"experience":"beginner","sessionMinutes":45}';
const LOG = '{"key":"[30,\\"male\\",175,80,20,\\"recomp\\",3,7000,\\"standard\\",\\"gym\\",false,\\"beginner\\",45]","journal":{"sets":{"1:Monday:0":{"count":2,"reps":"10","load":"12 kg"},"1:Monday:1":{"count":2,"reps":"","load":""},"1:Monday:2":{"count":2,"reps":"","load":""},"1:Monday:3":{"count":2,"reps":"","load":""},"1:Monday:4":{"count":2,"reps":"","load":""}},"completed":{"1:Monday":true},"reviews":{}}}';
let root: Root | null = null, box: HTMLElement;

const open = async (path = '/build-my-plan/results') => {
  if (root) { await act(async () => root!.unmount()); box.remove(); }
  box = document.createElement('div'); document.body.append(box); root = createRoot(box);
  await act(async () => root!.render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/build-my-plan/results" element={<Results />} /><Route path="/build-my-plan" element={<BodyRecompWizard />} /></Routes></MemoryRouter>));
};
const shown = (el: Element) => !el.closest('[hidden]');
const button = (text: string | RegExp) => {
  const found = [...box.querySelectorAll('button')].filter(shown).find(b => { const t = (b.getAttribute('aria-label') ?? b.textContent ?? '').trim(); return typeof text === 'string' ? t.startsWith(text) : text.test(t); });
  if (!found) throw new Error('no button ' + text + ' in: ' + [...box.querySelectorAll('button')].filter(shown).map(b => b.textContent).join(' | '));
  return found;
};
const press = (text: string | RegExp) => act(async () => button(text).click());
const type = (label: RegExp, value: string) => act(async () => {
  const field = [...box.querySelectorAll('input')].filter(shown).find(i => label.test(i.getAttribute('aria-label') ?? i.closest('label')?.textContent ?? ''))!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value); field.dispatchEvent(new Event('input', { bubbles: true }));
});
const text = () => [...box.querySelectorAll('main *')].filter(e => !e.children.length && shown(e)).map(e => e.textContent).join(' ').replace(/\s+/g, ' ');
const title = () => box.querySelector('#td-title')?.textContent;
const kept = (): Journal => JSON.parse(localStorage.getItem('recomp-saved-journal-v1')!).journal;
const day = (d: string) => vi.setSystemTime(new Date(d + 'T18:00:00'));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} }); vi.stubGlobal('scrollTo', () => {}); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
  sessionStorage.clear(); localStorage.clear();
});
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; box?.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('a person who used the first version', () => {
  it('finds the old log, chooses the days once and goes on with session two', async () => {
    localStorage.setItem('recomp-saved-profile-v1', PROFILE); localStorage.setItem('recomp-saved-journal-v1', LOG); day('2027-01-08');
    await open();
    expect(title()).toBe('When do you train?'); expect(text()).toContain('1 session logged so far');
    await press('Go on');
    expect(title()).toBe('Full body B'); expect(kept().start).toEqual({ date:'2027-01-08', days:[0,2,4] });
    expect(kept().sets['1:Monday:0']).toEqual({ count:2, reps:'10', load:'12 kg' }); expect(kept().completed).toEqual({ '1:Monday':true });
    await press('Progress'); expect(text()).toContain('1/24'); expect(text()).toContain('12 kg');
  });
});

describe('one session from start to end', () => {
  const start = async () => { localStorage.setItem('recomp-saved-profile-v1', PROFILE); day('2027-01-06'); await open(); await press('Start my eight weeks'); };
  it('logs sets, repairs one, finishes early and says so the next days', async () => {
    await start();
    expect(title()).toBe('Full body A');
    await press('Start the workout');
    await type(/Set 1, weight/, 'twelve'); await press('Set 1 done'); expect(box.querySelector('[role=alert]')!.textContent).toMatch(/number, like 12.5/); expect(kept().sets).toEqual({});
    await type(/Set 1, weight/, '12,5'); await type(/Set 1, repetitions/, '0'); await press('Set 1 done'); expect(text()).toMatch(/whole number/);
    await type(/Set 1, repetitions/, '10'); await press('Set 1 done');
    expect(kept().sets['1:Monday:0']).toMatchObject({ count:1, log:[{ reps:10, load:12.5 }, null], unit:'kg' });
    expect(text()).toContain('then Goblet squat, set 2'); // the rest runs and says what follows
    await press('Set 2 done'); expect(kept().sets['1:Monday:0'].log).toEqual([{ reps:10, load:12.5 }, { reps:10, load:12.5 }]); // the numbers of set 1 are offered again
    await press(/^Set 2: 12.5 kg/); await type(/Set 2, repetitions/, '9'); await press('Save set 2'); expect(kept().sets['1:Monday:0'].log![1]).toEqual({ reps:9, load:12.5 });
    await press('2 or 3'); expect(kept().sets['1:Monday:0'].left).toBe('some');
    await press('Finish with 2 of 10 sets');
    expect(title()).toBe('Done for today.'); expect(kept().doneOn).toEqual({ '1:Monday':'2027-01-06' });
    day('2027-01-07'); await open(); expect(title()).toBe('Rest day.'); expect(text()).toContain('Full body B is next, tomorrow.');
    await press('Log it'); expect(Object.values(kept().active!)).toEqual([15]); await press('Undo'); expect(kept().cardio).toEqual({});
    day('2027-01-11'); await open(); expect(title()).toBe('Full body B'); expect(text()).toContain('Friday passed without a session. Nothing to make up');
    await press('Start the workout'); const again = kept(); expect(again.sets['1:Monday:0'].log).toHaveLength(2);
  });
  it('takes back a finish, a skipped session and a deleted log', async () => {
    await start(); await press('Skip this session'); expect(title()).toBe('Full body B'); await press('Bring back Full body A'); expect(title()).toBe('Full body A');
    await press('Start the workout'); await press('Set 1 done'); await press('Finish with 1 of 10'); await press('See or correct'); await press('Not finished yet'); expect(kept().completed['1:Monday']).toBe(false);
    await press('Progress'); await press('Delete the log'); expect(Object.keys(kept().sets)).toHaveLength(1);
    await act(async () => [...box.querySelectorAll('[role=alert] button')].find(b => b.textContent === 'Delete the log')!.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(kept().sets).toEqual({}); await press('Undo'); expect(Object.keys(kept().sets)).toHaveLength(1);
  });
  it('swaps a movement and keeps the name of what was really done', async () => {
    await start(); await press('Start the workout');
    const other = button(/instead$/).textContent!.match(/Use (.+) instead/)![1]; await press(/instead$/); await press('Set 1 done');
    expect(kept().sets['1:Monday:0'].name).toBe(other); expect(kept().swaps).toEqual({ 'Goblet squat':other });
  });
  it('starts on the running week when the week before is complete', async () => {
    await start(); await press('Short on time'); expect(kept().mode).toEqual({ '1:Monday':'short' }); expect(text()).toContain('3 movements');
    await press('As planned'); expect(kept().mode).toEqual({ '1:Monday':'full' });
  });
});

describe('a saved copy', () => {
  const file = (content: string) => ({ name:'copy.json', text:async () => content }); // the test page has no File.text()
  const choose = (content: string) => act(async () => { const input = box.querySelector<HTMLInputElement>('input[type=file]')!; Object.defineProperty(input, 'files', { configurable:true, value:[file(content)] }); input.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 30)); });
  const copy = JSON.stringify({ schema:2, profile:JSON.parse(PROFILE), journal:{ ...JSON.parse(LOG).journal, start:{ date:'2027-01-04', days:[0,2,4] }, doneOn:{ '1:Monday':'2027-01-04' } } });
  it('opens on a new phone from the first questions', async () => {
    day('2027-01-06'); await open('/build-my-plan'); await choose('not a copy'); expect(box.querySelector('[role=alert]')!.textContent).toMatch(/cannot be read/);
    await choose(copy); expect(title()).toBe('Full body B');
  });
  it('asks before it takes the place of the plan that is here', async () => {
    localStorage.setItem('recomp-saved-profile-v1', PROFILE); localStorage.setItem('recomp-saved-journal-v1', LOG); day('2027-01-06');
    await open(); await press('Progress'); const before = kept();
    await choose(copy); expect(text()).toContain('The copy holds 1 workout.'); expect(kept()).toEqual(before);
    await press('Use the copy'); expect(title()).toBe('Full body B'); expect(kept().start!.date).toBe('2027-01-04');
  });
});

describe('body weight', () => {
  it('refuses a number that cannot be right and works the plan out again', async () => {
    localStorage.setItem('recomp-saved-profile-v1', PROFILE); localStorage.setItem('recomp-saved-journal-v1', JSON.stringify({ key:JSON.parse(LOG).key, journal:{ ...JSON.parse(LOG).journal, weighIns:{ '2027-01-08':78, '2027-01-10':78, '2027-01-26':77 } } })); day('2027-01-28');
    await open(); await press('Nutrition');
    await type(/^$|Weight/, '8'); expect(text()).toContain('Do the calories fit?');
    const field = box.querySelector<HTMLInputElement>('#wt-in')!, put = (v: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, v); field.dispatchEvent(new Event('input', { bubbles:true })); });
    await put('170'); await press('Save'); expect(box.querySelector('#wt-wrong')!.textContent).toMatch(/far from/); expect(kept().weighIns!['2027-01-28']).toBeUndefined();
    await put('77'); await press('Save'); expect(kept().weighIns!['2027-01-28']).toBe(77);
    await press('Use my present weight');
    expect(JSON.parse(localStorage.getItem('recomp-saved-profile-v1')!).weightKg).toBe(77); expect(kept().completed['1:Monday']).toBe(true); expect(kept().sets['1:Monday:0']).toMatchObject({ count:2, load:'12 kg' });
  });
});
