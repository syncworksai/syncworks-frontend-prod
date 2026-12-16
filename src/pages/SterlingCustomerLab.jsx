import React, {useEffect,useRef,useState} from "react";
import {ArrowLeft,CalendarDays,ClipboardList,Inbox,Lamp,Settings2,Sparkles,Wallet,X} from "lucide-react";
import "./SterlingCustomerLab.css";

const periods=["Morning","Afternoon","Evening","Night"];
const palette={Morning:["#f6ca98","#91bad3","#e9b575"],Afternoon:["#b1d9ec","#5d9cce","#dbe9e8"],Evening:["#f2a06a","#565e91","#f5a15b"],Night:["#101b37","#283a59","#e7b875"]};
const modules=[
 ["tasks","Tasks",ClipboardList,15,57],["calendar","Calendar",CalendarDays,50,59],["inbox","Inbox",Inbox,82,57],
 ["finance","Finance",Wallet,82,80],["appearance","Lighting",Lamp,35,66],["sydney","Sydney",Sparkles,50,83]
];
const initialTasks=["Review today's priorities","Plan weekly groceries","Confirm demo appointment"];
const details={calendar:["9:00 AM · Morning briefing","11:30 AM · Sample appointment","3:00 PM · Project review"],inbox:["Welcome to the Sterling lab","Sample service request","Demo weekly summary"],finance:["Sample balance: $2,450","Sample upcoming bill: $85","No live financial accounts connected"],sydney:["Good morning! This is a scripted demo briefing.","You have three sample tasks and two sample appointments.","No live AI requests or voice calls are made."]};

function Room({period,weather,lamp}){
 const [sky,horizon,glow]=palette[period];
 return <svg className="scl-room" viewBox="0 0 800 480" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="scl-wall" x2="0" y2="1"><stop stopColor="#343638"/><stop offset="1" stopColor="#1b232b"/></linearGradient><linearGradient id="scl-sky" x2="0" y2="1"><stop stopColor={sky}/><stop offset="1" stopColor={horizon}/></linearGradient><radialGradient id="scl-glow"><stop stopColor={glow} stopOpacity=".65"/><stop offset="1" stopColor={glow} stopOpacity="0"/></radialGradient></defs>
  <g data-layer="architecture"><rect width="800" height="480" fill="url(#scl-wall)"/><path d="M0 350H800V480H0Z" fill="#574337"/>{[0,120,240,360,480,600,720,800].map(x=><path key={x} d={`M400 350L${x} 480`} stroke="#a88b70" opacity=".25"/>)}<path d="M0 35H800M0 345H800" stroke="#957b61" strokeWidth="5"/></g>
  <g data-layer="scenery"><rect x="218" y="48" width="364" height="236" fill="#121820" stroke="#ad9479" strokeWidth="5"/><rect x="229" y="59" width="342" height="214" fill="url(#scl-sky)"/><circle cx={period==="Evening"?515:300} cy="100" r="22" fill={period==="Night"?"#f4f2d8":"#ffe1a2"} opacity=".85"/>{[0,1,2,3,4,5,6].map((n)=><rect key={n} x={234+n*48} y={174+(n%3)*15} width="40" height={99-(n%3)*15} fill="#334653" opacity=".78"/>)}{weather&&<g className="scl-rain" stroke="#e1f4ff" strokeWidth="2" opacity=".65">{Array.from({length:18},(_,i)=><path key={i} d={`M${240+i*18} ${75+(i%4)*35}l-8 26`}/>)}</g>}<path d="M400 59V273M229 166H571" stroke="#20262b" strokeWidth="8"/></g>
  <g data-layer="lighting"><ellipse cx="400" cy="200" rx="350" ry="195" fill="url(#scl-glow)" opacity={period==="Night"?.15:.35}/>{lamp&&<ellipse cx="295" cy="306" rx="120" ry="115" fill="url(#scl-glow)"/>}</g>
  <g data-layer="furniture"><rect x="38" y="102" width="156" height="256" rx="5" fill="#694a36" stroke="#ac8968" strokeWidth="3"/>{[164,226,288].map(y=><path key={y} d={`M42 ${y}H190`} stroke="#b49070" strokeWidth="5"/>)}{[0,1,2,3,4].map(i=><rect key={i} x={52+i*22} y="115" width="17" height="46" fill={i%2?"#56717b":"#b09b7c"}/>)}<rect x="625" y="225" width="140" height="151" rx="5" fill="#70523e" stroke="#b08e6a" strokeWidth="3"/>{[268,314,354].map(y=><g key={y}><path d={`M626 ${y}H764`} stroke="#3a2b25" strokeWidth="2"/><rect x="679" y={y-20} width="31" height="5" rx="2" fill="#d5ba90"/></g>)}<path d="M226 344L262 299H538L574 344Z" fill="#ae8763"/><rect x="226" y="344" width="348" height="17" rx="3" fill="#634531"/><path d="M242 361V447M558 361V447" stroke="#634531" strokeWidth="18"/><rect x="342" y="232" width="116" height="68" rx="5" fill="#16222c" stroke="#abb8c0" strokeWidth="3"/><rect x="350" y="240" width="100" height="52" fill="#476579"/><path d="M400 300V315M374 315H426" stroke="#bbc1c4" strokeWidth="5"/><path d="M290 301V256L310 242" stroke="#c8a676" strokeWidth="5" fill="none"/><path d="M294 240H326L335 257H285Z" fill={lamp?"#ffe4ad":"#8b7b65"}/></g>
 </svg>;
}
export default function SterlingCustomerLab({onExit}){
 const [period,setPeriod]=useState("Afternoon"),[weather,setWeather]=useState(false),[lamp,setLamp]=useState(true),[motion,setMotion]=useState(true),[style,setStyle]=useState("Layered"),[panel,setPanel]=useState(null),[done,setDone]=useState([]);
 const closeRef=useRef(null), lastTrigger=useRef(null);
 const open=(id,e)=>{lastTrigger.current=e.currentTarget;setPanel(id);};
 const close=()=>{setPanel(null);requestAnimationFrame(()=>lastTrigger.current?.focus());};
 useEffect(()=>{if(panel){closeRef.current?.focus();const handle=e=>{if(e.key==="Escape"){setPanel(null);requestAnimationFrame(()=>lastTrigger.current?.focus());}};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);}},[panel]);
 const reset=()=>{setPeriod("Afternoon");setWeather(false);setLamp(true);setMotion(true);setStyle("Layered");setDone([]);};
 return <main className="scl" data-motion={motion?"on":"off"} aria-label="Sterling customer environment lab">
 <header className="scl-header"><button type="button" onClick={onExit}><ArrowLeft size={17}/> Sterling</button><div><small>PRIVATE SHOWCASE · SIMULATED</small><h1>Customer Experience Lab</h1></div><button type="button" onClick={e=>open("appearance",e)}><Settings2 size={17}/> Appearance</button></header>
 <div className="scl-summary"><div><small>YOUR SAMPLE DASHBOARD</small><strong>Welcome, demo customer</strong></div><span>{initialTasks.length-done.length} tasks remaining</span></div>
 <section className="scl-stage" aria-label="Interactive office">
 {style==="Layered"?<Room period={period} weather={weather} lamp={lamp}/>:<div className="scl-original" aria-hidden="true"/>}
 {style==="Layered"&&modules.map(([id,label,Icon,x,y])=><button key={id} type="button" className="scl-hotspot" style={{left:x+"%",top:y+"%"}} onClick={e=>open(id,e)} aria-label={"Open "+label}><Icon size={20}/><span>{label}</span></button>)}
 {style==="Classic"&&<div className="scl-classic">{modules.map(([id,label,Icon])=><button key={id} type="button" onClick={e=>open(id,e)}><Icon size={23}/>{label}</button>)}</div>}
 {panel&&<aside className="scl-drawer" role="region" aria-label={panel+" demo panel"}><header><strong>{panel==="appearance"?"Appearance":modules.find(m=>m[0]===panel)?.[1]}</strong><button type="button" ref={closeRef} onClick={close} aria-label="Close panel"><X size={22}/></button></header>
 {panel==="appearance"?<div className="scl-options"><label>Layout<select value={style} onChange={e=>setStyle(e.target.value)}><option>Layered</option><option>Classic</option></select></label><label>Time of day<select value={period} onChange={e=>setPeriod(e.target.value)}>{periods.map(p=><option key={p}>{p}</option>)}</select></label><label><input type="checkbox" checked={weather} onChange={e=>setWeather(e.target.checked)}/> Simulated rain</label><label><input type="checkbox" checked={lamp} onChange={e=>setLamp(e.target.checked)}/> Desk lamp</label><label><input type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)}/> Motion</label><button type="button" onClick={reset}>Reset lab</button><small>Local session only. Classic uses the existing office preview artwork, not the live dashboard.</small></div>:panel==="tasks"?<div className="scl-options">{initialTasks.map(t=><label key={t}><input type="checkbox" checked={done.includes(t)} onChange={e=>setDone(old=>e.target.checked?[...old,t]:old.filter(x=>x!==t))}/>{t}</label>)}</div>:<ul>{(details[panel]||[]).map(item=><li key={item}>{item}</li>)}</ul>}
 </aside>}
 </section>
 <nav className="scl-nav" aria-label="Sample customer shortcuts">{modules.map(([id,label,Icon])=><button key={id} type="button" onClick={e=>open(id,e)} aria-pressed={panel===id}><Icon size={19}/><span>{label}</span></button>)}</nav>
 <footer>Fictional data · No external actions · Original dashboard unchanged</footer>
 </main>;
}
