import { CalendarSummary } from "@/components/calendar-summary";
import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { SeoListing } from "@/components/seo/seo-listing";
import { FeaturedSlot } from "@/components/seo/featured-slot";
import { HalfMarathonComparison } from "@/components/seo/half-marathon-comparison";
import { OrganizerCalendarCta } from "@/components/seo/organizer-calendar-cta";
import { DALLAS_FORT_WORTH_CITIES, halfMarathonCalendarFor } from "@shared/half-marathon-calendars";
import { apiSearchRaces, buildRaceSearchQs } from "@/lib/api";
import {
  DISTANCE_SLUG_TO_LABEL,
  DISTANCE_SLUGS,
  isValidDistanceSlug,
  isValidMonthSlug,
  MONTH_NAMES,
  MONTH_SLUG_TO_NUM,
  MONTH_SLUGS,
  NYC_FIVE_K_CALENDAR,
  regionalRaceCalendar,
} from "@shared/metro";
import type { Race, City, State } from "@shared/schema";

type Metro = { city: City; state: State };

export default function CityDistancePage() {
  const params = useParams<{ metro: string; distance: string; month?: string }>();
  const metroSlug = params.metro;
  const distanceSlug = params.distance;
  const monthSlug = params.month?.toLowerCase();

  const distanceCfg = isValidDistanceSlug(distanceSlug) ? DISTANCE_SLUG_TO_LABEL[distanceSlug] : null;
  const monthValid = !monthSlug || isValidMonthSlug(monthSlug);
  const monthNum = monthSlug && isValidMonthSlug(monthSlug) ? MONTH_SLUG_TO_NUM[monthSlug] : undefined;

  const { data: metro } = useQuery<Metro | null>({
    queryKey: [`/api/metros/${metroSlug}`],
    queryFn: async () => {
      const res = await fetch(`/api/metros/${metroSlug}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("failed");
      return res.json();
    },
  });

  const stateAbbr = metro?.state?.abbreviation;
  const cityName = metro?.city?.name;
  const dallasMetro = metroSlug === "dallas-tx" && distanceSlug === "half-marathons" && !monthSlug;
  const region = regionalRaceCalendar(metroSlug, distanceSlug);
  const cities = region?.cities ?? (dallasMetro ? DALLAS_FORT_WORTH_CITIES : undefined);
  const calendar = distanceSlug === "half-marathons" && !monthSlug ? halfMarathonCalendarFor(metroSlug) : undefined;
  const nycFiveK = metroSlug === "new-york-ny" && distanceSlug === "5k-races";

  const searchParams = {
    state: stateAbbr,
    city: cities ? undefined : cityName,
    cities,
    distance: distanceCfg?.distance || undefined,
    surface: distanceCfg?.surface || undefined,
    month: monthNum,
    sort: "date" as const,
    limit: 60,
  };
  const apiQs = buildRaceSearchQs(searchParams);
  const { data: races, isLoading } = useQuery<Race[]>({
    queryKey: ["/api/races/search", apiQs],
    queryFn: () => apiSearchRaces(searchParams),
    enabled: !!stateAbbr && !!cityName && !!distanceCfg,
  });

  const list = races || [];

  if (!distanceCfg) {
    return (
      <SeoListing
        breadcrumbs={[{ label: "Races", href: "/races" }, { label: distanceSlug }]}
        title="Distance not found"
        intro="That race-distance shortcut isn't recognized."
        races={[]}
        emptyState={{
          title: "Try a different distance",
          body: "We support 5K, 10K, half-marathon, marathon, and trail-race shortcuts.",
        }}
        noindex
      />
    );
  }

  if (!monthValid) {
    return (
      <SeoListing
        breadcrumbs={[{ label: "Races", href: "/races" }, { label: monthSlug || "" }]}
        title="Month not recognized"
        intro="That month name isn't one we recognize."
        races={[]}
        emptyState={{
          title: "Try a month name",
          body: "Use january, february, march, etc.",
          fallbackHref: `/${metroSlug}/${distanceSlug}`,
          fallbackLabel: "All months",
        }}
        noindex
      />
    );
  }

  if (!metro) {
    return (
      <SeoListing
        breadcrumbs={[{ label: "Races", href: "/races" }, { label: metroSlug }]}
        title={`${distanceCfg.plural} in ${metroSlug}`}
        intro="We don't recognize this metro yet."
        races={[]}
        emptyState={{
          title: "Metro not found",
          body: "Try a different metro or browse the full race calendar.",
          fallbackHref: "/races",
          fallbackLabel: "Browse all races",
        }}
        noindex
      />
    );
  }

  const monthLabel = monthNum ? MONTH_NAMES[monthNum] : null;
  const titleSuffix = monthLabel ? ` in ${monthLabel}` : "";
  const place = metroSlug === "boston-ma" && distanceSlug === "half-marathons"
    ? "near Boston"
    : `in ${metro.city.name}, ${metro.state.abbreviation}`;
  const title = dallasMetro ? "Half Marathons in Dallas–Fort Worth"
    : nycFiveK ? `${NYC_FIVE_K_CALENDAR.name}${titleSuffix}`
    : `${distanceCfg.plural} ${place}${titleSuffix}`;
  const intro = calendar?.intro ?? (nycFiveK && !monthLabel ? NYC_FIVE_K_CALENDAR.intro : undefined) ?? (monthLabel
    ? `Browse ${distanceCfg.plural.toLowerCase()} ${cities ? "in and around" : "in"} ${metro.city.name} during ${monthLabel}. Compare starts and listed fees before choosing a race.`
    : `Browse ${distanceCfg.plural.toLowerCase()} ${cities ? "in and around" : "in"} ${metro.city.name}, ${metro.state.name}. Compare starts and listed fees before choosing a race.`);

  const otherDistances = Object.entries(DISTANCE_SLUG_TO_LABEL)
    .filter(([slug]) => slug !== distanceSlug)
    .map(([slug, cfg]) => ({ label: `${cfg.plural} in ${metro.city.name}`, href: `/${metroSlug}/${slug}` }));

  const relatedLinks = [
    ...(calendar?.links ?? []),
    ...(nycFiveK && !monthLabel ? [
      { label: "2027 New York race guide and map", href: "/race-guides/2027/new-york" },
      { label: "New York half-marathon calendar", href: "/state/new-york/half-marathons" },
    ] : []),
    ...(metroSlug === "orlando-fl" && distanceSlug === "half-marathons" && !monthSlug
      ? [{ label: "2027 Florida race guide and map", href: "/race-guides/2027/florida" }] : []),
    ...otherDistances,
    { label: `All races in ${metro.state.name}`, href: `/state/${metro.state.slug}/${distanceSlug}` },
    ...(monthLabel ? [{ label: `${distanceCfg.plural} in ${metro.city.name} (all months)`, href: `/${metroSlug}/${distanceSlug}` }] : []),
  ];

  const toolbar = (
    <div className="space-y-3">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Distance</div>
        <div className="flex flex-wrap gap-1.5">
          {DISTANCE_SLUGS.map((s) => {
            const cfg = DISTANCE_SLUG_TO_LABEL[s];
            const active = s === distanceSlug;
            const href = monthSlug ? `/${metroSlug}/${s}/${monthSlug}` : `/${metroSlug}/${s}`;
            return (
              <Link
                key={s}
                href={href}
                className={`px-2.5 py-1 rounded-full text-xs border ${active ? "bg-primary text-primary-foreground border-primary" : "bg-background hover-elevate"}`}
                data-testid={`chip-distance-${s}`}
              >
                {cfg.plural}
              </Link>
            );
          })}
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">Month</div>
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={`/${metroSlug}/${distanceSlug}`}
            className={`px-2.5 py-1 rounded-full text-xs border ${!monthSlug ? "bg-primary text-primary-foreground border-primary" : "bg-background hover-elevate"}`}
            data-testid="chip-month-all"
          >
            All months
          </Link>
          {MONTH_SLUGS.map((m) => {
            const active = m === monthSlug;
            return (
              <Link
                key={m}
                href={`/${metroSlug}/${distanceSlug}/${m}`}
                className={`px-2.5 py-1 rounded-full text-xs border capitalize ${active ? "bg-primary text-primary-foreground border-primary" : "bg-background hover-elevate"}`}
                data-testid={`chip-month-${m}`}
              >
                {MONTH_NAMES[MONTH_SLUG_TO_NUM[m]].slice(0, 3)}
              </Link>
            );
          })}
        </div>
      </div>
      <div className="text-xs">
        <Link
          href={`/races?state=${metro.state.abbreviation}${region ? "" : `&city=${encodeURIComponent(metro.city.name)}`}${distanceCfg.distance ? `&distance=${encodeURIComponent(distanceCfg.distance)}` : ""}${distanceCfg.surface ? `&surface=${encodeURIComponent(distanceCfg.surface)}` : ""}${monthNum ? `&month=${monthNum}` : ""}`}
          className="text-primary hover:underline"
          data-testid="link-open-in-search"
        >
          {region ? `Browse all ${metro.state.name} races with filters` : "Open in race search for full filters"} →
        </Link>
      </div>
    </div>
  );

  return (
    <SeoListing
      breadcrumbs={[
        { label: "Races", href: "/races" },
        { label: metro.state.name, href: `/races/state/${metro.state.slug}` },
        { label: metro.city.name, href: `/state/${metro.state.slug}/city/${metro.city.slug}` },
        { label: monthLabel ? `${distanceCfg.plural} (${monthLabel})` : distanceCfg.plural },
      ]}
      eyebrow={`${distanceCfg.label} · ${metro.city.name}`}
      title={title}
      intro={intro}
      races={list}
      isLoading={isLoading}
      relatedLinks={relatedLinks}
      toolbar={toolbar}
      beforeRaces={<><CalendarSummary rows={list} city={metro.city.name} />{calendar && <HalfMarathonComparison calendar={calendar} asOf={new Date().toISOString().slice(0, 10)} />}</>}
      raceDistance={distanceCfg.distance || undefined}
      emptyState={{
        title: monthLabel ? `No ${distanceCfg.plural} in ${monthLabel}` : `No ${distanceCfg.plural} listed yet`,
        body: monthLabel
          ? `We couldn't find a ${distanceCfg.label.toLowerCase()} in ${metro.city.name} for ${monthLabel}. Try another month or browse all ${distanceCfg.plural.toLowerCase()} here.`
          : `We don't have a ${distanceCfg.label.toLowerCase()} listed in ${metro.city.name} right now. Browse all races or try a nearby metro.`,
        fallbackHref: `/${metroSlug}/${distanceSlug}`,
        fallbackLabel: `All ${distanceCfg.plural} in ${metro.city.name}`,
      }}
      noindex={list.length < 5}
      testIdPrefix="city-distance"
    >
      {calendar && <div className="mb-8"><OrganizerCalendarCta /></div>}
      <div className="-mt-4">
        <FeaturedSlot
          cityId={metro.city.id}
          distance={distanceCfg.distance ?? undefined}
          testIdPrefix="featured-city-distance"
        />
      </div>
    </SeoListing>
  );
}
