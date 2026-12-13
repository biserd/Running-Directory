import type { Race } from "./schema";
import { publishedRaceDistance, raceDateLabel, type RaceProgram } from "./race-program";
import { getStateName } from "./states";

type Identity = Pick<Race, "name" | "date" | "city" | "state" | "distance" | "distanceLabel" | "startTime" | "registrationUrl">;
type Entry = RaceProgram["options"][number];

export function editionName(race: Pick<Identity, "name" | "date" | "registrationUrl">) {
  // Don't rewrite the source record or the canonical slug when a rollover leaves last year's label.
  if (!/^https:\/\/(?:www\.)?runsignup\.com\//i.test(race.registrationUrl ?? "")) return race.name;
  const previous = Number(race.date.slice(0, 4)) - 1;
  return race.name.replace(new RegExp("^"+previous+"\\s+|\\s+"+previous+"$","g"),"").trim() || race.name;
}

function shorten(name:string, limit:number) {
  if (name.length <= limit) return name;
  const end = name.slice(0,limit-1).replace(/\s+\S*$/,"").replace(/[\s|,&–-]+$/,"");
  return (end || name.slice(0,limit-1))+"…";
}

export function raceHead(race: Identity) {
  const year = race.date.slice(0,4);
  const name = editionName(race);
  const place = race.city+", "+race.state;
  const date = new Date(race.date+"T12:00:00Z").toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
  const base = name.replace(new RegExp("^"+year+"\\s+|\\s+"+year+"$","g"),"").trim() || name;
  const suffix = " | "+place+" · "+date;
  const title = shorten(base,Math.max(40,76-suffix.length))+suffix;
  const distances = publishedRaceDistance(race);
  const detail = distances && distances.length <= 42 && !base.toLowerCase().includes(distances.toLowerCase()) ? " ("+distances+")" : "";
  const body = " in "+place+" on "+raceDateLabel(race.date)+".";
  const action = race.startTime ? " First listed start at "+race.startTime+" local time. Check entry details." : " See event details and registration.";
  const description = shorten(base, Math.max(38,158-body.length-action.length-detail.length))+detail+body+action;
  return { title, description };
}

export function organizerExcerpt(race: Pick<Race,"description"|"date"|"name"|"registrationUrl"|"isClaimed">) {
  const raw = race.description?.trim();
  if (!raw || raw === race.name) return "";
  if (race.isClaimed || !/^https:\/\/(?:www\.)?runsignup\.com\//i.test(race.registrationUrl ?? "")) return raw;
  // RunSignup excerpts may end at byte-independent character 500. Use complete
  // sentences, omitting obsolete instructions, orphaned links and placeholders.
  const clean = raw.replace(/&#(x[\da-f]+|\d+);/gi, (_, code:string)=>{
    const value = code.toLowerCase().startsWith("x") ? parseInt(code.slice(1),16) : Number(code);
    return value>=32 && value<=0x10ffff ? String.fromCodePoint(value) : " ";
  }).replace(/\s+/g," ").trim();
  const sentences = clean.split(/(?<=[.!?])\s+(?=[A-Z0-9\p{Extended_Pictographic}])/u);
  const output:string[] = [];
  for (const sentence of sentences) {
    const line = sentence.trim();
    if (!/[.!?]$/.test(line) || /\.\.\.$/.test(line) || line.length<12) continue;
    if (/\b(?:coming soon|to be (?:announced|updated)|will be updated|click here|stay tuned|https?|www|sign up now|register now|link below|update on v\d+)\b|@|\$|&#/i.test(line)) continue;
    if ([...line.matchAll(/\b20\d\d\b/g)].some(m=>m[0]!==race.date.slice(0,4))) break;
    if (/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d|\d{1,2}\/\d{1,2}\b|\d{1,2}:\d\d/.test(line.toLowerCase())) continue;
    if (line.endsWith("!") && line.replace(/[^\p{L}\d]/gu,"").toLowerCase()===race.name.replace(/[^\p{L}\d]/gu,"").toLowerCase()) continue;
    output.push(line);
  }
  const excerpt = output.join(" ");
  return excerpt.length >= 45 ? excerpt : "";
}

export function localMinutes(clock?: string | null) {
  const parts = clock?.match(/^(0?[1-9]|1[012]):([0-5]\d) (AM|PM)$/i);
  if (!parts) return undefined;
  return Number(parts[1])%12*60 + Number(parts[2]) + (parts[3].toUpperCase()==="PM"?720:0);
}
function clockLabel(minutes:number) {
  const hour = Math.floor(minutes/60)%24;
  return (hour%12||12)+":"+String(minutes%60).padStart(2,"0")+(hour<12?" AM":" PM")+(minutes>=1440?" next day":"");
}
export function planningSummary(race: Identity & Pick<Race,"raceProgram">) {
  const options = race.raceProgram?.options ?? [];
  const times = options.flatMap(o => {
    const minute = localMinutes(o.startTime);
    return minute == null || o.date !== race.date ? [] : [minute];
  });
  const first = times.length ? Math.min(...times) : localMinutes(race.startTime);
  const last = times.length ? Math.max(...times) : first;
  const days = new Set([race.date,...options.map(o=>o.date)]);
  const weekday = new Date(race.date+"T12:00:00Z").toLocaleDateString("en-US",{weekday:"long",timeZone:"UTC"});
  const place = race.city+", "+getStateName(race.state);
  const distances = publishedRaceDistance(race);
  const date = weekday+", "+raceDateLabel(race.date);
  const intro = days.size>1 ? "The program in "+place+" spans "+days.size+" dates beginning "+date+"."
    : "Race day in "+place+" is "+date+".";
  const range = first!=null && last!=null && last>first ?
    " Starts on "+weekday+" run from "+clockLabel(first)+" to "+clockLabel(last)+", "+(last-first)+" minutes apart." :
    first != null ? " The listed start on "+weekday+" is "+clockLabel(first)+" local time." : "";
  return intro+(distances ? " The program lists "+distances.replace(/, ([^,]+)$/, distances.split(", ").length>2?", and $1":" and $1")+"." : "")+range;
}

export function validDeadline(deadline:string|null|undefined, date:string) {
  return deadline && /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadline<=date && Number.isFinite(Date.parse(deadline)) ? deadline : undefined;
}

export function paceExamples(option: Entry) {
  const meters = option.meters;
  if (!meters || !Number.isFinite(meters) || meters<100 || meters>100000 || !option.distance ||
    (option.format && option.format!=="individual") || /\b(?:relay|combo|virtual|challenge|volunteer|bundle|series|combined)\b/i.test(option.name)) return [];
  const start = localMinutes(option.startTime);
  const mmss = (s:number) => Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
  return [8,10,12].map(pace => {
    const seconds = Math.round(meters/1609.344*pace*60);
    return { mile:pace+":00", km:mmss(Math.round(pace*60/1.609344)),
      elapsed:seconds<3600?mmss(seconds):Math.floor(seconds/3600)+":"+mmss(seconds%3600).padStart(5,"0"),
      finish:start==null?undefined:clockLabel(start+Math.round(seconds/60)) };
  });
}
