import type {NextApiRequest,NextApiResponse} from "next";
import {change,type Pref} from "../../../lib/mailTracking";
import {supabaseRest as db} from "../../../lib/supabaseRest";
export default async function prefs(req:NextApiRequest,res:NextApiResponse){
 res.setHeader("Cache-Control","private, no-store");
 if(req.method!=="POST")return res.status(405).end();
 const stop=!!req.query.stop;
 const token=stop?req.query.stop:req.body?.token;
 if(typeof token!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token))return res.status(400).end();
 if(stop&&req.body?.["List-Unsubscribe"]!=="One-Click")return res.status(400).end();
 try{
  const url="dentle_mail_preferences?token=eq."+token;
  const [p]=await db<Pref[]>(url);
  if(!p)return res.status(404).end();
  if(stop||req.body?.action==="stop"||req.body?.action==="save"){
    const weekly=!stop&&req.body.action==="save"&&req.body.weekly===true&&!p.suppressed_at;
    const marketing=!stop&&req.body.action==="save"&&req.body.marketing===true&&!p.suppressed_at;
    const rows=await db<Pref[]>(url+(weekly||marketing?"&suppressed_at=is.null":""),change("PATCH",{weekly,marketing,updated_at:new Date().toISOString()},"return=representation"));
    if(!rows.length)return res.status(409).end();
    if(!weekly&&!marketing)await db("dentle_subscribers?id=eq."+p.subscriber_id,change("PATCH",{notify_daily:false}));
    return res.json({weekly,marketing,blocked:!!p.suppressed_at});
  }
  return res.json({weekly:p.weekly,marketing:p.marketing,blocked:!!p.suppressed_at});
 }catch{return res.status(503).end()}
}