import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDistance,projectOffering,seasonal,eventOffers } from "../shared/offering";
import { raceEventStartDate } from "../shared/race-program";
import { computeRaceScore } from "../shared/race-score";
import { transformRace } from "./ingestion/runsignup";
import { providerRequest } from "./ingestion/provider";
import { canonicalCity,privatePath,safeLink } from "./web-policy";
import type { Race } from "../shared/schema";

const now=Date.parse("2026-12-12");
const event=(name:string,start="04/16/2027 10:00")=>({name,start_time:start,event_type:"running_only"});
const record={race_id:123,name:"Park weekend",url:"https://runsignup.com/Race/NY/Example/Park",next_date:"04/16/2027",
  address:{country_code:"US",city:"Example",state:"NY"},events:[event("Fun Run (approx .75 miles)"),event("5k Run/Walk","04/16/2027 10:15")]};
const race={name:"Weekend",date:"2027-04-16",distance:"1 Mile",lastVerifiedAt:new Date(now),priceMin:15,priceMax:60,
 registrationOpen:true,registrationUrl:"https://entry.example.org/event",priceCurrency:"USD",raceProgram:{timeZone:"America/New_York",options:[
   {name:"Kids mile",distance:"1 Mile",date:"2027-04-16",startTime:"6:00 PM",fee:15,open:true},
   {name:"Half",distance:"Half Marathon",date:"2027-04-17",startTime:"7:55 AM",fee:60,open:true}
 ]}} as Race;

test("decimal distances and invalid units never manufacture an ultra",()=>{
  assert.equal(normalizeDistance("Fun run .75 miles").meters,1207);
  for(const [raw,expected] of Object.entries({"1 mile":"1 Mile","5k":"5K","10 km":"10K","10-mile":"10 Mile","13.1 miles":"Half Marathon","26.2 miles":"Marathon","50K":"Ultra","Virtual 5K":"Other","Marathon Relay":"Other","5..75 miles":"Other","3.4 km":"Other"}))
    assert.equal(normalizeDistance(raw).distance,expected,raw);
  assert.notEqual(normalizeDistance("Run",5000,"M").distance,"Ultra");
  const normalized=transformRace(record)!;
  assert.equal(normalized.distance,"5K");
  assert.ok(!normalized.distanceOptions?.includes("Ultra"));
  assert.equal(transformRace({...record,events:[event("Marathon relay")]}),null);
  assert.equal(transformRace({...record,next_date:"04/31/2027"}),null);
});
test("season requires both name and month",()=>{
  assert.equal(seasonal("Spring in the Vines 5K","2027-04-03").isTurkeyTrot,false);
  assert.equal(seasonal("Turkey Trot","2027-04-03").isTurkeyTrot,false);
  assert.equal(seasonal("Thanksgiving 5K","2027-11-25").isTurkeyTrot,true);
  assert.equal(seasonal("Valentine's Run","2027-02-14").isValentine,true);
});
test("offerings retain date, start, distance and fee without leaking sibling prices",()=>{
  const [half]=projectOffering(race,"Half Marathon",{},now);
  assert.deepEqual([half.date,half.startTime,half.priceMin,half.priceMax,half.distance],["2027-04-17","7:55 AM",60,60,"Half Marathon"]);
  assert.equal(projectOffering(race,"Half Marathon",{priceMax:20},now).length,0);
  assert.equal(projectOffering(race,"5K",{},now).length,0);
  const older=projectOffering(race,"Half Marathon",{},now+8*86400000)[0];
  assert.equal(older.registrationOpen,null);
  assert.equal(older.priceMin,60); // listed amount, never a live offer
  assert.equal(projectOffering(race,"Half Marathon",{},Date.parse("2027-04-18"))[0].priceMin,null);
  assert.equal(race.priceMin,15);
});
test("offset, individual prices and evidence gates",()=>{
  assert.equal(raceEventStartDate(race.date,race.raceProgram),"2027-04-16T18:00:00-04:00");
  assert.equal(raceEventStartDate(race.date,null),race.date);
  assert.deepEqual(eventOffers(race,now).map(o=>o.price),[15,60]);
  assert.deepEqual(eventOffers({...race,registrationOpen:null},now),[]);
  assert.deepEqual(eventOffers({...race,lastVerifiedAt:null},now),[]);
});
test("sparse scores stay low-confidence, commercial status has no effect",()=>{
  const sparse={beginnerScore:90,prScore:80,valueScore:75,vibeScore:60,familyScore:80,qualityScore:100};
  const sponsored={...sparse,isFeatured:true,isClaimed:true};
  assert.equal(computeRaceScore(sparse).confidence,"low");
  assert.deepEqual(computeRaceScore(sparse),computeRaceScore(sponsored));
});
test("city aliases and non-indexable tools",()=>{
  assert.equal(canonicalCity("/races/state/new-york/city/new-york/"),"/state/new-york/city/new-york");
  assert.equal(canonicalCity("/races/state/new-york"),null);
  for(const p of ["/api/v1/races","/compare","/mcp","/organizers/dashboard","/admin","/auth/verify"]) assert.ok(privatePath(p));
  for(const url of ["javascript:alert(1)","http://entry.example.org","https://user@evil.example","https://127.0.0.1","https://localhost","https://[::1]"]) assert.ok(!safeLink(url));
});
test("only approved HTTPS caller shape and no outbound redirects",async()=>{
  const url=new URL("https://api.runsignup.com/rest/races");
  await assert.rejects(providerRequest(url));
  const caller={token:"test",secret:"fixture"};
  await assert.rejects(providerRequest(new URL("https://other.example/"),caller));
  await providerRequest(url,caller,async(input,init)=>{
    assert.ok(String(input).includes("rsu_api_reg=test"));
    assert.ok(!String(input).includes("fixture"));
    assert.equal(new Headers(init?.headers).get("X-RSU-API-REG-SECRET"),"fixture");
    assert.equal(init?.redirect,"manual");
    return new Response("{}");
  });
  let requests=0;
  await assert.rejects(providerRequest(url,caller,async(input,init)=>{
    requests++;
    assert.equal(new URL(String(input)).origin,url.origin);
    assert.equal(init?.redirect,"manual");
    return Response.redirect("https://other.example/",307);
  }),/Provider refused request: 307/);
  assert.equal(requests,1);
});
