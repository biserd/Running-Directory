import { seasonal } from "@shared/offering";
import { hasRaceListingValue } from "@shared/race-program";
import { isTrackedField } from "@shared/provenance";
import { computeQualityScore, generateHashKey, normalizeLocationKey, normalizeName } from "./normalize";
import type { RawRaceRecord } from "./pipeline";
import { providerRequest, type Caller } from "./provider";
import { transformRace, US_STATES } from "./runsignup";

// One public, state-scoped provider page. Never request participant data.
export const YEAR_PAGE_SIZE = 100;
export async function fetch2027Page(caller: Caller, state: string, page: number, now: Date, request = fetch,
  from = "2027-01-01") {
  if (!US_STATES.includes(state) || !Number.isInteger(page) || page < 1 || page > 10 ||
      !/^2027-\d\d-\d\d$/.test(from) || from > "2027-12-31") {
    throw new Error("Invalid 2027 calendar page");
  }
  const url = new URL("https://api.runsignup.com/rest/races");
  url.search = new URLSearchParams({
    format: "json", country: "US", state, events: "T", include_event_days: "T",
    start_date: from, end_date: "2027-12-31", search_start_date_only: "T",
    sort: "date ASC", page: String(page), results_per_page: String(YEAR_PAGE_SIZE),
  }).toString();
  const response = await providerRequest(url, caller, request);
  const data = await response.json() as { error?: unknown; races?: { race: Parameters<typeof transformRace>[0] }[] };
  if (data?.error || !Array.isArray(data?.races) || data.races.length > YEAR_PAGE_SIZE) throw new Error("Invalid calendar data");
  const records = new Map<string, RawRaceRecord>();
  const today = new Intl.DateTimeFormat("en-CA", {timeZone:"America/New_York"}).format(now);
  for (const item of data.races) {
    if (!item?.race?.race_id) throw new Error("Missing race ID");
    const r = transformRace(item.race, now);
    if (r && r.state === state && r.date.startsWith("2027-") && r.date >= from && r.date >= today &&
        hasRaceListingValue({...r, distance:r.distance ?? "Other"}) &&
        !/\b(?:virtual only|test event|practice registration)\b/i.test(r.name)) records.set(r.externalId,r);
  }
  return {fetched:data.races.length, records:[...records.values()]};
}

// The public feed supports ten 100-result pages per date range. Include
// the last date again to cover a day split across two pages. The item
// ledger excludes any IDs already written in this run.
export async function calendarWindow(db:D1Database, run:string, state:string, page:number) {
  const offset = Math.floor((page-1)/10)*10;
  if (!offset) return {page, from:"2027-01-01"};
  const row = await db.prepare(`SELECT max(r.date) AS boundary FROM rsu_year_items i
    JOIN races r ON r.id=i.race_id WHERE i.run=? AND i.state=? AND i.page BETWEEN ? AND ?`)
    .bind(run,state,offset-9,offset).first<{boundary:string|null}>();
  if (!row?.boundary?.startsWith("2027-")) throw new Error("No confirmed date for next calendar window");
  return {page:page-offset,from:row.boundary};
}

function prepare(r: RawRaceRecord) {
  const normalized = normalizeName(r.name);
  const location = normalizeLocationKey(r.city, r.state);
  const slugify = (v:string) => v.toLowerCase().replace(/['’]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const name = slugify(r.name);
  const place = slugify(r.city+"-"+r.state);
  const slug = (name.includes(place) ? name : name+"-"+place).slice(0,80).replace(/-+$/,"");
  const fields = Object.fromEntries(Object.entries(r).filter(([k,v])=>isTrackedField(k) && v != null)
    .map(([k,v])=>[k,JSON.stringify(v)]));
  return {...r, slug, normalized, location, hash:generateHashKey(normalized,location,r.date),
    quality:computeQualityScore(r), ...seasonal(r.name,r.date), fields};
}

// Stage and clear records inside the same D1 transaction. Only the page totals
// and race IDs survive. A replay after a lost acknowledgement cannot reclassify
// newly created races as updates or leave a partial source link.
export async function initCalendar(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS rsu_year_pages (
      run TEXT, state TEXT, page INTEGER, fetched INTEGER, eligible INTEGER,
      created INTEGER, updated INTEGER, finished INTEGER, PRIMARY KEY(run,state,page))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS rsu_year_items (
      run TEXT, external_id TEXT, race_id INTEGER, state TEXT, page INTEGER, created INTEGER,
      PRIMARY KEY(run,external_id), UNIQUE(run,race_id))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS rsu_year_stage (
      external_id TEXT PRIMARY KEY, source_id INTEGER NOT NULL, target INTEGER, slug TEXT UNIQUE,
      state_id INTEGER, city_id INTEGER, doc TEXT NOT NULL)`),
    db.prepare("CREATE INDEX IF NOT EXISTS source_records_external_idx ON source_records(source_id,external_id)"),
    db.prepare("CREATE INDEX IF NOT EXISTS rsu_year_page_idx ON rsu_year_items(run,state,page)"),
    db.prepare("CREATE INDEX IF NOT EXISTS races_registration_idx ON races(registration_url)"),
  ]);
}

export type PageStats = {fetched:number; eligible:number; created:number; updated:number};
export function priorPage(db: D1Database, run:string, state:string, page:number) {
  return db.prepare("SELECT fetched,eligible,created,updated FROM rsu_year_pages WHERE run=? AND state=? AND page=?")
    .bind(run,state,page).first<PageStats>();
}

export async function saveCalendarPage(db:D1Database, run:string, state:string, page:number,
  fetched:number, records:RawRaceRecord[], stamp:number) {
  if (records.length>fetched || records.some(r=>r.state!==state || !r.date.startsWith("2027-") || r.sourceName!=="runsignup")) {
    throw new Error("Unscoped calendar page");
  }
  const statements = calendarWrites(db, "rsu_year_items", run, records, stamp);
  statements.push(
    db.prepare(`INSERT INTO rsu_year_items(run,external_id,race_id,state,page,created)
      SELECT ?,t.external_id,r.id,?,?,t.target IS NULL FROM rsu_year_stage t JOIN races r ON r.slug=t.slug`).bind(run,state,page),
    db.prepare(`INSERT INTO rsu_year_pages(run,state,page,fetched,eligible,created,updated,finished)
      SELECT ?,?,?,?,?,count(*) FILTER (WHERE target IS NULL),count(target),? FROM rsu_year_stage`)
      .bind(run,state,page,fetched,records.length,stamp),
    db.prepare("DELETE FROM rsu_year_stage"),
  );
  await db.batch(statements);
  return (await priorPage(db,run,state,page))!;
}

// The caller must append its item ledger, counters and stage cleanup to
// these statements and execute the whole list in a single D1 batch.
export function calendarWrites(db: D1Database, items: "rsu_year_items" | "rsu_daily_items",
  run: string, records: RawRaceRecord[], stamp: number) {
  const rows=records.map(prepare);
  const statements = [db.prepare("DELETE FROM rsu_year_stage")];
  // A pre-existing mapping always wins. Do not create a second listing for
  // a matching registration URL or a same-day race at the same location.
  for(let i=0;i<rows.length;i+=15) {
    statements.push(db.prepare(`INSERT INTO rsu_year_stage(external_id,source_id,target,slug,state_id,city_id,doc)
      SELECT j.value->>'externalId', s.id, r.id,
        coalesce(r.slug, CASE WHEN collision.id IS NULL THEN j.value->>'slug'
          ELSE substr(j.value->>'slug',1,64)||'-rsu-'||(j.value->>'externalId') END),
        st.id,(SELECT c.id FROM cities c WHERE c.state_id=st.id AND lower(c.name)=lower(j.value->>'city') LIMIT 1),j.value
      FROM json_each(?) j JOIN sources s ON s.name='runsignup'
      LEFT JOIN states st ON st.abbreviation=j.value->>'state'
      LEFT JOIN source_records sr ON sr.source_id=s.id AND sr.external_id=j.value->>'externalId'
      LEFT JOIN races r ON r.id=sr.canonical_race_id
      LEFT JOIN races collision ON collision.slug=j.value->>'slug'
      WHERE NOT EXISTS (SELECT 1 FROM ${items} x WHERE x.run=? AND x.external_id=j.value->>'externalId')
        AND ((sr.id IS NULL AND (collision.id IS NULL OR
          (collision.date<>j.value->>'date' AND collision.is_claimed=0 AND collision.organizer_id IS NULL))
          AND NOT EXISTS (SELECT 1 FROM races a WHERE a.registration_url=j.value->>'registrationUrl')
          AND NOT EXISTS (SELECT 1 FROM races a WHERE a.date=j.value->>'date' AND a.state=j.value->>'state'
            AND lower(a.city)=lower(j.value->>'city') AND lower(a.name)=lower(j.value->>'name')))
        OR (r.id IS NOT NULL AND r.state=j.value->>'state' AND r.date<=j.value->>'date'
          AND (r.is_active=1 OR r.date<date('now')) AND r.is_claimed=0 AND r.organizer_id IS NULL
          AND NOT EXISTS (SELECT 1 FROM race_claims c WHERE c.race_id=r.id AND c.status IN ('pending','verified','approved'))
          AND NOT EXISTS (SELECT 1 FROM source_records a WHERE a.canonical_race_id=r.id AND a.id<>sr.id)))
      ON CONFLICT(slug) DO NOTHING`).bind(JSON.stringify(rows.slice(i,i+15)),run));
  }
  statements.push(
    db.prepare(`INSERT INTO race_occurrences(race_id,start_date,start_time,year,month,price_min,price_max,status,
      course_elevation_gain_m,course_profile_url,last_modified_at)
      SELECT r.id,r.date,r.start_time,CAST(substr(r.date,1,4) AS INTEGER),CAST(substr(r.date,6,2) AS INTEGER),
        r.price_min,r.price_max,CASE WHEN r.date<date('now') THEN 'completed' ELSE 'rescheduled' END,
        r.elevation_gain_m,r.elevation_profile_url,?
      FROM rsu_year_stage t JOIN races r ON r.id=t.target WHERE r.date<>t.doc->>'date'
      ON CONFLICT(race_id,start_date) DO NOTHING`).bind(stamp),
    db.prepare(`INSERT INTO races(slug,name,date,city,state,distance,surface,elevation,description,website,registration_url,
      start_time,city_id,state_id,distance_meters,distance_label,distance_options,race_program,is_active,quality_score,
      first_seen_at,last_seen_at,price_min,price_max,registration_open,registration_deadline,is_turkey_trot,is_halloween,
      is_jingle_bell,source_url,last_verified_at)
      SELECT d.slug,d.doc->>'name',d.doc->>'date',d.doc->>'city',d.doc->>'state',d.doc->>'distance',d.doc->>'surface',
        'Unknown',d.doc->>'description',d.doc->>'website',d.doc->>'registrationUrl',d.doc->>'startTime',d.city_id,d.state_id,
        d.doc->>'distanceMeters',d.doc->>'distanceLabel',d.doc->>'distanceOptions',d.doc->>'raceProgram',1,d.doc->>'quality',
        ?1,?1,d.doc->>'priceMin',d.doc->>'priceMax',d.doc->>'registrationOpen',d.doc->>'registrationDeadline',
        d.doc->>'isTurkeyTrot',d.doc->>'isHalloween',d.doc->>'isJingleBell',d.doc->>'externalUrl',?1
      FROM rsu_year_stage d
      WHERE d.target IS NOT NULL OR NOT EXISTS(SELECT 1 FROM races other WHERE other.slug=d.slug)
      ON CONFLICT(slug) DO UPDATE SET name=excluded.name,date=excluded.date,city=excluded.city,
        city_id=CASE WHEN races.city=excluded.city THEN coalesce(races.city_id,excluded.city_id) ELSE excluded.city_id END,
        state_id=coalesce(races.state_id,excluded.state_id),distance=excluded.distance,surface=excluded.surface,
        description=coalesce(excluded.description,races.description),website=excluded.website,
        registration_url=excluded.registration_url,start_time=excluded.start_time,distance_meters=excluded.distance_meters,
        distance_label=excluded.distance_label,distance_options=excluded.distance_options,race_program=excluded.race_program,
        is_active=1,quality_score=max(races.quality_score,excluded.quality_score),last_seen_at=?1,
        price_min=excluded.price_min,price_max=excluded.price_max,registration_open=excluded.registration_open,
        registration_deadline=excluded.registration_deadline,is_turkey_trot=excluded.is_turkey_trot,
        is_halloween=excluded.is_halloween,is_jingle_bell=excluded.is_jingle_bell,
        source_url=excluded.source_url,last_verified_at=?1
      WHERE races.id=(SELECT target FROM rsu_year_stage WHERE slug=excluded.slug)`).bind(stamp),
    db.prepare(`DELETE FROM rsu_year_stage WHERE NOT EXISTS (
      SELECT 1 FROM races r WHERE r.slug=rsu_year_stage.slug AND r.last_verified_at=?
      AND (r.id=rsu_year_stage.target OR (rsu_year_stage.target IS NULL AND r.first_seen_at=?)))`).bind(stamp,stamp),
    db.prepare(`UPDATE source_records AS sr SET external_url=t.doc->>'externalUrl',normalized_name=t.doc->>'normalized',
      normalized_location_key=t.doc->>'location',normalized_date=t.doc->>'date',hash_key=t.doc->>'hash',
      fetched_at=?1,last_modified_at=?1 FROM rsu_year_stage t
      WHERE sr.source_id=t.source_id AND sr.external_id=t.external_id AND sr.canonical_race_id=t.target`).bind(stamp),
    db.prepare(`INSERT INTO source_records(source_id,external_id,external_url,normalized_name,normalized_location_key,
      normalized_date,hash_key,canonical_race_id,fetched_at,last_modified_at)
      SELECT t.source_id,t.external_id,t.doc->>'externalUrl',t.doc->>'normalized',t.doc->>'location',
        t.doc->>'date',t.doc->>'hash',r.id,?1,?1 FROM rsu_year_stage t JOIN races r ON r.slug=t.slug
      WHERE t.target IS NULL`).bind(stamp),
    db.prepare(`INSERT INTO race_field_provenance(race_id,field_name,source_key,value,confidence,observed_at)
      SELECT r.id,f.key,'runsignup',f.value,100,? FROM rsu_year_stage t JOIN races r ON r.slug=t.slug,
        json_each(t.doc,'$.fields') f WHERE true
      ON CONFLICT(race_id,field_name,source_key) DO UPDATE SET value=excluded.value,confidence=100,
        observed_at=excluded.observed_at`).bind(stamp),
  );
  return statements;
}
