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
3. Inspect the next `runsignup_import` event in Worker logs. The scheduled
   job checks at minutes 07, 22, 37 and 52 UTC. Missing credentials produce
   `awaiting_credentials` with no network or database operations. Removing
   the caller secret pauses the importer.
4. Confirm a successful page in the D1 console. The cursor points to the
   next page, and counts are cumulative. Verify a changed public race against
   its organizer and confirm claimed listings are unchanged.

```sql
SELECT modified, page, datetime(tick / 1000, 'unixepoch') AS last_success_utc,
       fetched, created, updated, skipped
FROM runsignup_sync WHERE id = 1
```

## Scope

The importer starts with the last complete Eastern day of provider changes,
then advances a day at a time. Each tick processes at most five US listings
in the upcoming 18-month window, with one request in flight. The saved page
counts five-record batches. After batch 50, the importer requests larger
provider pages and selects only the matching five positions to stay within
RunSignup's 50-page limit. The admin and
scheduled paths share a D1 lease. Failed pages keep their place. A partial
refresh never removes listings. Earlier records require a separate backfill.

Imported races support the public directory. Keep these records out of
external API, MCP, export and paid report data. The hourly alert job has
a separate trigger. No admin API key is needed for the scheduled job.
Review the [API contract](https://runsignup.com/About-Us/APIDeveloper-Contract)
and [change log](https://runsignup.com/API/ChangeLog) when maintaining the integration.
