import { useState } from 'react';
import { ArrowRight, Scale } from 'lucide-react';
import type { PlanResults, UserInputs } from '@/lib/calculations';
import { KG_PER_LB } from '@/components/CalculatorFields';
import { num } from '@/lib/progression';
import { sayTrend, updatedPlan, weightTrend } from '@/lib/rounds';
import { longDate, sayDay, type Day } from '@/lib/today';
import { unitOf, type JournalStore } from '@/lib/use-journal';
import './today.css';

/** Closes the circle between the calories of the plan and what happens to the body. Nobody has to use it. */
export default function WeightLog({plan,inputs,store,now,onInputs}:{plan:PlanResults;inputs:UserInputs;store:JournalStore;now:Day;onInputs:(p:UserInputs)=>void}){
  const {journal,change}=store, unit=unitOf(journal), show=(kg:number)=>num(Math.round((unit==='kg'?kg:kg/KG_PER_LB)*10)/10)+' '+unit;
  const entries=Object.entries(journal.weighIns??{}).sort(([a],[b])=>a<b?1:-1), today=journal.weighIns?.[now], trend=weightTrend(journal.weighIns,now);
  const [text,setText]=useState(''),[wrong,setWrong]=useState<string|null>(null);
  const next=trend.state==='ok'?updatedPlan(inputs,trend.now):null, offer=next&&next.plan.calorieTarget!==plan.calorieTarget?next:null;
  const save=()=>{
    const n=Number(text.trim().replace(',','.')), kg=unit==='kg'?n:n*KG_PER_LB;
    if(!text.trim()||!(kg>=30&&kg<=300)){setWrong('Write your weight in '+unit+', like '+(unit==='kg'?'78.4':'172.5')+'.');return;}
    if(Math.abs(kg-inputs.weightKg)>inputs.weightKg*.25){setWrong('That is far from the '+show(inputs.weightKg)+' in your plan. Check the number and the unit ('+unit+').');return;}
    change(j=>({...j,weighIns:{...j.weighIns,[now]:Math.round(kg*100)/100}}));setText('');setWrong(null);
  };
  const remove=(day:string)=>change(j=>{const weighIns={...j.weighIns};delete weighIns[day];return {...j,weighIns};});
  return <section className="studio-card wt" aria-labelledby="wt-title"><div className="studio-section-head"><div><p className="studio-eyebrow">BODY WEIGHT, IF YOU WANT TO</p><h2 id="wt-title">Do the calories fit?</h2><p>The target is an estimate. Your own weight over three weeks shows whether it is right for you. One day says nothing, so only weekly averages count here.</p></div><Scale size={25}/></div>
    <form onSubmit={e=>{e.preventDefault();save();}} noValidate><label htmlFor="wt-in">{today?'Weight today: '+show(today)+'. Correct it':'Weight this morning'}</label><div><input id="wt-in" inputMode="decimal" autoComplete="off" value={text} aria-invalid={!!wrong} aria-describedby={wrong?'wt-wrong':undefined} placeholder={unit==='kg'?'78.4':'172.5'} onChange={e=>{setText(e.target.value);setWrong(null);}}/><span>{unit}</span><button type="submit" className="studio-primary">Save</button></div></form>
    {wrong&&<p role="alert" id="wt-wrong" className="wl-wrong">{wrong}</p>}
    <p className="studio-hint" role="status">{trend.state==='ok'?sayTrend(trend,inputs,plan,show):trend.missing}</p>
    {trend.state==='ok'&&<dl><div><dt>Average, last 7 days</dt><dd>{show(trend.now)}</dd></div><div><dt>Two weeks before</dt><dd>{show(trend.before)}</dd></div></dl>}
    {offer&&<div className="wt-offer"><p>With {show(offer.inputs.weightKg)} instead of {show(inputs.weightKg)} the plan works out at <b>{offer.plan.calorieTarget.toLocaleString('en-US')} kcal</b> and {offer.plan.proteinGrams} g protein (now {plan.calorieTarget.toLocaleString('en-US')} kcal and {plan.proteinGrams} g).</p><button type="button" className="studio-secondary" onClick={()=>onInputs(offer.inputs)}>Use my present weight <ArrowRight size={16}/></button></div>}
    {entries.length>0&&<details><summary>{entries.length===1?'One weigh-in':entries.length+' weigh-ins'}</summary><ul>{entries.slice(0,60).map(([d,kg])=><li key={d}><span>{d>=now.slice(0,4)?sayDay(d,now):longDate(d)+' '+d.slice(0,4)}</span><b>{show(kg)}</b><button type="button" onClick={()=>remove(d)} aria-label={'Remove the weigh-in of '+longDate(d)}>Remove</button></li>)}</ul></details>}
    <p className="wt-foot">General information for healthy adults. The NHS advises losing <a href="https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/" target="_blank" rel="noopener noreferrer">0.5 to 1 kg (1 to 2 lb) a week</a>. If weighing makes you uneasy, leave it out; the plan works without it.</p>
  </section>;
}
