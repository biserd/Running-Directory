import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { getTableColumns, getTableName } from "drizzle-orm";
import { fetchChangedRaces, transformRace } from "./runsignup";
import { races, raceClaims, raceOccurrences, sources, sourceRecords, raceFieldProvenance } from "../../shared/schema";

test("clock-only starts require the matching event day and Eastern registration window", () => {
  const sample = {
    race_id:"11", name:"Park 5K", url:"https://runsignup.com/Race/NY/Example/Park",
    next_date:"04/16/2027", address:{country_code:"US",city:"Example",state:"NY"},
    is_registration_open:"T", race_event_days:[{race_event_days_id:3,start_date:"4/16/2027 00:00"}],
    events:[{race_event_days_id:3,event_type:"Running",name:"Park 5K",start_time:"1:20 PM",
      registration_periods:[{registration_opens:"4/1/2027 12:00 AM",registration_closes:"4/15/2027 11:59 PM",race_fee:"$25.00"}]}],
  };
  const result = transformRace(sample,new Date("2027-04-02T12:00:00Z"));
  assert.equal(result?.startTime,"1:20 PM");
  assert.equal(result?.priceMin,25);
  assert.equal(transformRace({...sample,race_event_days:[]}),null);
  assert.equal(transformRace({...sample,is_private_race:"T"}),null);
  assert.equal(transformRace({...sample,is_draft_race:"T"}),null);
});

test("a five-record cursor survives the provider page cap, partial tails and exact multiples", async () => {
  const now = new Date("2026-12-13T14:07Z");
  const caller = {token:"fixture",secret:"fixture"};
  let total = 335;
  const request: typeof fetch = async input => {
    const params = new URL(String(input)).searchParams;
    const page = Number(params.get("page"));
    const size = Number(params.get("results_per_page"));
    assert.ok(page >= 1 && page <= 50 && size <= 1000);
    const offset = (page - 1) * size;
    return Response.json({races:Array.from({length:Math.max(0,Math.min(total-offset,size))},(_,i)=>({
      race:{race_id:offset+i+1,name:"Park 5K",next_date:"04/16/2027",
        address:{country_code:"US",city:"Example",state:"NY"},url:"https://runsignup.com/Race/NY/Example/Park",
        events:[{name:"5K",event_type:"running_race",start_time:"04/16/2027 09:00"}]},
    }))});
  };
  const get = (page:number) => fetchChangedRaces(caller,"2026-12-12",page,now,request);
  const ids = async (page:number) => (await get(page)).records.map(r=>Number(r.externalId));
  assert.deepEqual(await ids(50),[246,247,248,249,250]);
  assert.deepEqual(await ids(51),[251,252,253,254,255]);
  assert.deepEqual(await ids(52),[256,257,258,259,260]);
  assert.deepEqual(await ids(67),[331,332,333,334,335]);
  assert.equal((await get(68)).fetched,0);
  total = 503;
  assert.deepEqual(await ids(100),[496,497,498,499,500]);
  assert.deepEqual(await ids(101),[501,502,503]);
  assert.equal((await get(101)).fetched,3);
  await assert.rejects(get(10001),/daily result limit/);
});

test("scheduled RunSignup sync uses a bounded public page, preserves claims and resumes safely", async t => {
  const sql = new DatabaseSync(":memory:");
  t.after(() => sql.close());
  for (const table of [races, raceClaims, raceOccurrences, sources, sourceRecords, raceFieldProvenance]) {
    const columns = Object.values(getTableColumns(table)).map(column =>
      '"'+column.name+'" '+column.getSQLType()+(column.name === "id" ? " PRIMARY KEY" : ""));
    sql.exec("CREATE TABLE "+getTableName(table)+" ("+columns.join(",")+")");
  }
  sql.exec(`
    CREATE UNIQUE INDEX slug ON races(slug);
    CREATE UNIQUE INDEX occurrence ON race_occurrences(race_id,start_date);
    CREATE UNIQUE INDEX provenance ON race_field_provenance(race_id,field_name,source_key);
    INSERT INTO sources (id,name) VALUES (1,'runsignup'),(2,'manual');
  `);
  // Use the production Drizzle query builder with local SQLite, no Worker or network.
  const db = {
    prepare(query: string) {
      const stmt = sql.prepare(query);
      let args: any[] = [];
      return {
        bind(...params: any[]) { assert.ok(params.length<=100); args=params; return this; },
        async raw() { stmt.setReturnArrays(true); return stmt.all(...args); },
        async all() { stmt.setReturnArrays(false); return {results:stmt.all(...args)}; },
        async run() { return stmt.run(...args); },
      };
    },
    async batch(statements: any[]) { return Promise.all(statements.map(s=>s.all())); },
  };
  (globalThis as any).importTestDB = db;
  const hook = registerHooks({resolve(specifier,context,next) {
    if(specifier==="cloudflare:workers") return {shortCircuit:true,url:"data:text/javascript,export const env={DB:globalThis.importTestDB}"};
    return next(specifier,context);
  }});
  t.after(() => {hook.deregister(); delete (globalThis as any).importTestDB;});
  const {runScheduledImport} = await import("./scheduled");
  const {distributionStorage} = await import("../storage");
  const tick = Date.parse("2026-12-13T14:07Z");
  const credentials = {RUNSIGNUP_CALLER_TOKEN:"test-caller",RUNSIGNUP_CALLER_SECRET:"fixture-only"};
  const race = (id:number,day="04/16/2027") => ({race:{
    race_id:id, name:"Lake Loop "+id, next_date:day, url:"https://runsignup.com/Race/NY/Example/Race"+id,
    address:{city:"Example",state:"NY",country_code:"US"},
    events:[{name:"5K",start_time:day+" 09:30",event_type:"running_only"}],
  }});
  let response:any = {races:[race(1),race(2),race(3),race(4),race(5)]};
  const calls: URL[] = [];
  t.mock.method(globalThis,"fetch",async (url:URL,init:RequestInit)=>{
    calls.push(url);
    assert.equal(url.origin+url.pathname,"https://api.runsignup.com/rest/races");
    assert.equal(url.searchParams.get("rsu_api_reg"),credentials.RUNSIGNUP_CALLER_TOKEN);
    assert.equal(url.searchParams.get("country"),"US");
    assert.equal(url.searchParams.get("results_per_page"),"5");
    assert.equal(url.searchParams.get("modified_since"),"2026-12-12");
    assert.equal(url.searchParams.get("modified_on_or_before"),"2026-12-12");
    assert.equal(url.toString().includes(credentials.RUNSIGNUP_CALLER_SECRET),false);
    assert.equal(new Headers(init.headers).get("X-RSU-API-REG-SECRET"),credentials.RUNSIGNUP_CALLER_SECRET);
    assert.equal(init.redirect,"manual");
    return Response.json(response);
  });
  assert.equal((await runScheduledImport({},tick)).status,"awaiting_credentials");
  assert.equal(calls.length,0);
  assert.equal((await runScheduledImport(credentials,tick)).created,5);
  assert.equal((await runScheduledImport(credentials,tick)).status,"already_checked");
  assert.equal(calls.length,1);
  assert.equal((await distributionStorage.getRacesAdvanced({dateFrom:"2026-12-13"})).length,0);
  sql.exec(`UPDATE races SET is_claimed=0;
    UPDATE races SET is_claimed=1 WHERE id=1;
    INSERT INTO race_claims(race_id,status) VALUES(2,'pending');
    INSERT INTO source_records(source_id,canonical_race_id) VALUES(2,3);`);
  const next = tick+900000;
  response = {error:"no access"};
  await assert.rejects(runScheduledImport(credentials,next));
  assert.equal(sql.prepare("SELECT page FROM runsignup_sync").get()?.page,2);
  assert.equal(sql.prepare("SELECT count(*) n FROM provider_lease").get()?.n,0);
  response = {races:[1,2,3,4].map(id=>race(id,"04/18/2027"))};
  const second=await runScheduledImport(credentials,next);
  assert.equal(second.updated,1);
  assert.equal(second.skipped,3);
  assert.equal(calls.at(-1)?.searchParams.get("page"),"2");
  assert.deepEqual(sql.prepare("SELECT race_id FROM race_occurrences").all().map(r=>r.race_id),[4]);
  assert.equal(sql.prepare("SELECT count(*) n FROM races").get()?.n,5);
  assert.equal(sql.prepare("SELECT modified FROM runsignup_sync").get()?.modified,"2026-12-13");
  assert.equal((await runScheduledImport(credentials,next+900000)).status,"already_checked");
});
