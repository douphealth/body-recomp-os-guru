import { validateInputs, type UserInputs } from './calculations';
import { buildTraining } from './training-engine';

const PROFILE = 'recomp-inputs';
const SAVED = 'recomp-saved-profile-v1';
const JOURNAL = 'recomp-journal-v1';
const LOCAL_JOURNAL = 'recomp-saved-journal-v1';

function read(storage: Storage, key: string): string | null {
  try { return storage.getItem(key); } catch { return null; }
}
function write(storage: Storage, key: string, value: string | null): boolean {
  try { if (value === null) storage.removeItem(key); else storage.setItem(key,value); return true; } catch { return false; }
}
function profile(raw: string | null): UserInputs | null {
  try {
    if (!raw) return null;
    const p = JSON.parse(raw) as UserInputs;
    validateInputs(p);
    return {...p, workoutFrequency:Math.min(6,p.workoutFrequency),experience:p.experience ?? 'beginner',sessionMinutes:p.sessionMinutes ?? 45};
  } catch { return null; }
}
export function loadProfile(): UserInputs | null {
  return profile(read(sessionStorage,PROFILE)) ?? profile(read(localStorage,SAVED));
}
export function profileKey(p: UserInputs): string {
  return JSON.stringify([p.age,p.sex,p.heightCm,p.weightKg,p.bodyFatPercent,p.goal,Math.min(6,p.workoutFrequency),p.stepCount,p.dietStyle,p.equipmentAccess,p.runningInterest,p.experience ?? 'beginner',p.sessionMinutes ?? 45]);
}
export function isRemembered(p: UserInputs): boolean {
  const saved=profile(read(localStorage,SAVED));
  return !!saved && profileKey(saved)===profileKey(p);
}
export function storeProfile(p: UserInputs): boolean {
  // Someone who asked to keep the plan on this device keeps the edited one too, not last week's version of it.
  const saved=profile(read(localStorage,SAVED));
  if (saved && samePerson(saved,p)) write(localStorage,SAVED,JSON.stringify(p));
  return write(sessionStorage,PROFILE,JSON.stringify(p));
}
// Weight, goal, days or equipment change during a program. Another sex, height or age means another person at the same screen.
function samePerson(a: UserInputs,b: UserInputs): boolean {
  return a.sex===b.sex && Math.abs(a.heightCm-b.heightCm)<=2 && Math.abs(a.age-b.age)<=1;
}
export type SetEntry = { count: number; reps: string; load: string };
export type CheckIn = { energy: 'good'|'okay'|'low'; sleep: string; note: string };
export type Journal = { sets: Record<string,SetEntry>; completed: Record<string,boolean>; reviews: Record<string,CheckIn>; cardio?:Record<string,number>; habits?:Record<string,boolean>; parked?:Record<string,SetEntry> };
export const emptyJournal=():Journal=>({sets:{},completed:{},reviews:{}});
// The answers behind a stored journal: its key is the list that profileKey() wrote.
function answersOf(key: unknown): UserInputs | null {
  try {
    const [age,sex,heightCm,weightKg,bodyFatPercent,goal,workoutFrequency,stepCount,dietStyle,equipmentAccess,runningInterest,experience,sessionMinutes]=JSON.parse(String(key));
    const p={age,sex,heightCm,weightKg,bodyFatPercent,goal,workoutFrequency,stepCount,dietStyle,equipmentAccess,runningInterest,experience,sessionMinutes} as UserInputs;
    validateInputs(p);
    return p;
  } catch { return null; }
}
const exerciseNames=(p: UserInputs):Map<string,string>=>new Map(buildTraining(p).flatMap((phase,i)=>[i*2+1,i*2+2].flatMap(week=>phase.days.flatMap(d=>d.exercises.map((e,n)=>[week+':'+d.day+':'+n,e.name] as [string,string])))));
/** The same person changed an answer: what was logged stays. Sets follow their exercise; those of an exercise that is not in the
 *  new plan are parked under its name and come back when the exercise does. */
export function carryJournal(from: UserInputs,to: UserInputs,journal: Journal): Journal {
  const parked: Record<string,SetEntry>={...journal.parked}, sets: Record<string,SetEntry>={}, before=exerciseNames(from);
  for (const [key,entry] of Object.entries(journal.sets)) { const name=before.get(key); if (name) parked[key.slice(0,key.lastIndexOf(':'))+':'+name]=entry; }
  for (const [key,name] of exerciseNames(to)) { const id=key.slice(0,key.lastIndexOf(':'))+':'+name; if (parked[id]) { sets[key]=parked[id]; delete parked[id]; } }
  return {...journal,sets,parked};
}
export function loadJournal(p: UserInputs): Journal {
  let earlier: Journal | null=null;
  for (const [storage,key] of [[sessionStorage,JOURNAL],[localStorage,LOCAL_JOURNAL]] as const) {
    try {
      const raw=read(storage,key);
      if (!raw) continue;
      const data=JSON.parse(raw);
      if (data.key===profileKey(p) && data.journal && typeof data.journal.sets==='object' && data.journal.sets && typeof data.journal.completed==='object' && data.journal.completed && typeof data.journal.reviews==='object' && data.journal.reviews) return data.journal;
      const before=answersOf(data.key);
      if (!earlier && before && data.journal?.sets && data.journal.completed && data.journal.reviews && samePerson(before,p)) earlier=carryJournal(before,p,data.journal);
    } catch { /* malformed or unavailable storage */ }
  }
  return earlier ?? emptyJournal();
}
export function storeJournal(p: UserInputs,journal:Journal,remember:boolean): boolean {
  const value=JSON.stringify({key:profileKey(p),journal});
  const session=write(sessionStorage,JOURNAL,value);
  return remember ? write(localStorage,LOCAL_JOURNAL,value) && session : session;
}
export function rememberPlan(p:UserInputs,journal:Journal,remember:boolean):boolean {
  if (remember) {
    const ok=write(localStorage,SAVED,JSON.stringify(p));
    const saved=ok && write(localStorage,LOCAL_JOURNAL,JSON.stringify({key:profileKey(p),journal}));
    if(!saved){write(localStorage,SAVED,null);write(localStorage,LOCAL_JOURNAL,null);}
    return saved;
  }
  const a=write(localStorage,SAVED,null), b=write(localStorage,LOCAL_JOURNAL,null);
  return a && b;
}
