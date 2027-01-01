import {useState,useEffect,useMemo,useCallback} from 'react';
import {useNavigate,useLocation,Link} from 'react-router-dom';
import {CalendarCheck,Dumbbell,Utensils,HeartPulse,BarChart3,BookOpen} from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import SEOHead from '@/components/SEOHead';
import PrintButton from '@/components/results/PrintButton';
import PlanWorkspace from '@/components/results/PlanWorkspace';
import TodayPanel from '@/components/results/TodayPanel';
import WeightLog from '@/components/results/WeightLog';
import InstallHint from '@/components/results/InstallHint';
import {ProgramOverview,NutritionStudio,EvidenceStudio} from '@/components/results/ProgramStudio';
import {calculatePlan,type UserInputs} from '@/lib/calculations';
import {loadProfile,storeProfile,storeJournal,rememberPlan,isRemembered,profileKey,type Journal} from '@/lib/plan-storage';
import {chosenDays,nextOpen,onChosenDays,sessionsOf,weekLabels} from '@/lib/today';
import {useDay,useJournal} from '@/lib/use-journal';
import {trackResultView} from '@/lib/tracking';
import {SafetyNotes} from '@/components/CalculatorFields';
import logo from '@/assets/logo.png';
type View='today'|'training'|'nutrition'|'recovery'|'progress'|'evidence';
const nav=[{id:'today',title:'Today',icon:CalendarCheck},{id:'training',title:'Workouts',icon:Dumbbell},{id:'nutrition',title:'Nutrition',icon:Utensils},{id:'recovery',title:'Recovery',icon:HeartPulse},{id:'progress',title:'Progress',icon:BarChart3},{id:'evidence',title:'Evidence',icon:BookOpen}] as const;
const usable=(p:UserInputs|null|undefined):UserInputs|null=>{try{if(!p)return null;calculatePlan(p);return p;}catch{return null;}};

export default function Results(){
 const navigate=useNavigate(),location=useLocation();
 // What is stored comes first: the browser's history can still hold older answers after a reload.
 const [inputs,setInputs]=useState<UserInputs|null>(()=>usable(loadProfile())??usable(location.state?.inputs));
 useEffect(()=>{if(!inputs)navigate('/build-my-plan',{replace:true});else trackResultView(inputs.goal);},[inputs,navigate]);
 const [copy,setCopy]=useState(0),[view,setView]=useState<View>('today');
 const change=useCallback((p:UserInputs)=>{storeProfile(p);setInputs(p);},[]);
 const restore=useCallback((p:UserInputs,j:Journal)=>{
  const keep=!!inputs&&isRemembered(inputs);
  storeProfile(p);if(keep)rememberPlan(p,j,true);storeJournal(p,j,keep);
  setInputs(p);setCopy(n=>n+1);setView('today');
 },[inputs]);
 if(!inputs)return <main className="container py-12"><p>Opening your plan...</p><Link to="/build-my-plan">Build or reopen a plan</Link></main>;
 return <div className="min-h-screen flex flex-col"><SEOHead title="Your private fitness plan | GearUpToFit" description="Your personal workout, nutrition and recovery program." path="/build-my-plan/results" noindex/><Header/><main className="flex-1"><Plan key={profileKey(inputs)+copy} inputs={inputs} view={view} setView={setView} onInputs={change} onRestore={restore}/></main><Footer/></div>;
}

function Plan({inputs,view,setView,onInputs,onRestore}:{inputs:UserInputs;view:View;setView:(v:View)=>void;onInputs:(p:UserInputs)=>void;onRestore:(p:UserInputs,j:Journal)=>void}){
 const plan=useMemo(()=>calculatePlan(inputs),[inputs]), store=useJournal(inputs), now=useDay(), {journal}=store;
 const running=nextOpen(plan,journal), current=running??sessionsOf(plan)[sessionsOf(plan).length-1];
 const [picked,setPicked]=useState<string|null>(null),[week,setWeek]=useState(current.week);
 const started=!!chosenDays(plan,journal), sessionId=picked??current.id;
 const labels=useMemo(()=>started?weekLabels(plan,journal,week,now):undefined,[started,plan,journal,week,now]);
 // After a finished week or a new round the other parts of the plan follow to the running week.
 useEffect(()=>{setWeek(current.week);},[current.week]);
 const show=(v:View)=>{setView(v);if(v==='training'&&!picked)setWeek(current.week);};
 const open=(id:string)=>{setPicked(id);setWeek(Number(id.split(':')[0]));setView('training');toTop();};
 const finish=()=>{setPicked(null);setView('today');toTop();};
 const coachView=view==='recovery'?'recovery':view==='progress'?'progress':'training';
 return <div className="studio" data-started={started||undefined}>
  <header className="studio-header"><div><div className="studio-brand"><img src={logo} alt="GearUpToFit" width={36} height={36}/><span className="studio-eyebrow">{started?plan.goalLabel:'YOUR FITNESS PLAN'}</span></div>{started?<h1>{running?'Week '+running.week+' of 8':'Eight weeks done'}</h1>:<h1>{plan.goalLabel}<br/>Your 8-week program.</h1>}<p>{plan.trainingPlan[0].days.length} strength days/week · up to {inputs.sessionMinutes??45} min per strength session · {inputs.equipmentAccess==='gym'?'Gym':inputs.equipmentAccess==='home'?'Home gym':'Bodyweight'} · {inputs.experience==='experienced'?'Experienced':'Beginner / returning'}</p></div><div className="studio-header-actions"><PrintButton plan={onChosenDays(plan,journal)} inputs={inputs}/><Link to="/build-my-plan" className="inline-flex items-center min-h-[44px]">Edit plan preferences</Link></div></header>
  {plan.safetyNotes.length>0&&<div className="mb-6 mt-4"><SafetyNotes notes={plan.safetyNotes}/></div>}
  <div className="studio-shell"><nav className="studio-nav" aria-label="Fitness program sections">{nav.map(n=><button key={n.id} aria-current={view===n.id?'page':undefined} onClick={()=>show(n.id)}><n.icon/>{n.title}</button>)}</nav><div className="studio-content" id="plan-part">
   {view==='today'&&<div className="studio-stack"><TodayPanel plan={plan} inputs={inputs} store={store} now={now} open={open}/>{started&&!store.remember&&<div className="coach-instruction td-keepnote"><p>Your plan and your log are kept until you close this tab.</p><button type="button" className="studio-secondary" onClick={()=>store.setRemember(true)}>Keep them on this device</button></div>}{started&&<InstallHint/>}<ProgramOverview plan={plan} inputs={inputs} week={week} setWeek={setWeek} journal={journal} labels={labels} openTraining={()=>open(sessionsOf(plan).find(s=>s.week===week&&!journal.completed[s.id])?.id??current.id)} openRecovery={()=>show('recovery')}/></div>}
   {view==='nutrition'&&<NutritionStudio plan={plan} inputs={inputs} store={store} now={now}><WeightLog plan={plan} inputs={inputs} store={store} now={now} onInputs={onInputs}/></NutritionStudio>}
   {view==='evidence'&&<EvidenceStudio plan={plan} inputs={inputs}/>}
   <div hidden={!['training','recovery','progress'].includes(view)}><PlanWorkspace plan={plan} inputs={inputs} store={store} view={view==='today'||view==='nutrition'||view==='evidence'?undefined:coachView} hiddenAll={!['training','recovery','progress'].includes(view)} week={week} setWeek={setWeek} now={now} sessionId={sessionId} setSessionId={setPicked} onFinish={finish} onRestore={onRestore}/></div>
  </div></div></div>;
}
const toTop=()=>setTimeout(()=>document.getElementById('plan-part')?.scrollIntoView?.({block:'start'}),0);
