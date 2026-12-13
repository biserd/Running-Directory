import type { RawRaceRecord } from "./pipeline";

import { demoRegistration } from "@shared/race-program";
import { normalizeDistance } from "@shared/offering";
import { providerRequest, type Caller } from "./provider";

const BASE_URL = "https://api.runsignup.com/rest/races";
export const US_STATES = [
  "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA",
  "HI","ID","IL","IN","IA","KS","KY","LA","ME","MD",
  "MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
  "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC",
  "SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC",
];

interface RunSignupEvent {
  race_event_days_id?: number;
  name: string;
  event_type: string;
  volunteer?: string;
  start_time?: string;
  distance?: number | string | null;
  distance_units?: string;
  registration_periods?: {
    registration_opens?: string;
    registration_closes?: string;
    race_fee?: number | string;
  }[];
}

interface RunSignupRace {
  race_id: number | string;
  name: string;
  next_date?: string | null;
  description?: string | null;
  url: string;
  external_race_url?: string | null;
  is_draft_race?: string;
  is_private_race?: string;
  is_registration_open?: string;
  timezone?: string;
  race_event_days?: { race_event_days_id: number; start_date?: string }[];
  address?: { street?: string; city?: string; state?: string; zipcode?: string; country_code?: string };
  events?: RunSignupEvent[];
}

function raceDate(value?: string | null): string | undefined {
  const match = value?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/);
  if (!match) return;
  const [, month, day, year] = match;
  const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const timestamp = Date.parse(date);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().startsWith(date) ? date : undefined;
}

function dateTime(value?: string, eventDay?: string): string | undefined {
  const time = value?.trim().match(/^(?:(\d{1,2}\/\d{1,2}\/\d{4})\s+)?(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?:\s*(AM|PM))?$/i);
  if (!time) return;
  const date = raceDate(time[1] ?? eventDay);
  const hour = Number(time[2]);
  if (!date || (time[4] ? hour < 1 || hour > 12 : hour > 23)) return;
  const h = time[4] ? hour % 12 + (time[4].toUpperCase() === "PM" ? 12 : 0) : hour;
  return date + " " + String(h).padStart(2, "0") + ":" + time[3];
}

function localTime(value: string) {
  const [h, m] = value.slice(-5).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

function surfaceFor(event: RunSignupEvent, raceName: string): "Road" | "Trail" | undefined {
  if (event.volunteer === "T" || /^test\b/i.test(event.name) || /\b(?:virtual|relay|volunteer|test event|testing|practice registration)\b/i.test(event.name) ||
    (/\bchallenge\b/i.test(event.name) && event.name.includes("+"))) return;
  if (["trail_race", "trail_run"].includes(event.event_type) || (["running_only", "running_race"].includes(event.event_type) && /\btrail\b/i.test(event.name))) return "Trail";
  if (["running_only", "running_race"].includes(event.event_type)) return "Road";
  if (["other", "nonprofit_event", "run_walk"].includes(event.event_type)
    && /\b(?:run|running|\d+\s*k|marathon|turkey trot)\b/i.test(event.name)
    && !/\b(?:triathlon|duathlon|swim|swimming|cycling|bike)\b/i.test(`${event.name} ${raceName}`)) return "Road";
}

function distanceFor(event: RunSignupEvent) {
  return normalizeDistance(event.name,event.distance,event.distance_units);
}

function cleanDescription(html?: string | null) {
  return html?.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim().slice(0, 500) || undefined;
}

export function transformRace(race: RunSignupRace, now = new Date()): RawRaceRecord | null {
  if (!/^[1-9]\d*$/.test(String(race?.race_id)) || !Number.isSafeInteger(Number(race.race_id))) return null;
  const city = race.address?.city?.trim();
  const state = race.address?.state?.toUpperCase();
  const name = race.name?.trim();
  const description = cleanDescription(race.description);
  if (!city || !state || !name || !US_STATES.includes(state) || race.address?.country_code !== "US") return null;
  if (race.is_draft_race === "T" || race.is_private_race === "T" ||
    /^(?:anywhere|virtual|everywhere|world wide\W*|your city|any city|test|sample)$/i.test(city) || /^(?:00000|99999)$/.test(race.address.zipcode ?? "")) return null;
  if (/^test(?:\b|\d)/i.test(name) || /\bTEST$/.test(name) || (description?.toLowerCase() === "test" && /\btest\b/i.test(name)) ||
    /\b(?:RaceDay Certification|test (?:race|page|site)|demo race|charity demo|run template|teams test|check.in testing|practice registration|mailing list)\b/i.test(name)) return null;
  if (!/^https?:\/\/(?:www\.)?runsignup\.com\/Race\//i.test(race.url)) return null;

  if (demoRegistration(race.url)) return null;
  const date = raceDate(race.next_date);
  if (!date) return null;
  const events = (race.events ?? []).flatMap(event => {
    if (!event?.name?.trim()) return [];
    const surface = surfaceFor(event.event_type === "Running" ? { ...event, event_type: "running_only" } : event, name);
    const eventDay = event.race_event_days_id == null ? undefined :
      race.race_event_days?.find(day => day.race_event_days_id === event.race_event_days_id)?.start_date;
    const start = dateTime(event.start_time, eventDay);
    if (!surface || !start || start.slice(0, 10) < date) return [];
    return [{ event, surface, start, ...distanceFor(event) }];
  }).sort((a, b) => a.start.localeCompare(b.start));
  if (!events.length || events[0].start.slice(0, 10) > date) return null;
  const edition = events.filter(item => Date.parse(item.start.slice(0, 10)) - Date.parse(date) <= 3 * 86400000);
  const primary = edition.find(item => item.distance !== "Other" && !/\b(kids?|youth|fun run)\b/i.test(item.event.name))
    ?? edition.find(item=>item.distance!=="Other") ?? edition[0];
  const labels = [...new Set(edition.flatMap(item => item.label ? [item.label] : []))];
  if (!labels.length) return null;
  if (primary.meters && primary.meters > 500_000 && /\bchallenge\b/i.test(name)) return null;

  const periods = edition.flatMap(item => item.event.registration_periods ?? []);
  const easternNow = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/New_York", dateStyle: "short", timeStyle: "short",
  }).format(now);
  const feeFor = (period: (typeof periods)[number]) => {
    const opens = dateTime(period.registration_opens);
    const closes = dateTime(period.registration_closes);
    const cost = String(period.race_fee ?? "").trim();
    return race.is_registration_open === "T" && opens && closes && opens <= easternNow && easternNow < closes
      && /^\$?\d+(?:\.\d{1,2})?$/.test(cost) ? [Number(cost.replace(/^\$/, ""))] : [];
  };
  const fees = periods.flatMap(feeFor);
  const deadline = periods.map(period => raceDate(period.registration_closes)).filter(Boolean).sort().at(-1);
  const options = [...new Map(edition.map(({ event, start, label, meters, distance, surface }) => {
    const eventFees = (event.registration_periods ?? []).flatMap(feeFor);
    return [`${event.name}|${start}`, {
      name: event.name.trim(), date: start.slice(0, 10), startTime: localTime(start), distance: label,
      fee: eventFees.length===1 ? eventFees[0] : undefined, meters, category: distance, surface,
      open: eventFees.length>0 ? true : undefined,
      deadline: (event.registration_periods ?? []).map(p=>raceDate(p.registration_closes)).filter(Boolean).sort().at(-1),
    }];
  })).values()].filter(option => option.name);
  const street = race.address.street?.trim();
  const venue = street && /\d/.test(street) && !/^(?:p\.?\s*o\.?\s*box|\d+\s+(?:test|sample|virtual)\b)/i.test(street)
    ? { street, postalCode: race.address.zipcode } : undefined;
  return {
    sourceName: "runsignup",
    externalId: String(race.race_id),
    externalUrl: race.url,
    name, date, city, state,
    distance: primary.distance,
    distanceOptions: [...new Set(edition.map(item => item.distance))],
    raceProgram: { venue, timeZone: race.timezone, options },
    distanceLabel: labels.join(", "),
    distanceMeters: primary.meters,
    surface: primary.surface,
    description,
    website: /^https:\/\//i.test(race.external_race_url ?? "") ? race.external_race_url! : race.url,
    registrationUrl: race.url,
    startTime: localTime(edition[0].start),
    registrationOpen: race.is_registration_open === "T" ? true : race.is_registration_open === "F" ? false : undefined,
    registrationDeadline: deadline,
    priceMin: race.is_registration_open === "T" && fees.length ? Math.min(...fees) : undefined,
    priceMax: race.is_registration_open === "T" && fees.length ? Math.max(...fees) : undefined,
  };
}

interface FetchOptions {
  startDate?: string;
  endDate?: string;
  modifiedSince?: string;
  maxPages?: number;
  caller?: Caller;
  onExcluded?: (externalId: string) => void;
}

// A stable, completed Eastern day of edits keeps pagination independent of
// the rolling "today" default. Keep each batch below the D1 invocation limit.
export const IMPORT_PAGE_SIZE = 5;
const MAX_PROVIDER_PAGE = 50;
const MAX_PROVIDER_RESULTS = 1000;
export async function fetchChangedRaces(
  caller: Caller, modified: string, page: number, now: Date, request = fetch,
) {
  // The saved page always represents five positions. RunSignup rejects page
  // numbers above 50, so request the smallest multiple of five that reaches
  // the same offset and process only the current slice of the response.
  if (!Number.isSafeInteger(page) || page < 1) throw new Error("Invalid import page");
  const batchesPerPage = Math.ceil(page / MAX_PROVIDER_PAGE);
  const pageSize = batchesPerPage * IMPORT_PAGE_SIZE;
  if (pageSize > MAX_PROVIDER_RESULTS) throw new Error("RunSignup daily result limit reached");
  const providerPage = Math.ceil(page / batchesPerPage);
  const sliceStart = ((page - 1) % batchesPerPage) * IMPORT_PAGE_SIZE;
  const offset = (days: number) =>
    new Date(Date.parse(modified) + days * 86400000).toISOString().slice(0, 10);
  const start = offset(1);
  const end = offset(548);
  const url = new URL(BASE_URL);
  url.search = new URLSearchParams({
    format: "json", country: "US", events: "T", include_event_days: "T", sort: "date ASC",
    start_date: start, end_date: end, search_start_date_only: "T",
    modified_since: modified, modified_on_or_before: modified,
    page: String(providerPage), results_per_page: String(pageSize),
  }).toString();
  const response = await providerRequest(url, caller, request);
  const listing = await response.json() as { races?: { race: RunSignupRace }[]; error?: unknown };
  if (listing?.error || !Array.isArray(listing?.races) || listing.races.length > pageSize) {
    throw new Error("Invalid RunSignup page");
  }
  const batch = listing.races.slice(sliceStart, sliceStart + IMPORT_PAGE_SIZE);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(now);
  const records = new Map<string, RawRaceRecord>();
  for (const item of batch) {
    if (!item?.race?.race_id) throw new Error("Missing external race ID");
    const record = transformRace(item.race, now);
    if (record && record.date >= start && record.date >= today && record.date <= end) {
      records.set(record.externalId, record);
    }
  }
  return { fetched: batch.length, records: [...records.values()] };
}

export async function fetchRacesByState(state: string, options: FetchOptions = {}): Promise<RawRaceRecord[]> {
  if (!options.caller) throw new Error("Registered RunSignup caller required");
  if (!US_STATES.includes(state)) throw new Error(`Unknown U.S. state: ${state}`);
  const records = new Map<string, RawRaceRecord>();
  const pageSize = 200;
  const start = options.startDate ?? new Date().toISOString().slice(0, 10);
  const end = options.endDate ?? new Date(Date.parse(start) + 548 * 86_400_000).toISOString().slice(0, 10);
  const maxPages = Math.min(options.maxPages ?? 5, 5);
  for (let page = 1; page <= maxPages; page++) {
    const query = new URLSearchParams({
      format: "json", country: "US", state, page: String(page), results_per_page: String(pageSize),
      events: "T", include_event_days: "T", start_date: start, end_date: end, search_start_date_only: "T",
    });
    if (options.modifiedSince) query.set("modified_since", options.modifiedSince);
    const url=new URL(BASE_URL);
    url.search=query.toString();
    if (!options.caller.acquire) throw new Error("Missing provider queue");
    const release=await options.caller.acquire();
    let listing:{races?:{race:RunSignupRace}[]};
    try {
      const response=await providerRequest(url,options.caller);
      listing=await response.json() as typeof listing;
    } finally { await release(); }
    if (!Array.isArray(listing.races)) throw new Error(`RunSignup omitted race data for ${state} page ${page}`);
    for (const { race } of listing.races) {
      const record = transformRace(race);
      if (!record) {
        if (raceDate(race.next_date) && race.address?.state === state) options.onExcluded?.(String(race.race_id));
        continue;
      }
      if (record.state === state && record.date >= start && record.date <= end) {
        records.set(record.externalId, record);
      }
    }
    if (listing.races.length < pageSize) return [...records.values()];
    await new Promise(resolve => setTimeout(resolve, 450));
  }
  throw new Error("Provider page limit reached. Check approved incremental sync settings.");
}

export async function fetchAllStates(options: Omit<FetchOptions, "maxPages"> & {
  states?: string[];
  maxPagesPerState?: number;
  onStateComplete?: (state: string, count: number) => void;
} = {}): Promise<RawRaceRecord[]> {
  const records: RawRaceRecord[] = [];
  for (const state of options.states ?? US_STATES) {
    const races = await fetchRacesByState(state, { ...options, maxPages: options.maxPagesPerState });
    records.push(...races);
    options.onStateComplete?.(state, races.length);
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  return records;
}
