import { useCallback, useEffect, useRef, useState } from 'react';
import type { UserInputs } from './calculations';
import { isDeviceLog, isRemembered, loadJournal, rememberPlan, storeJournal, type Journal, type Unit } from './plan-storage';
import { dayOf } from './today';

export type JournalStore = {
  journal: Journal;
  change: (next: (j: Journal) => Journal) => void;
  /** Is the plan kept on this device, or only in this tab? */
  remember: boolean;
  setRemember: (next: boolean) => void;
  failed: boolean;
};

/** One log for all parts of the plan. Every change is written at once; a change made in another tab arrives here too. */
export function useJournal(inputs: UserInputs): JournalStore {
  const [journal,setJournal]=useState<Journal>(()=>loadJournal(inputs));
  const [remember,setKeep]=useState(()=>isRemembered(inputs));
  const [failed,setFailed]=useState(false);
  const known=useRef<string | null>(null);
  useEffect(()=>{
    const text=JSON.stringify(journal);
    if (known.current===text) return;
    known.current=text;
    setFailed(!storeJournal(inputs,journal,remember));
  },[inputs,journal,remember]);
  useEffect(()=>{
    if (!remember) return;
    const other=(e: StorageEvent)=>{
      if (!isDeviceLog(e.key) || !e.newValue) return;
      const fresh=loadJournal(inputs);
      known.current=JSON.stringify(fresh);
      setJournal(fresh);
    };
    window.addEventListener('storage',other);
    return ()=>window.removeEventListener('storage',other);
  },[inputs,remember]);
  const change=useCallback((next: (j: Journal)=>Journal)=>setJournal(next),[]);
  const setRemember=useCallback((next: boolean)=>{
    const ok=rememberPlan(inputs,journal,next);
    if (ok) setKeep(next);
    setFailed(!ok);
  },[inputs,journal]);
  return {journal,change,remember,setRemember,failed};
}

/** Kilos or pounds: what was chosen in the log, else in the questions, else what the log already says. */
export function unitOf(j: Journal): Unit {
  if (j.unit) return j.unit;
  try { if (sessionStorage.getItem('recomp-units')==='us') return 'lb'; } catch { /* storage is optional */ }
  return Object.values(j.sets).some(e=>/\dlb|\d lb/i.test(e.load ?? '')) ? 'lb' : 'kg';
}

/** Today's date. It moves on when the app was left open overnight. */
export function useDay(): string {
  const [day,setDay]=useState(()=>dayOf(new Date()));
  useEffect(()=>{
    const look=()=>setDay(dayOf(new Date()));
    const id=window.setInterval(look,60_000);
    document.addEventListener('visibilitychange',look); window.addEventListener('focus',look);
    return ()=>{ window.clearInterval(id); document.removeEventListener('visibilitychange',look); window.removeEventListener('focus',look); };
  },[]);
  return day;
}
