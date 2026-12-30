import {useEffect,useRef,useState} from "react";
import land from "./land.json";
type Pin={name:string;country:string;count:number;active:number;lat:number;lng:number;latest:string};
type Snapshot={total:number;unknown:number;active:number;pins:Pin[]};
const rad=Math.PI/180;
function xyz(lat:number,lng:number){
 const c=Math.cos(lat*rad);return [c*Math.sin(lng*rad),Math.sin(lat*rad),c*Math.cos(lng*rad)];
}
const dots=land.map(pair=>xyz(pair[0],pair[1]));
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export default function PlayerGlobe({adminKey}:{adminKey:string}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [windowSize,range]=useState(0),[data,set]=useState<Snapshot>(),[stamp,time]=useState(""),[error,fail]=useState(false);
 const [spin,rotate]=useState(true),[selected,choose]=useState(""),[filter,search]=useState("");
 const view=useRef({lon:-46,lat:23,zoom:1,drag:false,x:0,y:0,dist:0});
 const hits=useRef<{x:number;y:number;p:Pin}[]>([]);
 const focused=data?.pins.find(p=>p.name===selected);
 function focus(p:Pin){choose(p.name);rotate(false);view.current.lon=p.lng;view.current.lat=p.lat;}
 useEffect(()=>{if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)rotate(false)},[]);
 useEffect(()=>{
   let closed=false,busy=false;
   const abort=new AbortController();
   set(undefined);fail(false);time("");choose("");search("");
   async function refresh(){
     if(document.hidden||busy)return;busy=true;
     try{
      const response=await fetch("/api/admin/globe?minutes="+windowSize,{headers:{"x-admin-key":adminKey},cache:"no-store",signal:abort.signal});
      if(!response.ok)throw Error();
      const snap:Snapshot=await response.json();
      if(!closed){set(snap);fail(false);time(new Date().toLocaleTimeString());}
     }catch{if(!closed)fail(true)}finally{busy=false}
   }
   refresh();const timer=setInterval(refresh,30000);document.addEventListener("visibilitychange",refresh);
   return ()=>{closed=true;abort.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh)};
 },[windowSize,adminKey]);
 useEffect(()=>{
   const el=canvas.current!,ctx=el.getContext("2d")!;
   let frame=0,last=0;
   const pins=(data?.pins||[]).map(p=>({p,v:xyz(p.lat,p.lng)})).reverse();
   function draw(t:number){
     frame=requestAnimationFrame(draw);
     if(document.hidden||t-last<33)return;
     const w=el.clientWidth,h=el.clientHeight;
     if(!w||!h)return;
     const dpr=Math.min(devicePixelRatio||1,2);
     if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=Math.round(w*dpr);el.height=Math.round(h*dpr)}
     const v=view.current;if(spin&&!v.drag)v.lon+=Math.min(70,t-last)*.003;last=t;
     const cx=w/2,cy=h/2,R=Math.min(w,h)*.432*v.zoom;
     const a=Math.cos(v.lon*rad),b=Math.sin(v.lon*rad),c=Math.cos(v.lat*rad),s=Math.sin(v.lat*rad);
     function project([x,y,z]:number[]){const k=b*x+a*z;return [cx+R*(a*x-b*z),cy-R*(y*c-k*s),k*c+y*s]}
     ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
     const ocean=ctx.createRadialGradient(cx-R*.33,cy-R*.4,0,cx,cy,R);
     ocean.addColorStop(0,"#163c40");ocean.addColorStop(.83,"#0c222d");ocean.addColorStop(1,"#173941");
     ctx.shadowColor="#35dec34d";ctx.shadowBlur=28;ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fillStyle=ocean;ctx.fill();ctx.shadowBlur=0;
     ctx.strokeStyle="#65bbacaa";ctx.stroke();ctx.strokeStyle="#578e972c";ctx.beginPath();
     for(let i=-180;i<180;i+=30)for(const parallel of [false,true]){
       if(parallel&&Math.abs(i)>75)continue;let visible=false;
       for(let j=parallel?-180:-90;j<=(parallel?180:90);j+=4){
         const [x,y,z]=project(parallel?xyz(i,j):xyz(j,i));
         if(z>=0){if(visible)ctx.lineTo(x,y);else ctx.moveTo(x,y)}visible=z>=0;
       }
     }ctx.stroke();
     ctx.fillStyle="#64b4a1";ctx.beginPath();
     for(const v of dots){const [x,y,z]=project(v);if(z<=0)continue;const size=R*(.003+.003*z);ctx.moveTo(x+size,y);ctx.arc(x,y,size,0,Math.PI*2)}ctx.fill();
     hits.current=[];
     for(const {p,v} of pins){
       const [x,y,z]=project(v);if(z<0)continue;
       const radius=2.6+Math.min(8,Math.sqrt(p.count)*1.3);
       ctx.fillStyle=p.name===selected?"#ffdb86":p.active?"#98ff99":"#92dcff";
       ctx.beginPath();ctx.arc(x,y,radius,0,2*Math.PI);ctx.fill();ctx.strokeStyle="#112835";ctx.stroke();
       if(p.active||p.name===selected){ctx.strokeStyle=ctx.fillStyle;ctx.beginPath();ctx.arc(x,y,radius+4+(spin?t%1500/150:0),0,2*Math.PI);ctx.stroke()}
       hits.current.push({x,y,p});
     }
   }
   frame=requestAnimationFrame(draw);return ()=>cancelAnimationFrame(frame);
 },[data,spin,selected]);
 const list=(data?.pins||[]).filter(p=>(p.name+" "+p.country).toLowerCase().includes(filter.toLowerCase()));
 return <section className="adminPanel globeDeck">
 <div className="panelHeader"><h2>Player globe</h2>
 <select aria-label="Activity period" value={windowSize} onChange={e=>range(Number(e.target.value))}>
 {[[5,"Last 5 minutes"],[1440,"Last 24 hours"],[10080,"7 days"],[43200,"30 days"],[0,"All time"]].map(([n,label])=><option key={n} value={n}>{label}</option>)}</select></div>
 <div className="geoStats"><span><i className="dot"/>{data?.active??"…"} active in 5 min</span><span>{data?data.total-data.unknown:"…"} mapped</span><span>{data?.unknown??"…"} unlocated</span><span>{error?"Refresh failed · retrying":stamp?"Updated "+stamp:"Loading…"}</span></div>
 <div className="geoSpace"><div className="geoScene">
 <canvas ref={canvas} aria-label="Drag to rotate the Earth. Select a location from the list to center it." onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);Object.assign(view.current,{drag:true,x:e.clientX,y:e.clientY,dist:0});rotate(false)}}
 onPointerMove={e=>{const v=view.current;if(!v.drag)return;const dx=e.clientX-v.x,dy=e.clientY-v.y;v.lon-=dx*.32/v.zoom;v.lat=clamp(v.lat+dy*.32/v.zoom,-89,89);v.dist+=Math.abs(dx)+Math.abs(dy);v.x=e.clientX;v.y=e.clientY}}
 onLostPointerCapture={()=>{view.current.drag=false}}
 onPointerUp={e=>{const v=view.current;v.drag=false;if(v.dist>5)return;const rect=e.currentTarget.getBoundingClientRect();const p=hits.current.slice().reverse().find(h=>Math.hypot(e.clientX-rect.left-h.x,e.clientY-rect.top-h.y)<12);if(p)focus(p.p)}}/>
 <div className="geoNav"><button onClick={()=>{rotate(!spin);choose("")}}>{spin?"Pause":"Rotate"}</button>
 <button aria-label="Zoom out" onClick={()=>view.current.zoom=clamp(view.current.zoom-.3,.7,3)}>−</button><button aria-label="Zoom in" onClick={()=>view.current.zoom=clamp(view.current.zoom+.3,.7,3)}>+</button>
 <button onClick={()=>{Object.assign(view.current,{zoom:1,lon:-46,lat:23});choose("");search("")}}>Reset</button></div>
 {focused&&<div className="geoTip">{focused.name} · {focused.count} visitors · Last seen {new Date(focused.latest).toLocaleString()}</div>}
 </div><div className="geoLocations"><input placeholder="Find a city or country" aria-label="Find a city or country" value={filter} onChange={e=>search(e.target.value)}/>
 <div>{list.map(p=><button key={p.name} aria-pressed={p.name===selected} onClick={()=>focus(p)}><span><i className={p.active?"dot":"dot blue"}/>{p.name}</span><b>{p.count}</b></button>)}
 {!list.length&&data&&<p>No matching locations in this period.</p>}</div></div></div>
 <p>Drag to rotate or select a dot. Each browser counts once at its latest known approximate location. Green marks activity in the past five minutes. Refreshes every 30 seconds.</p>
 <small>Land · Natural Earth &nbsp; Cities · GeoNames via cities.json &nbsp; Country centers · Google DSPL</small></section>
}
