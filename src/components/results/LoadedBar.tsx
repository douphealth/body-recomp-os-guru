import type { PlannedExercise } from '@/lib/today';

/**
 * The session drawn as a loaded bar: every set is a pair of plates, big ones for the main movements, small ones for trunk and calves.
 * Plates that still have to be earned are outlines; a finished set slides its pair onto the bar.
 */
export default function LoadedBar({exercises,done,label}:{exercises:PlannedExercise[];done:(index:number)=>number;label:string}){
  const total=exercises.reduce((n,e)=>n+e.sets,0), W=340, half=W/2, grip=30, room=half-grip-14;
  const gaps=Math.max(0,exercises.length-1)*5, w=Math.min(11,(room-gaps)/Math.max(1,total)-1.5);
  let x=grip; const plates: { key: string; x: number; h: number; on: boolean }[]=[];
  exercises.forEach((e,n)=>{ const h=e.rest==='60s'?26:48, k=done(e.index); for(let i=0;i<e.sets;i++){ plates.push({key:e.index+'-'+i,x,h,on:i<k}); x+=w+1.5; } if(n<exercises.length-1)x+=5; });
  return <svg className="td-bar" viewBox={'0 0 '+W+' 56'} role="img" aria-label={label}>
    <rect x="2" y="26" width={W-4} height="4" rx="2" className="td-bar-rod"/>
    <rect x={half-grip+3} y="24.5" width={2*grip-6} height="7" rx="3" className="td-bar-grip"/>
    {plates.map(p=><g key={p.key} className={p.on?'td-plate td-plate-on':'td-plate'}>
      <rect x={half+p.x} y={28-p.h/2} width={w} height={p.h} rx="2.5"/>
      <rect x={half-p.x-w} y={28-p.h/2} width={w} height={p.h} rx="2.5"/>
    </g>)}
  </svg>;
}
