import type { Race } from "@shared/schema";
import { raceDateLabel } from "@shared/race-program";
import { Link } from "wouter";

export function CalendarSummary({rows,city}:{rows:Race[];city?:string}) {
  if (!rows.length) return null;
  const upcoming=[...rows].sort((a,b)=>a.date.localeCompare(b.date));
  const first=upcoming.find(r => r.date >= new Date().toISOString().slice(0,10));
  if (!first) return null;
  const outside=city ? rows.filter(r=>r.city.toLowerCase()!==city.toLowerCase()) : [];
  const fees=rows.filter(r=>r.priceMin!=null && r.priceMin>0 && r.priceCurrency==="USD" && r.priceMin===r.priceMax);
  const starts=rows.filter(r=>!!r.startTime);
  const cities=Array.from(new Set((city?outside:rows).map(r=>r.city)));
  return <section aria-label="Calendar summary" className="my-6 space-y-2 border-l-4 border-primary pl-4">
    <h2 className="font-heading text-lg font-bold">Next up on {raceDateLabel(first.date)}</h2>
    <p><Link className="font-medium underline" href={"/races/"+encodeURIComponent(first.slug)}>{first.name}</Link> in {first.city}, {first.state}{first.startTime ? " at "+first.startTime+" local time" : ""}.</p>
    <p className="text-sm text-muted-foreground">{city
      ? `${rows.length-outside.length} of the ${rows.length} events shown are in ${city}. ${outside.length} are in surrounding communities.`
      : `These ${rows.length} listings cover ${cities.length} locations.`}
      {cities.length>0 && " Locations include "+cities.slice(0,4).join(", ")+"."} {starts.length} list a start time. {fees.length} show a single paid entry fee. Fees are snapshots. Confirm eligibility, current prices and extra charges with the organizer.</p>
    {rows.length>=2 && <Link className="inline-block py-2 font-semibold text-primary underline" href={"/compare?ids="+upcoming.slice(0,3).map(r=>r.id).join(",")+upcoming.slice(0,3).map(r=>"&d"+r.id+"="+encodeURIComponent(r.distance)).join("")}>Compare the next races</Link>}
  </section>;
}
