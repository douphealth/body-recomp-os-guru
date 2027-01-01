import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarPlus, Check, Footprints, Minus, Plus, Undo2 } from 'lucide-react';
import type { PlanResults, UserInputs } from '@/lib/calculations';
import type { CheckIn, Journal, SessionMode } from '@/lib/plan-storage';
import { getProgramWeek } from '@/lib/program-guide';
import { trainingMinutes, weekdays } from '@/lib/training-engine';
import { nameIn, num, sayTarget, setsOf, targetFor, type Target } from '@/lib/progression';
import { calendarFile, nextRound } from '@/lib/rounds';
import { addDays, canShorten, chosenDays, exercisesFor, longDate, planDayFor, planDays, sayDay, sessionDates, sessionsOf, shortDate, trainingDate, weekdayName, weekdayOf, weekStrip, whatToday, type Day, type Session } from '@/lib/today';
import { unitOf, type JournalStore } from '@/lib/use-journal';
import LoadedBar from './LoadedBar';
import './today.css';

type Props={plan:PlanResults;inputs:UserInputs;store:JournalStore;now:Day;open:(sessionId:string)=>void};
const list=(names:string[])=>names.length<2?names.join(''):names.slice(0,-1).join(', ')+' and '+names[names.length-1];
/** A name in the middle of a sentence; Romanian and Bulgarian stay as they are. */
const inText=(name:string)=>/^(Romanian|Bulgarian|Nordic|[A-Z]{2})/.test(name)?name:name.charAt(0).toLowerCase()+name.slice(1);
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const MARK:Record<Target['change'],string>={first:'first time',up:'heavier',more:'+1 rep',same:'same again',down:'lighter',light:'light'};

export default function TodayPanel(props:Props){
  const {plan,inputs,store,now,open}=props, {journal,change}=store;
  const t=useMemo(()=>whatToday(plan,journal,now),[plan,journal,now]);
  const [picking,setPicking]=useState(false);
  const title=useRef<HTMLHeadingElement>(null), kind=useRef(t.kind);
  // When the answer for today changes under the finger (started, finished, skipped), a screen reader and a phone land on the new answer.
  useEffect(()=>{ if(kind.current!==t.kind){ kind.current=t.kind; title.current?.focus({preventScroll:true}); title.current?.scrollIntoView?.({block:'center'}); } },[t.kind]);
  const now_=t.kind==='done'?t.today:t.session, where=now_?'Week '+now_.week+' of 8 · session '+(now_.slot+1)+' of '+now_.of:'Eight weeks';
  const date=weekdayName(now)+' '+longDate(now);
  if(t.kind==='setup'||picking)return <DayPicker {...props} heading={title} first={t.kind==='setup'} close={()=>setPicking(false)}/>;
  if(t.kind==='finished')return <Finished {...props} heading={title} date={date} done={t.done} total={t.total}/>;
  const skip=(s:Session)=>change(j=>({...j,skipped:{...j.skipped,[s.id]:true}}));
  return <section className="td-card" aria-labelledby="td-title">
    <p className="td-date">{date}<span>{where}</span></p>
    {t.kind==='train'&&<Train {...props} heading={title} session={t.session} missed={t.missed} because={t.because} suggest={t.suggest} away={t.away}/>}
    {t.kind==='rest'&&<>
      <h2 id="td-title" ref={title} tabIndex={-1}>Rest day.</h2>
      <p className="td-lead">{t.session.day.focus} is next, {sayDay(t.on,now)}{sayDay(t.on,now).length<10&&t.on!==addDays(now,1)?' '+longDate(t.on):''}.</p>
      {t.missed?<p className="td-why">{weekdayName(t.missed)}’s session was not logged. Nothing to make up: it simply moves on, one session at a time.</p>
        :t.last&&!t.early&&t.last.on===addDays(now,-1)?<p className="td-why">Yesterday worked the same muscles. A day in between lets them recover.</p>:null}
      <Aerobic {...props} session={t.session}/>
      {t.early&&<div className="td-actions"><button type="button" className="td-quiet" onClick={()=>open(t.session.id)}>Train today instead <ArrowRight size={16}/></button></div>}
    </>}
    {t.kind==='done'&&<Done {...props} heading={title} session={t.today} next={t.session} on={t.on}/>}
    <Strip plan={plan} inputs={inputs} journal={journal} now={now}/>
    <div className="td-foot">
      <button type="button" onClick={()=>setPicking(true)}>Change training days</button>
      <Calendar plan={plan} journal={journal} now={now} inputs={inputs}/>
      {t.kind==='train'&&<button type="button" onClick={()=>skip(t.session)}>Skip this session</button>}
      <Unskip plan={plan} journal={journal} change={change}/>
    </div>
  </section>;
}

function Train({plan,inputs,store,now,open,heading,session,missed,because,suggest,away}:Props&{heading:Ref<HTMLHeadingElement>;session:Session;missed:Day|null;because:'break'|'tired'|null;suggest:SessionMode|null;away:number}){
  const {journal,change}=store, unit=unitOf(journal), begun=session.day.exercises.some((_,i)=>setsOf(journal.sets[session.id+':'+i]??{count:0,reps:'',load:''}).length>0);
  const chosen:SessionMode=journal.mode?.[session.id]??suggest??'full';
  const day=session.day, view:Journal={...journal,mode:{...journal.mode,[session.id]:chosen}};
  const work=exercisesFor(day,chosen), minutes=trainingMinutes(work), sets=(i:number)=>setsOf(journal.sets[session.id+':'+i]??{count:0,reps:'',load:''}).length;
  const targets=work.map(e=>({e,name:nameIn(journal,session,e.index,e.name),t:targetFor(plan,view,session,e.index,unit,because)}));
  const setMode=(m:SessionMode)=>change(j=>({...j,mode:{...j.mode,[session.id]:m}}));
  const up=targets.filter(x=>x.t.change==='up'), more=targets.filter(x=>x.t.change==='more'), allNew=targets.every(x=>x.t.change==='first'), seen=targets.some(x=>x.t.seen);
  const why=chosen==='easy'&&!because?'Half the sets, one step lighter. That keeps you going without asking for much; the plan goes on as before next time.'
    :because==='break'?'It has been '+away+' days. The first session back is half the sets with lighter weights; after that the plan goes on as before.'
    :because==='tired'?'You wrote that last week left you tired. This week starts with half the sets.'
    :missed?weekdayName(missed)+' passed without a session. Nothing to make up: the same session, today.'
    :up.length>3?'More weight today on '+up.length+' movements. You reached the top of the range twice.'
    :up.length?'Up today: '+list(up.map(x=>inText(x.name)+(x.t.load===null?'':' to '+num(x.t.load)+' '+unit)))+'.'
    :allNew&&seen?'The log does not know your weights yet. Write them down today, and the next ones are worked out for you.'
    :allNew?'First time with these movements: start light. The right weight lets you do the lower number and leaves 3 or 4 more in you.'
    :session.week>=7?'Weeks 7 and 8 are light on purpose: the same weights, fewer sets, and energy left at the end.'
    :more.length?'The weights stay. Try for one repetition more in every set: '+(more.length>2?more.length+' movements are ready for it':list(more.map(x=>inText(x.name))))+'.'
    :'The same weights and repetitions once more. Two full sessions come before anything goes up.';
  const modes:[SessionMode,string,string][]=[['full','As planned',trainingMinutes(day.exercises)+' min'],...(canShorten(day)?[['short','Short on time',trainingMinutes(exercisesFor(day,'short'))+' min'] as [SessionMode,string,string]]:[]),['easy','Tired or sore','half the sets']];
  const start=()=>{ if(chosen!=='full')setMode(chosen); open(session.id); };
  return <>
    <h2 id="td-title" ref={heading} tabIndex={-1}>{day.focus}</h2>
    <p className="td-lead">{work.length} movements, about {minutes} minutes.</p>
    <LoadedBar exercises={work} done={sets} label={'Today’s session: '+work.reduce((n,e)=>n+e.sets,0)+' sets, '+work.reduce((n,e)=>n+Math.min(e.sets,sets(e.index)),0)+' done'}/>
    {why&&<p className="td-why">{why}</p>}
    <div className="td-actions"><button type="button" className="td-go" onClick={start}>{begun?'Go on with the workout':'Start the workout'} <ArrowRight size={18}/></button></div>
    <div className="td-modes" role="group" aria-label="How is today?">{modes.map(([m,label,note])=><button type="button" key={label} aria-pressed={chosen===m} onClick={()=>setMode(m)}>{label}<small>{note}</small></button>)}</div>
    <ul className="td-list">{targets.map(({e,name,t})=><li key={e.index}><span>{name}</span><span><b>{t.change==='first'?e.sets+' × '+e.reps:e.sets+' × '+sayTarget(t,unit,e.reps)}</b>{!allNew&&<small data-change={t.change}>{t.seen?'no numbers yet':MARK[t.change]}</small>}</span></li>)}</ul>
    <details className="td-hurts"><summary>Something hurts</summary><p>Do not train through pain. Leave that movement out or swap it, and stop if the pain is sharp. See a doctor or physiotherapist when it stays or comes back. For chest pain, fainting or severe breathlessness, get urgent medical help.</p></details>
    <Aerobic plan={plan} inputs={inputs} store={store} now={now} open={open} session={session} quiet/>
  </>;
}
/** Under a strength session (quiet) it only shows when the plan puts both on one day. */
function Aerobic({plan,inputs,store,now,session,quiet}:Props&{session:Session;quiet?:boolean}){
  const {journal,change}=store, week=getProgramWeek(plan,inputs,session.week), cardioDays=week.days.filter(d=>d.cardioMinutes>0).map(d=>d.day);
  const planned=week.days.find(d=>d.cardioMinutes>0)?.cardioMinutes??15, logged=journal.active?.[now]??0;
  const key=planDayFor(plan,journal,session.week,now,now,cardioDays), isPlanned=week.days.some(d=>d.day===key&&d.cardioMinutes>0);
  const total=week.days.reduce((n,d)=>n+(journal.cardio?.[session.week+':'+d.day]??0),0);
  const [minutes,setMinutes]=useState(planned);
  if(quiet&&!week.days.some(d=>d.day===session.day.day&&d.cardioMinutes>0))return null;
  const add=(n:number)=>change(j=>{
    const id=session.week+':'+key, cardio={...j.cardio}, active={...j.active};
    const next=Math.max(0,Math.min(300,(cardio[id]??0)+n)), today=Math.max(0,(active[now]??0)+n);
    if(next)cardio[id]=next;else delete cardio[id];
    if(today)active[now]=today;else delete active[now];
    return {...j,cardio,active};
  });
  if(!isPlanned&&!logged)return null;
  return <div className="td-walk">
    <Footprints size={20} aria-hidden="true"/>
    {logged?<><p><b>{logged} minutes</b> logged today. {total} of {week.cardioMinutes} this week.</p><button type="button" className="td-quiet" onClick={()=>add(-logged)}><Undo2 size={15}/> Undo</button></>
      :<><p>{total>=week.cardioMinutes?'This week’s easy minutes are done. More is welcome.':<>Good day for an <b>easy walk or ride</b>. You can talk, but not sing. {total} of {week.cardioMinutes} minutes this week.</>}</p>
        <div className="td-step"><button type="button" aria-label="5 minutes less" onClick={()=>setMinutes(Math.max(5,minutes-5))}><Minus size={16}/></button><output aria-live="polite">{minutes} min</output><button type="button" aria-label="5 minutes more" onClick={()=>setMinutes(Math.min(180,minutes+5))}><Plus size={16}/></button><button type="button" className="td-log" onClick={()=>add(minutes)}>Log it</button></div></>}
  </div>;
}

function Done({plan,inputs,store,now,open,heading,session,next,on}:Props&{heading:Ref<HTMLHeadingElement>;session:Session;next:Session|null;on:Day|null}){
  const {journal,change}=store, unit=unitOf(journal), mode=journal.mode?.[session.id], ex=exercisesFor(session.day,mode), sets=(i:number)=>setsOf(journal.sets[session.id+':'+i]??{count:0,reps:'',load:''}).length;
  const count=ex.reduce((n,e)=>n+(journal.sets[session.id+':'+e.index]?.count??0),0), weekDone=session.slot===session.of-1||next?.week!==session.week;
  const coming=next?next.day.exercises.map((e,i)=>({name:nameIn(journal,next,i,e.name),t:targetFor(plan,journal,next,i,unit)})).filter(x=>x.t.change==='up'):[];
  const review=journal.reviews[String(session.week)], say=(patch:Partial<CheckIn>)=>change(j=>({...j,reviews:{...j.reviews,[String(session.week)]:{...(j.reviews[String(session.week)]??{energy:'okay',sleep:'',note:''}),...patch}}}));
  return <>
    <h2 id="td-title" ref={heading} tabIndex={-1}>Done for today.</h2>
    <p className="td-lead">{session.day.focus}: {count} {count===1?'set':'sets'}.{next&&on?' Next is '+next.day.focus+', '+(on===addDays(now,1)?'tomorrow':weekdayName(on)+' '+longDate(on))+'.':''}</p>
    <LoadedBar exercises={ex} done={sets} label={count+' sets on the bar'}/>
    {coming.length>0&&<p className="td-why">Next time: {list(coming.map(x=>inText(x.name)+' '+(x.t.load===null?'gets harder':sayTarget(x.t,unit))))}.</p>}
    {weekDone&&<div className="td-ask"><p id="td-energy">{'Week '+session.week+' is complete. How was your energy?'}</p><div role="group" aria-labelledby="td-energy">{([['good','Good'],['okay','Manageable'],['low','Low']] as const).map(([v,label])=><button type="button" key={v} aria-pressed={review?.energy===v} onClick={()=>say({energy:v})}>{label}</button>)}</div>
      {review&&<p role="status">{review.energy==='low'?'Then the next week starts with half the sets. If the tiredness stays, see a doctor before you change how much you eat.':'Noted. Next week goes on as planned.'}</p>}</div>}
    <div className="td-actions"><button type="button" className="td-quiet" onClick={()=>open(session.id)}>See or correct the session</button></div>
    <Aerobic plan={plan} inputs={inputs} store={store} now={now} open={open} session={session} quiet/>
  </>;
}

function Strip({plan,inputs,journal,now}:{plan:PlanResults;inputs:UserInputs;journal:Journal;now:Day}){
  const days=useMemo(()=>{
    const s=sessionsOf(plan).find(x=>!journal.completed[x.id]&&!journal.skipped?.[x.id]);
    const cache=new Map<number,Map<string,number>>();
    const minutesOn=(day:Day)=>{ // aerobic minutes the plan puts on this day, once the sessions have their dates
      const dates=sessionDates(plan,journal,now); if(!s)return 0;
      const strength=[...dates].find(([,d])=>d.on===day)?.[0], week=strength?Number(strength.split(':')[0]):s.week+(day>addDays(now,6)?1:0);
      if(!cache.has(week)){const w=getProgramWeek(plan,inputs,week);cache.set(week,new Map(w.days.map(d=>[d.day,d.cardioMinutes])));}
      const m=cache.get(week)!; if(strength)return m.get(strength.split(':')[1])??0;
      const training=chosenDays(plan,journal)??planDays(plan), free=[0,1,2,3,4,5,6].filter(d=>!training.includes(d)), plain=weekdays.filter((_,i)=>!planDays(plan).includes(i));
      return m.get(plain[free.indexOf(weekdayOf(day))]??'')??0;
    };
    return weekStrip(plan,journal,now,minutesOn);
  },[plan,inputs,journal,now]);
  return <div><ol className="td-strip" aria-label="This week">{days.map(d=>{
    const word=d.session?(d.done?d.session.day.focus+', done':d.session.day.focus):d.aerobic?(journal.active?.[d.day]?d.aerobic+' easy minutes, done':'Easy walk or ride'):'Rest';
    return <li key={d.day} data-today={d.today||undefined} data-done={d.done||undefined} data-kind={d.session?'lift':d.aerobic?'walk':'rest'} aria-current={d.today?'date':undefined}>
      <span aria-hidden="true">{weekdayName(d.day).slice(0,2)}</span><i aria-hidden="true">{d.done||(journal.active?.[d.day]&&!d.session)?<Check size={14} strokeWidth={3}/>:null}</i><span aria-hidden="true">{Number(d.day.slice(8))}</span>
      <span className="sr-only">{weekdayName(d.day)+' '+longDate(d.day)+': '+word}</span></li>;})}</ol><p className="td-key" aria-hidden="true"><span><i data-kind="lift"/> strength</span><span><i data-kind="walk"/> easy walk or ride</span></p></div>;
}

function DayPicker({plan,store,now,heading,first,close}:Props&{heading:Ref<HTMLHeadingElement>;first:boolean;close:()=>void}){
  const {journal,change,remember,setRemember}=store, n=plan.trainingPlan[0].days.length;
  const [days,setDays]=useState<number[]>(()=>chosenDays(plan,journal)??planDays(plan)), [keep,setKeep]=useState(true);
  const done=sessionsOf(plan).filter(s=>journal.completed[s.id]).length, next=sessionsOf(plan).find(s=>!journal.completed[s.id]&&!journal.skipped?.[s.id]);
  const sorted=[...days].sort((a,b)=>a-b), ready=days.length===n;
  const close2=n<=3&&sorted.some((d,i)=>sorted.length>1&&((sorted[(i+1)%sorted.length]-d+7)%7)===1);
  const from=ready&&next?trainingDate(now,sorted,next,null):null;
  const toggle=(d:number)=>setDays(prev=>prev.includes(d)?prev.filter(x=>x!==d):[...prev,d]);
  const save=()=>{ if(!ready||!from)return; change(j=>({...j,unit:j.unit??unitOf(j),start:{date:j.start&&!first?j.start.date:from,days:sorted}})); if(keep&&!remember)setRemember(true); close(); };
  return <section className="td-card" aria-labelledby="td-title">
    <p className="td-date">{weekdayName(now)+' '+longDate(now)}<span>{done?done+(done===1?' session':' sessions')+' logged so far':'Before the first session'}</span></p>
    <h2 id="td-title" ref={heading} tabIndex={-1}>{first?'When do you train?':'Your training days'}</h2>
    <p className="td-lead">Choose {n} days. {first?'From then on this page tells you each day what to do. When a day goes wrong, the plan waits for you.':'The plan goes on from where you are.'}</p>
    <div className="td-days" role="group" aria-label={'Training days, choose '+n}>{weekdays.map((name,d)=><button type="button" key={name} aria-pressed={days.includes(d)} aria-label={name} onClick={()=>toggle(d)}>{name.slice(0,3)}</button>)}</div>
    <p className="td-why" role="status">{!ready?(days.length<n?'Choose '+(n-days.length)+' more.':'That is '+days.length+'. Take away '+(days.length-n)+'.')
      :(close2?'Two days in a row work the same muscles; a day in between is better. ':'')+(first&&from&&next?(done?'You go on with '+next.day.focus+', week '+next.week+', ':'You start with '+next.day.focus+', ')+sayDay(from,now)+'.':'')||'Saved with the button below.'}</p>
    {!remember&&<label className="td-keep"><input type="checkbox" checked={keep} onChange={e=>setKeep(e.target.checked)}/><span>Keep my plan and my log on this device.<small>Nothing is sent anywhere. Without this, everything is gone when you close the tab.</small></span></label>}
    <div className="td-actions"><button type="button" className="td-go" disabled={!ready} onClick={save}>{first?(done?'Go on':'Start my eight weeks'):'Save'} <ArrowRight size={18}/></button>{!first&&<button type="button" className="td-quiet" onClick={close}>Cancel</button>}</div>
  </section>;
}

function Finished({plan,inputs,store,now,heading,date,done,total}:Props&{heading:Ref<HTMLHeadingElement>;date:string;done:number;total:number}){
  const {journal,change}=store, unit=unitOf(journal);
  const rows=useMemo(()=>{
    const seen=new Map<string,{first:string;last:string}>();
    for(const s of sessionsOf(plan))if(s.week<7)s.day.exercises.forEach((e,i)=>{
      const entry=journal.sets[s.id+':'+i], loads=entry?setsOf(entry).map(x=>x.load).filter((n):n is number=>n!==null):[]; if(!entry||!loads.length)return;
      const name=entry.name??e.name, text=Math.max(...loads)+' '+(entry.unit??unit), old=seen.get(name); seen.set(name,{first:old?.first??text,last:text});
    });
    return [...seen].filter(([,v])=>v.first!==v.last);
  },[plan,journal,unit]);
  return <section className="td-card" aria-labelledby="td-title">
    <p className="td-date">{date}<span>Eight weeks</span></p>
    <h2 id="td-title" ref={heading} tabIndex={-1}>Eight weeks done.</h2>
    <p className="td-lead">You logged {done} of {total} sessions.</p>
    {rows.length>0&&<ul className="td-list">{rows.map(([name,v])=><li key={name}><span>{name}</span><span><b>{v.first} → {v.last}</b></span></li>)}</ul>}
    <p className="td-why">The next eight weeks begin with the same movements and with the weights you have now. All that you logged stays under Progress.</p>
    {inputs.experience!=='experienced'&&done>=total*.75&&<p className="td-why">You trained regularly. If you want more, choose “Consistent strength training” in your answers: it adds one set to the main movements.</p>}
    <div className="td-actions"><button type="button" className="td-go" onClick={()=>change(j=>nextRound(plan,j,now))}>Start the next eight weeks <ArrowRight size={18}/></button><Link className="td-quiet" to="/build-my-plan">Change goal, days or equipment first</Link></div>
    <div className="td-foot"><Unskip plan={plan} journal={journal} change={change}/></div>
  </section>;
}

function Unskip({plan,journal,change}:{plan:PlanResults;journal:Journal;change:JournalStore['change']}){
  const last=sessionsOf(plan).filter(s=>journal.skipped?.[s.id]&&!journal.completed[s.id]).pop();
  return last?<button type="button" onClick={()=>change(j=>{const skipped={...j.skipped};delete skipped[last.id];return {...j,skipped};})}>Bring back {last.day.focus}, week {last.week}</button>:null;
}

function Calendar({plan,inputs,journal,now}:{plan:PlanResults;inputs:UserInputs;journal:Journal;now:Day}){
  const [open,setOpen]=useState(false),[time,setTime]=useState('18:00'), days=chosenDays(plan,journal);
  if(!days)return null;
  const left=sessionsOf(plan).filter(s=>!journal.completed[s.id]&&!journal.skipped?.[s.id]), first=journal.start&&journal.start.date>now?journal.start.date:now;
  const save=()=>{
    const url=URL.createObjectURL(new Blob([calendarFile(days,first,left.length,time,Math.max(20,inputs.sessionMinutes??45),location.origin+'/build-my-plan/results')],{type:'text/calendar'}));
    const a=document.createElement('a');a.href=url;a.download='training-days.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setOpen(false);
  };
  return <><button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}><CalendarPlus size={15}/> Put them in my calendar</button>
    {open&&<div className="td-cal"><label>Time<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label><button type="button" className="td-quiet" onClick={save}>Save the calendar file</button><p>{cap(list(days.map(d=>weekdays[d])))}, {left.length} sessions, with a reminder 30 minutes before. Open the file to add them; {shortDate(first)} is the earliest day.</p></div>}</>;
}
