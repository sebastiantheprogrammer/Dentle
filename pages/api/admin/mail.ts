import type {NextApiRequest,NextApiResponse} from "next";
import {supabaseRest as db,isAdminKeyValid} from "../../../lib/supabaseRest";
import {change} from "../../../lib/mailTracking";
export default async function handler(req:NextApiRequest,res:NextApiResponse){
 res.setHeader("Cache-Control","private,no-store");
 if(!isAdminKeyValid(req.headers["x-admin-key"] as string))return res.status(401).end();
 const id=req.query.id||req.body?.id;
 if(id!==undefined&&(typeof id!=="string"||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id)))return res.status(400).end();
 try{
  if(req.method==="POST"){
   const {action,subject,body,enabled}=req.body;
   if(action==="toggle"&&typeof enabled==="boolean")await db("dentle_mail_control?id=eq.1",change("PATCH",{weekly_enabled:enabled}));
   else if(action==="archive"&&id&&typeof enabled==="boolean")await db("dentle_mail_campaigns?id=eq."+id,change("PATCH",{archived:enabled,updated_at:new Date().toISOString()}));
   else if(action==="save"&&typeof subject==="string"&&subject.trim()&&subject.length<=140&&typeof body==="string"&&body.trim()&&body.length<=5000){
    await db("dentle_mail_campaigns"+(id?"?id=eq."+id:""),change(id?"PATCH":"POST",{subject:subject.trim(),body:body.trim(),updated_at:new Date().toISOString()}));
   }else return res.status(400).end();
  }else if(req.method!=="GET")return res.status(405).end();
  if(req.method==="GET"&&id){
   const history=await db("dentle_mail_log?select=id,subject,status,detail,created_at,event_at,kind&subscriber_id=eq."+id+"&order=created_at.desc&limit=100");
   return res.json({history});
  }
  const [campaigns,preferences,settings,logs]=await Promise.all([
    db("dentle_mail_campaigns?order=updated_at.desc"),
    db("dentle_mail_preferences?select=subscriber_id,weekly,marketing,suppressed_at"),
    db<{weekly_enabled:boolean}[]>("dentle_mail_control?id=eq.1"),
    db("dentle_mail_log?select=status,created_at&order=created_at.desc&limit=100")
  ]);
  return res.json({campaigns,preferences,logs,weekly:settings[0].weekly_enabled,tracking:!!process.env.RESEND_WEBHOOK_SECRET,configured:!!process.env.RESEND_API_KEY});
 }catch{return res.status(503).end()}
}