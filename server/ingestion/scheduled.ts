import { sql } from "drizzle-orm";
import { db } from "../db";
import { reserveFeed } from "./feed-lease";
import { fetchChangedRaces, IMPORT_PAGE_SIZE } from "./runsignup";
import { processRaceImport } from "./pipeline";

type Credentials = Pick<Env, "RUNSIGNUP_CALLER_TOKEN" | "RUNSIGNUP_CALLER_SECRET">;
type Cursor = { modified: string; page: number; tick: number };
const eastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });
function shift(day: string, delta: number) {
  return new Date(Date.parse(day) + delta * 86400000).toISOString().slice(0, 10);
}

// Never run the all-states backfill or a stale-listing sweep on a partial feed.
export async function runScheduledImport(env: Credentials, scheduledTime: number) {
  const token = env.RUNSIGNUP_CALLER_TOKEN?.trim();
  const secret = env.RUNSIGNUP_CALLER_SECRET?.trim();
  if (!token || !secret) return { status: "awaiting_credentials" };

  const release = await reserveFeed();
  try {
    await db.run(sql`CREATE TABLE IF NOT EXISTS runsignup_sync (
      id INTEGER PRIMARY KEY CHECK (id=1), modified TEXT NOT NULL, page INTEGER NOT NULL,
      tick INTEGER NOT NULL, fetched INTEGER NOT NULL, created INTEGER NOT NULL,
      updated INTEGER NOT NULL, skipped INTEGER NOT NULL
    )`);
    const cursor = await db.get<Cursor>(sql`SELECT modified,page,tick FROM runsignup_sync WHERE id=1`);
    if (!cursor) {
      await db.run(sql`CREATE INDEX IF NOT EXISTS source_records_external_idx
        ON source_records(source_id, external_id)`);
    }
    const now = new Date(scheduledTime);
    const yesterday = shift(eastern.format(now), -1);
    const modified = cursor?.modified ?? yesterday;
    const page = cursor?.page ?? 1;
    if (modified > yesterday || (cursor && cursor.tick >= scheduledTime)) {
      return { status: "already_checked" };
    }

    const { fetched, records } = await fetchChangedRaces({ token, secret }, modified, page, now);
    const stats = records.length ? await processRaceImport(records)
      : { created: 0, updated: 0, skipped: 0, errors: [] };
    if (stats.errors.length) throw new Error("Feed batch incomplete");
    const done = fetched < IMPORT_PAGE_SIZE;
    const nextDay = done ? shift(modified, 1) : modified;
    const nextPage = done ? 1 : page + 1;
    const skipped = stats.skipped + fetched - records.length;
    // Advance only after all writes finish. Retries match on source and race ID.
    await db.run(sql`INSERT INTO runsignup_sync(id,modified,page,tick,fetched,created,updated,skipped)
      VALUES (1,${nextDay},${nextPage},${scheduledTime},${fetched},${stats.created},${stats.updated},${skipped})
      ON CONFLICT(id) DO UPDATE SET modified=excluded.modified,page=excluded.page,tick=excluded.tick,
        fetched=fetched+excluded.fetched,created=created+excluded.created,
        updated=updated+excluded.updated,skipped=skipped+excluded.skipped`);
    return { status: "ok", modified, page, fetched, created: stats.created, updated: stats.updated, skipped };
  } finally {
    await release();
  }
}
