import type { Race } from "./schema";
import { raceOptionsForDistance } from "./race-program";

export function normalizeDistance(name:string, raw?: number|string|null, rawUnit?:string) {
  const other = {distance:"Other",label:undefined,meters:undefined};
  if (/\b(?:relay|virtual|challenge|volunteer|triathlon|duathlon)\b/i.test(name)) return other;
  const pattern = /(?:^|[^\d.,+-])((?:\d+)?\.\d+|\d+)[ -]*(k(?:m|ilometers?)?|mi(?:les?)?|meters?)\b/i;
  const token = name.match(pattern);
  const field = String(raw ?? "").trim().match(/^((?:\d+)?\.\d+|\d+)\s*(k(?:m|ilometers?)?|mi(?:les?)?|meters?|m)?$/i);
  const value = Number(token?.[1] ?? field?.[1]);
  const unit = (token?.[2] ?? field?.[2] ?? rawUnit ?? "").toLowerCase();
  if (!token) {
    if (/(?:\bhalf|(?<![\d./])1\s*\/\s*2|½)[ -]?marathon\b|\b13\.1\b/i.test(name)) return {distance:"Half Marathon",label:"Half Marathon",meters:21098};
    if (/\bmarathon\b/i.test(name)) return {distance:"Marathon",label:"Marathon",meters:42195};
  }
  const factor = /^(mi|miles?)$/.test(unit) ? 1609.344 : /^(k|km|kilometers?)$/.test(unit) ? 1000 : /^(m|meters?)$/.test(unit) ? 1 : 0;
  const meters = Math.round(value*factor);
  if (!Number.isFinite(meters) || meters<1 || meters>500000 || (!token && meters>42195 && !/\bultra/i.test(name))) return other;
  const label = value+(factor===1000 ? "K" : factor===1 ? " m" : " mi");
  const standards: [number,string][] = [[1609,"1 Mile"],[5000,"5K"],[10000,"10K"],[16093,"10 Mile"],[21098,"Half Marathon"],[42195,"Marathon"]];
  const standard = standards.find(([m])=>Math.abs(meters-m)<=m*0.005);
  if (standard) return {distance:standard[1],label:standard[1],meters};
  return {distance:meters>42195 ? "Ultra":"Other",label,meters};
}

export function seasonal(name:string,date:string) {
  const month = Number(date.slice(5,7));
  return {
    isTurkeyTrot: [10,11].includes(month) && /\b(turkey[ -]?trot|thanksgiving)\b/i.test(name),
    isHalloween: month===10 && /\b(halloween|haunted|spooky)\b/i.test(name),
    isJingleBell: [11,12].includes(month) && /\b(jingle bells?|santa run|christmas|reindeer)\b/i.test(name),
    isValentine: month===2 && /\bvalentine['’]?s?\b/i.test(name)
  };
}

export function fresh(race:Pick<Race,"lastVerifiedAt">,now=Date.now()) {
  const age=now-new Date(race.lastVerifiedAt ?? 0).getTime();
  return age>=0 && age<7*86400000;
}

export function projectOffering(race: Race,distance?:string,filters:{
  dateFrom?:string; dateTo?:string; year?:number; month?:number; priceMin?:number; priceMax?:number;
  registrationOpen?:boolean; isTurkeyTrot?:boolean; surface?:string;
}={}, now=Date.now()): Race[] {
  const today=new Date(now).toISOString().slice(0,10);
  const row={...race,...seasonal(race.name,race.date)};
  if (filters.isTurkeyTrot && !row.isTurkeyTrot) return [];
  if (distance && row.raceProgram?.options.length) {
    const matches=raceOptionsForDistance(row.raceProgram,distance).filter(o=>
      (!filters.dateFrom || o.date>=filters.dateFrom) && (!filters.dateTo || o.date<=filters.dateTo)
      && (!filters.month || Number(o.date.slice(5,7))===filters.month)
      && (!filters.year || Number(o.date.slice(0,4))===filters.year)
      && (!filters.surface || (o.surface ?? row.surface)===filters.surface)
      && (filters.priceMin==null || (o.fee!=null && o.fee>=filters.priceMin))
      && (filters.priceMax==null || (o.fee!=null && o.fee<=filters.priceMax)));
    if (!matches.length) return [];
    const first=matches[0];
    const fees=matches.flatMap(o=>o.fee!=null && Number.isFinite(o.fee) && o.fee>=0 ? [o.fee] : []);
    row.date=first.date;
    row.startTime=first.startTime;
    row.distance=distance;
    row.distanceLabel=first.distance ?? distance;
    row.distanceMeters=first.meters ?? normalizeDistance(first.distance ?? distance).meters ?? null;
    row.surface=first.surface ?? row.surface;
    row.priceMin=fees.length?Math.min(...fees):null;
    row.priceMax=fees.length?Math.max(...fees):null;
    row.registrationOpen=first.open ?? null;
    row.registrationDeadline=first.deadline ?? null;
    row.raceProgram={...row.raceProgram,options:matches};
  } else if (distance && (row.distance!==distance || /\b(?:relay|virtual)\b/i.test(row.name))) return [];
  if (!fresh(row,now)) row.registrationOpen=null;
  if (row.date<today || (row.registrationDeadline && row.registrationDeadline<today)) {
    row.registrationOpen=null;
    row.priceMin=row.priceMax=null;
    if (row.raceProgram) row.raceProgram={...row.raceProgram,options:row.raceProgram.options.map(o=>({...o,fee:undefined,open:undefined}))};
  }
  if ((filters.priceMin!=null && (row.priceMin==null || row.priceMin<filters.priceMin))
    || (filters.priceMax!=null && (row.priceMax==null || row.priceMax>filters.priceMax))
    || (filters.registrationOpen && row.registrationOpen!==true)) return [];
  return [row];
}

export function eventOffers(race:Race,now=Date.now()) {
  const today=new Date(now).toISOString().slice(0,10);
  if (!fresh(race,now) || !race.registrationUrl?.startsWith("https://") || race.registrationOpen!==true ||
      race.date<today || race.priceCurrency!=="USD" || (race.registrationDeadline && race.registrationDeadline<today)) return [];
  return (race.raceProgram?.options ?? []).filter(o=>o.open===true && o.date>=today && (!o.deadline || o.deadline>=today)
    && o.fee!=null && Number.isFinite(o.fee) && o.fee>=0).map(o=>({
      "@type":"Offer",name:o.name,price:o.fee,priceCurrency:"USD",url:race.registrationUrl
    }));
}

export function evidence(race: Partial<Race>) {
  const facts=[race.priceMin!=null && fresh({lastVerifiedAt:race.lastVerifiedAt ?? null}),!!race.startTime,!!race.timeLimit,
    race.elevationGainM!=null,!!race.courseMapUrl,!!race.packetPickup,race.fieldSize!=null,!!race.refundPolicy];
  return {known:facts.filter(Boolean).length,total:facts.length};
}
