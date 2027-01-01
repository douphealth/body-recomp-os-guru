import { beforeEach, describe, expect, it } from 'vitest';
import { calculatePlan, type UserInputs } from '../lib/calculations';
import { emptyJournal, isRemembered, loadJournal, loadProfile, readBackup, rememberPlan, storeJournal, storeProfile, type Journal } from '../lib/plan-storage';
import { allLifts, targetFor, withLog } from '../lib/progression';
import { calendarFile, liftLines, nextRound, sayTrend, updatedPlan, weightTrend } from '../lib/rounds';
import { addDays, sessionsOf, whatToday } from '../lib/today';

const me: UserInputs = { age:30, sex:'male', heightCm:175, weightKg:80, bodyFatPercent:20, goal:'recomp', workoutFrequency:3, stepCount:7000, dietStyle:'standard', equipmentAccess:'gym', runningInterest:false, experience:'beginner', sessionMinutes:45 };
const plan = calculatePlan(me);
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

// Copied from the live address on 1 January 2027, after one workout logged there and "Keep them on this device".
const LIVE_LOG = '{"key":"[30,\\"male\\",175,80,20,\\"recomp\\",3,7000,\\"standard\\",\\"gym\\",false,\\"beginner\\",45]","journal":{"sets":{"1:Monday:0":{"count":2,"reps":"10","load":"12 kg"},"1:Monday:1":{"count":2,"reps":"","load":""},"1:Monday:2":{"count":2,"reps":"","load":""},"1:Monday:3":{"count":2,"reps":"","load":""},"1:Monday:4":{"count":2,"reps":"","load":""}},"completed":{"1:Monday":true},"reviews":{}}}';
const LIVE_PROFILE = '{"age":30,"sex":"male","heightCm":175,"weightKg":80,"bodyFatPercent":20,"goal":"recomp","workoutFrequency":3,"stepCount":7000,"dietStyle":"standard","equipmentAccess":"gym","runningInterest":false,"experience":"beginner","sessionMinutes":45}';

describe('what the live version left on a device', () => {
  const visit = () => { localStorage.setItem('recomp-saved-journal-v1', LIVE_LOG); localStorage.setItem('recomp-saved-profile-v1', LIVE_PROFILE); };
  it('is read as it is and goes on', () => {
    visit();
    const p = loadProfile()!, j = loadJournal(p);
    expect(p).toEqual(me); expect(isRemembered(p)).toBe(true); expect(j).toEqual(JSON.parse(LIVE_LOG).journal);
    expect(whatToday(plan, j, '2027-01-08')).toMatchObject({ kind:'setup', done:1 });
    const started: Journal = { ...j, start:{ date:'2027-01-08', days:[0,2,4] } };
    expect(whatToday(plan, started, '2027-01-08')).toMatchObject({ kind:'train' }); expect(whatToday(plan, started, '2027-01-08').session!.id).toBe('1:Wednesday');
    storeJournal(p, started, true); sessionStorage.clear();
    const again = loadJournal(loadProfile()!);
    expect(again.sets).toEqual(JSON.parse(LIVE_LOG).journal.sets); expect(again.completed).toEqual({ '1:Monday':true });
  });
  it('survives a new weight, and an older tab does not write over newer entries', () => {
    visit();
    sessionStorage.setItem('recomp-inputs', LIVE_PROFILE); sessionStorage.setItem('recomp-journal-v1', LIVE_LOG); // a tab the browser brought back
    const newer: Journal = { ...JSON.parse(LIVE_LOG).journal, completed:{ '1:Monday':true, '1:Wednesday':true } }, lighter = { ...me, weightKg:78 };
    localStorage.setItem('recomp-saved-profile-v1', JSON.stringify({ ...lighter, savedAt:2 }));
    localStorage.setItem('recomp-saved-journal-v1', JSON.stringify({ key:JSON.stringify([30,'male',175,78,20,'recomp',3,7000,'standard','gym',false,'beginner',45]), journal:newer, at:2 }));
    expect(loadProfile()!.weightKg).toBe(78); expect(loadJournal(loadProfile()!).completed['1:Wednesday']).toBe(true);
  });
  it('is not lost when the storage is full', () => {
    visit();
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) { if (key === 'recomp-saved-journal-v1' && value !== LIVE_LOG) throw new DOMException('full', 'QuotaExceededError'); return real.call(this, key, value); };
    try { expect(rememberPlan(me, emptyJournal(), true)).toBe(false); } finally { Storage.prototype.setItem = real; }
    expect(localStorage.getItem('recomp-saved-journal-v1')).toBe(LIVE_LOG); expect(loadProfile()).toEqual(me);
  });
});

/** Trains for `rounds` rounds as planned and always reaches what the app asks for. */
function train(rounds: number) {
  let j: Journal = { ...emptyJournal(), start:{ date:'2027-01-04', days:[0,2,4] } }, day = '2027-01-04';
  for (let r = 0; r < rounds; r++) {
    if (r) j = nextRound(plan, j, day);
    for (let i = 0; i < 90; i++, day = addDays(day, 1)) {
      const t = whatToday(plan, j, day);
      if (t.kind === 'finished') break;
      if (t.kind !== 'train') continue;
      const sets = { ...j.sets };
      t.session.day.exercises.forEach((e, n) => { const goal = targetFor(plan, j, t.session, n, 'kg'); sets[t.session.id + ':' + n] = withLog({ count:0, reps:'', load:'' }, Array.from({ length:e.sets }, () => ({ reps:goal.reps, load:goal.load ?? (e.pattern === 'core' ? null : 10) })), 'kg'); });
      j = { ...j, sets, completed:{ ...j.completed, [t.session.id]:true }, doneOn:{ ...j.doneOn, [t.session.id]:day } };
    }
  }
  return { j, day };
}
describe('the next eight weeks', () => {
  it('keeps the finished round whole and begins with the present weights', () => {
    const { j, day } = train(1), before = structuredClone(j), next = nextRound(plan, j, day);
    expect(j).toEqual(before); // nothing is changed behind the back of the page
    expect(next.completed).toEqual({}); expect(next.past).toHaveLength(1);
    expect(next.past![0]).toMatchObject({ from:'2027-01-04', to:'2027-02-26', sessions:24, planned:24 });
    expect(allLifts(plan, next)).toEqual(allLifts(plan, j));
    const first = sessionsOf(plan)[0], goal = targetFor(plan, next, first, 0, 'kg');
    expect(goal.change).not.toBe('first'); expect(goal.load!).toBeGreaterThan(10);
    expect(whatToday(plan, next, next.start!.date)).toMatchObject({ kind:'train' });
    expect(nextRound(plan, { ...emptyJournal(), unit:'lb', notes:{ Plank:'x' }, start:{ date:day, days:[0,2,4] } }, day)).toMatchObject({ past:[], unit:'lb', notes:{ Plank:'x' } });
  });
  it('carries a year of training, small enough for any browser, and stays quick', () => {
    const { j, day } = train(6);
    expect(day > '2027-11-25').toBe(true); expect(j.past).toHaveLength(5);
    const text = JSON.stringify(j); expect(text.length).toBeLessThan(250_000);
    expect(storeProfile(me)).toBe(true); expect(rememberPlan(me, j, true)).toBe(true); expect(loadJournal(me)).toEqual(j);
    const t0 = performance.now(); const lines = liftLines(allLifts(plan, j), 'kg'); whatToday(plan, j, day); sessionsOf(plan)[23].day.exercises.forEach((_, i) => targetFor(plan, j, sessionsOf(plan)[23], i, 'kg'));
    expect(performance.now() - t0).toBeLessThan(500);
    expect(lines.find(l => l.name === 'Goblet squat')!.points.length).toBe(6 * 24);
    expect(lines.every(l => l.points.every(p => Number.isFinite(p.value)))).toBe(true);
  });
  it('comes back from a saved copy, and refuses other files in words', () => {
    const { j } = train(1), copy = readBackup(JSON.stringify({ schema:2, profile:me, journal:j }));
    expect(copy.journal).toEqual(j); expect(copy.profile).toEqual(me);
    expect(readBackup(JSON.stringify({ schema:1, profile:JSON.parse(LIVE_PROFILE), journal:JSON.parse(LIVE_LOG).journal })).journal.completed).toEqual({ '1:Monday':true });
    for (const text of ['hello', '{}', '[]', 'null', JSON.stringify({ profile:me }), JSON.stringify({ profile:{ ...me, age:12 }, journal:j })]) expect(() => readBackup(text)).toThrow(/copy/i);
  });
});
describe('body weight', () => {
  const now = '2027-02-01', log = (then: number[], recent: number[]) => Object.fromEntries([...then.map((kg, i) => [addDays(now, -20 + i * 3), kg]), ...recent.map((kg, i) => [addDays(now, -i * 2), kg])]) as Record<string, number>;
  it('says what is missing instead of guessing', () => {
    expect(weightTrend(undefined, now)).toMatchObject({ state:'thin', have:0 }); expect(weightTrend({ [now]:80 }, now)).toMatchObject({ state:'thin' });
    expect(weightTrend(log([80], [79, 79]), now).state).toBe('thin'); expect(weightTrend(log([80, 80], [79]), now).state).toBe('thin');
  });
  it('compares averages of a week', () => {
    const t = weightTrend(log([80.4, 79.6], [79.2, 78.8]), now);
    expect(t).toEqual({ state:'ok', now:79, before:80, perWeek:-.5 });
  });
  it('warns when it goes too fast, and never praises weight loss that nobody planned', () => {
    const cut: UserInputs = { ...me, goal:'fat-loss', weightKg:90 }, show = (kg: number) => kg + ' kg', say = (then: number, recent: number, p = cut) => { const t = weightTrend(log([then, then], [recent, recent]), now); if (t.state !== 'ok') throw new Error(); return sayTrend(t, p, calculatePlan(p), show); };
    expect(say(90, 87)).toMatch(/faster than the NHS/); expect(say(90, 89)).toMatch(/inside the 0.5 to 1 kg/); expect(say(90, 89.5)).toMatch(/Gentle/); expect(say(90, 90)).toMatch(/before you eat less/);
    expect(say(80, 78.8, me)).toMatch(/does not aim for it/); expect(say(80, 80, me)).toMatch(/what this goal expects/);
    expect(say(54, 51.5, { ...cut, weightKg:55 })).toMatch(/see a doctor/); // under the weight where the app gives numbers
  });
  it('works the plan out again with the same safety rules', () => {
    expect(updatedPlan(me, 80.5)).toBeNull(); expect(updatedPlan(me, 77)!.plan.calorieTarget).toBe(calculatePlan({ ...me, weightKg:77 }).calorieTarget);
    expect(updatedPlan({ ...me, weightKg:55 }, 51)).toBeNull();
  });
});
describe('the calendar file', () => {
  it('repeats on the chosen days for the sessions that are left', () => {
    const file = calendarFile([0,2,4], '2027-01-05', 23, '18:30', 45, 'https://fitness-plan.gearuptofit.com/build-my-plan/results');
    expect(file).toContain('DTSTART:20270106T183000\r\n'); expect(file).toContain('DTEND:20270106T191500\r\n'); expect(file).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;COUNT=23\r\n');
    expect(file.split('\r\n').every(l => l.length <= 120)).toBe(true); expect(calendarFile([6], '2027-01-05', 1, 'x', 45, 'u')).toContain('DTSTART:20270110T180000');
  });
});
