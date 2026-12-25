import { beforeEach, describe, expect, it } from 'vitest';
import type { UserInputs } from '../lib/calculations';
import { emptyJournal, isRemembered, loadJournal, loadProfile, rememberPlan, storeJournal, storeProfile, type Journal } from '../lib/plan-storage';

const me: UserInputs = { age:35, sex:'male', heightCm:180, weightKg:80, bodyFatPercent:20, goal:'recomp', workoutFrequency:3, stepCount:7000, dietStyle:'standard', equipmentAccess:'gym', runningInterest:false, experience:'beginner', sessionMinutes:45 };
const logged = (): Journal => ({
  sets: { '1:Monday:0': {count:2,reps:'10',load:'12'}, '1:Monday:4': {count:2,reps:'8',load:''} },
  completed: {'1:Monday':true}, reviews: {'1':{energy:'good',sleep:'7',note:'fine'}}, cardio: {'1:Tuesday':30}, habits: {'1:0':true},
});
const store = (p: UserInputs, remember = false) => { storeProfile(p); storeJournal(p, logged(), remember); };
beforeEach(() => { sessionStorage.clear(); localStorage.clear(); });

describe('the log survives a changed answer', () => {
  it('keeps everything when only the numbers change', () => {
    store(me);
    for (const change of [{weightKg:79},{goal:'fat-loss'},{dietStyle:'vegetarian'},{stepCount:10000},{age:36}] as Partial<UserInputs>[]) {
      const j = loadJournal({...me,...change});
      expect(j.sets).toEqual(logged().sets); expect(j.completed).toEqual({'1:Monday':true}); expect(j.cardio).toEqual({'1:Tuesday':30}); expect(j.habits).toEqual({'1:0':true}); expect(j.reviews['1'].note).toBe('fine');
    }
  });
  it('does not put the sets of one exercise under another one, and gives them back later', () => {
    store(me);
    const home = {...me, equipmentAccess:'minimal' as const};
    const j = loadJournal(home);
    expect(j.sets).toEqual({'1:Monday:4': {count:2,reps:'8',load:''}}); // Dead bug is in both plans, Goblet squat is not
    expect(j.completed['1:Monday']).toBe(true);
    storeJournal(home, j, false);
    expect(loadJournal(me).sets).toEqual(logged().sets);
  });
  it('starts empty for another person at the same screen', () => {
    store(me);
    for (const change of [{sex:'female'},{heightCm:165},{age:52}] as Partial<UserInputs>[]) expect(loadJournal({...me,...change})).toEqual(emptyJournal());
  });
  it('keeps a remembered plan up to date, and only a remembered one', () => {
    store(me); storeProfile({...me,weightKg:79}); expect(localStorage.length).toBe(0);
    rememberPlan(me, logged(), true);
    const next = {...me, weightKg:78};
    storeProfile(next);
    expect(isRemembered(next)).toBe(true);
    sessionStorage.clear(); // next day, new tab
    expect(loadProfile()?.weightKg).toBe(78); expect(loadJournal(next).completed).toEqual({'1:Monday':true});
    storeProfile({...me,sex:'female',heightCm:165}); sessionStorage.clear();
    expect(loadProfile()?.weightKg).toBe(78); // somebody else's plan does not replace the saved one
  });
  it('still starts empty with a damaged entry', () => {
    sessionStorage.setItem('recomp-journal-v1', '{"key":"nonsense","journal":{"sets":{},"completed":{},"reviews":{}}}');
    expect(loadJournal(me)).toEqual(emptyJournal());
  });
});
