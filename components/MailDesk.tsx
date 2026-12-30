import {useState,useEffect} from "react";
type Draft={id?:string;subject:string;body:string;archived?:boolean};
type Entry={id:string;status:string;subject:string;created_at:string;event_at?:string;detail?:string};
type State={weekly:boolean;tracking:boolean;configured:boolean;campaigns:Draft[];logs:Entry[];preferences:{subscriber_id:string;weekly:boolean;marketing:boolean;suppressed_at:string|null}[]};
const blank={subject:"",body:""};
export default function MailDesk({adminKey,people}:{adminKey:string;people:{id:string;email:string;created_at:string}[]}){
 const [state,set]=useState<State>(),[busy,wait]=useState(false),[error,err]=useState(""),[draft,edit]=useState<Draft>(blank);
 const [filter,search]=useState(""),[selected,pick]=useState(""),[history,show]=useState<Entry[]>([]),[archive,arch]=useState(false);
 async function load(action?:object,id?:string){
   wait(true);err("");
   try{
    const res=await fetch("/api/admin/mail"+(id?"?id="+id:""),{headers:{"x-admin-key":adminKey,"Content-Type":"application/json"},method:action?"POST":"GET",body:action?JSON.stringify(action):undefined});
    if(!res.ok)throw Error();
    const d=await res.json();if(id){show(d.history);pick(id)}else{set(d);pick("");if(action)edit(blank)}
   }catch{err("Could not update the email panel. Please retry.")}finally{wait(false)}
 }
 useEffect(()=>{void load()},[adminKey]);
 const prefs=state?.preferences||[];
 const count=(key:"marketing"|"weekly")=>prefs.filter(p=>p[key]&&!p.suppressed_at).length;
 return <div className="mailDesk">
  <section className="adminPanel">
   <div className="panelHeader"><h2>Email center</h2><button disabled={busy} onClick={()=>load()}>{busy?"Loading…":"Refresh email data"}</button></div>
   {error&&<p role="alert">{error}</p>}
   {state&&<>
    <div className="miniStats">{[["Accepted",["accepted","sent"]],["Delivered",["delivered"]],["Bounced",["bounced","complained","suppressed"]],["Failed",["failed","reported failed"]]].map(([label,keys])=><div key={String(label)}><span>{label}</span><strong>{state.logs.filter(l=>keys.includes(l.status)).length}</strong></div>)}</div>
    <p>Latest 100 messages. Failed includes owner-reported failures. Accepted means the provider has the email. Delivery requires a separate receipt.</p>
    <p>Sender {state.configured?"configured":"unavailable"} · Delivery webhook {state.tracking?"configured":"unavailable"}</p>
    <div className="cap"><h3>Monday study challenge · {count("weekly")} opted in</h3>
    <button disabled={busy} onClick={()=>load({action:"toggle",enabled:!state.weekly})}>{state.weekly?"Pause weekly emails":"Resume weekly emails"}</button></div>
    <p>{state.weekly?"Scheduled Mondays at 15:00 UTC":"Paused"}. Eight rotating study exercises. Only confirmed weekly subscribers receive these.</p>
   </>}
  </section>
  <section className="adminPanel">
   <details><summary>Campaign drafts · {count("marketing")} opted in to updates</summary>
   <p>Promotional delivery is disabled. Save, preview or archive drafts here.</p>
   <div className="adminGrid"><div>
   <input maxLength={140} aria-label="Subject" placeholder="Subject" value={draft.subject} onChange={e=>edit({...draft,subject:e.target.value})}/>
   <textarea rows={7} maxLength={5000} aria-label="Message" placeholder="Write a draft" value={draft.body} onChange={e=>edit({...draft,body:e.target.value})}/>
   <button disabled={busy||!draft.subject.trim()||!draft.body.trim()} onClick={()=>load({...draft,action:"save"})}>Save draft</button>{" "}
   <button onClick={()=>edit(blank)}>New draft</button></div>
   <div className="mailExample"><strong>Dentle</strong><h3>{draft.subject||"Subject preview"}</h3>{draft.body||"Message preview"}</div></div>
   <p><button onClick={()=>arch(!archive)}>{archive?"View drafts":"View archive"}</button></p>
   {state?.campaigns.filter(c=>!!c.archived===archive).map(c=><div className="cap" key={c.id}><button onClick={()=>edit(c)}>{c.subject}</button><button disabled={busy} onClick={()=>load({action:"archive",id:c.id,enabled:!archive})}>{archive?"Restore":"Archive"}</button></div>)}
   </details>
  </section>
  <section className="adminPanel"><h2>Subscribers ({people.length})</h2>
   <input aria-label="Find email" placeholder="Find an email address" value={filter} onChange={e=>search(e.target.value)}/>
   {people.filter(p=>p.email.toLowerCase().includes(filter.toLowerCase())).map(p=>{
    const pref=prefs.find(x=>x.subscriber_id===p.id);
    return <div className="mailPerson" key={p.id}>
      <button className="cap" aria-expanded={selected===p.id} disabled={busy} onClick={()=>selected===p.id?pick(""):load(undefined,p.id)}><strong>{p.email}</strong><span>{pref?.suppressed_at?"Suppressed":pref?[pref.weekly&&"Weekly",pref.marketing&&"Updates"].filter(Boolean).join(" + ")||"Requests only":"…"} · {new Date(p.created_at).toLocaleDateString()} {selected===p.id?"−":"+"}</span></button>
      {selected===p.id&&<div>{history.length?history.map(row=><article key={row.id}><strong>{row.subject}</strong><p>{new Date(row.created_at).toLocaleString()} · {row.status} {row.event_at&&" · "+new Date(row.event_at).toLocaleString()} {row.detail}</p></article>):<p>No verified history for this signup. Older requests may predate tracking.</p>}</div>}
    </div>
   })}
  </section>
 </div>
}