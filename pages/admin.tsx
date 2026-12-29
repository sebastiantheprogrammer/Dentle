import { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import { cases } from "../lib/cases";

type AnalyticsBucket = {
  name: string;
  count: number;
};

type Growth = {
  players: number; multi: number; returning: number; games: number; newPlayers: number;
  day1: [number,number]; day7: [number,number]; copies: number;
  channels: { channel: string; visitors: number; finishers: number }[];
  feedback: { topic: string; answer: string; votes: number }[];
};

function GrowthPanel({ data }: { data: Growth }) {
  function ratio([count, total]: [number, number]) {
    return total ? count + " of " + total + " (" + Math.round(count / total * 100) + "%)" : "No eligible players yet";
  }
  return (
    <section className="adminPanel growthPanel">
      <p className="eyebrow">Last 30 days</p>
      <h2>Discovery and repeat play</h2>
      <div className="growthColumns">
        <div>
          <h3>Completed cases</h3>
          <p>{data.games} results from {data.players} players. {data.newPlayers} recorded their first result.</p>
          <dl>
            <div><dt>Two or more cases</dt><dd>{ratio([data.multi,data.players])}</dd></div>
            <div><dt>Two or more days</dt><dd>{ratio([data.returning,data.players])}</dd></div>
            <div><dt>Back on day 1</dt><dd>{ratio(data.day1)}</dd></div>
            <div><dt>Back on day 7</dt><dd>{ratio(data.day7)}</dd></div>
          </dl>
          <p>Day 1 and day 7 count new players who finished a case exactly that many days later. Only complete New York days count.</p>
        </div>
        <div>
          <h3>First visit in this period</h3>
          <table><thead><tr><th>Source</th><th>Visitors</th><th>Finished</th></tr></thead>
            <tbody>{data.channels.map(row => <tr key={row.channel}><td>{row.channel}</td><td>{row.visitors}</td><td>{row.finishers}</td></tr>)}</tbody>
          </table>
          <p>Unique browsers with a page view and how many later sent a completion event. Older visits lack source data. {data.copies} visitors copied a challenge.</p>
        </div>
        <div>
          <h3>Player feedback</h3>
          {["discovery_answer","experience_answer"].map(topic => {
            const rows = data.feedback.filter(row => row.topic === topic);
            return <div key={topic}><p>{topic === "discovery_answer" ? "How they found Dentle" : "Why they played"}</p>
              {rows.length ? <dl>{rows.map(row => <div key={row.answer}><dt>{row.answer}</dt><dd>{row.votes}</dd></div>)}</dl> : <small>Waiting for responses</small>}</div>;
          })}
        </div>
      </div>
    </section>
  );
}

type Metrics = {
  growth?: Growth | null;
  connected: boolean;
  cronConfigured?: boolean;
  aiConfigured?: boolean;
  missing?: string[];
  error?: string;
  today?: {
    day: string;
    views: number;
    users: number;
    starts: number;
    guesses: number;
    solves: number;
    fails: number;
    subscriptions: number;
    solveRate: number;
  };
    totals?: {
    views: number;
    users: number;
    starts: number;
    guesses: number;
    solves: number;
    fails: number;
    subscribers: number;
    solveRate: number;
    subscribeRate: number;
  };
  daily?: Array<{ day: string; views: number; users: number; guesses: number; solves: number; subscriptions: number }>;
  boards?: Array<{ board: string; starts: number; guesses: number; solves: number; fails: number; solveRate: number; averageSolveAttempts: number }>;
  recentGuesses?: Array<{ id: string; created_at: string; board: string; category: string; attempt: number; isCorrect: boolean; guess: string; player: string }>;
  latestSubscribers?: Array<{ id: string; created_at: string; email: string }>;
  dailyCases?: Array<{ id: string; publish_date: string; source: string; status: string; cases: typeof cases; updated_at: string }>;
  cloudPlayers?: {
    available: boolean;
    total?: number;
    activeSevenDays?: number;
    activeToday?: number;
    completedBoards?: number;
    completedToday?: number;
    guessesSevenDays?: number;
    guessesToday?: number;
    locations?: {
      countries: AnalyticsBucket[];
      cities: AnalyticsBucket[];
    };
    devices?: {
      types: AnalyticsBucket[];
      browsers: AnalyticsBucket[];
      operatingSystems: AnalyticsBucket[];
    };
    winRate?: number;
    averageWinningAttempts?: number;
    recent?: Array<{ id: string; lastSeen: string; games: number; wins: number; guesses: number }>;
  };
  diagnosisRotation?: {
    bankSize: number;
    recentAnswers: string[];
    availableAnswers: string[];
    recentLimit: number;
  };
  caseReports?: {
    available: boolean;
    threshold?: number;
    total?: number;
    pending?: number;
    needsReview?: number;
    queue?: Array<{
      caseId: string;
      boardDate: string;
      status: string;
      reportCount: number;
      lastReportedAt: string | null;
      snapshot: Record<string, unknown>;
      reports: Array<{ id: string; reason: string; details: string | null; createdAt: string }>;
    }>;
    recent?: Array<{
      id: string;
      caseId: string;
      boardDate: string;
      reason: string;
      details: string | null;
      createdAt: string;
      snapshot: Record<string, unknown>;
    }>;
  };
};

type AdminAction = "login" | "refresh" | "publish" | "generate" | "publisher" | "copy" | "moderation" | null;

function maxValue(values: number[]) {
  return Math.max(1, ...values);
}

function ToothIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M10.4 3.8c2.1 0 3.5 1.1 5.6 1.1s3.5-1.1 5.6-1.1c3.9 0 6.5 3.2 6 7.6-.3 2.6-1.4 4.6-2.5 6.5-1 1.8-1.4 3.7-1.8 5.8-.5 2.6-1.3 5.5-3.3 5.5-1.5 0-1.9-2.2-2.4-4.6-.4-1.9-.7-3.4-1.6-3.4s-1.2 1.5-1.6 3.4c-.5 2.4-.9 4.6-2.4 4.6-2 0-2.8-2.9-3.3-5.5-.4-2.1-.8-4-1.8-5.8-1.1-1.9-2.2-3.9-2.5-6.5-.5-4.4 2.1-7.6 6-7.6Z" />
    </svg>
  );
}
const sections = ["Overview", "Growth", "Players", "Case review", "Boards", "Subscribers", "Settings"] as const;
type Section = typeof sections[number];
const icons = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M3 3v18h18 M6 15l5-6 4 3 6-8 M16 4h5v5",
  "M15 21v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4a4 4 0 0 1 0 7 M17 14q5 1 5 7",
  "M5 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0",
  "M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M7 14h3 M14 14h3 M7 17h3",
  "M2 5h20v14H2z M2 6l10 8L22 6",
  "M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10 M9 4h4v4H9z M14 10h4v4h-4z M6 16h4v4H6z",
  "M4 11a8 8 0 0 1 14-5l2 3m0-5v5h-5 M20 13a8 8 0 0 1-14 5l-2-3m0 5v-5h5",
  "M10 4H4v16h6 M9 12h12m-5-5 5 5-5 5",
  "M14 3h7v7m0-7L10 14m0-10H4v16h16v-6",
  "M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0"
];
function Glyph({n}:{n:number}) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[n]}/></svg>;
}
function WeekWheel({days}:{days:NonNullable<Metrics["daily"]>}) {
  const [series, choose] = useState<"views"|"guesses"|"solves">("guesses");
  const [focus, select] = useState<number | null>(null);
  const values = days.map(day => day[series]);
  const max = Math.max(1,...values);
  const step = 2*Math.PI/7;
  function point(a:number,r:number) { return [192+Math.cos(a)*r,174+Math.sin(a)*r]; }
  return <section className="box weekWheel">
    <div className="cap"><h2>Weekly activity</h2><span>7 days · UTC</span></div>
    <div className="series">{(["views","guesses","solves"] as const).map(s=><button key={s} aria-pressed={s===series} onClick={()=>choose(s)}>{s}</button>)}</div>
    <svg viewBox="0 0 384 350" role="group" aria-label={"Daily "+series}>
      {[1,2,3,4,5,6].map(i=><circle key={i} cx="192" cy="174" r={34+16*i} stroke="#43464a" strokeDasharray="2 3" fill="none"/>)}
      {days.map((day,i)=>{
        const a=i*step-Math.PI/2, b=a-step/2+.016, e=a+step/2-.016;
        const radius=34+96*values[i]/max;
        const [x,y]=point(a,153);
        const [x2,y2]=point(b,130);
        const date=new Date(day.day+"T12:00:00Z").toLocaleDateString("en-US",{weekday:"short",timeZone:"UTC"});
        return <g key={day.day} tabIndex={0} role="button" aria-label={day.day+" "+values[i]+" "+series}
          onMouseEnter={()=>select(i)} onMouseLeave={()=>select(null)} onFocus={()=>select(i)} onBlur={()=>select(null)}
          onClick={()=>select(i)} onKeyDown={ev=>{if(ev.key==="Enter"||ev.key===" ")select(i)}}>
          <title>{day.day + " · " + values[i] + " " + series}</title>
          <line x1="192" y1="174" x2={x2} y2={y2} stroke="#484b4d"/>
          <path d={"M"+point(b,34)+" L"+point(b,130)+" A130 130 0 0 1 "+point(e,130)+" L"+point(e,34)+" A34 34 0 0 0 "+point(b,34)+"Z"} fill="#9bea9b" opacity=".055"/>
          {values[i]>0 && <path d={"M"+point(b,34)+" L"+point(b,radius)+" A"+radius+" "+radius+" 0 0 1 "+point(e,radius)+" L"+point(e,34)+" A34 34 0 0 0 "+point(b,34)+"Z"} fill="#99ec99" opacity={focus===i?1:focus!==null ? .36 : .57+.4*values[i]/max}/>}
          <text x={x} y={y-2} textAnchor="middle" fontSize="12" fill="#bfc2c7">{date}</text>
          <text x={x} y={y+13} textAnchor="middle" fontSize="13" fontWeight="600" fill="#fafafa">{values[i]}</text>
        </g>
      })}
      <circle cx="192" cy="174" r="32" fill="#191a1c" stroke="#45474b"/>
      <text x="192" y="178" fontSize="18" textAnchor="middle" fill="white">{focus===null?values.reduce((a,b)=>a+b,0):values[focus]}</text>
      <text x="192" y="191" fontSize="9" textAnchor="middle" fill="#b6b9c0">{focus===null?"TOTAL":days[focus]?.day.slice(5)}</text>
    </svg>
  </section>;
}

function Overview({m,go}:{m: Metrics;go:(s:Section)=>void}) {
  const g=m.growth, t=m.totals, reports=m.caseReports?.queue||[], recent=m.recentGuesses||[];
  const finished=(t?.solves||0)+(t?.fails||0);
  const pct=(n:number,total:number)=>total?Math.round(100*n/total)+"%":"—";
  const boards=m.dailyCases?.find(row=>row.publish_date===m.today?.day && row.status==="published");
  const [showBoards,toggle]=useState(false);
  return <div className="deskGrid">
    <div className="deskCol">
      <section className="box">
        <div className="identity"><span className="toothBadge"><ToothIcon/></span><div><h2>Dentle</h2><span>dentle.sebrium.com</span></div></div>
        <div className="cap"><span>Today’s board</span><b className="tag">{boards?boards.cases.length+" live":"Check status"}</b></div>
        <div className="cap"><span>Subscribers</span><strong>{t?.subscribers}</strong></div>
        <button className="jump" onClick={()=>go("Boards")}>Manage boards <span>↗</span></button>
      </section>
      <section className="box">
        <div className="cap"><h2>Players</h2><span>30 days</span></div>
        {g ? <>
          <div className="big">{g.players}<small>finishers</small></div>
          <div className="splitBar"><i style={{width:g.players?pct(g.newPlayers,g.players):"0"}}/></div>
          <div className="cap"><span><i className="dot"/>New</span>{g.newPlayers}</div>
          <div className="cap"><span><i className="dot blue"/>Previously active</span>{g.players-g.newPlayers}</div>
        </>:<p>Player data unavailable</p>}
      </section>
      <section className="box grow">
        <div className="cap"><h2>Discovery</h2><span>30 days</span></div>
        {g?.channels.slice(0,4).map(c=><div key={c.channel} className="cap"><span>{c.channel}</span><strong>{c.visitors}</strong></div>)}
        {!g?.channels.length && <p>No visits recorded</p>}
        <button className="jump" onClick={()=>go("Growth")}>View all sources <span>→</span></button>
      </section>
    </div>
    <div className="deskCol">
      <section className="box">
        <div className="cap"><h2>Cases solved</h2><span>7 days</span></div>
        <div className="cap"><span>{t?.solves} of {finished} completed cases</span><strong>{pct(t?.solves||0,finished)}</strong></div>
        <div className="segments">{Array.from({length:20},(_,i)=><i key={i} style={{background:finished && i<Math.round(20*(t?.solves||0)/finished)?"var(--green)":"#383a3e"}}/>)}</div>
      </section>
      <WeekWheel days={m.daily||[]}/>
      <section className="box">
        <div className="cap"><h2>Repeat play</h2><span>30 days</span></div>
        {g && <div className="miniStats">{[["Cases finished",g.games],["2+ cases",pct(g.multi,g.players)],["Multiple days",pct(g.returning,g.players)]].map(([name,value])=><div key={name}><span>{name}</span><strong>{value}</strong></div>)}</div>}
      </section>
    </div>
    <div className="deskCol">
      <section className="box">
        <div className="series"><button aria-pressed={!showBoards} onClick={()=>toggle(false)}>Review ({reports.length})</button><button aria-pressed={showBoards} onClick={()=>toggle(true)}>Today’s cases</button></div>
        {showBoards ? boards?.cases.map(c=><div key={c.id} className="feed"><strong>{c.title}</strong><span>{c.mode}</span></div>)||<p>No published board today.</p> :
          reports.length?reports.slice(0,3).map(r=><button key={r.caseId} className="feed" onClick={()=>go("Case review")}>
            <strong>{String(r.snapshot.title||r.caseId)}</strong>
            <span>{r.reports[0]?.reason.replaceAll("_"," ")||"Case report"}</span>
            <small><i className="dot amber"/>{r.status==="needs_review"?"Needs review":"Pending"} · {r.boardDate}</small>
          </button>):<p>{m.caseReports?.available?"No cases waiting for review.":"Review queue unavailable."}</p>}
        <button className="jump" onClick={()=>go(showBoards?"Boards":"Case review")}>{showBoards?"Manage boards":"View full queue"} <span>→</span></button>
      </section>
      <section className="box grow">
        <div className="cap"><h2>Latest activity</h2><span>UTC</span></div>
        {recent.slice(0,4).map(row=><div className="activity" key={row.id}>
          <b className={row.isCorrect?"hit":""}>{row.isCorrect?"✓":"↻"}</b><div><strong>{row.board}</strong><span>{row.isCorrect?"Solved":"Missed"} · Try {row.attempt}</span></div><time>{row.created_at.slice(5,10)}<br/>{row.created_at.slice(11,16)}</time></div>)}
        {!recent.length&&<p>No guesses this week.</p>}
        <button className="jump" onClick={()=>go("Players")}>Player activity <span>→</span></button>
      </section>
    </div>
  </div>;
}
export default function Admin() {
  const [adminKey, setAdminKey] = useState("");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<AdminAction>(null);
  const [justUpdated, setJustUpdated] = useState(false);
  const [moderatingCase, setModeratingCase] = useState("");
  const [message, setMessage] = useState("");
  const [publishDate, setPublishDate] = useState(() => new Date().toISOString().slice(0, 10));

  const dailyMax = useMemo(() => maxValue((metrics?.daily || []).flatMap((day) => [day.views, day.users, day.guesses, day.solves])), [metrics]);
  const boardMax = useMemo(() => maxValue((metrics?.boards || []).map((board) => board.starts)), [metrics]);
  const todayCase = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return (metrics?.dailyCases || []).find((day) => day.publish_date === today) || null;
  }, [metrics]);
  const subscriberEmails = useMemo(() => (metrics?.latestSubscribers || []).map((subscriber) => subscriber.email).join(", "), [metrics]);

  useEffect(() => {
    const saved = window.localStorage.getItem("dentle_admin_key") || "";
    setAdminKey(saved);
    if (saved) loadMetrics(saved);
  }, []);

  async function loadMetrics(
    key = adminKey,
    options: { announce?: boolean; preserveMessage?: boolean; action?: AdminAction } = {}
  ) {
    if (!key) return;
    setLoading(true);
    setActiveAction(options.action || (metrics?.connected ? "refresh" : "login"));
    if (!options.preserveMessage) setMessage("");

    try {
      const response = await fetch("/api/admin/metrics", {
        headers: { "x-admin-key": key }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Admin request failed.");
      window.localStorage.setItem("dentle_admin_key", key);
      setMetrics(data);
      setJustUpdated(true);
      window.setTimeout(() => setJustUpdated(false), 650);
      if (options.announce) setMessage("Dashboard updated.");
    } catch (error) {
      setMetrics(null);
      setMessage(error instanceof Error ? error.message : "Could not load admin data.");
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  async function publishReviewedCases() {
    setLoading(true);
    setActiveAction("publish");
    setMessage("");

    try {
      const response = await fetch(`/api/admin/daily?date=${encodeURIComponent(publishDate)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ source: "admin-reviewed", cases })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Publish failed.");
      setMessage(`Reviewed launch boards are published for ${data.publishDate}.`);
      await loadMetrics(adminKey, { preserveMessage: true, action: "publish" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Publish failed.");
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  async function generateAndPublishAi() {
    setLoading(true);
    setActiveAction("generate");
    setMessage("");

    try {
      const response = await fetch(`/api/admin/daily?date=${encodeURIComponent(publishDate)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ source: "claude-admin" })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI publish failed.");
      setMessage(`Claude boards generated and published for ${data.publishDate}.`);
      await loadMetrics(adminKey, { preserveMessage: true, action: "generate" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "AI publish failed.");
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  async function triggerDailyCron() {
    setLoading(true);
    setActiveAction("publisher");
    setMessage("");

    try {
      const response = await fetch(`/api/admin/trigger-cron?date=${encodeURIComponent(publishDate)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Cron execution failed.");
      
      if (data.published === false) {
        setMessage(`Publish completed: Already published for ${data.publishDate}.`);
      } else {
        setMessage(`Published ${data.boards} boards for ${data.publishDate}.`);
      }
      await loadMetrics(adminKey, { preserveMessage: true, action: "publisher" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Cron execution failed.");
    } finally {
      setLoading(false);
      setActiveAction(null);
    }
  }

  async function copySubscriberEmails() {
    if (!subscriberEmails) return;
    setActiveAction("copy");
    try {
      await navigator.clipboard.writeText(subscriberEmails);
      setMessage("Subscriber emails copied.");
    } catch {
      setMessage("Could not copy emails from this browser context.");
    } finally {
      window.setTimeout(() => setActiveAction(null), 800);
    }
  }

  async function moderateCase(caseId: string, action: "approve" | "block" | "dismiss") {
    setLoading(true);
    setActiveAction("moderation");
    setModeratingCase(caseId);
    setMessage("");

    try {
      const response = await fetch("/api/admin/case-moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKey },
        body: JSON.stringify({ caseId, action })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Moderation update failed.");
      setMessage(
        action === "approve"
          ? "Case marked clinically reviewed."
          : action === "block"
            ? "Case blocked and removed from the daily rotation."
            : "Reports dismissed."
      );
      await loadMetrics(adminKey, { preserveMessage: true, action: "moderation" });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Moderation update failed.");
    } finally {
      setLoading(false);
      setActiveAction(null);
      setModeratingCase("");
    }
  }

  function switchAdminKey() {
    window.localStorage.removeItem("dentle_admin_key");
    setMetrics(null);
    setAdminKey("");
    setMessage("");
  }

  const [section, setSection] = useState<Section>("Overview");
  const [query, setQuery] = useState("");
  const destinations: [Section,string][] = [
    ["Overview","Dashboard"],["Growth","Retention and traffic sources"],["Growth","Board performance"],
    ["Players","Recent guesses and devices"],["Case review","Flagged reports"],["Boards","Publish a daily case"],
    ["Subscribers","Email list"],["Settings","Automation and cron"]
  ];
  const matches = destinations.filter(pair=>pair.join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  function go(next:Section) {
    setSection(next);
    setQuery("");
    setMessage("");
    window.scrollTo(0,0);
  }
  return (
    <>
      <Head>
        <title>{section + " · Dentle Admin"}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Head>
      <main className={metrics?.connected?"console access":"console locked"}>
        {metrics?.connected && <nav className="rail" aria-label="Dashboard sections">
          <a href="/" className="railBrand" aria-label="Dentle player site"><ToothIcon/></a>
          {sections.map((s,i)=><button key={s} title={s} aria-label={s} aria-current={section===s?"page":undefined} onClick={()=>go(s)}><Glyph n={i}/><span>{s}</span></button>)}
          <button title="Switch key" aria-label="Switch key" onClick={()=>{go("Overview");switchAdminKey();}}><Glyph n={8}/><span>Lock</span></button>
        </nav>}
        <header className="deskHead">
          <h1>{metrics?.connected?(section==="Overview"?"Dashboard":section):"Dentle Admin"}</h1>
          {metrics?.connected && <>
            <div className="findTool" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node)) setQuery("");}}>
              <Glyph n={10}/><input aria-label="Search dashboard" placeholder="Search dashboard" value={query} onChange={ev=>setQuery(ev.target.value)} onKeyDown={ev=>{if(ev.key==="Escape")setQuery(""); if(ev.key==="Enter" && matches.length)go(matches[0][0]);}}/>
              {query.trim() && <div>{matches.map(([s,label])=><button key={label} onMouseDown={ev=>ev.preventDefault()} onClick={()=>go(s)}>{s} · {label}</button>)}{!matches.length && <p>No matching sections</p>}</div>}
            </div>
            <button className="tool" title="Refresh dashboard" aria-label="Refresh dashboard" disabled={loading} onClick={()=>loadMetrics(adminKey,{announce:true,action:"refresh"})}><Glyph n={7}/></button>
          </>}
          <a className="tool" href="/" title="Player site" aria-label="Player site"><Glyph n={9}/></a>
        </header>
        {!metrics?.connected &&
          <section className="adminLogin">
            <input
              value={adminKey}
              onChange={(event) => setAdminKey(event.target.value)}
              placeholder="Admin password" aria-label="Admin password" onKeyDown={e=>{if(e.key==="Enter" && !loading)loadMetrics();}}
              type="password"
            />
            <button className={`primaryAction actionFeedback${activeAction === "login" ? " isLoading" : ""}`} type="button" onClick={() => loadMetrics()} disabled={loading || !adminKey}>
              {loading ? "Loading" : "Open admin"}
            </button>
          </section>
}        {message && <div className="adminNotice" key={message}>{message}</div>}

        {metrics?.connected === false && (
          <section className="adminPanel">
            <h2>Connect Supabase</h2>
            <p>No fake analytics are shown. Add these env vars, run the SQL in <code>supabase/schema.sql</code>, then restart.</p>
            <div className="missingList">
              {(metrics.missing || []).map((item) => <span key={item}>{item}</span>)}
            </div>
          </section>
        )}

        {metrics?.connected && metrics.totals && (
          <div className={justUpdated ? "adminData justUpdated" : "adminData"}>
            {section==="Overview" && <Overview m={metrics} go={go} />}
            {section==="Growth" && <>
            {metrics.growth ? <GrowthPanel data={metrics.growth} /> : <p>Growth metrics unavailable. Refresh to retry.</p>}
            <section className="adminGrid">
              <article className="adminPanel widePanel">
                <div className="panelHeader">
                  <h2>Last 7 days</h2>
                  <button className={`ghostAction compact actionFeedback${activeAction === "refresh" ? " isLoading" : ""}`} type="button" onClick={() => loadMetrics(adminKey, { announce: true, action: "refresh" })} disabled={loading}>
                    {activeAction === "refresh" ? "Refreshing" : "Refresh"}
                  </button>
                </div>
                <div className="dailyChart">
                  {(metrics.daily || []).map((day) => (
                    <div className="dayBars" key={day.day}>
                      <div className="barTrack">
                        <span style={{ height: `${(day.views / dailyMax) * 100}%` }}><b>{day.views}</b></span>
                      </div>
                      <div className="barTrack users">
                        <span style={{ height: `${(day.users / dailyMax) * 100}%` }}><b>{day.users}</b></span>
                      </div>
                      <div className="barTrack guesses">
                        <span style={{ height: `${(day.guesses / dailyMax) * 100}%` }}>
                          {day.guesses > 0 && <b>{day.guesses}</b>}
                        </span>
                      </div>
                      <div className="barTrack solves">
                        <span style={{ height: `${(day.solves / dailyMax) * 100}%` }}><b>{day.solves}</b></span>
                      </div>
                      <small>{day.day.slice(5)}</small>
                    </div>
                  ))}
                </div>
                <div className="chartLegend">
                  <span><i /> views</span>
                  <span><i /> users</span>
                  <span><i /> guesses</span>
                  <span><i /> solves</span>
                </div>
              </article>

              <article className="adminPanel">
                <h2>Board performance</h2>
                <div className="boardBars">
                  {(metrics.boards || []).map((board) => (
                    <div key={board.board}>
                      <div>
                        <strong>{board.board}</strong>
                        <span>{board.solveRate}% solved</span>
                      </div>
                      <i style={{ width: `${(board.starts / boardMax) * 100}%` }} />
                      <small>{board.starts} starts / {board.guesses} guesses / {board.fails} fails / {board.averageSolveAttempts || "-"} avg tries</small>
                    </div>
                  ))}
                </div>
              </article>
            </section>
</>}
            {section==="Players" && <>
            <section className="metricGrid">
              <article><span>Today&apos;s views</span><strong>{metrics.today?.views || 0}</strong></article>
              <article><span>Today&apos;s users</span><strong>{metrics.today?.users || 0}</strong></article>
              <article><span>Cloud players today</span><strong>{metrics.cloudPlayers?.activeToday || 0}</strong></article>
              <article><span>Today&apos;s starts</span><strong>{metrics.today?.starts || 0}</strong></article>
              <article><span>Today&apos;s guesses</span><strong>{metrics.today?.guesses || 0}</strong></article>
              <article><span>Today&apos;s solves</span><strong>{metrics.today?.solves || 0}</strong></article>
              <article><span>Total subscribers</span><strong>{metrics.totals.subscribers}</strong></article>
            </section>
            <section className="adminPanel cloudPlayersPanel">
              <div className="panelHeader">
                <div>
                  <p className="eyebrow">Supabase players</p>
                  <h2>Player activity</h2>
                </div>
                <button
                  className={`ghostAction compact actionFeedback${activeAction === "refresh" ? " isLoading" : ""}`}
                  type="button"
                  onClick={() => loadMetrics(adminKey, { announce: true, action: "refresh" })}
                  disabled={loading}
                >
                  {activeAction === "refresh" ? "Refreshing" : "Refresh"}
                </button>
              </div>
              {metrics.cloudPlayers?.available ? (
                <>
                  <div className="cloudPlayerGrid">
                    <div><span>Cloud players</span><strong>{metrics.cloudPlayers.total || 0}</strong></div>
                    <div><span>Active today</span><strong>{metrics.cloudPlayers.activeToday || 0}</strong></div>
                    <div><span>Active 7 days</span><strong>{metrics.cloudPlayers.activeSevenDays || 0}</strong></div>
                    <div><span>Boards recorded</span><strong>{metrics.cloudPlayers.completedBoards || 0}</strong></div>
                    <div><span>Boards today</span><strong>{metrics.cloudPlayers.completedToday || 0}</strong></div>
                    <div><span>Guesses 7 days</span><strong>{metrics.cloudPlayers.guessesSevenDays || 0}</strong></div>
                    <div><span>Guesses today</span><strong>{metrics.cloudPlayers.guessesToday || 0}</strong></div>
                    <div><span>Cloud win rate</span><strong>{metrics.cloudPlayers.winRate || 0}%</strong></div>
                    <div><span>Avg. winning tries</span><strong>{metrics.cloudPlayers.averageWinningAttempts || "-"}</strong></div>
                  </div>
                  <div className="cloudInsightGrid">
                    <div>
                      <h3>Top countries</h3>
                      {(metrics.cloudPlayers.locations?.countries || []).length ? (
                        (metrics.cloudPlayers.locations?.countries || []).map((item) => (
                          <span key={item.name}><b>{item.name}</b><strong>{item.count}</strong></span>
                        ))
                      ) : (
                        <p>New visits will appear here.</p>
                      )}
                    </div>
                    <div>
                      <h3>Top cities</h3>
                      {(metrics.cloudPlayers.locations?.cities || []).length ? (
                        (metrics.cloudPlayers.locations?.cities || []).map((item) => (
                          <span key={item.name}><b>{item.name}</b><strong>{item.count}</strong></span>
                        ))
                      ) : (
                        <p>New visits will appear here.</p>
                      )}
                    </div>
                    <div>
                      <h3>Devices</h3>
                      {(metrics.cloudPlayers.devices?.types || []).length ? (
                        (metrics.cloudPlayers.devices?.types || []).map((item) => (
                          <span key={item.name}><b>{item.name}</b><strong>{item.count}</strong></span>
                        ))
                      ) : (
                        <p>New devices will appear here.</p>
                      )}
                    </div>
                    <div>
                      <h3>Browsers</h3>
                      {(metrics.cloudPlayers.devices?.browsers || []).length ? (
                        (metrics.cloudPlayers.devices?.browsers || []).map((item) => (
                          <span key={item.name}><b>{item.name}</b><strong>{item.count}</strong></span>
                        ))
                      ) : (
                        <p>New browsers will appear here.</p>
                      )}
                    </div>
                    <div>
                      <h3>Operating systems</h3>
                      {(metrics.cloudPlayers.devices?.operatingSystems || []).length ? (
                        (metrics.cloudPlayers.devices?.operatingSystems || []).map((item) => (
                          <span key={item.name}><b>{item.name}</b><strong>{item.count}</strong></span>
                        ))
                      ) : (
                        <p>New systems will appear here.</p>
                      )}
                    </div>
                  </div>
                  {(metrics.cloudPlayers.recent || []).length ? (
                    <div className="cloudPlayerList">
                      {(metrics.cloudPlayers.recent || []).map((player) => (
                        <div key={player.id}>
                          <strong>Player {player.id.slice(0, 8)}</strong>
                          <span>{player.games} games</span>
                          <span>{player.guesses} guesses</span>
                          <span>{player.wins} wins</span>
                          <time>{new Date(player.lastSeen).toLocaleString()}</time>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>No cloud players have completed a board yet.</p>
                  )}
                </>
              ) : (
                <div className="migrationNotice">
                  Run <code>supabase/player-stats-migration.sql</code> to enable cloud player analytics.
                </div>
              )}
            </section>
            <section className="adminPanel">
              <div className="panelHeader">
                <h2>Recent guesses</h2>
                <button className={`ghostAction compact actionFeedback${activeAction === "refresh" ? " isLoading" : ""}`} type="button" onClick={() => loadMetrics(adminKey, { announce: true, action: "refresh" })} disabled={loading}>
                  {activeAction === "refresh" ? "Refreshing" : "Refresh"}
                </button>
              </div>
              {(metrics.recentGuesses || []).length ? (
                <div className="guessList">
                  {(metrics.recentGuesses || []).map((guess) => (
                    <div key={guess.id}>
                      <strong>{guess.guess || "No guess text"}</strong>
                      <span>{guess.player}</span>
                      <span>{guess.board}</span>
                      <span>Try {guess.attempt || "-"}</span>
                      <span className={guess.isCorrect ? "correct" : "miss"}>{guess.isCorrect ? "Correct" : "Miss"}</span>
                      <time>{new Date(guess.created_at).toLocaleString()}</time>
                    </div>
                  ))}
                </div>
              ) : (
                <p>No guess text has been captured yet. New guesses will appear here.</p>
              )}
            </section>
</>}
            {section==="Case review" && (
            <section className="adminPanel moderationPanel">
              <div className="panelHeader">
                <div>
                  <p className="eyebrow">Community reports</p>
                  <h2>Case Review Queue</h2>
                </div>
                {metrics.caseReports?.available && (
                  <div className="moderationCounts">
                    <span>{metrics.caseReports.pending || 0} pending</span>
                    <span className="needsReview">{metrics.caseReports.needsReview || 0} needs review</span>
                  </div>
                )}
              </div>

              {!metrics.caseReports?.available ? (
                <div className="migrationNotice">
                  Run <code>supabase/case-reports-migration.sql</code> to enable player case reports.
                </div>
              ) : (metrics.caseReports.queue || []).length ? (
                <div className="moderationQueue">
                  {(metrics.caseReports.queue || []).map((item) => (
                    <article className={item.status === "needs_review" ? "needsReview" : ""} key={item.caseId}>
                      <div className="moderationCaseHeader">
                        <div>
                          <span className="moderationStatus">
                            {item.status === "needs_review" ? "Needs Review" : "Pending"}
                          </span>
                          <h3>{String(item.snapshot.title || item.caseId)}</h3>
                          <p>{String(item.snapshot.answer || "Answer unavailable")} · {item.boardDate}</p>
                        </div>
                        <strong>{item.reportCount} report{item.reportCount === 1 ? "" : "s"}</strong>
                      </div>
                      <div className="moderationReasons">
                        {item.reports.map((report) => (
                          <div key={report.id}>
                            <strong>{report.reason.replaceAll("_", " ")}</strong>
                            {report.details && <p>{report.details}</p>}
                            <time>{new Date(report.createdAt).toLocaleString()}</time>
                          </div>
                        ))}
                      </div>
                      <div className="moderationActions">
                        <button
                          className="primaryAction actionFeedback"
                          type="button"
                          onClick={() => moderateCase(item.caseId, "approve")}
                          disabled={loading}
                        >
                          {moderatingCase === item.caseId && activeAction === "moderation" ? "Updating" : "Mark reviewed"}
                        </button>
                        <button
                          className="ghostAction"
                          type="button"
                          onClick={() => moderateCase(item.caseId, "block")}
                          disabled={loading}
                        >
                          Keep blocked
                        </button>
                        <button
                          className="ghostAction"
                          type="button"
                          onClick={() => moderateCase(item.caseId, "dismiss")}
                          disabled={loading}
                        >
                          Dismiss
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p>No cases are waiting for review.</p>
              )}

              {metrics.caseReports?.available && (metrics.caseReports.recent || []).length > 0 && (
                <details className="reportHistory">
                  <summary>Recent report history ({metrics.caseReports.total || 0})</summary>
                  <div>
                    {(metrics.caseReports.recent || []).map((report) => (
                      <article key={report.id}>
                        <strong>{String(report.snapshot.title || report.caseId)}</strong>
                        <span>{report.reason.replaceAll("_", " ")}</span>
                        <span>{report.boardDate}</span>
                        {report.details && <p>{report.details}</p>}
                      </article>
                    ))}
                  </div>
                </details>
              )}
            </section>
)}
            {section==="Boards" && <>
            <section className="adminGrid">
              <article className="adminPanel">
                <h2>Operations</h2>
                <div className="statusGrid">
                  <div><span>Today</span><strong>{todayCase ? `${todayCase.cases.length} boards live` : "Fallback active"}</strong></div>
                  <div><span>Daily cron</span><strong>{metrics.cronConfigured ? "Configured" : "Missing secret"}</strong></div>
                  <div><span>Claude</span><strong>{metrics.aiConfigured ? "Ready" : "Missing key"}</strong></div>
                  <div><span>Diagnosis bank</span><strong>{metrics.diagnosisRotation?.bankSize || 0}</strong></div>
                  <div><span>Fresh answers</span><strong>{metrics.diagnosisRotation?.availableAnswers.length || 0}</strong></div>
                  <div><span>7-day solve rate</span><strong>{metrics.totals.solveRate}%</strong></div>
                  <div><span>7-day subscribe rate</span><strong>{metrics.totals.subscribeRate}%</strong></div>
                </div>
              </article>

              <article className="adminPanel">
                <h2>Publish date</h2>
                <div className="dateControl">
                  <input value={publishDate} onChange={(event) => setPublishDate(event.target.value)} type="date" />
                  <button className="ghostAction compact" type="button" onClick={() => setPublishDate(new Date().toISOString().slice(0, 10))}>Today</button>
                </div>
              </article>
            </section>
              <article className="adminPanel">
                <h2>Daily question control</h2>
                <p>Publish reviewed boards, generate a selected date with Claude, or run the same daily publisher used by cron.</p>
                <div className="adminActions">
                  <button className={`primaryAction actionFeedback${activeAction === "publish" ? " isLoading" : ""}`} type="button" onClick={publishReviewedCases} disabled={loading}>
                    {activeAction === "publish" ? "Publishing" : "Publish reviewed"}
                  </button>
                  <button className={`ghostAction actionFeedback${activeAction === "generate" ? " isLoading" : ""}`} type="button" onClick={generateAndPublishAi} disabled={loading}>
                    {activeAction === "generate" ? "Generating" : "Generate AI date"}
                  </button>
                  <button className={`ghostAction actionFeedback${activeAction === "publisher" ? " isLoading" : ""}`} type="button" onClick={triggerDailyCron} disabled={loading}>
                    {activeAction === "publisher" ? "Running" : "Run publisher"}
                  </button>
                </div>
              </article>
            {todayCase && (
              <section className="adminPanel">
                <h2>Today&apos;s board preview</h2>
                <div className="casePreviewGrid">
                  {todayCase.cases.map((dentalCase) => (
                    <article key={dentalCase.id}>
                      <span>{dentalCase.mode}</span>
                      <strong>{dentalCase.title}</strong>
                      <p>{dentalCase.answer}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}
            <section className="adminPanel">
              <div className="panelHeader">
                <div>
                  <p className="eyebrow">Answer rotation</p>
                  <h2>Diagnosis Pool</h2>
                </div>
                <strong>{metrics.diagnosisRotation?.availableAnswers.length || 0} fresh</strong>
              </div>
              <p>
                Dentle excludes the latest {metrics.diagnosisRotation?.recentLimit || 60} unique published diagnoses.
                Older answers return automatically only after they leave the recent rotation.
              </p>
              <div className="rotationSummary">
                <div><span>Approved diagnoses</span><strong>{metrics.diagnosisRotation?.bankSize || 0}</strong></div>
                <div><span>Recently blocked</span><strong>{metrics.diagnosisRotation?.recentAnswers.length || 0}</strong></div>
                <div><span>Available now</span><strong>{metrics.diagnosisRotation?.availableAnswers.length || 0}</strong></div>
              </div>
            </section>
            <section className="adminPanel">
              <div className="panelHeader">
                <h2>Published days</h2>
                <button className={`ghostAction compact actionFeedback${activeAction === "refresh" ? " isLoading" : ""}`} type="button" onClick={() => loadMetrics(adminKey, { announce: true, action: "refresh" })} disabled={loading}>
                  {activeAction === "refresh" ? "Refreshing" : "Refresh"}
                </button>
              </div>
              <div className="publishedList">
                {(metrics.dailyCases || []).map((day) => (
                  <div key={day.id}>
                    <strong>{day.publish_date}</strong>
                    <span>{day.source}</span>
                    <span>{day.cases.length} boards</span>
                  </div>
                ))}
              </div>
            </section>
</>}
            {section==="Subscribers" && (
              <article className="adminPanel">
                <div className="panelHeader">
                  <h2>Latest subscribers</h2>
                  <button className="ghostAction compact actionFeedback" type="button" onClick={copySubscriberEmails} disabled={!subscriberEmails}>
                    {activeAction === "copy" ? "Copied" : "Copy recent emails"}
                  </button>
                </div>
                {(metrics.latestSubscribers || []).length ? (
                  <div className="subscriberList">
                    {(metrics.latestSubscribers || []).map((subscriber) => (
                      <div key={subscriber.id}>
                        <strong>{subscriber.email}</strong>
                        <span>{new Date(subscriber.created_at).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p>No subscribers yet.</p>
                )}
              </article>
)}
            {section==="Settings" && (
            <section className="adminGrid">
              <article className="adminPanel">
                <h2>Cron &amp; Automation Status</h2>
                <p>The daily pipeline generates five boards using Claude and publishes them to Supabase. Use the selected date above for controlled backfills or manual tests.</p>
                
                <div style={{ display: "flex", gap: "20px", margin: "16px 0", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{
                      display: "inline-block",
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      backgroundColor: metrics.cronConfigured ? "var(--teal)" : "var(--coral)"
                    }} />
                    <span style={{ fontSize: "0.9rem" }}>Cron Secret: <strong>{metrics.cronConfigured ? "Configured" : "Missing"}</strong></span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{
                      display: "inline-block",
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      backgroundColor: metrics.aiConfigured ? "var(--teal)" : "var(--coral)"
                    }} />
                    <span style={{ fontSize: "0.9rem" }}>Claude AI Key: <strong>{metrics.aiConfigured ? "Configured" : "Missing"}</strong></span>
                  </div>
                </div>
              </article>

              <article className="adminPanel">
                <h2>External cron</h2>
                <p>Dentle Daily is scheduled in cron-job.org for 12:00 PM. This panel shows whether the app is ready to accept that protected request.</p>
                <div className="statusGrid twoColumn">
                  <div><span>Endpoint</span><strong>/api/cron/daily</strong></div>
                  <div><span>Secret</span><strong>{metrics.cronConfigured ? "Ready" : "Missing"}</strong></div>
                </div>
              </article>
            </section>
)}
          </div>
        )}
      </main>
    </>
  );
}
