import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { calendarWindow, fetch2027Page, initCalendar, priorPage, saveCalendarPage, YEAR_PAGE_SIZE } from "./annual";
import { reserveFeed } from "./feed-lease";
import { changeWindow, fetchChangedRaces, US_STATES } from "./runsignup";
import { initDaily, runScheduledImport } from "./scheduled";

type Job = { mode:"daily" | "usa-2027" | "check" };
const retry = {retries:{limit:5, delay:"15 seconds",backoff:"exponential"},timeout:"5 minutes"} as const;

// Only the Cloudflare control plane can start a historical calendar import.
// Keep the public Worker, hourly alerts and external data products separate.
export class RaceCalendarImport extends WorkflowEntrypoint<Env, Job> {
  async run(event:WorkflowEvent<Job>, step:WorkflowStep) {
    const token=this.env.RUNSIGNUP_CALLER_TOKEN?.trim();
    const secret=this.env.RUNSIGNUP_CALLER_SECRET?.trim();
    if (!token || !secret) throw new Error("Missing registered calendar caller");
    if(event.payload?.mode==="check"){
      // Exercise the same registered GET as a daily run even when caught up.
      // Do not move the D1 checkpoint, persist listings or return provider data.
      return step.do("provider-check",{...retry,retries:{limit:1,delay:"20 seconds"}},async()=>{
        const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York"}).format(event.timestamp);
        const modified=new Date(Date.parse(today)-86400000).toISOString().slice(0,10);
        const {fetched}=await fetchChangedRaces({token,secret},modified,changeWindow(modified),event.timestamp);
        return {modified,fetched};
      });
    }
    const totals={fetched:0,created:0,updated:0,skipped:0};
    if(event.payload?.mode==="daily"){
      // Drain all outstanding completed days on one trigger. Each successful
      // call saves its own D1 cursor. Never issue a second provider request
      // until the previous page has committed.
      await step.do("prepare-daily",retry,async()=>{
        await initDaily(this.env.DB);
        return true;
      });
      for(let i=0;i<9000;i++){
        const result=await step.do("changes-"+i,retry,async({attempt})=>{
          const r=await runScheduledImport(this.env,Date.now(),event.instanceId,i,attempt);
          if(r.status==="already_checked") return null;
          if(r.status!=="ok") throw new Error("Incomplete daily page");
          return {fetched:r.fetched,created:r.created,updated:r.updated,skipped:r.skipped};
        });
        if(!result) return totals;
        totals.fetched+=result.fetched;
        totals.created+=result.created;
        totals.updated+=result.updated;
        totals.skipped+=result.skipped;
      }
      throw new Error("Daily workflow step limit reached with saved cursor");
    }
    if(event.payload?.mode!=="usa-2027") throw new Error("Unsupported calendar request");
    const db=this.env.DB;
    const run=event.instanceId;
    await step.do("prepare",retry,async()=>{
      await initCalendar(db);
      if(!await db.prepare("SELECT id FROM sources WHERE name='runsignup'").first()) throw new Error("Missing source");
      return true;
    });
    for(const state of US_STATES){
      for(let page=1;page<=50;page++){
        const result=await step.do(state+"-"+page,retry,async()=>{
          const done=await priorPage(db,run,state,page);
          if(done) return done;
          const release=await reserveFeed();
          try{
            const window=await calendarWindow(db,run,state,page);
            const {fetched,records}=await fetch2027Page({token,secret},state,window.page,new Date(),fetch,window.from);
            return await saveCalendarPage(db,run,state,page,fetched,records,Date.now());
          } finally { await release(); }
        });
        totals.fetched+=result.fetched;
        totals.created+=result.created;
        totals.updated+=result.updated;
        totals.skipped+=result.fetched-result.created-result.updated;
        if(result.fetched<YEAR_PAGE_SIZE) break;
        if(page===50) throw new Error("State exceeded the provider page limit");
      }
    }
    return totals;
  }
}
