import {cases,type DentalCase} from "../../lib/cases";
import {change} from "../../lib/mailTracking";
import type { NextApiRequest, NextApiResponse } from "next";
import { rateLimit } from "../../lib/rateLimit";
import { requestAnalytics } from "../../lib/requestAnalytics";
import { sendCaseExplanationEmail } from "../../lib/resendEmail";
import { getSupabaseStatus, supabaseRest } from "../../lib/supabaseRest";

function normalizeEmail(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Use POST." });
    return;
  }

  const limit = rateLimit(req, "subscribe", 5, 60_000);
  if (limit.limited) {
    res.setHeader("Retry-After", String(limit.retryAfter));
    res.status(429).json({ subscribed: false, error: "Too many subscription attempts." });
    return;
  }

  const status = getSupabaseStatus();
  if (!status.configured) {
    res.status(503).json({ subscribed: false, error: `Missing ${status.missing.join(", ")}` });
    return;
  }

  const email = normalizeEmail(req.body?.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ subscribed: false, error: "Enter a valid email." });
    return;
  }

  try{
    const day=new Date().toISOString().slice(0,10);
    const requested=req.body?.boardDate||day;
    const yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
    if(requested!==day&&requested!==yesterday)return res.status(400).json({error:"Refresh to get today's cases."});
    const [published]=await supabaseRest<{cases:DentalCase[]}[]>("dentle_daily_cases?select=cases&status=eq.published&publish_date=eq."+requested+"&limit=1");
    const board=[...(published?.cases||[]),...cases].find(b=>b.id===req.body.boardId);
    if(!board)return res.status(400).json({error:"Case unavailable. Refresh and try again."});
    const blocked=await supabaseRest<unknown[]>("dentle_case_moderation?select=status&case_id=eq."+encodeURIComponent(board.id)+"&status=eq.needs_review");
    if(blocked.length)return res.status(409).json({error:"This case is under review."});
    const visitor_id=typeof req.body?.visitorId==="string"?req.body.visitorId.slice(0,80):null;
    const [subscriber]=await supabaseRest<{id:string}[]>("dentle_subscribers?on_conflict=email&select=id",change("POST",{email,visitor_id,source:"case_request",notify_daily:false},"resolution=merge-duplicates,return=representation"));
    const id=subscriber.id;
    await supabaseRest("dentle_mail_preferences?on_conflict=subscriber_id",change("POST",{subscriber_id:id},"resolution=ignore-duplicates,return=minimal"));
    await supabaseRest("dentle_events",change("POST",{visitor_id,event_type:"subscribe_submit",board_id:board.id,board_mode:board.mode,board_category:board.category,metadata:{email_domain:email.split("@")[1],analytics:requestAnalytics(req)}}));
    const result=await sendCaseExplanationEmail({to:email,caseTitle:board.title,prompt:board.prompt,answer:board.answer,explanation:board.explanation,differentials:board.differentials||[]},id,["case",id,requested,board.id,Math.floor(Date.now()/300000)].join(":"));
    if(result!=="accepted")return res.status(result==="duplicate"?429:502).json({error:result==="duplicate"?"A request was already made. Check your inbox or wait five minutes.":"Email delivery could not be confirmed. Try again later."});
    return res.json({subscribed:true,explanationEmailSent:true});
  }catch{return res.status(503).json({error:"We couldn’t confirm your email request. Please check your inbox before trying again."})}
}