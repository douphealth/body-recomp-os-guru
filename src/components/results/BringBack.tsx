import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loadProfile, readBackup, storeJournal, storeProfile } from '@/lib/plan-storage';

/** For a new phone or an emptied browser: the file from "Save a copy" brings plan and log back without answering the questions again. */
export default function BringBack() {
  const file = useRef<HTMLInputElement>(null), navigate = useNavigate(), [problem, setProblem] = useState<string | null>(null);
  const read = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const copy = readBackup(await chosen.text());
      storeProfile(copy.profile); storeJournal(copy.profile, copy.journal, false);
      navigate('/build-my-plan/results', { state: { inputs: copy.profile } });
    } catch (e) { setProblem(e instanceof Error ? e.message : 'This file cannot be read.'); }
    if (file.current) file.current.value = '';
  };
  // A copy must never take the place of a log that is already here without a question. That question is asked in the plan.
  const start = () => { if (loadProfile()) setProblem('There is already a plan on this device. Open it and choose "Bring back a copy" under Progress.'); else { setProblem(null); file.current?.click(); } };
  return <div className="mt-4 text-sm text-muted-foreground">
    <p>New phone, or an emptied browser? <button type="button" onClick={start} className="min-h-[44px] underline underline-offset-4 text-foreground">Bring back your saved copy</button></p>
    <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Saved copy of a fitness plan" onChange={(e) => void read(e.target.files?.[0])} />
    {problem && <p role="alert" className="text-foreground">{problem}</p>}
  </div>;
}
