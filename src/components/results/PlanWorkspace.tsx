import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Check, ChevronDown, Download, HeartPulse, ShieldCheck, Upload } from 'lucide-react';
import type { PlanResults, UserInputs } from '@/lib/calculations';
import { getProgramWeek } from '@/lib/program-guide';
import { emptyJournal, readBackup, type CheckIn, type Journal } from '@/lib/plan-storage';
import { chosenDays, longDate, sessionDates, sessionsOf, shortDate, weekdayName, weekLabels, type Day } from '@/lib/today';
import type { JournalStore } from '@/lib/use-journal';
import './coach.css';
import {PhotoBanner,TrainingVolume} from '@/components/FitnessGraphics';
import WorkoutLog from './WorkoutLog';
import LiftHistory from './LiftHistory';

const defaultReview: CheckIn = {energy:'okay',sleep:'',note:''};
const evidence = [
  ['ACSM 2026 resistance training position stand','https://doi.org/10.1249/MSS.0000000000003897'],
  ['ACSM 2009 progression models: raise the load by 2-10%','https://pubmed.ncbi.nlm.nih.gov/19204579/'],
  ['Iversen et al. 2021: what to keep when time is short','https://pubmed.ncbi.nlm.nih.gov/34125411/'],
  ['National Institute on Aging: not the same muscles two days in a row','https://www.nia.nih.gov/health/exercise-and-physical-activity/three-types-exercise-can-improve-your-health-and-physical'],
  ['CSCCa and NSCA 2019: returning after two weeks or more without training','https://doi.org/10.1519/SSC.0000000000000477'],
  ['CDC adult activity guidelines','https://www.cdc.gov/physical-activity-basics/guidelines/adults.html'],
  ['Morton et al. protein meta-analysis','https://pubmed.ncbi.nlm.nih.gov/28698222/'],
  ['Mifflin-St Jeor energy equation','https://pubmed.ncbi.nlm.nih.gov/2305711/'],
];

type Props={plan:PlanResults;inputs:UserInputs;store:JournalStore;view?:'training'|'recovery'|'progress';hiddenAll?:boolean;week:number;setWeek:(w:number)=>void;now:Day;sessionId:string;setSessionId:(id:string)=>void;onFinish:()=>void;onRestore:(p:UserInputs,j:Journal)=>void};
export default function PlanWorkspace({plan,inputs,store,view='training',hiddenAll,week,setWeek,now,sessionId,setSessionId,onFinish,onRestore}:Props){
  const {journal,change,remember,setRemember,failed}=store;
  const [ask,setAsk]=useState<'reset'|'forget'|null>(null), [undo,setUndo]=useState<Journal|null>(null);
  const [incoming,setIncoming]=useState<ReturnType<typeof readBackup>|null>(null), [fileError,setFileError]=useState<string|null>(null);
  const picker=useRef<HTMLDetailsElement>(null), file=useRef<HTMLInputElement>(null);
  const all=useMemo(()=>sessionsOf(plan),[plan]), dates=useMemo(()=>sessionDates(plan,journal,now),[plan,journal,now]);
  const schedule=getProgramWeek(plan,inputs,week), session=all.find(s=>s.id===sessionId)??all[0], started=!!chosenDays(plan,journal);
  const labels=useMemo(()=>started?weekLabels(plan,journal,week,now):null,[started,plan,journal,week,now]);
  const inOrder=!labels?schedule.days:[...schedule.days].sort((a,b)=>(labels.get(a.day)??'9').localeCompare(labels.get(b.day)??'9'));
  const dayName=(name:string)=>{const d=labels?.get(name);return d?weekdayName(d)+' '+shortDate(d):labels?'Any free day':name;};
  const completedCount=all.filter(s=>journal.completed[s.id]).length, total=all.length, weekDone=(w:number)=>all.filter(s=>s.week===w&&journal.completed[s.id]).length;
  const rounds=journal.past??[], review=journal.reviews[String(week)]??defaultReview;
  const changeReview=(patch:Partial<CheckIn>)=>change(prev=>({...prev,reviews:{...prev.reviews,[String(week)]:{...(prev.reviews[String(week)]??defaultReview),...patch}}}));
  useEffect(()=>{ if(!undo)return; const id=window.setTimeout(()=>setUndo(null),60_000); return ()=>window.clearTimeout(id); },[undo]);
  const exportJournal=()=>{
    const payload=JSON.stringify({schema:2,saved:now,profile:inputs,journal},null,2);
    const url=URL.createObjectURL(new Blob([payload],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='gearuptofit-fitness-journal-'+now+'.json';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const readFile=async(f:File|undefined)=>{ setFileError(null);setIncoming(null); if(!f)return; try{setIncoming(readBackup(await f.text()));}catch(e){setFileError(e instanceof Error?e.message:'This file cannot be read.');} if(file.current)file.current.value=''; };
  const count=(j:Journal)=>Object.values(j.completed).filter(Boolean).length+(j.past??[]).reduce((n,r)=>n+r.sessions,0);
  const days=(n:number)=>n===1?'1 workout':n+' workouts';
  const weekButtons=(label:string,onPick:(w:number)=>void)=><div className="coach-weeks" role="group" aria-label={label}>{Array.from({length:8},(_,i)=><button type="button" key={i} aria-pressed={week===i+1} aria-label={'Week '+(i+1)} onClick={()=>onPick(i+1)}><small>W</small>{i+1}</button>)}</div>;
  return <section className="coach" aria-label="Your fitness workspace">
    {!remember&&<div className="coach-instruction" style={{alignItems:'center',flexWrap:'wrap'}}><p style={{flex:'1 1 220px',margin:0}}>Your plan and your log are kept until you close this tab.</p><button type="button" className="coach-outline" onClick={()=>setRemember(true)}>Keep them on this device</button></div>}
    {failed&&<p role="alert" className="coach-advice">This browser could not save the last change. Its storage is full or blocked. Save a copy of your log under Progress before you leave.</p>}
    <div className="coach-section" hidden={view!=='training'}>
      <details className="td-pick" ref={picker}><summary>Another week or session <ChevronDown size={16}/></summary>
        {weekButtons('Select program week',w=>{setWeek(w);setSessionId(all.find(s=>s.week===w)!.id);})}
        <p className="coach-muted">{plan.trainingPlan[Math.floor((week-1)/2)].phase}: {plan.trainingPlan[Math.floor((week-1)/2)].volumeChange}</p>
        <div className="td-sessions">{all.filter(s=>s.week===week).map(s=>{const d=dates.get(s.id);return <button type="button" key={s.id} aria-pressed={session.id===s.id} onClick={()=>{setSessionId(s.id);if(picker.current)picker.current.open=false;}}><span>{s.day.focus}</span><small>{d?.done?<><Check size={13}/> {d.on?weekdayName(d.on)+' '+shortDate(d.on):'Done'}</>:journal.skipped?.[s.id]?'Skipped':d?.on?weekdayName(d.on)+' '+shortDate(d.on):s.day.day}</small></button>;})}</div>
      </details>
      <WorkoutLog key={session.id} plan={plan} store={store} session={session} now={now} visible={view==='training'&&!hiddenAll} onFinish={onFinish}/>
    </div>
    <div className="coach-section" hidden={view!=='recovery'}><PhotoBanner kind="recovery" title="Recovery builds consistency." subtitle="Log activity, check your energy and give yourself time to adapt."/>
      <div className="coach-heading"><div><p className="coach-kicker">RECOVERY & CARDIO</p><h3>Make the rest of the week count.</h3></div><HeartPulse aria-hidden="true"/></div>
      {weekButtons('Select recovery week',setWeek)}
      <p className="coach-muted">Week {week} · {schedule.cardioMinutes} planned aerobic minutes. Log actual minutes; walking counts.</p>
      <div className="coach-two">{inOrder.map(d=><article key={d.day}><h4>{dayName(d.day)}</h4><p>{d.strength?d.strength.focus+'. ':''}{d.cardioMinutes?d.cardioMinutes+' min planned · '+d.cardio:d.recovery}</p><label className="coach-notes">Actual aerobic minutes<input type="number" inputMode="numeric" min="0" max="300" value={journal.cardio?.[week+':'+d.day]??''} onFocus={e=>e.target.select()} onChange={e=>{const id=week+':'+d.day,raw=e.target.value;change(prev=>{const cardio={...prev.cardio};if(raw==='')delete cardio[id];else cardio[id]=Math.round(Math.max(0,Math.min(300,Number(raw)||0)));return {...prev,cardio};});}}/></label></article>)}</div>
      <h4 className="coach-check-title">Week {week} habits</h4><div className="coach-two">{schedule.habit.map((h,i)=><label key={h} className="studio-secondary" style={{justifyContent:'flex-start'}}><input style={{width:20,minHeight:20,flexShrink:0,accentColor:'#c5ef81'}} type="checkbox" checked={!!journal.habits?.[week+':'+i]} onChange={e=>change(prev=>({...prev,habits:{...prev.habits,[week+':'+i]:e.target.checked}}))}/>{h}</label>)}</div>
      <h4 className="coach-check-title">Week {week} check-in</h4>
      <div className="coach-logfields"><label>Energy<select value={review.energy} onChange={e=>changeReview({energy:e.target.value as CheckIn['energy']})}><option value="good">Good</option><option value="okay">Manageable</option><option value="low">Low / unusually tired</option></select></label><label>Average sleep (hours)<input type="number" inputMode="decimal" min="0" max="24" step=".5" value={review.sleep} onChange={e=>changeReview({sleep:e.target.value})}/></label></div>
      <label className="coach-notes">What went well? What needs changing?<textarea maxLength={500} value={review.note} placeholder="Optional private note" onChange={e=>changeReview({note:e.target.value})}/></label>
      <p className="coach-advice" aria-live="polite">{review.energy==='low'||(review.sleep!==''&&Number(review.sleep)<6)?'Recovery first: the next week starts with half the sets. If fatigue persists, seek professional advice before changing calorie intake.':weekDone(week)<schedule.strengthCount?'Focus on the next manageable session. Do not try to cram missed sessions into one day.':'You completed the scheduled sessions. Review technique, recovery and consistency before adding load.'}</p>
    </div>
    <div className="coach-section coach-privacy" hidden={view!=='progress'}>
      <LiftHistory plan={plan} journal={journal}/>
      <TrainingVolume plan={plan} inputs={inputs} journal={journal} week={week} onWeek={setWeek}/>
      <div className="coach-heading"><div><p className="coach-kicker">PROGRAM PROGRESS</p><h3>Your training journal</h3></div><Activity/></div><div className="coach-metrics" style={{display:'grid'}}><div><span>Strength sessions</span><strong>{completedCount}/{total}</strong></div><div><span>Cardio logged</span><strong>{Object.values(journal.cardio??{}).reduce((s,n)=>s+Number(n),0)} min</strong></div><div><span>Habits checked</span><strong>{Object.values(journal.habits??{}).filter(Boolean).length}</strong></div></div><div className="coach-two">{Array.from({length:8},(_,i)=>{const w=getProgramWeek(plan,inputs,i+1);return <article key={i}><h4>Week {i+1} · {w.phase}</h4><p>{weekDone(i+1)} / {w.strengthCount} strength sessions</p><p>{w.days.reduce((s,d)=>s+(journal.cardio?.[(i+1)+':'+d.day]??0),0)} aerobic minutes logged</p><p>Energy: {journal.reviews[String(i+1)]?.energy??'Not recorded'}</p></article>;})}</div>
      {rounds.length>0&&<><h4 className="coach-check-title">Earlier rounds</h4><div className="coach-two">{rounds.map((r,i)=><article key={i}><h4>Round {i+1}</h4><p>{r.from?longDate(r.from)+' '+r.from.slice(0,4)+' to ':'Until '}{longDate(r.to)+' '+r.to.slice(0,4)}</p><p>{r.sessions} of {r.planned} sessions · {Object.values(r.cardio).reduce((s,n)=>s+Number(n),0)} aerobic minutes</p>{Object.entries(r.reviews).filter(([,c])=>c.note).map(([w,c])=><p key={w}>Week {w}: {c.note}</p>)}</article>)}</div></>}
      <div className="coach-heading"><div><p className="coach-kicker">YOUR DATA</p><h3>Keep your progress yours.</h3></div><ShieldCheck aria-hidden="true"/></div>
      <p>{remember?'Your plan and your log are kept on this device, in this browser. ':'Your plan and your log are kept until you close this tab. '}No account and no cloud: a lost phone or a cleared browser takes the log with it, so save a copy now and then. The copy holds your profile and your private notes; share it only with people you trust.</p>
      <div className="coach-actions"><button type="button" className="coach-outline" onClick={exportJournal}><Download size={15}/> Save a copy</button><button type="button" className="coach-outline" onClick={()=>file.current?.click()}><Upload size={15}/> Bring back a copy</button><button type="button" className="coach-outline" onClick={()=>remember?setAsk('forget'):setRemember(true)}>{remember?'Forget saved plan on this device':'Remember plan on this device'}</button><button type="button" className="coach-outline" onClick={()=>setAsk('reset')}>Delete the log</button>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Copy of a fitness plan" onChange={e=>void readFile(e.target.files?.[0])}/></div>
      {fileError&&<p role="alert">{fileError}</p>}
      {incoming&&<div role="alert" className="coach-reset"><p>The copy holds {days(count(incoming.journal))}. It takes the place of the plan and the {days(count(journal))} that are here now.</p><button type="button" className="coach-outline" onClick={()=>{onRestore(incoming.profile,incoming.journal);setIncoming(null);}}>Use the copy</button><button type="button" className="coach-outline" onClick={()=>setIncoming(null)}>Cancel</button></div>}
      {ask==='forget'&&<div role="alert" className="coach-reset"><p>The plan and {days(count(journal))} stay until you close this tab and are then gone. Save a copy first if you may want them back.</p><button type="button" className="coach-outline" onClick={()=>{setRemember(false);setAsk(null);}}>Forget them</button><button type="button" className="coach-outline" onClick={()=>setAsk(null)}>Cancel</button></div>}
      {ask==='reset'&&<div role="alert" className="coach-reset"><p>Delete {days(count(journal))}{rounds.length?', all earlier rounds':''}, check-ins and weigh-ins?</p><button type="button" className="coach-outline" onClick={()=>{setUndo(journal);change(()=>emptyJournal());setAsk(null);}}>Delete the log</button><button type="button" className="coach-outline" onClick={()=>setAsk(null)}>Cancel</button></div>}
      {undo&&<div role="status" className="coach-reset"><p>The log is deleted.</p><button type="button" className="coach-outline" onClick={()=>{change(()=>undo);setUndo(null);}}>Undo</button></div>}
      <details><summary>Evidence and limitations <ChevronDown size={15}/></summary><p>This is a general healthy-adult program, not a medical prescription. Energy estimates, volume and session timing are planning heuristics. No clinical or professional review is claimed. It is not for anyone under 18, pregnant or breastfeeding, or who has or has had an eating disorder. If you are recovering from injury or have new symptoms, get individual advice first.</p>
        <p>How the app chooses the next weight: first more repetitions inside the range; when every set has reached the top on two sessions, the smallest heavier weight you own. With light dumbbells that step is often larger than the 2-10% in the source, so the repetitions start again at the bottom of the range. Two sessions, half the sets after a break or a tiring week, and one step down after two hard sessions are cautious choices of this app, in the direction the sources below point.</p>{evidence.map(([label,url])=><p key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label} ↗</a></p>)}</details>
    </div>
  </section>;
}
