import type { PlanResults, TrainingDay } from './calculations';
import type { Journal, SessionMode } from './plan-storage';
import { trainingMinutes, weekdays } from './training-engine';

/** What to do today. No clock in here: every function gets the day it is asked for, so it can be tested. */
export type Day = string; // 2027-01-06, the calendar day where the person is

const two=(n:number)=>String(n).padStart(2,'0');
export const dayOf=(d: Date): Day=>d.getFullYear()+'-'+two(d.getMonth()+1)+'-'+two(d.getDate());
const utc=(day: Day)=>Date.UTC(Number(day.slice(0,4)),Number(day.slice(5,7))-1,Number(day.slice(8,10)));
export const isDay=(x: unknown): x is Day=>typeof x==='string' && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(utc(x)) && new Date(utc(x)).toISOString().slice(0,10)===x;
export const addDays=(day: Day,n: number): Day=>new Date(utc(day)+n*864e5).toISOString().slice(0,10);
export const daysBetween=(from: Day,to: Day)=>Math.round((utc(to)-utc(from))/864e5);
/** 0 = Monday, as in the plan. */
export const weekdayOf=(day: Day)=>(new Date(utc(day)).getUTCDay()+6)%7;
export const weekdayName=(day: Day)=>weekdays[weekdayOf(day)];
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const longDate=(day: Day)=>Number(day.slice(8,10))+' '+months[Number(day.slice(5,7))-1];
export const shortDate=(day: Day)=>Number(day.slice(8,10))+' '+months[Number(day.slice(5,7))-1].slice(0,3);
/** "today", "tomorrow", "Friday", "Friday 22 January" */
export function sayDay(day: Day,now: Day): string {
  const n=daysBetween(now,day);
  return n===0?'today':n===1?'tomorrow':n===-1?'yesterday':Math.abs(n)<7?weekdayName(day):weekdayName(day)+' '+longDate(day);
}

export type Session = { id: string; week: number; slot: number; of: number; day: TrainingDay };
export function sessionsOf(plan: PlanResults): Session[] {
  return Array.from({length:8},(_,i)=>{
    const days=plan.trainingPlan[Math.floor(i/2)].days;
    return days.map((day,slot)=>({id:(i+1)+':'+day.day,week:i+1,slot,of:days.length,day}));
  }).flat();
}
const closed=(j: Journal,s: Session)=>!!j.completed[s.id] || !!j.skipped?.[s.id];
/** The program is a queue: the next session is the first one that is still open, whatever the calendar says. */
export const nextOpen=(plan: PlanResults,j: Journal)=>sessionsOf(plan).find(s=>!closed(j,s)) ?? null;
/** The chosen weekdays, or null when they have not been chosen or no longer fit the number of sessions. */
export function chosenDays(plan: PlanResults,j: Journal): number[] | null {
  const days=j.start?.days, n=plan.trainingPlan[0].days.length;
  return Array.isArray(days) && isDay(j.start?.date) && new Set(days).size===n && days.every(d=>Number.isInteger(d) && d>=0 && d<=6) ? [...days].sort((a,b)=>a-b) : null;
}
export const planDays=(plan: PlanResults)=>plan.trainingPlan[0].days.map(d=>weekdays.indexOf(d.day));

/** For paper: the same plan with the chosen weekdays as names. The log on the screen keeps the names of the plan. */
export function onChosenDays(plan: PlanResults,j: Journal): PlanResults {
  const days=chosenDays(plan,j);
  return days ? {...plan,trainingPlan:plan.trainingPlan.map(p=>({...p,days:p.days.map((d,i)=>({...d,day:weekdays[days[i]]}))}))} : plan;
}

export function lastDone(plan: PlanResults,j: Journal): { session: Session; on: Day } | null {
  let best: { session: Session; on: Day } | null=null;
  for (const session of sessionsOf(plan)) { const on=j.doneOn?.[session.id]; if (j.completed[session.id] && isDay(on) && (!best || on>=best.on)) best={session,on}; }
  return best;
}
/** Big movements that two sessions have in common. Trunk and calf work (60 s rest) does not count. */
const mainNames=(s: Session)=>s.day.exercises.filter(e=>e.rest!=='60s').map(e=>e.name);
export const sameMuscles=(a: Session,b: Session)=>mainNames(a).some(n=>mainNames(b).includes(n));

/** First day from `from` on that the person trains. After the same muscles the day before, one day of rest comes first,
 *  unless the person chose two days in a row on purpose. */
export function trainingDate(from: Day,days: number[],next: Session,last: { session: Session; on: Day } | null): Day {
  for (let i=0;i<15;i++) {
    const day=addDays(from,i);
    if (!days.includes(weekdayOf(day))) continue;
    if (last && daysBetween(last.on,day)===0) continue; // one session a day
    if (last && daysBetween(last.on,day)===1 && sameMuscles(last.session,next) && !days.includes(weekdayOf(last.on))) continue;
    return day;
  }
  return from;
}
/** The day every session was done or is planned for. Null: done, but nobody wrote down when. */
export function sessionDates(plan: PlanResults,j: Journal,now: Day): Map<string,{ on: Day | null; done: boolean }> {
  const dates=new Map<string,{ on: Day | null; done: boolean }>(), days=chosenDays(plan,j);
  let last=lastDone(plan,j), from=j.start && j.start.date>now ? j.start.date : now;
  for (const s of sessionsOf(plan)) {
    if (j.completed[s.id]) { dates.set(s.id,{on:j.doneOn?.[s.id] ?? null,done:true}); continue; }
    if (j.skipped?.[s.id] || !days) { dates.set(s.id,{on:null,done:false}); continue; }
    const on=trainingDate(from,days,s,last);
    dates.set(s.id,{on,done:false});
    last={session:s,on}; from=addDays(on,1);
  }
  return dates;
}

const LONG_BREAK=14; // CSCCa/NSCA joint consensus guidelines (2019): a transition period follows a break of two weeks or longer
export type Today = { session: Session | null; done: number; total: number; last: { session: Session; on: Day } | null } & (
  | { kind: 'setup' }
  | { kind: 'finished' }
  | { kind: 'done'; today: Session; on: Day | null }
  | { kind: 'train'; session: Session; missed: Day | null; away: number; suggest: SessionMode | null; because: 'break' | 'tired' | null }
  | { kind: 'rest'; session: Session; on: Day; missed: Day | null; away: number; early: boolean }
);
export function whatToday(plan: PlanResults,j: Journal,now: Day): Today {
  const all=sessionsOf(plan), session=nextOpen(plan,j), last=lastDone(plan,j), days=chosenDays(plan,j);
  const base={session,last,done:all.filter(s=>j.completed[s.id]).length,total:all.length};
  const doneToday=last && last.on===now ? last.session : null;
  if (!session) return {...base,kind:'finished'};
  if (!days) return {...base,kind:'setup'};
  const start=j.start!.date, away=last ? daysBetween(last.on,now) : 0;
  if (doneToday) return {...base,kind:'done',today:doneToday,on:trainingDate(addDays(now,1),days,session,last)};
  // When the open session was due: counted from the last one, or from the first day of the round.
  const anchor=last && last.on>=start ? addDays(last.on,1) : start;
  const due=trainingDate(anchor,days,session,last), missed=due<now ? due : null;
  const from=start>now ? start : now, on=trainingDate(from,days,session,last);
  if (on===now) {
    const before=session.slot===0 ? j.reviews[String(session.week-1)] : undefined;
    const tired=!!before && (before.energy==='low' || (before.sleep!=='' && Number(before.sleep)<6));
    const because=away>=LONG_BREAK?'break':tired?'tired':null;
    return {...base,session,kind:'train',missed,away,suggest:because?'easy':null,because};
  }
  // Training today instead is offered unless the same muscles worked yesterday.
  return {...base,session,kind:'rest',on,missed,away,early:start<=now && !(last && daysBetween(last.on,now)<2 && sameMuscles(last.session,session))};
}

export type PlannedExercise = TrainingDay['exercises'][number] & { index: number };
/** The session as it is done today. Every exercise keeps its place in the full session, because the log belongs to that place. */
export function exercisesFor(day: TrainingDay,mode?: SessionMode | null): PlannedExercise[] {
  const all=day.exercises.map((ex,index)=>({...ex,index}));
  if (mode==='easy') return all.map(ex=>({...ex,sets:Math.ceil(ex.sets/2),rpe:'5-6'}));
  if (mode!=='short') return all;
  // Iversen et al. 2021: when time is short, one leg press movement, one upper-body push and one pull come first.
  const picked: PlannedExercise[]=[];
  for (const wanted of [['squat','hinge'],['push','shoulder'],['pull','vertical']]) { const ex=all.find(e=>wanted.includes(e.pattern ?? '')); if (ex) picked.push(ex); }
  for (const ex of all) if (picked.length<3 && ex.rest!=='60s' && !picked.includes(ex)) picked.push(ex);
  picked.sort((a,b)=>a.index-b.index);
  while (trainingMinutes(picked)>SHORT_MINUTES+1 && picked.some(e=>e.sets>1)) {
    const most=Math.max(...picked.map(e=>e.sets)), i=picked.map(e=>e.sets).lastIndexOf(most);
    picked[i]={...picked[i],sets:most-1};
  }
  return picked;
}
export const SHORT_MINUTES=20;
/** Worth offering only when it saves real time. */
export const canShorten=(day: TrainingDay)=>trainingMinutes(day.exercises)-trainingMinutes(exercisesFor(day,'short'))>=5;

/** The seven days around today, Monday first: what was done, what is planned. */
export type StripDay = { day: Day; today: boolean; session: Session | null; done: boolean; aerobic: number };
export function weekStrip(plan: PlanResults,j: Journal,now: Day,aerobicOn: (s: Day)=>number): StripDay[] {
  const monday=addDays(now,-weekdayOf(now)), dates=sessionDates(plan,j,now), all=sessionsOf(plan);
  return Array.from({length:7},(_,i)=>{
    const day=addDays(monday,i), found=all.filter(s=>dates.get(s.id)?.on===day), session=found.find(s=>dates.get(s.id)!.done) ?? found[0] ?? null;
    return {day,today:day===now,session,done:!!session && dates.get(session.id)!.done,aerobic:j.active?.[day] ?? (day>=now?aerobicOn(day):0)};
  });
}

/** The days of one program week with their real dates. Rest and aerobic days take the days that are left between the sessions. */
export function weekLabels(plan: PlanResults,j: Journal,week: number,now: Day): Map<string,Day | null> {
  const labels=new Map<string,Day | null>(), dates=sessionDates(plan,j,now), own=sessionsOf(plan).filter(s=>s.week===week);
  const taken=own.map(s=>dates.get(s.id)?.on ?? null);
  own.forEach((s,i)=>labels.set(s.day.day,taken[i]));
  const others=weekdays.filter(d=>!labels.has(d)), known=taken.filter((d): d is Day=>!!d).sort();
  const free=known.length===own.length ? Array.from({length:7},(_,i)=>addDays(known[0],i)).filter(d=>!known.includes(d)) : [];
  others.forEach((name,i)=>labels.set(name,free.length===others.length ? free[i] : null));
  return labels;
}
/** Which weekday of the plan stands for a real day in the running week; aerobic minutes are kept under it. */
export function planDayFor(plan: PlanResults,j: Journal,week: number,day: Day,now: Day,cardioDays: string[]): string {
  for (const [name,on] of weekLabels(plan,j,week,now)) if (on===day && cardioDays.includes(name)) return name;
  return cardioDays.find(name=>!j.cardio?.[week+':'+name]) ?? cardioDays[cardioDays.length-1] ?? weekdays[weekdayOf(day)];
}
