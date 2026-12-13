import test from "node:test";
import assert from "node:assert/strict";
import { editionName, localMinutes, organizerExcerpt, paceExamples, planningSummary, raceHead, validDeadline } from "../shared/race-content";
import { hasRaceListingValue, monthCalendarHref } from "../shared/race-program";
import { canIndexRaceGuide, getRaceGuide, type GuideRace } from "../shared/race-guides";
import { transformRace } from "./ingestion/runsignup";

const race = {
  name: "2026 Park Run", date: "2027-04-03", city: "Nashville", state: "TN", startTime: "8:00 AM",
  distance:"5K", distanceLabel:"5K, 10K", registrationUrl:"https://runsignup.com/Race/TN/Nashville/Example", isClaimed:false,
};
const option = {name:"5K", distance:"5K", meters:5000, date:race.date, startTime:"8:00 AM"};

test("titles distinguish successive editions without changing canonical names in storage",()=>{
  assert.equal(editionName(race),"Park Run");
  assert.match(raceHead(race).title,/Park Run .*Nashville, TN.*Apr 3, 2027/);
  assert.notEqual(raceHead(race).title,raceHead({...race,date:"2027-06-03"}).title);
  assert.equal(race.name,"2026 Park Run");
  assert.equal(editionName({...race,registrationUrl:null}),race.name);
});
test("skip stale, placeholder, and truncated descriptions without stripping organizer edits",()=>{
  const complete = "The course follows the river trail before returning to the school.";
  const excerpt = (description:string)=>organizerExcerpt({...race,description});
  assert.equal(excerpt(complete+" Join us on the"),complete);
  assert.equal(excerpt("Info coming soon!"),"");
  assert.equal(excerpt("..."),"");
  assert.equal(excerpt("Run on May 18, 2026 to support the team and earn a finisher shirt."),"");
  assert.equal(organizerExcerpt({...race,isClaimed:true,description:"A short local note"}),"A short local note");
});
test("program uses the right weekday, handles simultaneous starts and separates days",()=>{
  const summary = planningSummary({...race,raceProgram:{options:[option,{...option,startTime:"8:30 AM"},{...option,date:"2027-04-04",startTime:"6:00 PM"}]}});
  assert.match(summary,/2 dates beginning Saturday, April 3, 2027/);
  assert.match(summary,/30 minutes apart/);
  assert.equal(validDeadline("2027-04-04",race.date),undefined);
  assert.equal(validDeadline(race.date,race.date),race.date);
});
test("pace and local time math, including next day and ambiguous events",()=>{
  assert.equal(localMinutes("12:20 AM"),20);
  assert.equal(localMinutes("12:20 PM"),740);
  assert.equal(localMinutes("13:20 PM"),undefined);
  assert.deepEqual(paceExamples(option)[1],{mile:"10:00",km:"6:13",elapsed:"31:04",finish:"8:31 AM"});
  assert.equal(paceExamples({...option,startTime:"11:45 PM"})[1].finish,"12:16 AM next day");
  assert.deepEqual(paceExamples({...option,name:"5K & 10K Combo"}),[]);
  assert.deepEqual(paceExamples({...option,meters:undefined}),[]);
});
test("demo races excluded at ingestion and in existing published collections",()=>{
  const url="https://runsignup.com/Race/VA/Richmond/MakeMyWebsite";
  assert.ok(hasRaceListingValue(race));
  assert.equal(hasRaceListingValue({...race,registrationUrl:url}),false);
  assert.equal(transformRace({race_id:1,url,name:"Make My Website",next_date:"05/30/2027",address:{city:"Richmond",state:"VA",country_code:"US"},
    events:[{name:"5K",event_type:"running_only",start_time:"05/30/2027 08:00"}]}),null);
});
test("D.C. requires several months of real choices and prices while states still need multiple cities",()=>{
  const events=Array.from({length:5},(_,i)=>({date:"2027-0"+(i+1)+"-01",city:"Washington",entries:[{fee:30}]})) as GuideRace[];
  assert.ok(canIndexRaceGuide(getRaceGuide("district-of-columbia")!,events));
  assert.ok(!canIndexRaceGuide(getRaceGuide("district-of-columbia")!,events.slice(0,4)));
  assert.ok(!canIndexRaceGuide(getRaceGuide("new-york")!,events));
  assert.equal(monthCalendarHref("2027-03"),"/races/year/2027/month/03");
});
