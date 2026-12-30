import Head from "next/head";
import {useState,useEffect} from "react";
export default function EmailPreferences(){
 const [weekly,w]=useState(false),[marketing,m]=useState(false),[locked,lock]=useState(true),[busy,b]=useState(false),[msg,say]=useState("Loading preferences…");
 async function update(action:string){
   b(true);
   try{
    const token=location.hash.slice(1).split("?")[0];
    const r=await fetch("/api/mail/preferences",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,token,weekly,marketing})});
    if(!r.ok)throw Error();
    const d=await r.json();w(d.weekly);m(d.marketing);lock(d.blocked);
    say(d.blocked?"Mail to this address is disabled.":action==="read"?(location.hash.endsWith("?stop")?"Confirm below to stop recurring email.":"Choose the emails you want."):d.weekly||d.marketing?"Preferences saved.":"Unsubscribed from recurring mail.");
   }catch{say("Open the full link from your Dentle email or contact hello@sebrium.com.")}
   finally{b(false)}
 }
 useEffect(()=>{void update("read")},[]);
 return <main className="learnMore handbook"><Head><title>Dentle email preferences</title><meta name="robots" content="noindex,nofollow"/><meta name="referrer" content="no-referrer"/></Head>
 <a className="guideBrand" href="/">Dentle</a><h1>Email preferences</h1><p role="status">{msg}</p>
 <fieldset disabled={locked||busy} style={{border:"none",padding:0}}>
 <p><label><input type="checkbox" checked={weekly} onChange={e=>w(e.target.checked)}/> Weekly study challenge each Monday</label></p>
 <p><label><input type="checkbox" checked={marketing} onChange={e=>m(e.target.checked)}/> Occasional Dentle updates and promotions</label></p>
 <button className="primaryAction" onClick={()=>update("save")}>Save preferences</button>{" "}
 <button className="ghostAction" onClick={()=>update("stop")}>Unsubscribe from all</button>
 </fieldset><p className="disclaimer">You can still request a single case explanation when you play.</p></main>
}