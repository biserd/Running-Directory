import { HALF_MARATHON_FACTS_CHECKED, type HalfMarathonCalendar } from "@shared/half-marathon-calendars";
import { raceDateLabel } from "@shared/race-program";
import { trackRegistrationClick } from "@/lib/analytics";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

export function HalfMarathonComparison({ calendar, asOf }: { calendar: HalfMarathonCalendar; asOf: string }) {
  const examples = calendar.examples.filter(race => race.date >= asOf);
  if (!examples.length) return null;
  return <section className="space-y-3" aria-labelledby="course-comparison">
    <h2 id="course-comparison" className="font-heading text-2xl font-bold">{calendar.heading}</h2>
    <p className="max-w-3xl text-muted-foreground">{calendar.advice}</p>
    <p className="text-sm text-muted-foreground">Organizer sources checked {raceDateLabel(calendar.checkedOn ?? HALF_MARATHON_FACTS_CHECKED)}. Check the organizer before paying or making travel plans.</p>
    <div className="grid gap-4 md:grid-cols-2">
      {examples.map(race => {
        const fee = race.fee && race.fee.through >= asOf ? race.fee : undefined;
        return <article key={race.name} className="space-y-2 rounded-xl border bg-card p-4">
          <h3 className="font-heading text-lg font-semibold">{race.name}</h3>
          <p className="text-sm font-medium">{raceDateLabel(race.date)} · {race.city}</p>
          <p className="text-sm text-muted-foreground">{race.course}</p>
          {race.cutoff && <p className="text-sm"><strong>Course time</strong> · {race.cutoff}</p>}
          {race.policy && <p className="text-sm">{race.policy}</p>}
          {fee && <p className="text-sm"><strong>Half-marathon entry</strong> · {usd.format(fee.amount)} {fee.includesFees ? "including listed fees" : "before processing fees"} through {raceDateLabel(fee.through)}</p>}
          {race.registration && <p className="text-sm">{race.registration}</p>}
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-primary">
            <a href={race.source} target="_blank" rel="noopener noreferrer" className="underline">Organizer details</a>
            {race.fee?.source && <a href={race.fee.source} target="_blank" rel="noopener noreferrer" className="underline"
              onClick={() => trackRegistrationClick()} onAuxClick={event => { if (event.button === 1) trackRegistrationClick(); }}>Official registration</a>}
          </div>
        </article>;
      })}
    </div>
  </section>;
}
