import {readFileSync} from "node:fs";
const root="https://running.services";
const get=async path=>{
  for(let attempt=1;attempt<=3;attempt++){
    try{
      const res=await fetch(root+path,{signal:AbortSignal.timeout(30000),redirect:"manual"});
      if(res.ok)return await res.text();
      if(attempt===3)throw new Error(path+" HTTP "+res.status);
    }catch(e){if(attempt===3)throw e;}
    await new Promise(r=>setTimeout(r,1000*attempt));
  }
};
const paths=[...new Set([...((await get("/race-guides/2027")).split('<footer')[0]).matchAll(/href="(\/race-guides\/2027\/[a-z-]+)"/g)].map(m=>m[1]))];
const map=await get("/sitemap-races.xml");
const sitemap=new Set([...map.matchAll(/<loc>https:\/\/running.services\/races\/([a-z0-9-]+)<\/loc>/g)].map(m=>m[1]));
const graph={};
for(let i=0;i<paths.length;i+=3){
  await Promise.all(paths.slice(i,i+3).map(async p=>{
    const raw=await get(p);
    const body=raw.split("<article")[1]?.split("</article>")[0]??"";
    graph[p]=[...new Set([...body.matchAll(/href="\/races\/([a-z0-9-]+)"/g)].map(m=>m[1]).filter(s=>sitemap.has(s)))];
  }));
}
const all=new Set(Object.values(graph).flat());
const out={guides:paths.length,sitemap:sitemap.size,linked:all.size};
if(process.argv[2]){
  const rows=JSON.parse(readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,""));
  const eligible=rows.filter(x=>x.created);
  const missing=rows.filter(x=>!graph['/race-guides/2027/'+x.region]?.includes(x.slug));
  const unsited=rows.filter(x=>!sitemap.has(x.slug));
  Object.assign(out,{checked:rows.length,created:eligible.length,missingGuide:missing.length,missingSitemap:unsited.length,
    newGuideMisses:missing.filter(x=>x.created).length,newSitemapMisses:unsited.filter(x=>x.created).length,examples:missing.slice(0,3)});
  const seen=new Set();
  const samples=[...eligible,...rows].filter(row=>{if(seen.has(row.region))return false;seen.add(row.region);return true;});
  let verified=0;
  for(let i=0;i<samples.length;i+=3){
    await Promise.all(samples.slice(i,i+3).map(async x=>{
      const page=await get("/races/"+x.slug);
      const body=page.split("<footer")[0];
      if(body.includes('href="/race-guides/2027/'+x.region+'"')&&page.includes('rel="canonical" href="'+root+'/races/'+x.slug+'"')&&!/name="robots" content="noindex/.test(page))verified++;
      else console.log("Unverified detail",x.slug);
    }));
  }
  Object.assign(out,{detailSamples:samples.length,verified});
  if(missing.length||unsited.length||verified!==samples.length)process.exitCode=1;
}
console.log(JSON.stringify(out));
