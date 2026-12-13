// Audit actual SSR links (no scripts, menu or footer), without firing lead tracking.
// node script/audit-race-pages.mjs <import.json> <report.json> [earlier-import.json]
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as pause } from "node:timers/promises";
const read = file => JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
const [input, report, earlier] = process.argv.slice(2);
const site = "https://running.services";
const targets = new Set(read(input).filter(r => r.created).map(r => r.slug));
if (earlier) for (const url of read(earlier).added_urls) targets.add(new URL(url).pathname.split("/").pop());
const errors = [];
async function get(path) {
  for (let n = 1; n <= 4; n++) {
    try {
      const res = await fetch(site + path, { redirect:"manual", signal:AbortSignal.timeout(25000) });
      if (res.ok) return await res.text();
      await res.body?.cancel();
      if (res.status === 429) await pause(15000);
      throw Error("HTTP " + res.status);
    } catch (error) {
      if (n === 4) { errors.push([path, error.message]); return ""; }
      await pause(n * 1500);
    }
  }
}
async function each(items, fn) {
  const queue = [...items];
  await Promise.all(Array.from({length: 4}, async () => {
    while (queue.length) {
      await fn(queue.shift());
      await pause(210);
    }
  }));
}
const body = html => (html.split("<footer")[0].split(/<main\b/).at(-1) ?? "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
const links = html => [...new Set([...html.matchAll(/href="\/races\/([a-z0-9-]+)"/g)].map(m=>m[1]))];
const plain = html => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const xml = await get("/sitemap-races.xml");
const sitemap = new Set([...xml.matchAll(/<loc>https:\/\/running.services\/races\/([^<]+)<\/loc>/g)].map(m=>m[1]));
const pages = {};
const guides = {};
const calendars = {};
async function details(slug) {
  const url = site+"/races/"+slug;
  const html = await get("/races/"+slug);
  const main = body(html);
  const similar = main.split('data-testid="section-similar-races"')[1]?.split("</section>")[0] ?? "";
  const about = main.match(/data-testid="text-race-description"[^>]*>(.*?)<\/p>/s)?.[1] ?? "";
  pages[slug] = {
    title: html.match(/<title>(.*?)<\/title>/)?.[1],
    description: html.match(/name="description" content="([^"]+)"/)?.[1],
    canonical: html.includes('rel="canonical" href="'+url+'"'),
    noindex: /name="robots" content="[^"]*noindex/.test(html),
    h1: [...main.matchAll(/<h1\b[^>]*>(.*?)<\/h1>/gs)].map(m=>plain(m[1])),
    h2: (main.match(/<h2\b/g)??[]).length,
    program: main.includes('data-testid="race-day-details"'),
    plan: main.includes('data-testid="race-planning"'),
    pace: main.includes('data-testid="pace-examples"'),
    about: plain(about).length,
    outgoing: links(similar).filter(s=>s!==slug),
    guide: main.match(/href="\/race-guides\/2027\/([a-z-]+)[#"]/)?.[1],
    calendar: main.match(/href="\/races\/state\/([a-z-]+)"/)?.[1],
    month: main.match(/href="(\/races\/year\/\d+\/month\/\d+)"/)?.[1],
    inSitemap: sitemap.has(slug)
  };
}
await each(targets, details);
console.log("Checked", Object.keys(pages).length, "race pages");
const states = new Set(Object.values(pages).map(p=>p.calendar).filter(Boolean));
await each(states, async region => {
  const guide = body(await get("/race-guides/2027/"+region));
  guides[region] = links(guide.split("<article")[1]?.split("</article>")[0] ?? "");
  const path = "/races/state/"+region;
  for (let n=1;n<=100;n++) {
    const key = path+(n===1?"":"/page/"+n);
    const page = body(await get(key));
    calendars[key] = links(page);
    if (!page.includes('href="'+path+'/page/'+(n+1)+'"')) break;
  }
});
const months = {};
const monthPaths = new Set(Object.values(pages).map(p=>p.month).filter(Boolean));
await each(monthPaths, async path => {
  const html = await get(path);
  months[path] = links(body(html));
  if (!html.includes('rel="canonical" href="'+site+path+'"') || /name="robots" content="[^"]*noindex/.test(html)
    || !xml.includes("<loc>"+site+path+"</loc>") || !html.includes('data-testid="month-directory"')) {
    errors.push([path,"month canonical, indexability, sitemap or SSR directory missing"]);
  }
});
const entries = Object.entries(pages).filter(([,p])=>p.inSitemap && !p.noindex);
const unique = field => new Set(entries.map(([,p])=>JSON.stringify(p[field]))).size;
const counts = list => list.reduce((a,s)=>(a[s]=(a[s]??0)+1,a),{});
const peer = counts(entries.flatMap(([,p])=>p.outgoing));
const calendar = counts(Object.values(calendars).flat());
for (const [slug,p] of entries) {
  p.fromMonth = months[p.month]?.includes(slug)??false;
  p.fromGuide = guides[p.guide]?.includes(slug)??false;
  p.fromCalendar = calendar[slug]??0;
  p.fromNewPeers = peer[slug]??0;
}
const count = fn => entries.filter(([,p])=>fn(p)).length;
// Check a neighboring date where the new pages alone don't prove an incoming race link.
const needingPeer = new Set(entries.filter(([,p])=>!p.fromNewPeers).map(([s])=>s));
const neighbors = new Set();
for (const state of states) {
  const ordered = Object.entries(calendars).filter(([path])=>path.split("/")[3]===state)
    .flatMap(([,slugs])=>slugs).filter(s=>sitemap.has(s));
  ordered.forEach((slug,i)=>{
    if (!needingPeer.has(slug)) return;
    const neighbor = [ordered[i-1],ordered[i+1]].find(s=>s && !pages[s]);
    if (neighbor) neighbors.add(neighbor);
  });
}
await each(neighbors, async s => {
  const main = body(await get("/races/"+s));
  const similar = main.split('data-testid="section-similar-races"')[1]?.split("</section>")[0] ?? "";
  for (const slug of links(similar)) if (needingPeer.has(slug)) pages[slug].neighbor = s;
});
const summary = {
  checked: targets.size, eligible: entries.length,
  excluded: Object.keys(pages).filter(s=>pages[s].noindex || !pages[s].inSitemap),
  errors:errors.length, guides:states.size, calendarPages:Object.keys(calendars).length,
  validHead:count(p=>p.h1.length===1 && p.h2>=3 && p.title && p.description && p.canonical),
  distinctTitles:unique("title"), distinctDescriptions:unique("description"), distinctH1:unique("h1"),
  program:count(p=>p.program), planning:count(p=>p.plan), pace:count(p=>p.pace),
  about:count(p=>p.about>0), linkedFromGuide:count(p=>p.fromGuide), linkedFromCalendar:count(p=>p.fromCalendar),
  monthPages:monthPaths.size, linkedFromMonth:count(p=>p.fromMonth),
  linkedFromPeers:count(p=>p.fromNewPeers || p.neighbor),
  fromAllThree:count(p=>p.fromMonth && p.fromCalendar && (p.fromNewPeers || p.neighbor)),
  linkedFromNewPeers:count(p=>p.fromNewPeers), outboundAtLeastTwo:count(p=>p.outgoing.length>=2),
  stalePeerLinks:count(p=>p.outgoing.some(s=>!sitemap.has(s)))
};
writeFileSync(report, JSON.stringify({summary,errors,pages,guides,calendars,months}));
console.log(JSON.stringify(summary));
if (errors.length || !entries.length || summary.stalePeerLinks ||
  [summary.validHead,summary.planning,summary.distinctTitles,summary.distinctDescriptions,summary.fromAllThree].some(n=>n!==entries.length)
  || entries.some(([,p])=>p.month?.includes("/2027/") && !p.fromGuide)) process.exitCode=1;
