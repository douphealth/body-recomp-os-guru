import { useEffect, useState } from 'react';
import { Smartphone, X } from 'lucide-react';

type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
const KEY='fitness-home-screen';
let waiting: InstallEvent | null=null;
// The browser tells a page once, soon after loading, that it can go on the home screen.
if (typeof window!=='undefined') window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); waiting=e as InstallEvent; window.dispatchEvent(new Event('fitness-can-install')); });

/** One quiet line: the plan can sit on the home screen like an app. Closed once, it stays away.
 *  Not shown on an iPhone: there a home screen app has its own empty storage, and the log would seem to be gone. */
export default function InstallHint(){
  const [ready,setReady]=useState(!!waiting), [closed,setClosed]=useState(()=>{ try{return localStorage.getItem(KEY)==='no';}catch{return false;} });
  const inside=typeof matchMedia==='function'&&matchMedia('(display-mode: standalone)').matches || (navigator as Navigator&{standalone?:boolean}).standalone===true;
  useEffect(()=>{ const on=()=>setReady(true); window.addEventListener('fitness-can-install',on); return ()=>window.removeEventListener('fitness-can-install',on); },[]);
  if (closed||inside||!ready) return null;
  const close=()=>{ setClosed(true); try{localStorage.setItem(KEY,'no');}catch{/* storage is optional */} };
  const install=async()=>{ if(!waiting)return; await waiting.prompt(); const {outcome}=await waiting.userChoice; waiting=null; setReady(false); if(outcome==='accepted')close(); };
  return <div className="coach-instruction td-keepnote td-install"><Smartphone size={19} aria-hidden="true"/><p>Put the plan on your home screen. It opens on today’s session, also without a connection.</p><button type="button" className="studio-secondary" onClick={()=>void install()}>Add it</button><button type="button" className="td-x" aria-label="Close this hint" onClick={close}><X size={17}/></button></div>;
}
