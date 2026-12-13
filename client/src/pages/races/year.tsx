import { Layout } from "@/components/layout";
import { Hero } from "@/components/hero";
import { RaceCard } from "@/components/race-card";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { type CalendarListing, stateRaceCalendarHref, raceDateLabel } from "@shared/race-program";
import { RACE_GUIDE_YEAR, raceGuideHref, RACE_GUIDES_HREF } from "@shared/race-guides";
import { getStateName, getStateSlug } from "@shared/states";
import { apiGetRaces } from "@/lib/api";
import heroImage from "@/assets/images/hero-races.jpg";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function RacesYearPage() {
  const params = useParams();
  const year = parseInt(params.year || "");
  const monthStr = params.month;
  const month = monthStr ? parseInt(monthStr) : undefined;

  const { data: listings = [], isError } = useQuery<CalendarListing[]>({
    queryKey: ["/api/races", { year, month, view: "month" }],
    queryFn: async () => {
      const response = await fetch(`/api/races?view=month&year=${year}&month=${month}`);
      if (!response.ok) throw Error("Calendar unavailable");
      return response.json();
    },
    enabled: !!month && month <= 12 && Number.isFinite(year),
    staleTime: 300_000,
  });
  const byState = new Map<string,CalendarListing[]>();
  for (const listing of listings) {
    if (!byState.has(listing.state)) byState.set(listing.state,[]);
    byState.get(listing.state)!.push(listing);
  }
  const groups = [...byState].sort(([a],[b])=>getStateName(a).localeCompare(getStateName(b),"en"));
  const limit = month ? 12 : 100;
  const { data: races, isLoading } = useQuery({
    queryKey: ["/api/races", { year, month, limit }],
    queryFn: () => apiGetRaces({ year, month, limit }),
    enabled: !isNaN(year),
  });

  const title = month && month >= 1 && month <= 12
    ? `${MONTH_NAMES[month - 1]} ${year} Races`
    : `${year} Race Calendar`;

  const subtitle = month && month >= 1 && month <= 12
    ? `Compare dates, cities and distances for U.S. races in ${MONTH_NAMES[month - 1]} ${year}.`
    : `Choose a month to find running races by state, distance and date in ${year}.`;

  const breadcrumbs: { label: string; href?: string }[] = [
    { label: "Races", href: "/races" },
    { label: String(year), href: month ? `/races/year/${year}` : undefined },
  ];
  if (month && month >= 1 && month <= 12) {
    breadcrumbs.push({ label: MONTH_NAMES[month - 1] });
  }

  return (
    <Layout>
      <Hero
        title={title}
        subtitle={subtitle}
        image={heroImage}
        showSearch={false}
        size="sm"
      />

      <div className="container mx-auto px-4 py-8">
        <Breadcrumbs items={breadcrumbs} />

        {!month && (
          <div className="mt-8 mb-12">
            <h2 className="font-heading font-semibold text-lg mb-4" data-testid="text-browse-by-month">Browse by month</h2>
            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {MONTH_NAMES.map((name, i) => (
                <Link key={i} href={`/races/year/${year}/month/${String(i + 1).padStart(2, "0")}`} className="p-3 text-center border rounded-lg hover:border-primary/50 hover:bg-primary/5 transition-colors text-sm font-medium" data-testid={`link-month-${i + 1}`}>
                  {name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {year === RACE_GUIDE_YEAR && <Link href={RACE_GUIDES_HREF} className="mt-4 inline-block text-primary underline">Compare {year} race guides by state</Link>}
        {month && isError && <p role="status">The monthly directory could not load. <Link href="/races" className="underline">Search all races</Link></p>}
        {month && groups.length>0 && <section className="mt-6 max-w-5xl" data-testid="month-directory">
          <h2 className="text-2xl font-bold font-heading">{MONTH_NAMES[month-1]} races by state</h2>
          <p className="my-3 text-muted-foreground">Choose a location to see upcoming starts in date order. The {listings.length} listings run from {raceDateLabel(listings[0].date)} through {raceDateLabel(listings[listings.length-1].date)}. Open a race for its schedule and registration options.</p>
          <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(([state,events]) => <details key={state} className="rounded-xl border p-4 min-w-0 open:col-span-full">
              <summary className="cursor-pointer font-semibold">{getStateName(state)} ({events.length})</summary>
              <div className="flex flex-wrap gap-4 text-sm text-primary underline my-3">
                <Link href={stateRaceCalendarHref(state)}>All {getStateName(state)} dates</Link>
                {year===RACE_GUIDE_YEAR && <Link href={raceGuideHref(getStateSlug(state))}>{year} {getStateName(state)} guide</Link>}
              </div>
              <ul className="divide-y">
                {events.map(event => <li key={event.slug} className="py-3 grid gap-1 sm:grid-cols-[8rem_1fr] [overflow-wrap:anywhere]">
                  <time className="text-sm text-muted-foreground" dateTime={event.date}>{raceDateLabel(event.date)}</time>
                  <div><Link className="text-primary font-semibold hover:underline" href={`/races/${event.slug}`}>{event.name}</Link>
                    <p className="text-sm text-muted-foreground">{event.city} · {event.distance}</p>
                  </div>
                </li>)}
              </ul>
            </details>)}
          </div>
        </section>}

        <div className="mt-8">
          <h2 className="font-heading font-bold text-2xl mb-6" data-testid="text-year-title">{month ? "More details on early dates" : "First dates on the calendar"}</h2>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-64 rounded-lg" />)}
            </div>
          ) : races && races.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {races.map(race => (
                <RaceCard key={race.id} race={race} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12 border rounded-lg bg-muted/10">
              <p className="text-muted-foreground mb-4" data-testid="text-no-races">No races found for this period.</p>
              <Button variant="link" asChild><Link href="/races" data-testid="link-view-all-races">View all races</Link></Button>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
