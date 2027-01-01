import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { PlanResults } from '@/lib/calculations';
import type { Journal } from '@/lib/plan-storage';
import { allLifts, num } from '@/lib/progression';
import { liftLines, type LiftLine } from '@/lib/rounds';
import { longDate, shortDate } from '@/lib/today';
import { unitOf } from '@/lib/use-journal';
import './today.css';

const unitText=(l:LiftLine)=>l.weighted?' '+l.unit:' reps';
/** One movement, one line. A weight stays until it is changed, so the line goes in steps and not in slopes. */
function Steps({line,at,onAt}:{line:LiftLine;at:number|null;onAt:(i:number|null)=>void}){
  const W=600,H=150,L=8,R=56,T=22,B=26, v=line.points.map(p=>p.value), lo=Math.min(...v), hi=Math.max(...v), span=hi-lo||1;
  const x=(i:number)=>L+(v.length===1?0:i*(W-L-R)/(v.length-1)), y=(n:number)=>hi===lo?H/2:T+(hi-n)*(H-T-B)/span;
  const path=v.map((n,i)=>i?'H'+x(i).toFixed(1)+'V'+y(n).toFixed(1):'M'+x(0).toFixed(1)+' '+y(n).toFixed(1)).join('');
  const p=at===null?null:line.points[at], last=v.length-1, date=(i:number)=>line.points[i].date?shortDate(line.points[i].date):'Week '+line.points[i].week;
  const pick=(clientX:number,box:DOMRect)=>{const px=(clientX-box.left)/box.width*W;let best=0;v.forEach((_,i)=>{if(Math.abs(x(i)-px)<Math.abs(x(best)-px))best=i;});onAt(best);};
  return <div className="lh-plot"><svg viewBox={'0 0 '+W+' '+H} role="img" aria-label={line.name+': from '+num(v[0])+' to '+num(v[last])+unitText(line)+' in '+v.length+' sessions. All values are in the list below.'}
      onPointerMove={e=>pick(e.clientX,e.currentTarget.getBoundingClientRect())} onPointerDown={e=>pick(e.clientX,e.currentTarget.getBoundingClientRect())} onPointerLeave={()=>onAt(null)}>
      <line x1={L} x2={W-R} y1={H-B+8} y2={H-B+8} className="lh-axis"/>
      <path d={path} className="lh-line"/>
      {p&&<line x1={x(at!)} x2={x(at!)} y1={T-8} y2={H-B+8} className="lh-cross"/>}
      <circle cx={x(at??last)} cy={y(v[at??last])} r="6" className="lh-dot"/>
      <text x={x(last)+12} y={y(v[last])+5} className="lh-end">{num(v[last])}</text>
      <text x={L} y={H-1} className="lh-date">{date(0)}</text>{last>0&&<text x={W-R} y={H-1} textAnchor="end" className="lh-date">{date(last)}</text>}
    </svg>{p&&<p className="lh-tip" style={{left:'clamp(0px, calc('+(x(at!)/W*100)+'% - 80px), calc(100% - 160px))'}} aria-hidden="true"><b>{p.text}</b>{p.date?longDate(p.date):'Week '+p.week}{p.light?', light day':''}</p>}</div>;
}

export default function LiftHistory({plan,journal}:{plan:PlanResults;journal:Journal}){
  const unit=unitOf(journal), lines=useMemo(()=>liftLines(allLifts(plan,journal),unit),[plan,journal,unit]);
  const [open,setOpen]=useState<string|null>(null),[at,setAt]=useState<number|null>(null);
  return <section className="lh" aria-labelledby="lh-title"><p className="coach-kicker">YOUR LIFTS</p><h2 id="lh-title">What you lift now, and where you began.</h2>
    {!lines.length?<p>After your first logged set every movement gets its own line here, with the weight of each session.</p>
    :<ul>{lines.map(l=>{const on=(open??lines[0].name)===l.name, first=l.points[0], best=l.points[l.points.length-1], id='lh-'+l.name.replace(/\W+/g,'-');return <li key={l.name} data-open={on||undefined}>
      <button type="button" aria-expanded={on} aria-controls={id} onClick={()=>{setOpen(on?'':l.name);setAt(null);}}><span>{l.name}</span><span><b>{num(best.value)}{unitText(l)}</b><small>{l.points.length===1?'one session':first.value===best.value?l.points.length+' sessions':'from '+num(first.value)+', '+l.points.length+' sessions'}</small></span><ChevronDown size={17} aria-hidden="true"/></button>
      {on&&<div id={id} className="lh-body">{l.points.length>1&&<Steps line={l} at={at} onAt={setAt}/>}
        <ol tabIndex={0} aria-label={'All sessions with '+l.name}>{[...l.points].reverse().map((p,i)=><li key={i}><span>{p.date?longDate(p.date)+(p.date.slice(0,4)===best.date.slice(0,4)?'':' '+p.date.slice(0,4)):'Week '+p.week}{p.light?' · light':''}</span><b>{p.text}</b></li>)}</ol></div>}
    </li>;})}</ul>}
  </section>;
}
