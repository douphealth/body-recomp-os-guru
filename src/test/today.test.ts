import { describe, expect, it } from 'vitest';
import { calculatePlan, type UserInputs } from '../lib/calculations';
import type { Journal } from '../lib/plan-storage';
import { addDays, canShorten, chosenDays, daysBetween, exercisesFor, planDayFor, sessionDates, sessionsOf, trainingDate, weekdayOf, weekLabels, whatToday } from '../lib/today';
import { trainingMinutes, weekdays } from '../lib/training-engine';

const me: UserInputs = { age:35, sex:'male', heightCm:180, weightKg:80, bodyFatPercent:20, goal:'recomp', workoutFrequency:3, stepCount:7000, dietStyle:'standard', equipmentAccess:'gym', runningInterest:false, experience:'beginner', sessionMinutes:45 };
const plan = calculatePlan(me), ids = sessionsOf(plan).map(s => s.id);
const WED = '2027-01-06'; // a Wednesday
const journal = (more: Partial<Journal> = {}): Journal => ({ sets:{}, completed:{}, reviews:{}, start:{date:WED,days:[0,2,4]}, ...more });
const did = (days: string[], more: Partial<Journal> = {}) => journal({ completed:Object.fromEntries(days.map((_, i) => [ids[i], true])), doneOn:Object.fromEntries(days.map((d, i) => [ids[i], d])), ...more });

describe('days', () => {
  it('counts across months, years and the hour that summer time takes', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01'); expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(daysBetween('2027-03-27', '2027-03-29')).toBe(2); expect(weekdayOf(WED)).toBe(2);
  });
});
describe('what to do today', () => {
  it('asks for the training days first, and again when their number no longer fits', () => {
    expect(whatToday(plan, { sets:{}, completed:{}, reviews:{} }, WED).kind).toBe('setup');
    const four = calculatePlan({ ...me, workoutFrequency:4 });
    expect(whatToday(four, journal(), WED).kind).toBe('setup');
    expect(chosenDays(plan, journal({ start:{date:'nonsense',days:[0,2,4]} }))).toBeNull();
  });
  it('starts with session one on the first chosen day, also in the middle of a week', () => {
    const t = whatToday(plan, journal(), WED);
    expect(t.kind).toBe('train'); expect(t.session!.id).toBe('1:Monday');
    expect([...sessionDates(plan, journal(), WED)].slice(0, 4).map(([, d]) => d.on)).toEqual([WED, '2027-01-08', '2027-01-11', '2027-01-13']);
  });
  it('says done, then rest, then the next session', () => {
    const j = did([WED]);
    expect(whatToday(plan, j, WED)).toMatchObject({ kind:'done', on:'2027-01-08' });
    expect(whatToday(plan, j, '2027-01-07')).toMatchObject({ kind:'rest', on:'2027-01-08', missed:null, early:false }); // the same muscles worked yesterday
    expect(whatToday(plan, j, '2027-01-08')).toMatchObject({ kind:'train', missed:null });
  });
  it('lets a missed day wait: nothing is skipped and nothing is doubled', () => {
    const j = did([WED]);
    const sat = whatToday(plan, j, '2027-01-09');
    expect(sat).toMatchObject({ kind:'rest', on:'2027-01-11', missed:'2027-01-08', early:true });
    const mon = whatToday(plan, j, '2027-01-11');
    expect(mon).toMatchObject({ kind:'train', missed:'2027-01-08' }); expect(mon.session!.id).toBe(ids[1]);
  });
  it('puts one day of rest between the same muscles after an extra session', () => {
    const j = did([WED, '2027-01-10']); // trained on a Sunday, which is not a training day
    expect(whatToday(plan, j, '2027-01-11')).toMatchObject({ kind:'rest', on:'2027-01-13', missed:null });
    // Someone who chose two days in a row on purpose gets them.
    expect(trainingDate('2027-01-12', [0,1,3], sessionsOf(plan)[1], { session:sessionsOf(plan)[0], on:'2027-01-11' })).toBe('2027-01-12');
  });
  it('starts gently after two weeks away and after a tiring week', () => {
    expect(whatToday(plan, did([WED]), '2027-01-18')).toMatchObject({ kind:'train', suggest:null });
    expect(whatToday(plan, did([WED]), '2027-01-20')).toMatchObject({ kind:'train', suggest:'easy', because:'break', away:14 });
    const week = did([WED, '2027-01-08', '2027-01-11'], { reviews:{ '1':{energy:'low',sleep:'',note:''} } });
    expect(whatToday(plan, week, '2027-01-13')).toMatchObject({ kind:'train', suggest:'easy', because:'tired' });
  });
  it('moves on past a skipped session and ends after the last one', () => {
    expect(whatToday(plan, journal({ skipped:{ [ids[0]]:true } }), WED).session!.id).toBe(ids[1]);
    const all = did(ids.map((_, i) => addDays(WED, Math.floor(i / 3) * 7 + (i % 3) * 2)));
    expect(whatToday(plan, all, '2027-03-05')).toMatchObject({ kind:'finished', done:24, total:24 });
  });
  it('goes through eight weeks day by day for every number of days, one session a day, in order', () => {
    for (let n = 2; n <= 6; n++) for (const equipmentAccess of ['gym','home','minimal'] as const) {
      const p = calculatePlan({ ...me, workoutFrequency:n, equipmentAccess }), all = sessionsOf(p), days = [0,1,2,3,4,5,6].slice(7 - n);
      const j: Journal = { sets:{}, completed:{}, reviews:{}, start:{date:WED,days}, doneOn:{} }; let day = WED, seen = 0;
      for (let i = 0; i < 120; i++, day = addDays(day, 1)) {
        const t = whatToday(p, j, day);
        if (t.kind === 'finished') break;
        if (t.kind === 'rest') { expect(t.on > day).toBe(true); continue; }
        if (t.kind !== 'train') throw new Error(t.kind);
        expect(t.session.id).toBe(all[seen].id); expect(days).toContain(weekdayOf(day));
        j.completed[t.session.id] = true; j.doneOn![t.session.id] = day; seen++;
      }
      expect(seen).toBe(8 * n);
    }
  });
});
describe('a session for a bad day', () => {
  it('keeps one leg, one push and one pull movement when time is short, in about 20 minutes', () => {
    for (const s of sessionsOf(plan)) if (canShorten(s.day)) {
      const short = exercisesFor(s.day, 'short');
      expect(short.length).toBe(3); expect(trainingMinutes(short)).toBeLessThanOrEqual(21);
      expect(short.some(e => ['squat','hinge'].includes(e.pattern!))).toBe(true); expect(short.some(e => e.pattern === 'push')).toBe(true); expect(short.some(e => ['pull','vertical'].includes(e.pattern!))).toBe(true);
      for (const e of short) expect(s.day.exercises[e.index].name).toBe(e.name); // the log stays with the right movement
    }
  });
  it('halves the sets when the person is tired', () => {
    const day = sessionsOf(plan)[0].day;
    expect(exercisesFor(day, 'easy').map(e => e.sets)).toEqual(day.exercises.map(e => Math.ceil(e.sets / 2)));
    expect(exercisesFor(day, 'full').map(e => e.sets)).toEqual(day.exercises.map(e => e.sets));
  });
});
describe('the days between', () => {
  it('gives every day of a running week its own date', () => {
    const labels = weekLabels(plan, did([WED]), 1, '2027-01-07'), dates = [...labels.values()].sort();
    expect(dates).toEqual(Array.from({ length:7 }, (_, i) => addDays(WED, i))); expect(labels.get('Monday')).toBe(WED);
  });
  it('counts a walk under a day of the running week, also when that week takes longer', () => {
    expect(weekdays).toContain(planDayFor(plan, did([WED]), 1, '2027-01-07', '2027-01-07', ['Tuesday','Thursday','Saturday']));
    expect(planDayFor(plan, did([WED], { cardio:{'1:Tuesday':15} }), 1, '2027-01-30', '2027-01-30', ['Tuesday','Thursday','Saturday'])).toBe('Thursday');
  });
});
