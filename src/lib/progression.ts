import type { PlanResults } from './calculations';
import type { Journal, Lift, SetEntry, SetLog, Unit } from './plan-storage';
import { exercisesFor, sessionsOf, type Session } from './today';

/**
 * What to lift next, from what was lifted before. Double progression, with the rule the plan has always printed:
 * first more repetitions inside the range, then, when every set has reached the top on two sessions, the smallest heavier load.
 * ACSM position stand 2009: raise the load by 2-10% when the present load can be done for one to two repetitions more than wanted.
 * ACSM position stand 2026: sets that end with two to three repetitions left are enough; training to failure is not needed.
 */
const LB=0.45359237;
export const toUnit=(load: number,from: Unit,to: Unit)=>from===to ? load : Math.round((from==='kg' ? load/LB : load*LB)*2)/2;
export const STEPS: Record<Unit,number[]>={kg:[1,1.25,2,2.5,5],lb:[2.5,5,10]};
export const stepOf=(j: Journal,unit: Unit)=>j.step?.[unit] ?? (unit==='kg'?2:5);
export const num=(n: number)=>String(Math.round(n*100)/100);
export const range=(reps: string)=>{ const m=reps.match(/(\d+)\s*[-–]\s*(\d+)/); return {low:m?Number(m[1]):8,high:m?Number(m[2]):12,side:/side/i.test(reps)}; };
/** Movements where a weight makes no sense, or is rare. The weight field stays away until someone asks for it. */
export const noLoad=(name: string)=>/dead bug|bird dog|push-up|bodyweight|bridge|prone|wall slide|sit-to-stand|hip hinge|self-resisted|band /i.test(name);

/** The free text of the first version: "12 kg", "25lb", "12,5". Null when it is a note and not one number. */
export function readLoad(text: string): { load: number; unit: Unit | null } | null {
  const m=text.trim().replace(',','.').match(/^(\d+(?:\.\d+)?)\s*(kgs?|kilos?|lbs?|pounds?)?$/i);
  return m && Number(m[1])>0 ? {load:Number(m[1]),unit:!m[2]?null:/^k/i.test(m[2])?'kg':'lb'} : null;
}
const readReps=(text: string)=>{ const m=text.match(/\d+/); return m ? Number(m[0]) : null; };
/** The sets of an entry, also of one written by the first version, which knew only how many sets and the last one. */
export function setsOf(entry: SetEntry): SetLog[] {
  if (entry.log) return entry.log.filter((s): s is SetLog=>!!s);
  const reps=readReps(entry.reps), load=readLoad(entry.load)?.load ?? null;
  return entry.count>0 && (reps!==null || load!==null) ? [{reps,load}] : [];
}
/** One place per set, null where it is still to do. Sets that the first version only ticked have no numbers, except the last one. */
export function logOf(entry: SetEntry,planned: number,unit: Unit): (SetLog | null)[] {
  if (entry.log) return Array.from({length:Math.max(planned,entry.log.length)},(_,i)=>{ const s=entry.log![i]; return !s ? null : s.load===null || !entry.unit ? s : {...s,load:toUnit(s.load,entry.unit,unit)}; });
  const old=readLoad(entry.load), load=old ? toUnit(old.load,old.unit ?? unit,unit) : null;
  return Array.from({length:planned},(_,i)=>i>=entry.count ? null : i===entry.count-1 ? {reps:readReps(entry.reps),load} : {reps:null,load:null});
}
/** Keeps the three old fields in step with the sets. */
export function withLog(entry: SetEntry,log: (SetLog | null)[],unit: Unit): SetEntry {
  const done=log.filter((s): s is SetLog=>!!s), last=done[done.length-1];
  return {...entry,log,unit,count:done.length,reps:last?.reps!=null?String(last.reps):'',load:last?.load!=null?num(last.load)+' '+unit:readLoad(entry.load)?'':entry.load};
}

export function liftsOf(plan: PlanResults,j: Journal): Lift[] {
  const out: Lift[]=[];
  for (const s of sessionsOf(plan)) s.day.exercises.forEach((ex,i)=>{
    const entry=j.sets[s.id+':'+i]; if (!entry) return;
    const sets=setsOf(entry); if (!sets.length) return;
    const {low,high}=range(ex.reps), mode=j.mode?.[s.id], old=entry.log?null:readLoad(entry.load), planned=exercisesFor(s.day,mode).find(e=>e.index===i)?.sets ?? ex.sets;
    // The first version kept one set of each movement. When all sets were ticked, that one stands for them.
    out.push({name:entry.name ?? ex.name,date:j.doneOn?.[s.id] ?? '',week:s.week,low,high,planned:!entry.log && entry.count>=planned?sets.length:planned,sets,unit:entry.unit ?? old?.unit ?? j.unit ?? 'kg',
      ...(entry.left?{left:entry.left}:{}),...(mode==='easy'?{easy:true}:{}),...(!entry.log && entry.load && !old?{note:entry.load}:{})});
  });
  return out;
}
/** Everything ever lifted, oldest first. */
export const allLifts=(plan: PlanResults,j: Journal): Lift[]=>[...(j.past ?? []).flatMap(r=>r.lifts),...liftsOf(plan,j)];

const topLoad=(l: Lift)=>{ const loads=l.sets.map(s=>s.load).filter((n): n is number=>n!==null); return loads.length?Math.max(...loads):null; };
const atLoad=(l: Lift)=>l.sets.filter(s=>s.reps!==null && (topLoad(l)===null || s.load===null || s.load===topLoad(l)));
const lowest=(l: Lift)=>{ const reps=atLoad(l).map(s=>s.reps as number); return reps.length?Math.min(...reps):null; };
const everySet=(l: Lift,reps: number)=>l.sets.length>=l.planned && l.sets.every(s=>s.reps!==null && s.reps>=reps && (s.load===null || s.load===topLoad(l)));
const HARDER: [RegExp,string][]=[
  [/wall or incline push-up/i,'use a lower support'],[/knee push-up/i,'try one full push-up at the start of each set'],[/dead bug|bird dog/i,'hold for one slow breath with arm and leg long'],
  [/calf raise/i,'use one leg at a time and hold on to something'],[/bridge/i,'hold for two seconds at the top'],[/prone|wall slide/i,'hold for two seconds at the hardest point'],
];
const harder=(name: string)=>HARDER.find(([r])=>r.test(name))?.[1] ?? 'take three seconds on the way down';

export type Target = { load: number | null; reps: number; change: 'first' | 'up' | 'more' | 'same' | 'down' | 'light'; why: string; last: Lift | null;
  /** Done before, but only ticked: the first version let people do that. */ seen?: boolean };
export type Ask = { name: string; reps: string; week: number; unit: Unit; step: number; easy?: boolean; because?: 'break' | 'tired' | null };
export function target(history: Lift[],ask: Ask): Target {
  const {low,high,side}=range(ask.reps), each=side?' each side':'';
  const own=history.filter(l=>l.name===ask.name), last=own[own.length-1] ?? null;
  // Light days say nothing about what is possible, so they are left out when it is about going up.
  const full=own.filter(l=>!l.easy && l.week<7), a=full[full.length-1] ?? last, b=full[full.length-2] ?? null;
  if (!a || !last) return {load:null,reps:low,change:'first',last:null,why:noLoad(ask.name)
    ? 'First time: stop while you could still do 3 or 4 more.'
    : 'First time: start light. The right weight lets you do '+low+' and leaves 3 or 4 more in you.'};
  const same=(l: Lift)=>{ const n=topLoad(l); return n===null?null:toUnit(n,l.unit,ask.unit); };
  const load=same(a), least=lowest(a), w=load===null?'':num(load)+' '+ask.unit;
  const down=load===null?null:Math.max(ask.step,Math.round((load-ask.step)*100)/100);
  if (ask.easy) return {load:down,reps:low,change:'light',last,why:ask.because==='break'
    ? 'First session after the break: '+(down===null?'':'one step lighter and ')+'half the sets. Stop with 4 or 5 repetitions left.'
    : 'Easier today: '+(down===null?'':'one step lighter and ')+'half the sets. Stop with 4 or 5 repetitions left.'};
  if (ask.week>=7) return {load,reps:low,change:'light',last,why:'Lighter weeks on purpose: '+(w?'the same weight, ':'')+'fewer sets, and stop with 4 or 5 repetitions left.'};
  if (least===null) return {load,reps:low,change:'same',last,why:w?'Last time '+w+'. Write down the repetitions too, then the app can tell you when to go up.':'Write down the repetitions, then the app can tell you when to go up.'};
  const struggled=(l: Lift | null)=>!!l && lowest(l)!==null && lowest(l)!<l.low, top=(l: Lift | null)=>!!l && everySet(l,l.high) && l.left!=='few';
  if (struggled(a)) {
    if (struggled(b) && b && same(b)===load) return {load:down,reps:low,change:'down',last,why:w?'Twice under '+low+' with '+w+'. One step lighter, and build up from there.':'Twice under '+low+'. Make the movement a little easier, and build up from there.'};
    return {load,reps:low,change:'same',last,why:'One set stopped at '+least+'. '+(w?'Same weight':'Same movement')+', and '+low+' or more in every set.'};
  }
  if (a.left==='few' && least<high) return {load,reps:Math.max(low,least),change:'same',last,why:'Last time left you one repetition or none. The same again, but with more to spare.'};
  if (top(a) && (a.left==='many' || (top(b) && b && same(b)===load))) {
    const sets=a.left==='many' && !(top(b) && b && same(b)===load) ? 'Every set reached '+a.high+' with 4 or more to spare.' : 'Two sessions with '+a.high+' in every set.';
    if (load===null) return {load,reps:low,change:'up',last,why:sets+' Time to make it harder: '+harder(ask.name)+'.'};
    return {load:Math.round((load+ask.step)*100)/100,reps:low,change:'up',last,why:sets+' Time for the next weight. Start again at '+low+'.'};
  }
  if (least>=high) return {load,reps:high,change:'same',last,why:everySet(a,a.high) && a.left!=='few'
    ? 'Every set reached '+high+each+'. Once more like this, and '+(w?'the weight goes up':'it gets harder')+'.'
    : 'You reached the top of the range, with little to spare. Once more before anything goes up.'};
  return {load,reps:least+1,change:'more',last,why:'Last time your lowest set was '+least+each+'. One more in every set.'};
}
export const sayTarget=(t: Target,unit: Unit,reps='')=>(t.load===null?'':num(t.load)+' '+unit+' × ')+t.reps+(/side/i.test(reps)?' each side':t.load===null?' reps':'');
export function saySets(l: Pick<Lift,'sets'|'unit'|'note'>): string {
  const loads=[...new Set(l.sets.map(s=>s.load))], reps=(s: SetLog)=>s.reps===null?'–':String(s.reps);
  if (loads.length===1) return (loads[0]===null?(l.note?l.note+' × ':''):num(loads[0])+' '+l.unit+' × ')+l.sets.map(reps).join(', ')+(loads[0]===null && !l.note?' reps':'');
  return l.sets.map(s=>(s.load===null?'':num(s.load)+' '+l.unit+' × ')+reps(s)).join(', ');
}
/** The movement as the person does it in this session: what was logged, else their swap, else the plan. */
export const nameIn=(j: Journal,s: Session,index: number,planned: string)=>{ const e=j.sets[s.id+':'+index]; return e && e.count>0 ? e.name ?? planned : j.swaps?.[planned] ?? planned; };
export function targetFor(plan: PlanResults,j: Journal,s: Session,index: number,unit: Unit,because?: Ask['because']): Target {
  const ex=s.day.exercises[index], order=sessionsOf(plan), here=order.findIndex(x=>x.id===s.id);
  // Only what came before this session counts, also when an older one is opened again.
  const before: Journal={...j,sets:Object.fromEntries(Object.entries(j.sets).filter(([key])=>order.findIndex(x=>key.startsWith(x.id+':'))<here))};
  const name=nameIn(j,s,index,ex.name), t=target(allLifts(plan,before),{name,reps:ex.reps,week:s.week,unit,step:stepOf(j,unit),easy:j.mode?.[s.id]==='easy',because});
  if (t.change!=='first' || !order.slice(0,here).some(x=>x.day.exercises.some((e,i)=>(j.sets[x.id+':'+i]?.count ?? 0)>0 && nameIn(j,x,i,e.name)===name))) return t;
  return {...t,seen:true,why:'You have done this before, without numbers in the log. Write them down today, and the next weight is worked out for you.'};
}
