import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useSearch } from "wouter";
import { Layout } from "@/components/layout";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { OrganizerCalendarCta } from "@/components/seo/organizer-calendar-cta";
import { RaceCard } from "@/components/race-card";
import { raceDateLabel } from "@shared/race-program";
import { WEEKEND_CALENDAR_API, weekendState } from "@shared/race-weekend";
import { getStateName, US_STATES } from "@shared/states";
import type { Race } from "@shared/schema";

type WeekendCalendar = {
  friday: string;
  sunday: string;
  fiveK: Race[];
  half: Race[];
  other: Race[];
};

export default function ThisWeekendPage() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const state = weekendState(new URLSearchParams(search).get("state"));
  const { data, isPending, isError } = useQuery<WeekendCalendar>({
    queryKey: [WEEKEND_CALENDAR_API, state],
    queryFn: async () => {
      const response = await fetch(state ? `${WEEKEND_CALENDAR_API}?state=${state}` : WEEKEND_CALENDAR_API);
      if (!response.ok) throw new Error("Could not load weekend races");
      return response.json();
    },
  });
  const groups = data ? [
    { id: "5k", title: "5K Races This Weekend", races: data.fiveK, distance: "5K" },
    { id: "half-marathons", title: "Half Marathons This Weekend", races: data.half, distance: "Half Marathon" },
    { id: "more-distances", title: "Other Running Races This Weekend", races: data.other },
  ] : [];

  return (
    <Layout>
      <div className="container mx-auto max-w-6xl space-y-8 px-4 py-8 sm:py-12">
        <Breadcrumbs items={[{ label: "Races", href: "/races" }, { label: "This weekend" }]} />
        <header className="max-w-3xl space-y-3">
          <h1 className="font-heading text-4xl font-bold md:text-5xl">Running Races This Weekend</h1>
          {data && <p className="text-lg font-semibold">Friday {raceDateLabel(data.friday)} through Sunday {raceDateLabel(data.sunday)}</p>}
          <p className="text-muted-foreground">Find upcoming 5Ks, half marathons, and other races across the U.S. Pick a state to see what’s still ahead, then check the organizer’s site for available entries.</p>
        </header>
        <label className="flex max-w-xs flex-col gap-2 font-medium">
          Filter by state
          <select value={state} onChange={event => {
            const next = event.target.value;
            navigate(next ? `/this-weekend?state=${next}` : "/this-weekend");
          }} className="rounded-md border bg-background px-3 py-2 text-sm">
            <option value="">All U.S. states</option>
            {US_STATES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
            <option value="DC">District of Columbia</option>
          </select>
        </label>
        {data && <nav aria-label="Race distances" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary">
          {groups.map(group => <a key={group.id} href={`#${group.id}`} className="underline">{group.title}</a>)}
        </nav>}
        {isPending && <p role="status">Loading weekend races…</p>}
        {isError && <p role="status">The weekend calendar is temporarily unavailable. <Link className="underline" href="/races">Browse upcoming races</Link>.</p>}
        {groups.map(group => <section key={group.id} id={group.id} className="scroll-mt-20 space-y-3">
          <h2 className="font-heading text-2xl font-bold">{group.title}</h2>
          {group.races.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {group.races.map(race => <RaceCard key={race.id} race={race} targetDistance={group.distance} />)}
            </div>
          ) : <p className="text-muted-foreground">No upcoming races in this section{state ? ` for ${getStateName(state)}` : ""} this weekend.</p>}
        </section>)}
        <nav aria-label="Upcoming races" className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-primary">
          <Link className="underline" href="/races">Full U.S. race calendar</Link>
          <Link className="underline" href="/price-watch">Upcoming registration price increases</Link>
          <Link className="underline" href="/best/beginner-half-marathons">Best half marathons for beginners</Link>
        </nav>
        <OrganizerCalendarCta />
      </div>
    </Layout>
  );
}
