import { calculatePlan, validateInputs, type UserInputs } from './calculations';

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
type Kept = { profile: UserInputs; at: number };
function kept(raw: string | null): Kept | null {
  try {
    if (!raw) return null;
    const { savedAt, ...p } = JSON.parse(raw) as UserInputs & { savedAt?: number };
    validateInputs(p);
    return { profile: {...p, workoutFrequency:Math.min(6,p.workoutFrequency),experience:p.experience ?? 'beginner',sessionMinutes:p.sessionMinutes ?? 45}, at: Number(savedAt) || 0 };
  } catch { return null; }
}
const profile = (raw: string | null): UserInputs | null => kept(raw)?.profile ?? null;
const stamped = (p: UserInputs) => JSON.stringify({ ...p, savedAt: Date.now() });
export function loadProfile(): UserInputs | null {
  const tab=kept(read(sessionStorage,PROFILE)), device=kept(read(localStorage,SAVED));
  // A tab that the browser brings back after days still holds the answers of that day. The device may know newer ones.
  if (tab && device && device.at > tab.at && samePerson(tab.profile,device.profile)) return device.profile;
  return (tab ?? device)?.profile ?? null;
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
  if (saved && samePerson(saved,p)) write(localStorage,SAVED,stamped(p));
  return write(sessionStorage,PROFILE,stamped(p));
}
// Weight, goal, days or equipment change during a program. Another sex, height or age means another person at the same screen.
function samePerson(a: UserInputs,b: UserInputs): boolean {
  return a.sex===b.sex && Math.abs(a.heightCm-b.heightCm)<=2 && Math.abs(a.age-b.age)<=1;
}
export type Unit = 'kg' | 'lb';
export type SetLog = { reps: number | null; load: number | null };
/** count, reps and load are what the first version wrote (how many sets, and the last one as text). They are still written, so an older copy of the page can read the log. */
export type SetEntry = {
  count: number; reps: string; load: string;
  /** Every set on its own; null = not done yet. */
  log?: (SetLog | null)[];
  unit?: Unit;
  /** Repetitions the person says were left after the last set: 0-1, 2-3, 4 or more. */
  left?: 'few' | 'some' | 'many';
  /** The movement that was really done, when it was swapped. */
  name?: string;
};
export type CheckIn = { energy: 'good'|'okay'|'low'; sleep: string; note: string };
/** 'full' is written when the person chose the planned session although the app proposed an easier one. */
export type SessionMode = 'full' | 'short' | 'easy';
/** One movement on one day, as it is kept for later comparisons. */
export type Lift = { name: string; date: string; week: number; low: number; high: number; planned: number; sets: SetLog[]; unit: Unit; left?: SetEntry['left']; easy?: boolean; note?: string };
/** A finished eight-week round. */
export type Round = { from: string; to: string; sessions: number; planned: number; lifts: Lift[]; completed: Record<string,boolean>; doneOn: Record<string,string>; cardio: Record<string,number>; habits: Record<string,boolean>; reviews: Record<string,CheckIn> };
export type Journal = {
  sets: Record<string,SetEntry>; completed: Record<string,boolean>; reviews: Record<string,CheckIn>; cardio?:Record<string,number>; habits?:Record<string,boolean>; parked?:Record<string,SetEntry>;
  /** First day of this round and the weekdays the person trains on (0 = Monday). */
  start?: { date: string; days: number[] };
  /** Session id to the day it was done. */
  doneOn?: Record<string,string>;
  skipped?: Record<string,boolean>;
  mode?: Record<string,SessionMode>;
  /** Movement of the plan to the one the person uses instead. */
  swaps?: Record<string,string>;
  /** A line of the person's own for a movement: the seat height, the band. */
  notes?: Record<string,string>;
  /** Aerobic minutes by day, as logged on the Today page (they are counted in cardio too). */
  active?: Record<string,number>;
  /** Body weight in kg by day. */
  weighIns?: Record<string,number>;
  shopping?: { week: string; names: string[] };
  unit?: Unit;
  step?: Partial<Record<Unit,number>>;
  past?: Round[];
};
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
const exerciseNames=(p: UserInputs):Map<string,string>=>new Map(calculatePlan(p).trainingPlan.flatMap((phase,i)=>[i*2+1,i*2+2].flatMap(week=>phase.days.flatMap(d=>d.exercises.map((e,n)=>[week+':'+d.day+':'+n,e.name] as [string,string])))));
/** The same person changed an answer: what was logged stays. Sets follow their exercise; those of an exercise that is not in the
 *  new plan are parked under its name and come back when the exercise does. */
export function carryJournal(from: UserInputs,to: UserInputs,journal: Journal): Journal {
  const parked: Record<string,SetEntry>={...journal.parked}, sets: Record<string,SetEntry>={}, before=exerciseNames(from);
  for (const [key,entry] of Object.entries(journal.sets)) { const name=before.get(key); parked[name ? key.slice(0,key.lastIndexOf(':'))+':'+name : key]=entry; }
  for (const [key,name] of exerciseNames(to)) { const id=key.slice(0,key.lastIndexOf(':'))+':'+name; if (parked[id]) { sets[key]=parked[id]; delete parked[id]; } }
  return {...journal,sets,parked};
}
const isMap=(x: unknown):boolean=>typeof x==='object' && !!x && !Array.isArray(x);
export const isJournal=(j: unknown):j is Journal=>isMap(j) && isMap((j as Journal).sets) && isMap((j as Journal).completed) && isMap((j as Journal).reviews);
export function loadJournal(p: UserInputs): Journal {
  type Found={journal:Journal;at:number;before:UserInputs|null};
  const found: Found[]=[];
  for (const [storage,key] of [[sessionStorage,JOURNAL],[localStorage,LOCAL_JOURNAL]] as const) {
    try {
      const raw=read(storage,key);
      if (!raw) continue;
      const data=JSON.parse(raw);
      if (!isJournal(data.journal)) continue;
      const at=Number(data.at)||0;
      if (data.key===profileKey(p)) { found.push({journal:data.journal,at,before:null}); continue; }
      const before=answersOf(data.key);
      if (before && samePerson(before,p)) found.push({journal:data.journal,at,before});
    } catch { /* malformed or unavailable storage */ }
  }
  // The newest copy counts. Copies without a time (written by the first version): the tab first, then the device, and the same answers before older ones.
  found.sort((a,b)=>b.at-a.at || Number(!!a.before)-Number(!!b.before));
  const best=found[0];
  return !best ? emptyJournal() : best.before ? carryJournal(best.before,p,best.journal) : best.journal;
}
export function storeJournal(p: UserInputs,journal:Journal,remember:boolean): boolean {
  const value=JSON.stringify({key:profileKey(p),journal,at:Date.now()});
  const session=write(sessionStorage,JOURNAL,value);
  return remember ? write(localStorage,LOCAL_JOURNAL,value) : session;
}
export function rememberPlan(p:UserInputs,journal:Journal,remember:boolean):boolean {
  if (remember) {
    const before=[SAVED,LOCAL_JOURNAL].map(key=>[key,read(localStorage,key)] as const);
    const saved=write(localStorage,SAVED,stamped(p)) && write(localStorage,LOCAL_JOURNAL,JSON.stringify({key:profileKey(p),journal,at:Date.now()}));
    if(!saved) for (const [key,value] of before) write(localStorage,key,value); // a full storage must not cost what was in it
    return saved;
  }
  const a=write(localStorage,SAVED,null), b=write(localStorage,LOCAL_JOURNAL,null);
  return a && b;
}
/** Another tab saved the log on this device. */
export const isDeviceLog=(key: string | null)=>key===LOCAL_JOURNAL;

/** The exported file, read back. Throws a sentence for the reader when it is not one of ours. */
export function readBackup(text: string): { profile: UserInputs; journal: Journal } {
  let data: { profile?: UserInputs; journal?: unknown };
  try { data=JSON.parse(text); } catch { throw new Error('This file cannot be read. Choose the file that "Save a copy" made.'); }
  const p=profile(JSON.stringify(data?.profile ?? null));
  if (!p || !isJournal(data.journal) || !Object.values(data.journal.sets).every(e=>isMap(e) && typeof e.count==='number')) throw new Error('This is not a copy of a fitness plan. Choose the file that "Save a copy" made.');
  return { profile: p, journal: data.journal };
}
