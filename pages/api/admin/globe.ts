import type {NextApiRequest,NextApiResponse} from "next";
import {isAdminKeyValid,supabaseRest} from "../../../lib/supabaseRest";
import countries from "../../../lib/countryCenters.json";
type Row={country:string;city:string;region:string;lat:string;lng:string;n:number;active:number;latest:string};
type Pin={name:string;lat:number;lng:number;count:number;active:number;latest:string;country:string};
const centers:Record<string,number[]>=countries;
let lookup:Map<string,number[]|null>;
function key(country:string,city:string){return country+":"+city.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");}
function cities(){
  if(lookup)return lookup;
  lookup=new Map();
  const data=require("cities.json") as {name:string;country:string;admin1:string;lat:string;lng:string}[];
  for(const p of data){
    const k=key(p.country,p.name);
    if(k.endsWith(":"))continue;
    for(const id of [k,k+":"+p.admin1]){
      const last=lookup.get(id);
      if(last===undefined)lookup.set(id,[+p.lat,+p.lng]);
      else if(last && (Math.abs(last[0]-Number(p.lat))>0.5||Math.abs(last[1]-Number(p.lng))>0.5))lookup.set(id,null);
    }
  }
  return lookup;
}
export default async function globe(req:NextApiRequest,res:NextApiResponse){
  res.setHeader("Cache-Control","private,no-store");
  if(!isAdminKeyValid(req.headers["x-admin-key"] as string))return res.status(401).end();
  const minutes=Number(req.query.minutes);
  if(![5,1440,10080,43200,0].includes(minutes))return res.status(400).end();
  try{
    const rows=await supabaseRest<Row[]>("rpc/dentle_globe",{method:"POST",body:JSON.stringify({window_minutes:minutes})});
    const pins=new Map<string,Pin>();
    let total=0,unknown=0,active=0;
    const names=new Intl.DisplayNames(["en"],{type:"region"});
    for(const r of rows){
      total+=r.n;active+=r.active;
      if(!/^[A-Z]{2}$/.test(r.country||"")){unknown+=r.n;continue;}
      const k=key(r.country,r.city||"");
      const city=r.city&&r.city!=="Unknown";
      const point=r.lat && r.lng ? [+r.lat,+r.lng] : city ? (cities().get(k+":"+r.region)||cities().get(k)) : null;
      const pos=point||centers[r.country];
      if(!pos){unknown+=r.n;continue;}
      const country=names.of(r.country)||r.country;
      const name=point&&city?[r.city,r.region!=="Unknown"?r.region:"",r.country].filter(Boolean).join(", "):country+" (country only)";
      const pin=pins.get(name)||{name,lat:Math.round(pos[0]*2)/2,lng:Math.round(pos[1]*2)/2,country,count:0,active:0,latest:r.latest};
      pin.count+=r.n;pin.active+=r.active;pins.set(name,pin);
    }
    return res.json({total,unknown,active,pins:Array.from(pins.values()).sort((a,b)=>b.active-a.active||b.count-a.count)});
  }catch{return res.status(503).end();}
}