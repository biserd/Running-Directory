import { reserveFeed } from "./feed-lease";
import { calendarWrites, initCalendar } from "./annual";
import { changeWindow, fetchChangedRaces, retryWindow, shiftDay, type ChangeWindow } from "./runsignup";

type Credentials = Pick<Env, "DB" | "RUNSIGNUP_CALLER_TOKEN" | "RUNSIGNUP_CALLER_SECRET">;
type Cursor = { modified: string; page: number; next_window: string | null };
type Counts = { fetched:number; created:number; updated:number; skipped:number };
const eastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });

export async function initDaily(db: D1Database) {
  await initCalendar(db);
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS runsignup_sync (
      id INTEGER PRIMARY KEY CHECK (id=1), modified TEXT NOT NULL, page INTEGER NOT NULL,
      tick INTEGER NOT NULL, fetched INTEGER NOT NULL, created INTEGER NOT NULL,
      updated INTEGER NOT NULL, skipped INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS rsu_daily_pages (
      modified TEXT NOT NULL, page INTEGER NOT NULL, workflow TEXT NOT NULL, step INTEGER NOT NULL,
      next_window TEXT, fetched INTEGER NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
      finished INTEGER NOT NULL, PRIMARY KEY(modified,page), UNIQUE(workflow,step)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS rsu_daily_items (
      run TEXT NOT NULL, external_id TEXT NOT NULL, race_id INTEGER NOT NULL,
      page INTEGER NOT NULL, created INTEGER NOT NULL,
      PRIMARY KEY(run,external_id), UNIQUE(run,race_id)
    )`),
  ]);
  if (!await db.prepare("SELECT id FROM sources WHERE name='runsignup'").first()) {
    throw new Error("Missing RunSignup source");
  }
}

function committed(db: D1Database, workflow: string, step: number) {
  return db.prepare(`SELECT fetched,created,updated,fetched-created-updated AS skipped
    FROM rsu_daily_pages WHERE workflow=? AND step=?`).bind(workflow,step).first<Counts>();
}

// A modification day, not a Workflow instance, owns the deduplication key.
// The same race may legitimately change again on the following day.
export async function runScheduledImport(env: Credentials, scheduledTime: number, workflow: string, step: number, attempt = 1) {
  const token = env.RUNSIGNUP_CALLER_TOKEN?.trim();
  const secret = env.RUNSIGNUP_CALLER_SECRET?.trim();
  if (!token || !secret) return { status: "awaiting_credentials" } as const;

  const db = env.DB;
  const release = await reserveFeed();
  try {
    const prior = await committed(db,workflow,step);
    if (prior) return { status:"ok", ...prior } as const;

    const cursor = await db.prepare(`SELECT s.modified,s.page,p.next_window
      FROM runsignup_sync s LEFT JOIN rsu_daily_pages p
        ON p.modified=s.modified AND p.page=s.page-1 WHERE s.id=1`).first<Cursor>();
    const now = new Date(scheduledTime);
    const yesterday = shiftDay(eastern.format(now), -1);
    const modified = cursor?.modified ?? yesterday;
    const page = cursor?.page ?? 1;
    if (modified > yesterday) return { status: "already_checked" } as const;

    const saved: ChangeWindow = cursor?.next_window ? JSON.parse(cursor.next_window) : changeWindow(modified);
    const window = attempt > 1 ? retryWindow(saved) : saved;
    const { fetched, records, next } = await fetchChangedRaces({token,secret},modified,window,now);
    const stamp = Date.now();
    const statements: D1PreparedStatement[] = [];
    if (page > 1 && !cursor?.next_window) {
      // An old five-row offset cannot be translated to a stable position
      // after days of source edits. Replay its date, protecting writes made
      // by that partial run. Page zero is never included in new totals.
      statements.push(db.prepare(`INSERT OR IGNORE INTO rsu_daily_items(run,external_id,race_id,page,created)
        SELECT c.modified,sr.external_id,r.id,0,0 FROM runsignup_sync c
        JOIN sources s ON s.name='runsignup' JOIN source_records sr ON sr.source_id=s.id
        JOIN races r ON r.id=sr.canonical_race_id
        WHERE c.id=1 AND c.modified=? AND c.page=? AND sr.external_id IS NOT NULL
          AND sr.last_modified_at BETWEEN unixepoch(c.modified,'+1 day')*1000 AND c.tick+180000
          AND r.last_seen_at BETWEEN unixepoch(c.modified,'+1 day')*1000 AND c.tick+180000`)
        .bind(modified,page));
    }
    // D1 commits or rolls back the races, source links, prior editions,
    // page receipt and next cursor together, including for an empty result.
    statements.push(
      ...calendarWrites(db,"rsu_daily_items",modified,records,stamp),
      db.prepare(`INSERT INTO rsu_daily_items(run,external_id,race_id,page,created)
        SELECT ?,t.external_id,r.id,?,t.target IS NULL
        FROM rsu_year_stage t JOIN races r ON r.slug=t.slug`).bind(modified,page),
      db.prepare(`INSERT INTO rsu_daily_pages(modified,page,workflow,step,next_window,fetched,created,updated,finished)
        SELECT ?,?,?,?,?,?,count(*) FILTER (WHERE target IS NULL),count(target),? FROM rsu_year_stage`)
        .bind(modified,page,workflow,step,next ? JSON.stringify(next) : null,fetched,stamp),
      db.prepare(`INSERT INTO runsignup_sync(id,modified,page,tick,fetched,created,updated,skipped)
        SELECT 1,?,?,finished,fetched,created,updated,fetched-created-updated
        FROM rsu_daily_pages WHERE workflow=? AND step=?
        ON CONFLICT(id) DO UPDATE SET modified=excluded.modified,page=excluded.page,tick=excluded.tick,
          fetched=fetched+excluded.fetched,created=created+excluded.created,
          updated=updated+excluded.updated,skipped=skipped+excluded.skipped`)
        .bind(next ? modified : shiftDay(modified,1),next ? page+1 : 1,workflow,step),
      db.prepare("DELETE FROM rsu_year_stage"),
    );
    await db.batch(statements);
    const result = await committed(db,workflow,step);
    if (!result) throw new Error("Missing daily page receipt");
    return { status:"ok", ...result } as const;
  } finally {
    await release();
  }
}
