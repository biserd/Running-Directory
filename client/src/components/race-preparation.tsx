import { useState } from "react";
import type { Race } from "@shared/schema";
import { paceExamples, validDeadline } from "@shared/race-content";
import { publishedRaceDistance, raceDateLabel } from "@shared/race-program";
import { growthEvent } from "@/lib/analytics";

export function RacePreparation({race,surface="race"}:{race:Race;surface?:"race"|"compare"}) {
  const options = race.raceProgram?.options ?? [];
  const detail = surface === "race";
  const [choice,setChoice] = useState(() => {
    if (!detail) return 0;
    const preferred = options.findIndex(o => paceExamples(o).length && !/\b(?:kids?|hiker|walkers?|youth|elite|children)\b/i.test(o.name));
    return preferred < 0 ? Math.max(0, options.findIndex(o => paceExamples(o).length)) : preferred;
  });
  const option = options[choice] ?? options[0];
  const date = option?.date ?? race.date;
  const distance = option?.distance ?? (option ? option.name : publishedRaceDistance(race) ?? "race day");
  const days = Math.ceil((Date.parse(date)-Date.parse(new Date().toISOString().slice(0,10)))/86400000);
  if (!Number.isFinite(days) || days<0) return null;
  const pace = detail && option ? paceExamples(option) : [];
  const deadline = validDeadline(option ? option.deadline : race.registrationDeadline, date);
  const lead = deadline ? Math.round((Date.parse(date)-Date.parse(deadline))/86400000) : 0;
  const campaign="?utm_source=running.services&utm_medium=referral&utm_campaign=race_preparation&utm_content="+surface;
  return <section className="min-w-0 rounded-xl border bg-muted/30 p-4 sm:p-5 space-y-4" aria-label="Race preparation" data-testid="race-planning">
    <h2 className="font-heading text-xl font-bold">{detail ? `Plan your race in ${race.city}` : `Plan for ${distance}`}</h2>
    {options.length>1 && <label className="block text-sm font-medium">Choose an event
      <select value={choice} onChange={e=>setChoice(Number(e.target.value))} className="mt-1 block w-full min-w-0 max-w-full rounded-md border bg-background p-2">
        {options.map((o,i)=><option key={i} value={i}>{o.name} · {raceDateLabel(o.date)} · {o.startTime}</option>)}
      </select></label>}
    <div aria-live="polite" className="space-y-3">
      <p>{raceDateLabel(date)}{option?.startTime && <> at {option.startTime} local time</>} · {days ? `${days} ${days===1?"day":"days"} to prepare` : "Race day"}</p>
      {detail && option && <div className="space-y-2 text-sm">
        {option.fee != null && race.priceCurrency === "USD" && <p>The listed fee for <strong>{option.name}</strong> is ${option.fee} before any processing charges.</p>}
        {deadline && <p>{lead ? <>The registration deadline for {option.name} is {raceDateLabel(deadline)}, {lead} {lead===1?"day":"days"} before the start.</> :
          <>Registration for {option.name} lists a closing date of {raceDateLabel(deadline)}, the day of the event. Check the closing time before counting on same-day entry.</>}</p>}
      </div>}
      {pace.length>0 && <div data-testid="pace-examples">
        <h3 className="font-heading font-semibold mb-2">What time would I finish the {distance}?</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular-nums text-left">
            <caption className="sr-only">Pace and estimated finish for {option.name} in {race.city}</caption>
            <thead className="text-muted-foreground"><tr>
              <th scope="col" className="py-2">Min/mi</th><th scope="col">Min/km</th><th scope="col">Elapsed</th>
              {pace[0].finish && <th scope="col" className="text-right">Finish</th>}
            </tr></thead>
            <tbody>{pace.map(row=><tr className="border-t" key={row.mile}>
              <th scope="row" className="py-2 font-medium">{row.mile}</th><td>{row.km}</td><td>{row.elapsed}</td>
              {row.finish && <td className="text-right">{row.finish}</td>}
            </tr>)}</tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">These estimates use a steady pace over {((option.meters ?? 0)/1000).toLocaleString("en-US",{maximumFractionDigits:3})} km{pace[0].finish && <> from the {option.startTime} start</>}. Add time for stops or a later wave. Check the organizer’s course cutoff separately.</p>
      </div>}
    </div>
    <p className="text-sm">Use the date and distance above in RunAnalytics. Sign-in or a subscription may be required.</p>
    <div className="flex flex-wrap items-center gap-4">
      <a className="rounded-lg bg-primary px-4 py-3 text-primary-foreground font-semibold" target="_blank" rel="noreferrer" onClick={()=>growthEvent("plan",surface)} href={"https://aitracker.run/training-plans"+campaign}>Build my training plan</a>
      <a className="underline" target="_blank" rel="noreferrer" onClick={()=>growthEvent("prediction",surface)} href={"https://aitracker.run/tools/race-predictor"+campaign}>Estimate my finish time</a>
    </div>
    {surface==="race" && <p className="text-sm text-muted-foreground">Working on your stride? <a className="underline" href={"https://stridereplay.com/"+campaign} target="_blank" rel="noreferrer" onClick={()=>growthEvent("form",surface)}>Analyze your running form from a video with StrideReplay</a>.</p>}
  </section>;
}
