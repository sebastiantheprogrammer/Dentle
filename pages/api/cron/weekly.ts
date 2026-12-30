import type {NextApiRequest,NextApiResponse} from "next";
import {deliver} from "../../../lib/mailTracking";
import {supabaseRest as db} from "../../../lib/supabaseRest";
const study=[
 ["The missing clue","Choose a fictional case from your notes. Cover one clue. Write two possible diagnoses and predict which detail would separate them. Reveal the clue and check your reasoning."],
 ["One-minute handoff","Read a practice case for 30 seconds. Hide it and explain the timeline, key finding and biggest uncertainty in one minute. Reopen it and count how many facts you remembered correctly."],
 ["Three possibilities","Pick a fictional case. Write down three possible explanations and one fact against each. Which one survives the most scrutiny? Check the course answer."],
 ["Swap one detail","Choose a solved exercise and change one fact in its story. Would you still choose the same answer? Write one sentence defending your choice and discuss it with a study partner."],
 ["Reasoning in reverse","Start with an answer from your notes. Without looking, list the two clues that supported it. Compare with the original case and mark anything you invented."],
 ["The runner-up","Find a practice question you missed. Explain why your original choice seemed reasonable, then name the detail that supported the correct answer instead."],
 ["Confidence check","Answer a fictional study question and rate your confidence from one to five before checking the key. If you missed it, write what would have changed your mind."],
 ["Timeline test","Copy the events of a fictional case onto separate cards, shuffle them and rebuild the timeline. Which event matters most for distinguishing possible answers?"]
];
export default async function weekly(req:NextApiRequest,res:NextApiResponse){
 if(!process.env.CRON_SECRET||req.headers.authorization!=="Bearer "+process.env.CRON_SECRET)return res.status(401).end();
 const now=new Date();
 if(now.getUTCDay()!==1||process.env.VERCEL_ENV!=="production")return res.json({skipped:true});
 const [control]=await db<{weekly_enabled:boolean}[]>("dentle_mail_control?id=eq.1");
 if(!control.weekly_enabled)return res.json({paused:true});
 const date=now.toISOString().slice(0,10);
 const [subject,task]=study[Math.floor(now.getTime()/604800000)%study.length];
 let accepted=0,other=0;
 for(let offset=0;;offset+=100){
  const rows=await db<{subscriber_id:string;dentle_subscribers:{email:string}}[]>("dentle_mail_preferences?select=subscriber_id,dentle_subscribers(email)&weekly=eq.true&suppressed_at=is.null&order=subscriber_id&limit=100&offset="+offset);
  for(const row of rows){
   const id=row.subscriber_id;
   const result=await deliver(id,"weekly","weekly:"+date+":"+id,{to:row.dentle_subscribers.email,subject:"Dentle study challenge · "+subject,
    text:subject+"\n\n"+task+"\n\nYou opted in to Dentle’s weekly study challenge.",
    html:'<div style="background:#f7f5ef;padding:24px;font:17px/1.6 Arial;color:#14362f"><div style="max-width:540px;margin:auto;background:white;padding:24px;border-radius:15px"><strong style="color:#067f73">Dentle · Weekly practice</strong><h1 style="font-size:28px">'+subject+'</h1><p>'+task+'</p><small>You opted in to this weekly study exercise.</small></div></div>'});
   if(result==="accepted")accepted++;else other++;
   await new Promise(resolve=>setTimeout(resolve,550));
  }
  if(rows.length<100)break;
 }
 return res.json({accepted,other});
}