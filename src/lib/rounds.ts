import type { PlanResults, UserInputs } from './calculations';
import { calculatePlan } from './calculations';
import type { Journal, Lift, Round, Unit } from './plan-storage';
import { liftsOf, num, toUnit } from './progression';
import { profileProblem } from './safety';
import { addDays, chosenDays, daysBetween, isDay, sessionsOf, trainingDate, weekdayOf, type Day } from './today';

/** Closes the running round, keeps all of it, and opens the next eight weeks. Weights, swaps and weigh-ins go on. */
export function nextRound(plan: PlanResults,j: Journal,now: Day): Journal {
  const all=sessionsOf(plan), dates=Object.values(j.doneOn ?? {}).filter(isDay).sort(), days=chosenDays(plan,j);
  const round: Round={
    from:j.start?.date && isDay(j.start.date) ? j.start.date : dates[0] ?? '', to:dates[dates.length-1] ?? now,
    sessions:all.filter(s=>j.completed[s.id]).length,planned:all.length,lifts:liftsOf(plan,j),
    completed:j.completed,doneOn:j.doneOn ?? {},cardio:j.cardio ?? {},habits:j.habits ?? {},reviews:j.reviews,
  };
  const used=round.sessions>0 || round.lifts.length>0 || Object.keys(round.cardio).length>0 || Object.keys(round.reviews).length>0 || Object.values(round.habits).some(Boolean);
  const {unit,step,swaps,weighIns,active,shopping,parked,notes}=j, last=dates[dates.length-1];
  const first=days ? trainingDate(last && daysBetween(last,now)<1 ? addDays(now,1) : now,days,all[0],null) : now;
  return {sets:{},completed:{},reviews:{},
    ...(unit?{unit}:{}),...(step?{step}:{}),...(swaps?{swaps}:{}),...(notes?{notes}:{}),...(weighIns?{weighIns}:{}),...(active?{active}:{}),...(shopping?{shopping}:{}),...(parked && Object.keys(parked).length?{parked}:{}),
    ...(days?{start:{date:first,days}}:{}),past:[...(j.past ?? []),...(used?[round]:[])]};
}

/** One movement through time: the heaviest set of every session, or the most repetitions when there is no weight. */
export type LiftLine = { name: string; unit: Unit; weighted: boolean; points: { date: string; week: number; value: number; text: string; light: boolean }[] };
export function liftLines(lifts: Lift[],unit: Unit): LiftLine[] {
  const lines=new Map<string,Lift[]>();
  for (const l of lifts) lines.set(l.name,[...(lines.get(l.name) ?? []),l]);
  return [...lines].map(([name,own]): LiftLine=>{
    const weighted=own.some(l=>l.sets.some(s=>s.load!==null));
    const points=own.flatMap(l=>{
      const values=l.sets.map(s=>weighted ? (s.load===null?null:toUnit(s.load,l.unit,unit)) : s.reps).filter((n): n is number=>n!==null);
      if (!values.length) return [];
      const value=Math.max(...values), at=l.sets.filter(s=>weighted ? s.load!==null && toUnit(s.load,l.unit,unit)===value : true).map(s=>s.reps).filter((n): n is number=>n!==null);
      return [{date:l.date,week:l.week,value,light:!!l.easy || l.week>=7,text:weighted ? num(value)+' '+unit+(at.length?' × '+at.join(', '):'') : at.join(', ')+' reps'}];
    });
    return {name,unit,weighted,points};
  }).filter(l=>l.points.length>0).sort((a,b)=>b.points.length-a.points.length);
}

/** Body weight. Single weigh-ins jump about, so only averages of a week are compared: the last 7 days with the 7 days two weeks before. */
export type Trend = { state: 'thin'; have: number; missing: string } | { state: 'ok'; now: number; before: number; perWeek: number };
export function weightTrend(weighIns: Record<string,number> | undefined,now: Day): Trend {
  const all=Object.entries(weighIns ?? {}).filter(([d,kg])=>isDay(d) && kg>0 && d<=now);
  const mean=(from: number,to: number)=>{ const w=all.filter(([d])=>{ const ago=daysBetween(d,now); return ago>=from && ago<=to; }).map(([,kg])=>kg); return w.length>=2 ? w.reduce((a,b)=>a+b,0)/w.length : null; };
  const recent=mean(0,6), before=mean(14,20);
  if (recent===null || before===null) {
    const oldest=all.map(([d])=>d).sort()[0], age=oldest ? daysBetween(oldest,now) : 0;
    return {state:'thin',have:all.length,missing:!all.length?'Weigh in twice a week, in the morning. After about three weeks the trend shows.'
      : age<14?'The trend needs two weigh-ins now and two from two weeks earlier. That is possible from '+Math.max(1,15-age)+' days from now.'
      : recent===null?'The trend needs two weigh-ins in the last seven days.':'The trend needs two weigh-ins from 14 to 20 days ago. Keep going, twice a week.'};
  }
  return {state:'ok',now:Math.round(recent*10)/10,before:Math.round(before*10)/10,perWeek:Math.round((recent-before)/2*100)/100};
}
/** NHS: aim to lose 0.5 to 1 kg a week, not more. For the other goals the app only says what it sees. */
export function sayTrend(t: Extract<Trend,{state:'ok'}>,inputs: UserInputs,plan: PlanResults,show: (kg: number)=>string): string {
  const problem=profileProblem({...inputs,weightKg:t.now});
  if (problem) return problem;
  const r=t.perWeek, size=show(Math.abs(r)), cut=plan.calorieTarget<plan.tdee-50;
  if (r<=-1) return 'Down '+size+' a week. That is faster than the NHS advises (at most 1 kg or 2 lb a week). Eat a little more; if you did not mean to lose weight, see a doctor.';
  // Even averages of a week move by a few hundred grams with food and water, so a small change is called steady.
  if (Math.abs(r)<0.25) return inputs.goal==='recomp' ? 'Steady, which is what this goal expects. Look at your lifts for progress.' : inputs.goal==='fat-loss' && cut ? 'Steady for two weeks. Check portions, oil and drinks before you eat less.' : 'Steady for two weeks.';
  if (r<0) return inputs.goal==='fat-loss' ? 'Down '+size+' a week. '+(r<=-0.5?'That is inside the 0.5 to 1 kg the NHS advises.':'Gentle, and fine: this plan asks for a small cut only.')
    : 'Down '+size+' a week, although this goal does not aim for it. Eat a little more. If it goes on without a reason, see a doctor.';
  return 'Up '+size+' a week.'+(inputs.goal==='lean-muscle'?' Some gain belongs to this goal.':inputs.goal==='fat-loss'?' Check portions, oil and drinks first.':'');
}
/** The plan recalculated for today's average weight. Null when it would make no real difference, or when the app must not give numbers. */
export function updatedPlan(inputs: UserInputs,kg: number): { inputs: UserInputs; plan: PlanResults } | null {
  if (Math.abs(kg-inputs.weightKg)<1) return null;
  try { const next={...inputs,weightKg:kg}; return {inputs:next,plan:calculatePlan(next)}; } catch { return null; }
}

/** Training days as a file for any calendar. It repeats every week for as many sessions as are left. */
export function calendarFile(days: number[],first: Day,sessions: number,time: string,minutes: number,url: string): string {
  const [h,m]=/^\d\d:\d\d$/.test(time) ? time.split(':').map(Number) : [18,0], pad=(n: number)=>String(n).padStart(2,'0');
  let start=first; while (!days.includes(weekdayOf(start))) start=addDays(start,1);
  const end=Math.min(24*60-1,h*60+m+minutes), stamp=(t: number)=>start.replace(/-/g,'')+'T'+pad(Math.floor(t/60))+pad(t%60)+'00';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//GearUpToFit//Fitness Plan//EN','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:training-'+start+'-'+days.join('')+'@fitness-plan.gearuptofit.com','DTSTAMP:'+start.replace(/-/g,'')+'T000000Z',
    'DTSTART:'+stamp(h*60+m),'DTEND:'+stamp(end),'RRULE:FREQ=WEEKLY;BYDAY='+days.map(d=>['MO','TU','WE','TH','FR','SA','SU'][d]).join(',')+';COUNT='+Math.max(1,sessions),
    'SUMMARY:Strength session','DESCRIPTION:Open your plan: '+url,'URL:'+url,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Strength session','TRIGGER:-PT30M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
