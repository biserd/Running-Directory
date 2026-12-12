import { useState } from "react";
import type { Race } from "@shared/schema";
import { raceDateLabel } from "@shared/race-program";
import { growthEvent } from "@/lib/analytics";

export function RacePreparation({race,surface="race"}:{race:Race;surface?:"race"|"compare"}) {
  const [choice,setChoice]=useState(0);
  const options=race.raceProgram?.options ?? [];
  const option=options[choice];
  const date=option?.date ?? race.date;
  const distance=option?.distance ?? race.distance;
  const days=Math.ceil((Date.parse(date)-Date.parse(new Date().toISOString().slice(0,10)))/86400000);
  if (!Number.isFinite(days) || days<1) return null;
  const campaign="?utm_source=running.services&utm_medium=referral&utm_campaign=race_preparation&utm_content="+surface;
  return <section className="rounded-xl border bg-muted/30 p-5 space-y-3" aria-label="Race preparation">
    <h2 className="font-heading text-xl font-bold">Plan for {distance}</h2>
    {options.length>1 && <label className="block text-sm">Choose an event
      <select value={choice} onChange={e=>setChoice(Number(e.target.value))} className="mt-1 block w-full min-w-0 max-w-full rounded-md border bg-background p-2">
        {options.map((o,i)=><option key={i} value={i}>{o.name} · {raceDateLabel(o.date)}</option>)}
      </select></label>}
    <p>{raceDateLabel(date)} · {days} {days===1?"day":"days"} to prepare.</p>
    <p className="text-sm">Use the date and distance above in RunAnalytics. Sign-in or a subscription may be required.</p>
    <div className="flex flex-wrap items-center gap-4">
      <a className="rounded-lg bg-primary px-4 py-3 text-primary-foreground font-semibold" target="_blank" rel="noreferrer" onClick={()=>growthEvent("plan",surface)} href={"https://aitracker.run/training-plans"+campaign}>Build my training plan</a>
      <a className="underline" target="_blank" rel="noreferrer" onClick={()=>growthEvent("prediction",surface)} href={"https://aitracker.run/tools/race-predictor"+campaign}>Estimate my finish time</a>
    </div>
    {surface==="race" && <p className="text-sm text-muted-foreground">Working on your stride? <a className="underline" href={"https://stridereplay.com/"+campaign} target="_blank" rel="noreferrer" onClick={()=>growthEvent("form",surface)}>Analyze your running form from a video with StrideReplay</a>.</p>}
  </section>;
}
