import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { changeWindow, fetchChangedRaces, retryWindow, shiftDay, transformRace } from "./runsignup";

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

const race = (id:number,day="01/19/2027") => ({race:{
  race_id:id, name:"Lake Loop "+id, next_date:day, url:"https://runsignup.com/Race/NY/Example/Race"+id,
  address:{city:"Example",state:"NY",country_code:"US"},
  events:[{name:"1/2 Marathon",start_time:day+" 09:30",event_type:"running_only"}],
}});

test("fractional labels stay halves when the daily feed refreshes a corrected listing",()=>{
  for(const name of ["1/2 Marathon","½ Marathon","The Liquid Youth 1/2 Marathon","1 / 2 MARATHON"]){
    const r=race(42).race;
    r.events[0].name=name;
    const parsed=transformRace(r);
    assert.equal(parsed?.distance,"Half Marathon");
    assert.equal(parsed?.raceProgram?.options[0].meters,21098);
  }
});

test("bounded windows cover all 548 dates, including empty tails and a saturated single day",async()=>{
  const now=new Date("2026-12-17T17:00Z"), day="2026-12-14";
  const get=(w:ReturnType<typeof changeWindow>,data:unknown)=>fetchChangedRaces(
    {token:"fixture",secret:"fixture"},day,w,now,async()=>Response.json(data));
  let window:ReturnType<typeof changeWindow>|null=changeWindow(day);
  const dates:string[]=[];
  while(window){
    for(let d=window.from;d<=window.to;d=shiftDay(d,1))dates.push(d);
    window=(await get(window,{races:[]})).next;
  }
  assert.deepEqual(dates,Array.from({length:548},(_,i)=>shiftDay(day,i+1)));
  const limit={from:"2027-01-19",to:"2027-01-19",page:50};
  const full={races:Array.from({length:20},(_,i)=>race(i+1))};
  const smaller=retryWindow({...limit,page:3});
  assert.equal(smaller.page,9);
  assert.equal(smaller.size,5);
  assert.equal((await get(smaller,{races:full.races.slice(0,5)})).next?.page,10);
  assert.equal(retryWindow(smaller).page,9);
  assert.equal(retryWindow(limit).page,1);
  const split=await get(limit,full);
  assert.equal(split.next?.state,"AL");
  assert.equal((await get(split.next!,{races:[]})).next?.state,"AK");
  assert.equal((await get({...limit,state:"DC"},{races:[]})).next?.from,"2027-01-20");
  await assert.rejects(get({...limit,state:"NY"},full),/state and day/);
  await assert.rejects(get({...limit,page:51},full),/Invalid RunSignup change window/);
  await assert.rejects(get(limit,{}),/omitted/);
  await assert.rejects(get(limit,{races:[...full.races,race(101)]}),/Oversized/);
});

test("daily recovery replays a legacy offset, splits >1000 results, commits atomically and catches up",async t=>{
  const sql=new DatabaseSync(":memory:");
  t.after(()=>sql.close());
  for(const file of readdirSync("migrations").filter(f=>f.endsWith(".sql")).sort()){
    sql.exec(readFileSync("migrations/"+file,"utf8"));
  }
  sql.exec("INSERT INTO sources(name) VALUES('runsignup'),('manual')");
  let failCommit=false;
  const db = {
    prepare(query: string) {
      const prepare = () => sql.prepare(query);
      let args: any[] = [];
      return {
        bind(...params: any[]) { assert.ok(params.length<=100); args=params; return this; },
        first(){return prepare().get(...args)??null;},
        async raw() { const stmt=prepare(); stmt.setReturnArrays(true); return stmt.all(...args); },
        async all() { const stmt=prepare(); stmt.setReturnArrays(false); return {results:stmt.all(...args)}; },
        run() {
          if(failCommit && query.includes("INSERT INTO runsignup_sync"))throw new Error("lost write");
          const stmt=prepare();
          return query.includes("?1")?stmt.run({"?1":args[0]}):stmt.run(...args);
        },
      };
    },
    async batch(statements: any[]) {
      sql.exec("BEGIN");
      try{for(const s of statements)s.run();sql.exec("COMMIT");}
      catch(e){sql.exec("ROLLBACK");throw e;}
    },
  } as unknown as D1Database;
  (globalThis as any).importTestDB = db;
  const hook = registerHooks({resolve(specifier,context,next) {
    if(specifier==="cloudflare:workers") return {shortCircuit:true,url:"data:text/javascript,export const env={DB:globalThis.importTestDB}"};
    return next(specifier,context);
  }});
  t.after(() => {hook.deregister(); delete (globalThis as any).importTestDB;});
  const {initDaily,runScheduledImport}=await import("./scheduled");
  const {distributionStorage}=await import("../storage");
  const tick=Date.parse("2026-12-17T17:00Z");
  const credentials={DB:db,RUNSIGNUP_CALLER_TOKEN:"test-caller",RUNSIGNUP_CALLER_SECRET:"fixture-only"};
  const run=(step:number,workflow="recovery")=>runScheduledImport(credentials,tick,workflow,step);
  const value=(query:string)=>sql.prepare(query).get()?.n;
  await initDaily(db);
  const legacy=Date.parse("2026-12-15T10:15Z");
  sql.exec(`INSERT INTO runsignup_sync VALUES(1,'2026-12-14',201,${legacy},1000,1,0,999);
    INSERT INTO races(id,name,slug,date,city,state,distance,surface,elevation,last_seen_at)
      VALUES(1,'Saved','saved','2027-01-19','Example','NY','5K','Road','Unknown',${legacy});
    INSERT INTO source_records(source_id,external_id,canonical_race_id,last_modified_at)
      VALUES(1,'1',1,${legacy});`);
  let invalid=true,calls=0;
  const many=Array.from({length:1013},(_,i)=>race(i+1,i<600?"01/19/2027":"03/10/2027"));
  t.mock.method(globalThis,"fetch",async (url:URL,init:RequestInit)=>{
    calls++;
    const q=url.searchParams;
    assert.equal(url.origin+url.pathname,"https://api.runsignup.com/rest/races");
    assert.equal(q.get("rsu_api_reg"),credentials.RUNSIGNUP_CALLER_TOKEN);
    assert.equal(q.get("country"),"US");
    assert.equal(q.get("results_per_page"),"20");
    const day=q.get("modified_since");
    assert.equal(q.get("modified_on_or_before"),day);
    assert.equal(url.toString().includes(credentials.RUNSIGNUP_CALLER_SECRET),false);
    assert.equal(new Headers(init.headers).get("X-RSU-API-REG-SECRET"),credentials.RUNSIGNUP_CALLER_SECRET);
    assert.equal(init.redirect,"manual");
    if(invalid)return Response.json({error:"no access"});
    const page=Number(q.get("page"));
    assert.ok(page<=50 && page>=1);
    const list=day==="2026-12-14"?many:day==="2026-12-15"?[1,2,3,4].map(i=>race(i,"01/20/2027")):[];
    const match=list.filter(x=>{
      const date=new Date(x.race.next_date+" UTC").toISOString().slice(0,10);
      return date>=q.get("start_date")! && date<=q.get("end_date")!;
    });
    return Response.json({races:match.slice((page-1)*20,page*20)});
  });
  assert.equal((await runScheduledImport({DB:db},tick,"test",0)).status,"awaiting_credentials");
  assert.equal(calls,0);
  await assert.rejects(run(0),/rejected/);
  invalid=false;
  failCommit=true;
  await assert.rejects(run(0),/lost write/);
  assert.equal(value("SELECT count(*) n FROM races"),1);
  assert.equal(value("SELECT count(*) n FROM rsu_daily_pages"),0);
  assert.equal(value("SELECT page n FROM runsignup_sync"),201);
  assert.equal(value("SELECT count(*) n FROM provider_lease"),0);
  failCommit=false;
  const first=await run(0);
  assert.equal(first.created,19);
  assert.equal(value("SELECT name n FROM races WHERE id=1"),"Saved");
  assert.deepEqual(await run(0),first);
  assert.equal(calls,3);
  assert.equal((await distributionStorage.getRacesAdvanced({dateFrom:"2026-12-13"})).length,0);
  sql.exec(`UPDATE races SET is_claimed=1 WHERE id=1;
    INSERT INTO race_claims(race_id,claimer_email,status) VALUES(2,'test@example.com','pending');
    INSERT INTO source_records(source_id,canonical_race_id) VALUES(2,3);`);
  await initDaily(db);
  let step=0;
  while((await run(step++,"resume")).status!=="already_checked")assert.ok(step<150);
  assert.equal(value("SELECT modified n FROM runsignup_sync"),"2026-12-17");
  assert.equal(value("SELECT page n FROM runsignup_sync"),1);
  assert.equal(value("SELECT created n FROM runsignup_sync"),1013);
  assert.equal(value("SELECT updated n FROM runsignup_sync"),1);
  assert.equal(value("SELECT count(*) n FROM races"),1013);
  assert.equal(value("SELECT count(*) n FROM rsu_daily_items WHERE page=0"),1);
  assert.equal(value("SELECT count(*) n FROM rsu_daily_items WHERE page>0"),1013);
  assert.equal(value("SELECT count(*) n FROM rsu_year_pages"),0);
  assert.equal(value("SELECT fetched-created-updated-skipped n FROM runsignup_sync"),0);
  assert.deepEqual(sql.prepare("SELECT race_id FROM race_occurrences").all().map(r=>r.race_id),[4]);
  const count=calls;
  assert.equal((await run(0,"noop")).status,"already_checked");
  assert.equal(calls,count);
  const tomorrow=tick+86400000;
  assert.equal((await runScheduledImport(credentials,tomorrow,"tomorrow",0)).status,"ok");
  assert.equal(calls,count+1);
  assert.equal(value("SELECT modified n FROM rsu_daily_pages WHERE workflow='tomorrow'"),"2026-12-17");
});
