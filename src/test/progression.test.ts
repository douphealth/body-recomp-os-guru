import { describe, expect, it } from 'vitest';
import { calculatePlan, type UserInputs } from '../lib/calculations';
import type { Journal, Lift, SetEntry } from '../lib/plan-storage';
import { liftsOf, logOf, readLoad, saySets, sayTarget, target, targetFor, toUnit, withLog, type Ask } from '../lib/progression';
import { sessionsOf } from '../lib/today';

const ask = (more: Partial<Ask> = {}): Ask => ({ name:'Goblet squat', reps:'8-12', week:2, unit:'kg', step:2, ...more });
const lift = (reps: number[], load: number | null = 12, more: Partial<Lift> = {}): Lift => ({ name:'Goblet squat', date:'2027-01-06', week:1, low:8, high:12, planned:reps.length, unit:'kg', sets:reps.map(r => ({ reps:r, load })), ...more });

describe('the next weight', () => {
  it('has no number to offer the first time', () => {
    expect(target([], ask())).toMatchObject({ load:null, reps:8, change:'first' });
    expect(target([lift([12,12], 40, { name:'Leg press' })], ask()).change).toBe('first');
  });
  it('asks for one repetition more until the range is full', () => {
    expect(target([lift([10,9])], ask())).toMatchObject({ load:12, reps:10, change:'more' });
    expect(target([lift([12,11])], ask())).toMatchObject({ load:12, reps:12, change:'more' });
  });
  it('raises the weight only after two full sessions with the same weight', () => {
    expect(target([lift([12,12])], ask())).toMatchObject({ load:12, reps:12, change:'same' });
    expect(target([lift([12,12]), lift([12,12])], ask())).toMatchObject({ load:14, reps:8, change:'up' });
    expect(target([lift([12,12], 10), lift([12,12], 12)], ask()).change).toBe('same');
    expect(target([lift([12,12]), lift([12,12])], ask({ step:2.5 })).load).toBe(14.5);
  });
  it('listens to how much was left', () => {
    expect(target([lift([12,12], 12, { left:'many' })], ask())).toMatchObject({ load:14, change:'up' });
    expect(target([lift([12,12]), lift([12,12], 12, { left:'few' })], ask()).change).toBe('same');
    expect(target([lift([10,10], 12, { left:'few' })], ask())).toMatchObject({ load:12, reps:10, change:'same' });
  });
  it('steps down after two sessions under the range, never below one step', () => {
    expect(target([lift([8,6])], ask())).toMatchObject({ load:12, reps:8, change:'same' });
    expect(target([lift([8,6]), lift([7,6])], ask())).toMatchObject({ load:10, reps:8, change:'down' });
    expect(target([lift([7,6], 2), lift([7,6], 2)], ask()).load).toBe(2);
  });
  it('does not take a set that was left out, or a lighter last set, for a full session', () => {
    const short = lift([12], 12, { planned:2 });
    expect(target([short, short], ask()).change).not.toBe('up');
    const drop: Lift = { ...lift([12,12]), sets:[{ reps:12, load:14 }, { reps:12, load:10 }] };
    expect(target([drop, drop], ask()).change).not.toBe('up');
  });
  it('holds back in the light weeks and on easy days, and does not judge by them later', () => {
    expect(target([lift([12,12]), lift([12,12])], ask({ week:7 }))).toMatchObject({ load:12, reps:8, change:'light' });
    expect(target([lift([12,12])], ask({ easy:true, because:'break' }))).toMatchObject({ load:10, reps:8, change:'light' });
    const after = [lift([12,12], 14), lift([12,12], 14), lift([8], 12, { week:8 }), lift([8], 12, { easy:true })];
    expect(target(after, ask({ week:1 }))).toMatchObject({ load:16, change:'up' });
  });
  it('makes a movement without weight harder instead', () => {
    const t = target([lift([12,12], null, { name:'Wall or incline push-up' }), lift([12,12], null, { name:'Wall or incline push-up' })], ask({ name:'Wall or incline push-up' }));
    expect(t.load).toBeNull(); expect(t.change).toBe('up'); expect(t.why).toMatch(/lower support/); expect(sayTarget(t, 'kg')).toBe('8 reps');
  });
  it('counts in the unit of today', () => {
    expect(toUnit(12, 'kg', 'lb')).toBe(26.5);
    expect(target([lift([12,12], 25, { unit:'lb' }), lift([12,12], 25, { unit:'lb' })], ask({ unit:'lb', step:5 })).load).toBe(30);
    expect(saySets(lift([12,11]))).toBe('12 kg × 12, 11');
  });
  it('never raises by itself and never proposes failure, whatever was logged', () => {
    for (const reps of [1,5,8,10,12,20]) for (const load of [null,1,12,80]) for (const left of [undefined,'few','some','many'] as const) for (const week of [1,4,6,8]) {
      const t = target([lift([reps,reps], load, { left })], ask({ week }));
      expect(t.reps).toBeGreaterThanOrEqual(8); expect(t.reps).toBeLessThanOrEqual(12);
      if (load === null) expect(t.load).toBeNull(); else expect(t.load!).toBeLessThanOrEqual(load + 2);
      expect(t.why).not.toMatch(/undefined|NaN|null/);
    }
  });
});

describe('the log of the first version', () => {
  it('reads what people wrote into the free field', () => {
    expect(readLoad('12 kg')).toEqual({ load:12, unit:'kg' }); expect(readLoad('25lb')).toEqual({ load:25, unit:'lb' }); expect(readLoad('12,5')).toEqual({ load:12.5, unit:null });
    for (const note of ['blue band','2 x 12','','0']) expect(readLoad(note)).toBeNull();
  });
  it('shows old ticks as done sets and keeps a note that is not a number', () => {
    const old: SetEntry = { count:2, reps:'10 / side', load:'blue band' };
    expect(logOf(old, 3, 'kg')).toEqual([{ reps:null, load:null }, { reps:10, load:null }, null]);
    const next = withLog(old, [{ reps:9, load:null }, { reps:10, load:null }, { reps:8, load:null }], 'kg');
    expect(next).toMatchObject({ count:3, reps:'8', load:'blue band' });
    expect(withLog({ count:0, reps:'', load:'' }, [{ reps:10, load:12.5 }, null], 'kg')).toMatchObject({ count:1, reps:'10', load:'12.5 kg' }); // still readable for an older copy of the page
  });
  it('shows pounds without changing the kilos that were logged', () => {
    const entry = withLog({ count:0, reps:'', load:'' }, [{ reps:10, load:13.75 }], 'kg');
    expect(logOf(entry, 1, 'lb')).toEqual([{ reps:10, load:30.5 }]); expect(logOf(entry, 1, 'kg')).toEqual([{ reps:10, load:13.75 }]);
  });
  it('uses the old log for the first suggestion', () => {
    const me: UserInputs = { age:30, sex:'male', heightCm:175, weightKg:80, bodyFatPercent:20, goal:'recomp', workoutFrequency:3, stepCount:7000, dietStyle:'standard', equipmentAccess:'gym', runningInterest:false, experience:'beginner', sessionMinutes:45 };
    const plan = calculatePlan(me), j: Journal = { sets:{ '1:Monday:0':{ count:2, reps:'10', load:'12 kg' } }, completed:{ '1:Monday':true }, reviews:{} };
    expect(liftsOf(plan, j)).toHaveLength(1);
    const wed = sessionsOf(plan)[1], squat = wed.day.exercises.findIndex(e => e.name === 'Goblet squat');
    expect(targetFor(plan, j, wed, squat, 'kg')).toMatchObject({ load:12, reps:11 });
    expect(targetFor(plan, j, sessionsOf(plan)[0], 0, 'kg').change).toBe('first'); // a session is never compared with itself
    const ticked: Journal = { ...j, sets:{ '1:Monday:0':{ count:2, reps:'', load:'' } } };
    expect(targetFor(plan, ticked, wed, squat, 'kg')).toMatchObject({ change:'first', seen:true }); expect(targetFor(plan, ticked, wed, squat, 'kg').why).not.toMatch(/first time/i);
  });
});
