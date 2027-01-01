import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Bell, BellOff, Check, ChevronDown, Minus, Plus, Repeat2 } from 'lucide-react';
import type { PlanResults } from '@/lib/calculations';
import type { Journal, SetEntry, SetLog, Unit } from '@/lib/plan-storage';
import { logOf, nameIn, noLoad, num, range, saySets, sayTarget, STEPS, stepOf, targetFor, withLog } from '@/lib/progression';
import { cueFor, trainingMinutes } from '@/lib/training-engine';
import { exercisesFor, longDate, sayDay, weekdayName, type Day, type PlannedExercise, type Session } from '@/lib/today';
import { unitOf, type JournalStore } from '@/lib/use-journal';
import { MovementBadge } from '@/components/FitnessGraphics';
import LoadedBar from './LoadedBar';
import './today.css';

const blank: SetEntry={count:0,reps:'',load:''};
const clock=(s:number)=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');

/** Rest between sets. The end is told by a short tone and, where the phone can do it, a buzz. */
function useRest(){
  const [end,setEnd]=useState<number|null>(null),[left,setLeft]=useState(0),[over,setOver]=useState(false);
  const [sound,setSoundState]=useState(()=>{try{return localStorage.getItem('fitness-rest-sound')!=='off';}catch{return true;}});
  const audio=useRef<AudioContext|null>(null), loud=useRef(sound); loud.current=sound;
  useEffect(()=>{
    if(end===null)return;
    const tick=()=>{
      const n=Math.max(0,Math.ceil((end-Date.now())/1000));setLeft(n);
      if(n>0)return;
      setEnd(null);setOver(true);
      if(!loud.current)return;
      try{navigator.vibrate?.([160,90,160]);}catch{/* not on this device */}
      const a=audio.current;if(!a)return;
      try{[0,.22].forEach(at=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=880;g.gain.setValueAtTime(.0001,a.currentTime+at);g.gain.exponentialRampToValueAtTime(.25,a.currentTime+at+.02);g.gain.exponentialRampToValueAtTime(.0001,a.currentTime+at+.18);o.connect(g).connect(a.destination);o.start(a.currentTime+at);o.stop(a.currentTime+at+.2);});}catch{/* silent */}
    };
    tick();const id=window.setInterval(tick,250);return()=>window.clearInterval(id);
  },[end]);
  const start=useCallback((n:number)=>{
    setOver(false);setLeft(n);setEnd(Date.now()+n*1000);
    try{ // a browser only lets a page make a sound after a tap, and this is called by one
      const Audio=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(Audio){audio.current??=new Audio();void audio.current.resume?.();}
    }catch{/* silent */}
  },[]);
  const stop=useCallback(()=>{setEnd(null);setLeft(0);setOver(false);},[]);
  const more=useCallback(()=>{setEnd(e=>e===null?null:e+30_000);},[]);
  const setSound=(on:boolean)=>{setSoundState(on);try{localStorage.setItem('fitness-rest-sound',on?'on':'off');}catch{/* storage is optional */}};
  useEffect(()=>()=>{void audio.current?.close?.().catch(()=>{});},[]);
  return {left,active:end!==null,over,start,stop,more,sound,setSound};
}
/** Keeps the screen on while a workout is running. */
function useAwake(on:boolean){
  useEffect(()=>{
    if(!on||!('wakeLock' in navigator))return;
    let lock:WakeLockSentinel|null=null,gone=false;
    const ask=()=>{if(document.visibilityState==='visible')navigator.wakeLock.request('screen').then(l=>{if(gone)void l.release();else lock=l;}).catch(()=>{});};
    ask();document.addEventListener('visibilitychange',ask);
    return()=>{gone=true;document.removeEventListener('visibilitychange',ask);void lock?.release().catch(()=>{});};
  },[on]);
}

type Props={plan:PlanResults;store:JournalStore;session:Session;now:Day;visible:boolean;onFinish:()=>void};
export default function WorkoutLog({plan,store,session,now,visible,onFinish}:Props){
  const {journal,change}=store, unit=unitOf(journal), mode=journal.mode?.[session.id];
  const work=useMemo(()=>exercisesFor(session.day,mode),[session,mode]);
  const entryOf=(i:number)=>journal.sets[session.id+':'+i]??blank;
  const doneIn=(e:PlannedExercise)=>logOf(entryOf(e.index),e.sets,unit).filter(Boolean).length;
  const total=work.reduce((n,e)=>n+e.sets,0), done=work.reduce((n,e)=>n+Math.min(e.sets,doneIn(e)),0), finished=!!journal.completed[session.id];
  const firstOpen=()=>(work.find(e=>doneIn(e)<e.sets)??work[0]).index;
  const [at,setAt]=useState<number|null>(firstOpen);
  const heads=useRef<Record<number,HTMLButtonElement|null>>({}), rest=useRest(), [heard,setHeard]=useState('');
  useAwake(visible&&done>0&&!finished);
  const go=(index:number|null)=>{setAt(index);if(index!==null)setTimeout(()=>{const h=heads.current[index];h?.focus({preventScroll:true});h?.scrollIntoView?.({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});},30);};
  const after=(index:number)=>{const i=work.findIndex(e=>e.index===index);return [...work.slice(i+1),...work.slice(0,i)].find(e=>doneIn(e)<e.sets)??null;};
  const upNext=(()=>{const here=work.find(e=>e.index===at);if(here&&doneIn(here)<here.sets)return nameIn(journal,session,here.index,here.name)+', set '+(doneIn(here)+1);const n=here?after(here.index):null;return n?nameIn(journal,session,n.index,n.name)+', set '+(doneIn(n)+1):'finish the workout';})();
  const finish=()=>{rest.stop();change(j=>({...j,completed:{...j.completed,[session.id]:true},doneOn:{...j.doneOn,[session.id]:j.doneOn?.[session.id]??now},skipped:j.skipped?.[session.id]?{...j.skipped,[session.id]:false}:j.skipped}));onFinish();};
  return <div className="wl" data-resting={rest.active||rest.over||undefined}>
    <header className="wl-head"><div><p className="coach-kicker">WEEK {session.week} · SESSION {session.slot+1} OF {session.of}</p><h2>{session.day.focus}</h2><p className="coach-muted">{work.length} movements, about {trainingMinutes(work)} minutes{mode==='short'?', the short version':mode==='easy'?', the easy version':''}</p></div><p className="wl-count"><strong>{done}</strong> of {total}<small>sets</small></p></header>
    <LoadedBar exercises={work} done={i=>Math.min(work.find(e=>e.index===i)!.sets,doneIn(work.find(e=>e.index===i)!))} label={done+' of '+total+' sets done'}/>
    {done===0&&<p className="wl-warm"><strong>Warm up for 5 to 7 minutes.</strong> Easy movement, then a few light repetitions of the first two movements. Stop for sharp pain, dizziness or unusual breathlessness.</p>}
    <ol className="wl-list">{work.map((e,i)=><Exercise key={session.id+':'+e.index} n={i+1} ex={e} open={at===e.index} head={el=>{heads.current[e.index]=el;}} toggle={()=>setAt(at===e.index?null:e.index)}
      plan={plan} store={store} session={session} unit={unit} next={after(e.index)} go={go}
      logged={(text,isLast)=>{setHeard(text);if(isLast&&!after(e.index))rest.stop();else rest.start(Number.parseInt(e.rest??'90',10));}} startRest={()=>rest.start(Number.parseInt(e.rest??'90',10))}/>)}</ol>
    <p className="sr-only" role="status">{heard}</p>
    {finished?<div className="wl-end"><p><Check size={18} aria-hidden="true"/> Finished {journal.doneOn?.[session.id]?sayDay(journal.doneOn[session.id],now):''}.</p>
        <label>Day of this workout<input type="date" max={now} value={journal.doneOn?.[session.id]??''} onChange={ev=>{const v=ev.target.value;if(v&&v<=now)change(j=>({...j,doneOn:{...j.doneOn,[session.id]:v}}));}}/></label>
        <button type="button" className="td-quiet" onClick={()=>change(j=>{const doneOn={...j.doneOn};delete doneOn[session.id];return {...j,completed:{...j.completed,[session.id]:false},doneOn};})}>Not finished yet</button></div>
      :<div className="wl-end">{done===total&&<p>Cool down with a few minutes of easy movement.</p>}<button type="button" className={done===total?'td-go':'td-quiet'} disabled={done===0} onClick={finish}>{done===total?'Finish the workout':done===0?'Log a set to begin':'Finish with '+done+' of '+total+' sets'} {done>0&&<ArrowRight size={18}/>}</button></div>}
    <WeightSettings journal={journal} change={change} unit={unit} sound={rest.sound} setSound={rest.setSound}/>
    {visible&&(rest.active||rest.over)&&<div className="wl-rest" role="region" aria-label="Rest timer"><div><strong role="timer" aria-live="off">{rest.over?'Go':clock(rest.left)}</strong><span role={rest.over?'status':undefined}>{rest.over?'Rest is over: ':'then '}{upNext}</span></div>{rest.active&&<button type="button" onClick={rest.more}>+30 s</button>}<button type="button" onClick={rest.stop}>{rest.over?'Close':'Skip'}</button></div>}
  </div>;
}

type ExProps={n:number;ex:PlannedExercise;open:boolean;head:(el:HTMLButtonElement|null)=>void;toggle:()=>void;plan:PlanResults;store:JournalStore;session:Session;unit:Unit;next:PlannedExercise|null;go:(i:number|null)=>void;logged:(text:string,isLast:boolean)=>void;startRest:()=>void};
function Exercise({n,ex,open,head,toggle,plan,store,session,unit,next,go,logged,startRest}:ExProps){
  const {journal,change}=store, key=session.id+':'+ex.index, entry=journal.sets[key]??blank, name=nameIn(journal,session,ex.index,ex.name);
  const log=logOf(entry,ex.sets,unit), done=log.filter(Boolean).length, r=range(ex.reps), id='wl-'+ex.index;
  const t=targetFor(plan,journal,session,ex.index,unit), complete=done>=ex.sets;
  const [weighted,setWeighted]=useState(false), withLoad=!noLoad(name)||weighted||t.load!==null||log.some(s=>s?.load!=null);
  const firstFree=log.findIndex(s=>!s), [editing,setEditing]=useState<number|null>(null), active=editing??(firstFree===-1?null:firstFree);
  const body=useRef<HTMLDivElement>(null);
  // The button that was pressed is gone after a set. The next one takes over, so a keyboard can go on with Enter.
  const follow=()=>setTimeout(()=>{const next=body.current?.querySelector<HTMLElement>('.wl-now .td-go, .wl-left button');next?.focus({preventScroll:true});next?.scrollIntoView?.({block:'nearest'});},30);
  const save=(set:number,value:SetLog|null)=>change(j=>{
    const old=j.sets[key]??blank, rows=logOf(old,ex.sets,unit);rows[set]=value;
    while(rows.length>ex.sets&&!rows[rows.length-1])rows.pop();
    const nextEntry=withLog(old,rows,unit), performed=nameIn(j,session,ex.index,ex.name);
    return {...j,unit:j.unit??unit,sets:{...j.sets,[key]:{...nextEntry,...(performed!==ex.name?{name:performed}:{})}}};
  });
  const patch=(p:Partial<SetEntry>)=>change(j=>({...j,sets:{...j.sets,[key]:{...(j.sets[key]??blank),...p}}}));
  const swapTo=journal.swaps?.[ex.name]?ex.name:ex.alternative;
  const swap=()=>change(j=>{const swaps={...j.swaps};if(swaps[ex.name])delete swaps[ex.name];else if(ex.alternative)swaps[ex.name]=ex.alternative;return {...j,swaps};});
  const cue=name===ex.name?ex.notes:cueFor(name), last=t.last;
  const logged_=log.filter((s):s is SetLog=>!!s);
  const summary=done?saySets({sets:logged_,unit}):open?'':ex.sets+' × '+(t.change==='first'?ex.reps:sayTarget(t,unit,ex.reps));
  return <li className="wl-ex" data-open={open||undefined} data-done={complete||undefined}>
    <h3><button type="button" ref={head} aria-expanded={open} aria-controls={id} onClick={toggle}><span className="wl-n" aria-hidden="true">{complete?<Check size={17} strokeWidth={3}/>:n}</span><span>{name}{(summary||complete)&&<small>{complete&&<span className="sr-only">Done. </span>}{summary}</small>}</span><ChevronDown size={18} aria-hidden="true"/></button></h3>
    {open&&<div className="wl-body" id={id} ref={body}>
      {(!complete||editing!==null)&&<div className="wl-aim"><MovementBadge name={name}/><div><p className="wl-target">{t.change==='first'?ex.sets+' × '+ex.reps:ex.sets+' × '+sayTarget(t,unit,ex.reps)}</p><p>{t.why}</p>
        {last&&<p className="wl-last">{last.date?weekdayName(last.date)+' '+longDate(last.date):'Last time'}: {saySets(last)}</p>}</div></div>}
      <ol className="wl-sets">{log.map((s,i)=>i===active?<li key={i} className="wl-now"><SetForm key={key+':'+i+':'+(s?'e':'n')} set={i} of={log.length} unit={unit} step={stepOf(journal,unit)} weighted={withLoad} side={r.side}
          start={s??{reps:t.change==='first'?log[i-1]?.reps??t.reps:t.reps,load:[...log.slice(0,i)].reverse().find(x=>x?.load!=null)?.load??t.load}} isEdit={!!s}
          save={v=>{const text='Set '+(i+1)+' logged: '+(v.load!=null?num(v.load)+' '+unit+', ':'')+v.reps+' repetitions.';save(i,v);setEditing(null);follow();if(!s)logged(text,done+1>=ex.sets);}} remove={s?()=>{save(i,null);setEditing(null);follow();}:undefined} cancel={s?()=>{setEditing(null);follow();}:undefined}/></li>
        :<li key={i}>{s?<button type="button" className="wl-row" data-done onClick={()=>setEditing(i)} aria-label={'Set '+(i+1)+': '+(s.load!=null?num(s.load)+' '+unit+', ':'')+(s.reps??'no')+' repetitions. Change'}><span>Set {i+1}</span><b>{s.load!=null?num(s.load)+' '+unit+' × ':''}{s.reps??'done'}</b><Check size={16} strokeWidth={3}/></button>:<p className="wl-row"><span>Set {i+1}</span></p>}</li>)}</ol>
      {complete&&editing===null&&<div className="wl-left"><p id={id+'-left'}>How many more could you have done in the last set?</p><div role="group" aria-labelledby={id+'-left'}>{([['few','0 or 1'],['some','2 or 3'],['many','4 or more']] as const).map(([v,label])=><button type="button" key={v} aria-pressed={entry.left===v} onClick={()=>{patch({left:v});if(next&&entry.left!==v)go(next.index);}}>{label}</button>)}</div>
        <div className="td-actions">{next&&<button type="button" className="td-log" onClick={()=>go(next.index)}>Next: {nameIn(journal,session,next.index,next.name)}</button>}{log.length<ex.sets+3&&<button type="button" className="td-quiet" onClick={()=>{change(j=>{const old=j.sets[key]??blank,rows=[...logOf(old,ex.sets,unit),null];return {...j,sets:{...j.sets,[key]:withLog(old,rows,unit)}};});}}>One more set</button>}</div></div>}
      <details className="wl-more"><summary>Technique, swap and note <ChevronDown size={15}/></summary>
        {cue&&<p>{cue}</p>}<p>Effort {ex.rpe}: stop {ex.rpe==='5-6'?'with 4 or 5':ex.rpe==='6-7'?'with 3 or 4':'with 2 or 3'} repetitions left. Rest {ex.rest}.</p>
        <div className="td-actions">{swapTo&&done===0&&<button type="button" className="td-quiet" onClick={swap}><Repeat2 size={16}/> Use {swapTo} instead</button>}{!withLoad&&<button type="button" className="td-quiet" onClick={()=>setWeighted(true)}>Add a weight</button>}<button type="button" className="td-quiet" onClick={startRest}>Start the rest</button></div>
        <label className="wl-note">Your note for {name}<input maxLength={60} placeholder="Seat 4, blue band" value={journal.notes?.[name]??''} onChange={e=>{const v=e.target.value;change(j=>{const notes={...j.notes};if(v)notes[name]=v;else delete notes[name];return {...j,notes};});}}/></label>
      </details>
      {journal.notes?.[name]&&<p className="wl-last">Note: {journal.notes[name]}</p>}
    </div>}
  </li>;
}

type FormProps={set:number;of:number;unit:Unit;step:number;weighted:boolean;side:boolean;start:SetLog;isEdit:boolean;save:(v:SetLog)=>void;remove?:()=>void;cancel?:()=>void};
function SetForm({set,of,unit,step,weighted,side,start,isEdit,save,remove,cancel}:FormProps){
  const [load,setLoad]=useState(start.load===null?'':num(start.load)), [reps,setReps]=useState(start.reps===null?'':String(start.reps)), [wrong,setWrong]=useState<string|null>(null);
  const loadN=load.trim()===''?null:Number(load.trim().replace(',','.')), repsN=reps.trim()===''?NaN:Number(reps.trim());
  const badLoad=loadN!==null&&!(loadN>=0&&loadN<=1000), badReps=!(Number.isInteger(repsN)&&repsN>=1&&repsN<=200);
  const move=(by:number)=>{setWrong(null);const n=(loadN===null||badLoad?0:loadN)+by*step;setLoad(n<=0?'':num(n));};
  const submit=()=>{ if(badLoad){setWrong('Write the weight as a number, like 12.5, or leave it empty.');return;} if(badReps){setWrong('Write how many repetitions you did, as a whole number.');return;} save({reps:repsN,load:weighted&&loadN?Math.round(loadN*100)/100:null}); };
  const label='Set '+(set+1);
  return <form onSubmit={e=>{e.preventDefault();submit();}} noValidate>
    <p className="wl-label">{label} of {of}</p>
    <div className="wl-fields">
      {weighted&&<div className="wl-field"><button type="button" aria-label={label+': '+num(step)+' '+unit+' less'} onClick={()=>move(-1)}><Minus size={18}/></button><label><input inputMode="decimal" autoComplete="off" value={load} aria-invalid={!!wrong&&badLoad} aria-label={label+', weight in '+unit} placeholder="–" onFocus={e=>e.target.select()} onChange={e=>{setLoad(e.target.value);setWrong(null);}}/><span>{unit}</span></label><button type="button" aria-label={label+': '+num(step)+' '+unit+' more'} onClick={()=>move(1)}><Plus size={18}/></button></div>}
      <div className="wl-field"><button type="button" aria-label={label+': one repetition less'} onClick={()=>{setWrong(null);setReps(String(Math.max(1,(badReps?1:repsN)-1)));}}><Minus size={18}/></button><label><input inputMode="numeric" autoComplete="off" value={reps} aria-invalid={!!wrong&&badReps} aria-label={label+', repetitions'+(side?' each side':'')} onFocus={e=>e.target.select()} onChange={e=>{setReps(e.target.value);setWrong(null);}}/><span>{side?'each side':'reps'}</span></label><button type="button" aria-label={label+': one repetition more'} onClick={()=>{setWrong(null);setReps(String(Math.min(200,(badReps?0:repsN)+1)));}}><Plus size={18}/></button></div>
    </div>
    {wrong&&<p role="alert" className="wl-wrong">{wrong}</p>}
    <div className="wl-do"><button type="submit" className="td-go"><Check size={19} strokeWidth={3}/> {isEdit?'Save set '+(set+1):'Set '+(set+1)+' done'}</button>{remove&&<button type="button" className="td-quiet" onClick={remove}>Remove</button>}{cancel&&<button type="button" className="td-quiet" onClick={cancel}>Cancel</button>}</div>
  </form>;
}

function WeightSettings({journal,change,unit,sound,setSound}:{journal:Journal;change:JournalStore['change'];unit:Unit;sound:boolean;setSound:(on:boolean)=>void}){
  // Only what is shown changes. Every set keeps the unit it was logged in, so going back and forth costs nothing.
  const setUnit=(u:Unit)=>{ if(u!==unit)change(j=>({...j,unit:u})); };
  return <div className="wl-set"><div role="group" aria-label="Weights in">{(['kg','lb'] as const).map(u=><button type="button" key={u} aria-pressed={unit===u} onClick={()=>setUnit(u)}>{u}</button>)}</div>
    <label>Smallest step of your weights<select value={stepOf(journal,unit)} onChange={e=>{const v=Number(e.target.value);change(j=>({...j,step:{...j.step,[unit]:v}}));}}>{STEPS[unit].map(s=><option key={s} value={s}>{s} {unit}</option>)}</select></label>
    <button type="button" className="td-quiet" aria-pressed={sound} onClick={()=>setSound(!sound)}>{sound?<Bell size={16}/>:<BellOff size={16}/>} Tone after the rest: {sound?'on':'off'}</button></div>;
}
