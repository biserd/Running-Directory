import { sql } from "drizzle-orm";
import { db } from "../db";

// Admin requests and the scheduled import share the same cross-isolate lease.
export async function reserveFeed() {
  const owner = crypto.randomUUID();
  await db.run(sql`CREATE TABLE IF NOT EXISTS provider_lease (
    provider TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL
  )`);
  const lease = await db.get(sql`INSERT INTO provider_lease(provider,owner,expires)
    VALUES ('runsignup',${owner},unixepoch()+180)
    ON CONFLICT(provider) DO UPDATE SET owner=excluded.owner, expires=excluded.expires
    WHERE provider_lease.expires < unixepoch() RETURNING owner`);
  if (!lease) throw new Error("Provider busy");
  return async () => {
    await db.run(sql`DELETE FROM provider_lease WHERE provider='runsignup' AND owner=${owner}`);
  };
}
