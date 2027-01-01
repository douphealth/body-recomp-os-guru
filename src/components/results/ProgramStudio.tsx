import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, CalendarDays, Check, ChevronDown, Clock3, Dumbbell, HeartPulse, Leaf, ShoppingBasket, Utensils, BookOpen } from 'lucide-react';
import { getProgramWeek, getWeekSessionMinutes, progressionRules, effortGuide, referenceLinks } from '@/lib/program-guide';
import { getWeeklyMenu, shoppingList, menuNote } from '@/lib/weekly-menu';
import { usefulResources } from '@/lib/fitness-resources';
import type { PlanResults, UserInputs } from '@/lib/calculations';
import type { Journal } from '@/lib/plan-storage';
import { addDays, shortDate, weekdayName, weekdayOf, type Day } from '@/lib/today';
import type { JournalStore } from '@/lib/use-journal';
import { trackInternalLinkClick } from '@/lib/tracking';
import { copyText } from '@/lib/copy-text';
import './studio.css';
import { TrainingVolume, MacroDial, PhotoBanner } from '@/components/FitnessGraphics';
type Props={plan:PlanResults;inputs:UserInputs};
const fmt=(x:number)=>x.toLocaleString('en-US');
const signed=(n:number)=>(n>0?'+':'')+n;
export function ResourceCards({inputs}:{inputs?:UserInputs}){
 return <div className="studio-resource-grid">{usefulResources(inputs).map(r=><a href={r.url} key={r.url} className="studio-resource" target="_blank" rel="noopener noreferrer" onClick={()=>trackInternalLinkClick(r.url,'fitness_os_resources')}><span className="studio-eyebrow">{r.section}</span><strong>{r.title}</strong><p>{r.description}</p><ArrowUpRight size={18}/></a>)}</div>;
}
export function ProgramOverview({plan,inputs,week,setWeek,journal,labels,openTraining,openRecovery}:{labels?:Map<string,Day|null>;plan:PlanResults;inputs:UserInputs;week:number;setWeek:(w:number)=>void;journal:Journal;openTraining:()=>void;openRecovery:()=>void}){
 const current=getProgramWeek(plan,inputs,week),done=current.days.filter(d=>d.strength&&journal.completed[week+':'+d.day]).length;
 const aerobic=current.days.reduce((n,d)=>n+(Number(journal.cardio?.[week+':'+d.day])||0),0);
 const doneAll=Array.from({length:8},(_,i)=>getProgramWeek(plan,inputs,i+1).days.filter(d=>d.strength&&journal.completed[(i+1)+':'+d.day]).length).reduce((a,b)=>a+b,0);
 const total=plan.trainingPlan.reduce((s,p)=>s+2*p.days.length,0);
 // Once the training days are chosen, every session stands under its real date; before that, under the weekday of the plan.
 const shown=!labels?current.days:[...current.days].sort((a,b)=>(labels.get(a.day)??'9').localeCompare(labels.get(b.day)??'9'));
 const head=(name:string)=>{const d=labels?.get(name);return d?weekdayName(d).slice(0,3)+' '+shortDate(d):labels?'Any free day':name.slice(0,3).toUpperCase();};
 return <div className="studio-stack">
  <PhotoBanner kind="training" title="A stronger you starts here." subtitle="One clear program. Every workout, meal and recovery day in its place."/>
  <section className="studio-card studio-roadmap">
   <div className="studio-section-head"><div><p className="studio-eyebrow">YOUR ROADMAP</p><h2>Eight weeks, one clear direction.</h2><p>Choose a week to view the actual training, cardio and recovery schedule.</p></div><CalendarDays size={26}/></div>
   <div className="studio-phase-grid">{plan.trainingPlan.map((p,i)=><button key={p.phase} aria-pressed={Math.floor((week-1)/2)===i} onClick={()=>setWeek(i*2+1)} className="studio-phase"><span>0{i*2+1} / 0{i*2+2}</span><strong>{p.phase}</strong><small>{p.volumeChange}</small></button>)}</div>
   <TrainingVolume plan={plan} inputs={inputs} journal={journal} week={week} onWeek={setWeek}/>
   <div className="studio-week-select">{Array.from({length:8},(_,i)=><button key={i} aria-pressed={week===i+1} onClick={()=>setWeek(i+1)}>Week {i+1}</button>)}</div>
   <div className="studio-week-head"><div><span className="studio-eyebrow">WEEK {week} / 08</span><h3>{current.phase}</h3></div><span className="studio-chip">{current.strengthCount} strength · {current.cardioMinutes} min aerobic</span></div>
   <div className="studio-day-grid">{shown.map(day=><article key={day.day} className={'studio-day '+(day.strength?'studio-day-strength':'')}><span>{head(day.day)}</span>{day.strength?<Dumbbell size={23}/>:day.cardioMinutes?<HeartPulse size={23}/>:<Leaf size={23}/>}<strong>{day.strength?.focus??(day.cardioMinutes?'Aerobic':'Recovery')}</strong><small>{day.strength?'~'+getWeekSessionMinutes(day)+' min':day.cardioMinutes?day.cardioMinutes+' min':'Gentle movement'}</small>{day.strength&&day.cardioMinutes>0&&<small>+ aerobic included</small>}{journal.completed[week+':'+day.day]&&<span className="studio-done"><Check size={13}/> Logged</span>}</article>)}</div>
   <div className="studio-actions"><button className="studio-primary" onClick={openTraining}><Dumbbell size={18}/> Open strength workouts</button><button className="studio-secondary" onClick={openRecovery}><HeartPulse size={18}/> Log cardio & recovery</button></div>
  </section>
  <section className="studio-card"><div className="studio-section-head"><div><p className="studio-eyebrow">CONSISTENCY</p><h2>Progress you can actually track.</h2></div><Activity size={24}/></div><div className="studio-progress-grid">{[['This week',done,current.strengthCount,'strength sessions'],['Full program',doneAll,total,'strength sessions'],['Aerobic activity',aerobic,current.cardioMinutes,'minutes logged']].map(([label,value,max,unit])=><div key={String(label)}><span>{label}</span><strong>{value}<small> / {max}</small></strong><progress value={Math.min(Number(value),Number(max))} max={Number(max)||1} aria-label={String(label)}/><small>{unit}</small></div>)}</div></section>
  <section className="studio-card"><div className="studio-section-head"><div><p className="studio-eyebrow">COACHING NOTES</p><h2>Make each workout count.</h2></div><BookOpen size={24}/></div><div className="studio-rules">{progressionRules.map((s,i)=><div key={s}><span>{String(i+1).padStart(2,'0')}</span><p>{s}</p></div>)}</div></section>
  <section className="studio-card"><p className="studio-eyebrow">GEARUPTOFIT LIBRARY</p><h2>Keep learning as you train.</h2><ResourceCards inputs={inputs}/></section>
 </div>;
}
export function NutritionStudio({plan,inputs,store,now,children}:Props&{store?:JournalStore;now?:Day;children?:ReactNode}){
 const menu=useMemo(()=>getWeeklyMenu(plan,inputs),[plan,inputs]);const grocery=useMemo(()=>shoppingList(menu),[menu]);
 const today=now?weekdayOf(now):null, monday=now?addDays(now,-weekdayOf(now)):'';
 const [day,setDay]=useState(today??0),[list,setList]=useState(false),[ticked,setTicked]=useState<string[]>([]);
 // The ticks belong to one week: on Monday the list is fresh again.
 const names=store?(store.journal.shopping?.week===monday?store.journal.shopping.names:[]):ticked, checked=new Set(names.filter(n=>grocery.some(g=>g.name===n)));
 const tick=(name:string,on:boolean)=>{const next=on?[...names.filter(n=>n!==name),name]:names.filter(n=>n!==name);if(store)store.change(j=>({...j,shopping:{week:monday,names:next}}));else setTicked(next);};
 const current=menu[day];const macros=[['Protein',plan.proteinGrams,plan.proteinPercent],['Carbohydrates',plan.carbGrams,plan.carbPercent],['Fat',plan.fatGrams,plan.fatPercent]] as const;
 const [copied,setCopied]=useState<'yes'|'refused'|null>(null);
 const listText=()=>grocery.map(x=>x.name+': '+x.grams+' g ('+(x.prep||'edible weight')+')').join('\n');
 // The line is emptied first, so that a second tap is announced again.
 const copyList=async()=>{setCopied(null);const ok=await copyText(listText());setTimeout(()=>setCopied(ok?'yes':'refused'),60);};
 const saveList=()=>{const u=URL.createObjectURL(new Blob([listText()],{type:'text/plain'}));const a=document.createElement('a');a.href=u;a.download='gearuptofit-groceries.txt';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 return <div className="studio-stack">
 <PhotoBanner kind="nutrition" title="Eat for energy. Eat for life." subtitle="A practical weekly food rotation, with transparent nutrition estimates and a shopping list."/>
 <section className="studio-card"><div className="studio-section-head"><div><p className="studio-eyebrow">NUTRITION / DAILY STARTING POINT</p><h2>Fuel the work.</h2><p>Energy and macros are estimates, not measured needs. Your menu is a flexible example.</p></div><Utensils size={27}/></div><MacroDial plan={plan}/><div className="studio-nutrition-top"><div className="studio-energy"><span>ESTIMATED DAILY ENERGY</span><strong>{fmt(plan.calorieTarget)} <small>kcal</small></strong><p>Maintenance estimate: {fmt(plan.tdee)} kcal</p></div><div className="studio-macro-list">{macros.map(([label,grams,pct],i)=><div key={label}><div><strong>{label}</strong><span>{grams} g · {pct}%</span></div><div className="studio-track"><i style={{width:pct+'%',background:['#c5ef81','#82c6b7','#e9b87e'][i]}}/></div></div>)}</div></div><p className="studio-hint">Fiber: {plan.fiberGrams} g/day as tolerated. Drink according to thirst, exercise and weather; medical fluid restrictions take priority.</p></section>
 <section className="studio-card"><div className="studio-section-head"><div><p className="studio-eyebrow">7-DAY ROTATION</p><h2>Meals made practical.</h2><p>Four meals each day, portions adjusted to your starting targets within realistic serving limits.</p></div><ShoppingBasket size={26}/></div>
 <div className="studio-toggle"><button aria-pressed={!list} onClick={()=>{setList(false);setCopied(null);}}>Meal plan</button><button aria-pressed={list} onClick={()=>setList(true)}>Shopping list ({grocery.length})</button></div>
 {!list?<><div className="studio-week-select">{menu.map((m,i)=><button key={i} aria-pressed={day===i} onClick={()=>setDay(i)}>{today===i?'Today':'Day '+m.day}</button>)}</div>
 <div className="studio-meal-metrics">{[['Energy',current.totals.calories,plan.calorieTarget,'kcal'],['Protein',current.totals.protein,plan.proteinGrams,'g'],['Carbs',current.totals.carbs,plan.carbGrams,'g'],['Fat',current.totals.fat,plan.fatGrams,'g']].map(([label,n,target,unit])=><div key={String(label)}><span>{label}</span><strong>{n} <small>{unit}</small></strong><small>Target {target} · {signed(Number(n)-Number(target))}</small></div>)}</div>
 <p className="studio-hint">{menuNote(current,plan)}</p><div className="studio-meals">{current.meals.map((m,i)=><article className="studio-meal" key={m.name}><div className="studio-meal-header"><div><span className="studio-eyebrow">{['BREAKFAST','LUNCH','SNACK','DINNER'][i]}</span><h3>{m.name}</h3></div><div><strong>{m.totals.calories}</strong><small> kcal</small></div></div><div className="studio-meal-items">{m.items.map((it,j)=><div key={j}><span>{it.name}<small>{it.prep}</small></span><strong>{it.grams} g</strong></div>)}</div><details><summary>How to prepare <ChevronDown size={15}/></summary><p>{m.prep}</p></details><div className="studio-meal-foot">Protein {m.totals.protein}g · Carbs {m.totals.carbs}g · Fat {m.totals.fat}g</div></article>)}</div></>:<><div className="studio-actions"><button className="studio-secondary" onClick={copyList}>Copy list</button><span className="studio-chip">{checked.size} / {grocery.length} checked</span></div>
 <p role="status" className={copied?'studio-hint':'sr-only'}>{copied==='yes'?'Copied. You can paste it into a message or a note.':copied==='refused'?'This browser did not allow copying. Select the list below and copy it, or save it as a file.':''}</p>
 {copied==='refused'&&<div className="studio-copy"><textarea readOnly rows={8} aria-label="Shopping list as text" value={listText()} onFocus={e=>e.currentTarget.select()}/><button className="studio-secondary" onClick={saveList}>Save as a file</button></div>}<p className="studio-hint">Quantities reflect cooked or edible weights where shown; adjust raw shopping quantities accordingly.</p><div className="studio-grocery">{grocery.map(x=><label key={x.name}><input type="checkbox" checked={checked.has(x.name)} onChange={e=>tick(x.name,e.target.checked)}/><span>{x.name}<small>{x.prep}</small></span><strong>{fmt(x.grams)} g</strong></label>)}</div></>}
 </section>{children}<section className="studio-card"><p className="studio-eyebrow">MORE GUIDANCE</p><h2>Nutrition resources</h2><ResourceCards inputs={inputs}/></section></div>;
}
export function EvidenceStudio({plan,inputs}:Props){
 return <div className="studio-stack"><section className="studio-card"><p className="studio-eyebrow">TRANSPARENT METHODS</p><h2>Evidence, not promises.</h2><p>Designed for healthy adults. This software is not a clinically validated prescription and does not replace a qualified professional.</p><div className="studio-evidence">{plan.scienceNotes.map(n=><article key={n.title}><h3>{n.title}</h3><p>{n.explanation}</p><small>{n.citation}</small></article>)}</div></section><section className="studio-card"><h2>Primary sources</h2><div className="studio-evidence">{referenceLinks.map(r=><a href={r.url} key={r.url} target="_blank" rel="noopener noreferrer"><strong>{r.title} <ArrowUpRight size={15}/></strong><p>{r.detail}</p></a>)}</div></section><section className="studio-card"><h2>Further reading from GearUpToFit</h2><ResourceCards inputs={inputs}/></section><Link className="studio-secondary" to="/methodology">Read the complete methodology</Link></div>;
}
