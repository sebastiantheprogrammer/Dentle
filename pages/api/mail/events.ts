import type {NextApiRequest,NextApiResponse} from "next";
import {createHmac,timingSafeEqual} from "crypto";
import {supabaseRest} from "../../../lib/supabaseRest";
export const config={api:{bodyParser:false}};
function valid(secret:string,id:string,ts:string,sig:string,raw:Buffer){
 if(!secret||!id||!/^\d+$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300)return false;
 const key=Buffer.from(secret.replace(/^whsec_/,""),"base64");
 if(!key.length)return false;
 const expected=createHmac("sha256",key).update(id+"."+ts+".").update(raw).digest();
 return sig.split(" ").some(s=>{
  const [version,value]=s.split(",");
  if(version!=="v1"||!value)return false;
  const bytes=Buffer.from(value,"base64");
  return bytes.length===expected.length&&timingSafeEqual(bytes,expected);
 });
}
export default async function handler(req:NextApiRequest,res:NextApiResponse){
 if(req.method!=="POST")return res.status(405).end();
 const parts:Buffer[]=[];let size=0;
 for await(const part of req){size+=part.length;if(size>524288)return res.status(413).end();parts.push(Buffer.from(part))}
 const raw=Buffer.concat(parts);
 const h=(n:string)=>String(req.headers["svix-"+n]||"");
 if(!valid(process.env.RESEND_WEBHOOK_SECRET||"",h("id"),h("timestamp"),h("signature"),raw))return res.status(401).end();
 try{
  const event=JSON.parse(raw.toString("utf8"));
  if(!/^email\.(sent|delivered|failed|bounced|complained|delivery_delayed|suppressed)$/.test(event.type)||!event.data?.email_id)return res.status(204).end();
  const matched=await supabaseRest<boolean>("rpc/dentle_mail_event",{method:"POST",body:JSON.stringify({mid:event.data.email_id,state:event.type.slice(6),event_time:event.created_at||new Date().toISOString()})});
  if(!matched && event.data.tags?.product==="dentle" && Date.now()-Date.parse(event.created_at)<120000)return res.status(503).end();
  return res.status(204).end();
 }catch{return res.status(503).end()}
}