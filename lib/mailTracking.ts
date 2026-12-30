import {supabaseRest as db} from "./supabaseRest";
export type Pref={subscriber_id:string;token:string;weekly:boolean;marketing:boolean;suppressed_at:string|null};
export const root="https://dentle.sebrium.com";
export function change(method:string,value:object,prefer="return=minimal"){
 return {method,headers:{Prefer:prefer},body:JSON.stringify(value)};
}
export async function deliver(id:string,kind:"weekly"|"explanation",key:string,mail:{subject:string;html:string;text:string;to:string}){
 const logs=await db<{id:string}[]>("dentle_mail_log?on_conflict=request_key",change("POST",{subscriber_id:id,subject:mail.subject,kind,request_key:key},"resolution=ignore-duplicates,return=representation"));
 if(!logs?.length)return "duplicate";
 const path="dentle_mail_log?id=eq."+logs[0].id;
 async function mark(status:string,detail:string|null=null,provider_id?:string){
   await db(path,change("PATCH",{status,detail,provider_id}));return status;
 }
 const [p]=await db<Pref[]>("dentle_mail_preferences?subscriber_id=eq."+id);
 if(!p||p.suppressed_at||(kind==="weekly"&&!p.weekly))return mark("skipped");
 const apiKey=process.env.RESEND_API_KEY;
 if(!apiKey)return mark("failed","Sender unavailable");
 const manage=root+"/email-preferences#"+p.token;
 const stop=root+"/api/mail/preferences?stop="+p.token;
 const footer='<div style="background:#f7f5ef;text-align:center;padding:18px;font:14px Arial"><a style="color:#067f73" href="'+manage+'">Manage weekly challenges and preferences</a> · <a style="color:#067f73" href="'+manage+'?stop">Unsubscribe</a></div>';
 let result:Response;
 try{
   result=await fetch("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(10000),
    headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json","Idempotency-Key":logs[0].id},
    body:JSON.stringify({...mail,from:process.env.RESEND_FROM_EMAIL||"Dentle <dentle@updates.sebrium.com>",to:[mail.to],html:mail.html+footer,
      text:mail.text+"\n\nManage email preferences or unsubscribe: "+manage,
      tags:[{name:"product",value:"dentle"},{name:"kind",value:kind}],
      ...(kind==="weekly"?{headers:{"List-Unsubscribe":"<"+stop+">","List-Unsubscribe-Post":"List-Unsubscribe=One-Click"}}:{})
    })});
 }catch{return mark("unknown","No response from provider")}
 const data=await result.json().catch(()=>({}));
 if(!result.ok||!data.id)return mark(result.ok||result.status>=500?"unknown":"failed","Provider HTTP "+result.status);
 return mark("accepted",null,data.id);
}