# RunSignup race calendar import

The production Cloudflare Worker `running-directory` reads the public
[Get Races](https://runsignup.com/API/races/GET) feed. It uses caller
identification only. Never enter account passwords, private race keys or
participant credentials.

## Activation

1. Open [API Caller Registration](https://runsignup.com/API/ApiKeys).
   Rotate any exposed caller password. Coordinate other apps using the same
   caller before rotation.
2. In Cloudflare Workers & Pages, open `running-directory` → Settings →
   Variables and Secrets. Set both values as **Secret** on the current
   production code. Use `RUNSIGNUP_CALLER_TOKEN` for the caller ID and
   `RUNSIGNUP_CALLER_SECRET` for its new password. Save and deploy.
   Keep them out of Git, logs, screenshots and chat. Never promote old
   staged credential versions.
3. Inspect the next `runsignup_import` event and its Cloudflare Workflow
   instance. The Worker starts one daily job at 10:15 UTC (5:15 a.m. EST,
   6:15 a.m. EDT). It drains outstanding completed Eastern days in sequence.
   Missing credentials stop the workflow before any provider requests.
   The separate hourly alert trigger is unchanged.
4. Confirm provider connectivity with the read-only Workflow input
   `{"mode":"check"}` when needed. It fetches the first daily page and
   returns only the date and count, without changing the database.
5. Confirm a successful page in the D1 console. The cursor points to the
   next page, and counts are cumulative. Verify a changed public race against
   its organizer and confirm claimed listings are unchanged.

```sql
SELECT modified, page, datetime(tick / 1000, 'unixepoch') AS last_success_utc,
       fetched, created, updated, skipped
FROM runsignup_sync WHERE id = 1
```

## Scope

The importer starts with the last complete Eastern day of provider changes,
then advances a day at a time. Each daily step processes up to five US listings
in the upcoming 18-month window, with one request in flight. The saved page
counts five-record batches. After batch 50, the importer requests larger
provider pages and selects only the matching five positions to stay within
RunSignup's 50-page limit. The admin and
scheduled paths share a D1 lease. Failed pages keep their place. A partial
refresh never removes listings. Earlier records require a separate backfill.

Imported races support the public directory. Keep these records out of
external API, MCP, export and paid report data. The hourly alert job has
a separate trigger. No admin API key is needed for the scheduled job.
## Full 2027 U.S. calendar

The one-time control-plane job uses the same registered caller. Start it with
`wrangler workflows trigger running-directory-calendar '{"mode":"usa-2027"}'`
and retain the instance ID. Inspect that instance before any restart. An
incomplete job can resume with the same instance ID and saved page ledger.
Avoid starting another job for the same calendar while a run is active.

The job requests January 1 through December 31 for each state and D.C.
without a modification filter. After ten full pages it starts a narrower date
range on the last confirmed race date. Counts of fetched rows can include
overlap at that boundary. New and refreshed counts are distinct by source ID
and race ID. The importer checks the actual event date, public listing
quality and location, preserves organizer-controlled records and older
editions, and commits the source mapping and field provenance with the race.
No other listings are deactivated. The annual scan never advances the
incremental checkpoint. A finished run has 51 terminal pages under 100 rows.

```sql
SELECT run, count(DISTINCT state) AS regions, sum(fetched) AS fetched,
       sum(created) AS created, sum(updated) AS updated,
       sum(fetched-created-updated) AS skipped,
       sum(fetched<100) AS terminal_pages
FROM rsu_year_pages GROUP BY run;
```

Verify public navigation with `node script/verify-race-guides.mjs`. To check
the changed records against the live guide links and race sitemap, pass a
JSON array of public slugs, region slugs and creation flags (`slug`, `region`,
`created`) to `node script/verify-calendar-links.mjs path-to-rows.json`.

Review the [API contract](https://runsignup.com/About-Us/APIDeveloper-Contract)
and [change log](https://runsignup.com/API/ChangeLog) when maintaining the integration.
