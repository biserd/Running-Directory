import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readdirSync,readFileSync} from "node:fs";
import {calendarWindow,fetch2027Page,initCalendar,priorPage,saveCalendarPage} from "./annual";

test("full year has no modification cutoff and only imports eligible US race events",async()=>{
  const race=(id:number,date="12/31/2027",state="NY",type="running_race")=>({race:{
    race_id:id,next_date:date,name:"City 5K "+id,url:"https://runsignup.com/Race/NY/Example/"+id,
    address:{city:"Example",state,country_code:"US"},events:[{name:"5K",start_time:date+" 09:00",event_type:type}]
  }});
  const result=await fetch2027Page({token:"test",secret:"fixture"},"NY",1,new Date("2026-12-13"),async(input,init)=>{
    const q=new URL(String(input)).searchParams;
    assert.equal(q.get("state"),"NY");
    assert.equal(q.get("country"),"US");
    assert.equal(q.has("modified_since"),false);
    assert.equal(q.get("start_date"),"2027-01-01");
    assert.equal(q.get("end_date"),"2027-12-31");
    assert.equal(init?.redirect,"manual");
    return Response.json({races:[race(1),race(1),race(2,"01/01/2027"),race(3,"12/31/2026"),
      race(4,"01/01/2028"),race(5,undefined,"TX"),race(6,undefined,"NY","virtual_race")]});
  });
  assert.equal(result.fetched,7);
  assert.deepEqual(result.records.map(r=>r.externalId),["1","2"]);
});

test("calendar pages are atomic, preserve claims, archive prior editions and count retries once",async t=>{
  const sql=new DatabaseSync(":memory:");
  t.after(()=>sql.close());
  for(const file of readdirSync("migrations").filter(f=>f.endsWith(".sql")).sort()) sql.exec(readFileSync("migrations/"+file,"utf8"));
  sql.exec("INSERT INTO sources(name) VALUES('runsignup'),('manual'); INSERT INTO states(name,slug,abbreviation) VALUES('New York','new-york','NY');INSERT INTO cities(name,slug,state_id) VALUES('Example','example',1)");
  const db={
    prepare(query:string){
      const args:any[]=[];
      const execute=()=>sql.prepare(query);
      return {
        bind(...values:any[]){args.push(...values);return this;},
        first(){return execute().get(...args)},
        run(){return query.includes("?1")?execute().run({"?1":args[0]}):execute().run(...args)}
      }
    },
    async batch(list:any[]){
      sql.exec("BEGIN");
      try{for(const s of list)s.run();sql.exec("COMMIT")}
      catch(err){sql.exec("ROLLBACK");throw err}
    }
  } as unknown as D1Database;
  await initCalendar(db);
  const input=Array.from({length:100},(_,i)=>({sourceName:"runsignup",externalId:String(i+1),
    externalUrl:"https://runsignup.com/Race/NY/Example/"+i,registrationUrl:"https://runsignup.com/Race/NY/Example/"+i,
    name:"City 5K "+i,city:"Example",state:"NY",date:"2027-03-12",distance:"5K",startTime:"9:00 AM",surface:"Road",
    distanceOptions:["5K"],raceProgram:{options:[]},priceMin:15}));
  const first=await saveCalendarPage(db,"first","NY",1,100,input,111);
  assert.equal(first.created,100);
  assert.deepEqual(await calendarWindow(db,"first","NY",10),{page:10,from:"2027-01-01"});
  assert.deepEqual(await calendarWindow(db,"first","NY",11),{page:1,from:"2027-03-12"});
  const overlap=await saveCalendarPage(db,"first","NY",11,100,input,123);
  assert.equal(overlap.created+overlap.updated,0);
  await assert.rejects(calendarWindow(db,"first","TX",11),/No confirmed date/);
  assert.equal((await priorPage(db,"first","NY",1))?.created,100);
  const n=(query:string)=>sql.prepare(query).get()?.n;
  assert.equal(n("SELECT count(*) n FROM races WHERE city_id=1 AND state_id=1 AND json_valid(race_program) AND json_valid(distance_options)"),100);
  assert.equal(n("SELECT count(*) n FROM race_field_provenance WHERE json_valid(value) AND field_name='name'"),100);
  sql.exec("UPDATE races SET is_claimed=1 WHERE id=1;INSERT INTO race_claims(race_id,claimer_email) VALUES(2,'test@example.com');INSERT INTO source_records(source_id,canonical_race_id) VALUES(2,3)");
  const updated=input.map(r=>({...r,date:"2027-04-15"}));
  const second=await saveCalendarPage(db,"next","NY",1,100,updated,222);
  assert.equal(second.updated,97);
  assert.equal(second.created,0);
  assert.equal(n("SELECT count(*) n FROM races WHERE date='2027-03-12'"),3);
  assert.equal(n("SELECT count(*) n FROM race_occurrences WHERE start_date='2027-03-12'"),97);
  assert.equal(n("SELECT count(*) n FROM source_records WHERE normalized_date='2027-04-15'"),97);
  await assert.rejects(saveCalendarPage(db,"next","NY",1,100,input,333));
  assert.equal(n("SELECT count(*) n FROM rsu_year_stage"),0);
  assert.equal(n("SELECT count(*) n FROM races"),100);
});
