import React, {lazy,Suspense,useEffect,useMemo,useRef,useState} from "react";
import {ArrowLeft,CalendarDays,ClipboardList,Inbox,Lamp,Settings2,Sparkles,Wallet,X} from "lucide-react";
import "./SterlingCustomerLab.css";
import coastalDocument from "./coastal-office-v4.html?raw";
import {getBrowserCurrentLocation} from "../api/locationContext";
import {getLiveWeather} from "../api/liveContext";
const CoastalOceanLab=lazy(()=>import("./CoastalOceanLab"));

const periods=["Morning","Afternoon","Evening","Night"];
const palette={Morning:["#f6ca98","#91bad3","#e9b575"],Afternoon:["#b1d9ec","#5d9cce","#dbe9e8"],Evening:["#f2a06a","#565e91","#f5a15b"],Night:["#101b37","#283a59","#e7b875"]};
const modules=[
 ["tasks","Tasks",ClipboardList,15,57],["calendar","Calendar",CalendarDays,50,59],["inbox","Inbox",Inbox,82,57],
 ["finance","Finance",Wallet,82,80],["appearance","Lighting",Lamp,35,66],["sydney","Sydney",Sparkles,50,83]
];
const initialTasks=["Review today's priorities","Plan weekly groceries","Confirm demo appointment"];
const details={calendar:["9:00 AM · Morning briefing","11:30 AM · Sample appointment","3:00 PM · Project review"],inbox:["Welcome to the Sterling lab","Sample service request","Demo weekly summary"],finance:["Sample balance: $2,450","Sample upcoming bill: $85","No live financial accounts connected"],sydney:["Good morning! This is a scripted demo briefing.","You have three sample tasks and two sample appointments.","No live AI requests or voice calls are made."]};

// Classic Office is the original full-size user-supplied 1672×941 photograph.
const photoPoints={tasks:[34,76],calendar:[50,51],inbox:[80,28],finance:[84,67],appearance:[39,33],sydney:[64,82]};
const photoTints={Morning:["#ffdba3",.16,"#c78949",.04],Afternoon:["#ffffff",0,"#15202b",0],Evening:["#ff9b50",.28,"#432038",.17],Night:["#263b76",.78,"#121c38",.37]};
function PhotoRoom({period,weather,lamp,onOpen}){
 const [windowColor,windowOpacity,roomColor,roomOpacity]=photoTints[period];
 return <div className="scl-photo-scene">
 <svg className="scl-photo-art" viewBox="0 0 1672 941" aria-hidden="true">
  <defs>
   <clipPath id="scl-photo-window"><path d="M293 13L470 48V503L293 517ZM509 61L652 86V486L509 501Z"/></clipPath>
   <mask id="scl-photo-glass"><rect width="1672" height="941" fill="white"/><path d="M291 133L471 156M291 265L471 276M291 391L471 387M384 25V511M508 161L655 179M508 277L655 280M508 387L655 384M584 70V494" stroke="black" strokeWidth="8"/><path d="M550 315L653 283L663 304H632L587 354H728L692 303H659L655 285M560 315V494" stroke="black" strokeWidth="10" fill="black"/></mask>
   <radialGradient id="scl-photo-lamp"><stop stopColor="#ffe0a1" stopOpacity=".48"/><stop offset="1" stopColor="#ffd194" stopOpacity="0"/></radialGradient>
   <linearGradient id="scl-photo-vignette" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stopColor="#111c2b" stopOpacity="0"/><stop offset="1" stopColor="#111c2b" stopOpacity=".28"/></linearGradient>
  </defs>
  <image data-layer="original-architecture-and-furniture" href="/office-themes/classic-office.webp" width="1672" height="941"/>
  <rect data-layer="ambient-light" width="1672" height="941" fill={roomColor} opacity={roomOpacity}/>
  <g data-layer="window-effects" clipPath="url(#scl-photo-window)" mask="url(#scl-photo-glass)">
   <rect width="1672" height="941" fill={windowColor} opacity={windowOpacity}/>
   {weather&&<g className="scl-photo-rain" stroke="#e2efff" strokeWidth="2.5" opacity=".52">{Array.from({length:36},(_,i)=><path key={i} d={`M${295+(i*43)%362} ${(i*71)%560-35}l-10 38`}/>)}</g>}
  </g>
  <g data-layer="lamp-light">{lamp?<ellipse cx="655" cy="365" rx="220" ry="175" fill="url(#scl-photo-lamp)"/>:<path d="M587 353L631 305H692L724 353Z" fill="#221b19" opacity=".57"/>}</g>
  <rect width="1672" height="941" fill="url(#scl-photo-vignette)"/>
 </svg>
 <div className="scl-photo-hotspots">{modules.map(([id,label,Icon])=><button key={id} type="button" className="scl-hotspot scl-photo-hotspot" style={{left:photoPoints[id][0]+"%",top:photoPoints[id][1]+"%"}} onClick={e=>onOpen(id,e)} aria-label={"Open "+label}><Icon size={20}/><span>{label}</span></button>)}</div>
 </div>;
}

// Each original has a different perspective and intrinsic aspect ratio.
// Paths cover visible glass only; avoid furniture and foreground occlusions.
const photoThemes={
 "classic-office":{label:"Classic Office"},
 "syncworks-future":{label:"SyncWorks Future",size:[1400,764],glass:"M274 35L480 64V420L274 440ZM508 69L655 91V379L508 402ZM675 96L794 114V382L675 377Z",light:[905,246,150,220,"#66b9ff"],points:[[53,72],[42,56],[12,25],[87,32],[65,30],[27,82]]},
 "modern-dark":{label:"Modern Dark",size:[1799,1200],glass:"M1578 56L1621 20V179L1578 207ZM1666 0H1724V119L1666 156ZM1748 0H1799V75L1748 108ZM1578 243L1621 219V444L1578 456ZM1666 192L1724 158V417L1666 434ZM1748 142L1799 111V396L1748 411ZM1578 478L1621 466V668L1578 665ZM1666 455L1724 439V676L1666 672ZM1748 431L1799 417V680L1748 678ZM1578 688L1621 695V916L1578 900ZM1666 701L1724 704V961L1666 940ZM1748 705L1799 710V983L1748 972Z",light:[943,167,340,275,"#fff0ce"],points:[[35,75],[48,58],[19,40],[72,59],[52,18],[58,82]]},
 "clean-light":{label:"Clean Light",size:[900,600],glass:"M238 185H292V327H238ZM311 185H372V316H311ZM238 333H292V392H238ZM311 332H365V395H311ZM577 200H628V286H577ZM643 200H699V351H643ZM657 358H699V420H657ZM826 189L891 157V518L826 483Z",bars:"M263 185V392M238 251H292M238 322H292M341 185V395M311 251H372M311 322H365M602 200V286M577 255H628M672 200V420M643 255H699M643 316H699M856 173V500M826 285L891 271M826 394L891 407",light:[205,224,140,175,"#ffe2b2"],points:[[29,77],[37,69],[12,37],[74,77],[23,35],[84,66]]}
};
function AlternatePhotoRoom({theme,period,weather,lamp,onOpen}){
 const scene=photoThemes[theme], [w,h]=scene.size, [cx,cy,rx,ry,accent]=scene.light;
 const [windowColor,windowOpacity,roomColor,roomOpacity]=photoTints[period];
 return <div className="scl-photo-scene" style={{aspectRatio:w+"/"+h,width:`min(100cqw, ${100*w/h}cqh)`}}>
 <svg className="scl-photo-art" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
 <defs>
 <clipPath id="scl-alt-glass"><path d={scene.glass}/></clipPath>
 <mask id="scl-alt-bars"><rect width={w} height={h} fill="white"/>{scene.bars&&<path d={scene.bars} stroke="black" strokeWidth="3"/>}</mask>
 <radialGradient id="scl-alt-light"><stop stopColor={accent} stopOpacity=".42"/><stop offset="1" stopColor={accent} stopOpacity="0"/></radialGradient>
 </defs>
 <image data-layer="original-architecture-and-furniture" href={"/office-themes/"+theme+".webp"} width={w} height={h}/>
 <rect data-layer="ambient-light" width={w} height={h} fill={roomColor} opacity={roomOpacity}/>
 <g data-layer="window-effects" clipPath="url(#scl-alt-glass)" mask="url(#scl-alt-bars)">
 <rect width={w} height={h} fill={windowColor} opacity={windowOpacity}/>
 {weather&&<g className="scl-photo-rain" stroke="#d7edff" strokeWidth={Math.max(1.2,w/800)} opacity=".5">{Array.from({length:100},(_,i)=><path key={i} d={`M${(i*137)%w} ${(i*79)%(h+50)-25}l-8 30`}/>)}</g>}
 </g>
 {lamp&&<ellipse data-layer="accent-light" cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#scl-alt-light)"/>}
 </svg>
 <div className="scl-photo-hotspots">{modules.map(([id,label,Icon],i)=><button key={id} type="button" className="scl-hotspot scl-photo-hotspot" style={{left:scene.points[i][0]+"%",top:scene.points[i][1]+"%"}} onClick={e=>onOpen(id,e)} aria-label={"Open "+label}><Icon size={20}/><span>{label}</span></button>)}</div>
 </div>;
}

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
function LegacyCustomerLab({onExit,onCoastal}){
 const [period,setPeriod]=useState("Afternoon"),[weather,setWeather]=useState(false),[lamp,setLamp]=useState(true),[motion,setMotion]=useState(true),[style,setStyle]=useState("Photo 2.5D"),[panel,setPanel]=useState(null),[done,setDone]=useState([]),[theme,setTheme]=useState("classic-office");
 const closeRef=useRef(null), lastTrigger=useRef(null);
 const open=(id,e)=>{lastTrigger.current=e.currentTarget;setPanel(id);};
 const close=()=>{setPanel(null);requestAnimationFrame(()=>lastTrigger.current?.focus());};
 useEffect(()=>{if(panel){closeRef.current?.focus();const handle=e=>{if(e.key==="Escape"){setPanel(null);requestAnimationFrame(()=>lastTrigger.current?.focus());}};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle);}},[panel]);
 const reset=()=>{setPeriod("Afternoon");setWeather(false);setLamp(true);setMotion(true);setStyle("Photo 2.5D");setTheme("classic-office");setDone([]);};
 return <main className="scl" data-motion={motion?"on":"off"} aria-label="Sterling customer environment lab">
 <header className="scl-header"><button type="button" onClick={onExit}><ArrowLeft size={17}/> Sterling</button><div><small>PRIVATE SHOWCASE · SIMULATED</small><h1>Customer Experience Lab</h1></div><div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end"}}><button type="button" onClick={onCoastal}>Coastal V4</button><button type="button" onClick={e=>open("appearance",e)}><Settings2 size={17}/> Appearance</button></div></header>
 <div className="scl-summary"><div><small>YOUR SAMPLE DASHBOARD</small><strong>Welcome, demo customer</strong></div><span>{initialTasks.length-done.length} tasks remaining</span></div>
 <section className="scl-stage" aria-label="Interactive office">
 {style==="Photo 2.5D"?(theme==="classic-office"?<PhotoRoom period={period} weather={weather} lamp={lamp} onOpen={open}/>:<AlternatePhotoRoom key={theme} theme={theme} period={period} weather={weather} lamp={lamp} onOpen={open}/>):style==="Layered"?<Room period={period} weather={weather} lamp={lamp}/>:<div className="scl-original" aria-hidden="true"/>}
 {style==="Layered"&&modules.map(([id,label,Icon,x,y])=><button key={id} type="button" className="scl-hotspot" style={{left:x+"%",top:y+"%"}} onClick={e=>open(id,e)} aria-label={"Open "+label}><Icon size={20}/><span>{label}</span></button>)}
 {style==="Classic"&&<div className="scl-classic">{modules.map(([id,label,Icon])=><button key={id} type="button" onClick={e=>open(id,e)}><Icon size={23}/>{label}</button>)}</div>}
 {panel&&<aside className="scl-drawer" role="region" aria-label={panel+" demo panel"}><header><strong>{panel==="appearance"?"Appearance":modules.find(m=>m[0]===panel)?.[1]}</strong><button type="button" ref={closeRef} onClick={close} aria-label="Close panel"><X size={22}/></button></header>
 {panel==="appearance"?<div className="scl-options"><label>Layout<select value={style} onChange={e=>setStyle(e.target.value)}><option>Photo 2.5D</option><option value="Layered">Illustrated prototype</option><option>Classic</option></select></label>{style==="Photo 2.5D"&&<label>Office environment<select value={theme} onChange={e=>setTheme(e.target.value)}>{Object.entries(photoThemes).map(([id,t])=><option key={id} value={id}>{t.label}</option>)}</select></label>}<label>Time of day<select value={period} onChange={e=>setPeriod(e.target.value)}>{periods.map(p=><option key={p}>{p}</option>)}</select></label><label><input type="checkbox" checked={weather} onChange={e=>setWeather(e.target.checked)}/> Simulated rain</label><label><input type="checkbox" checked={lamp} onChange={e=>setLamp(e.target.checked)}/> {theme==="classic-office"||style!=="Photo 2.5D"?"Desk lamp":"Accent light"}</label><label><input type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)}/> Motion</label><button type="button" onClick={reset}>Reset lab</button><small>Local session only. Photo 2.5D uses the original office artwork with independent light and window effects. Furniture is still baked into the photos; lighting is a simulation. Classic is a comparison preview, not the live dashboard.</small></div>:panel==="tasks"?<div className="scl-options">{initialTasks.map(t=><label key={t}><input type="checkbox" checked={done.includes(t)} onChange={e=>setDone(old=>e.target.checked?[...old,t]:old.filter(x=>x!==t))}/>{t}</label>)}</div>:<ul>{(details[panel]||[]).map(item=><li key={item}>{item}</li>)}</ul>}
 </aside>}
 </section>
 <nav className="scl-nav" aria-label="Sample customer shortcuts">{modules.map(([id,label,Icon])=><button key={id} type="button" onClick={e=>open(id,e)} aria-pressed={panel===id}><Icon size={19}/><span>{label}</span></button>)}</nav>
 <footer>Fictional data · No external actions · Original dashboard unchanged</footer>
 </main>;
}

// This isolated art-and-interaction lab is mounted only after PrivateShowcase's owner gate.
// The frame deliberately has an opaque origin, cannot access app storage, and cannot navigate its parent.
export default function SterlingCustomerLab({onExit}){
 const [coastal,setCoastal]=useState(true);
 const [ocean3d,setOcean3d]=useState(false);
 const [liveEnabled,setLiveEnabled]=useState(false);
 const frameRef=useRef(null);
 useEffect(()=>{
  if(!coastal)return;
  const receive=e=>{
   if(e.source!==frameRef.current?.contentWindow||e.origin!=="null"||e.data?.type!=="coastal-weather-toggle"||typeof e.data.enabled!=="boolean")return;
   setLiveEnabled(e.data.enabled);
  };
  window.addEventListener("message",receive);
  return()=>window.removeEventListener("message",receive);
 },[coastal]);
 useEffect(()=>{
  if(!coastal||ocean3d||!liveEnabled)return;
  let active=true,busy=false,lastAttempt=0;
  const send=payload=>{if(active)frameRef.current?.contentWindow?.postMessage({type:"coastal-weather-result",...payload},"*");};
  async function refresh(){
   if(!active||busy||document.hidden||Date.now()-lastAttempt<30*60*1000)return;
   busy=true;lastAttempt=Date.now();send({status:"loading"});
   try{
    const location=await getBrowserCurrentLocation({enableHighAccuracy:false,timeout:12000,maximumAge:300000});
    if(!active)return;
    const result=await getLiveWeather(location);
    const current=result?.current||{};
    const label=String(current.description||current.condition||"").trim().slice(0,120);
    const condition=(label+" "+String(current.condition||"")).toLowerCase();
    let weather=null;
    if(/thunder|lightning|storm/.test(condition))weather="storm";
    if(/snow|sleet|flurr/.test(condition))weather="snow";
    else if(weather!=="storm"&&/rain|drizzle|shower/.test(condition))weather="rain";
    else if(!weather&&/clear|sunny|cloud|overcast|fog|mist|haze|fair|smoke|dust/.test(condition))weather="clear";
    if(!weather||!label){send({status:"unavailable"});return;}
    send({status:"ready",weather,label,receivedAt:Date.now()});
   }catch{send({status:"unavailable"});}
   finally{busy=false;}
  }
  refresh();
  const timer=window.setInterval(refresh,30*60*1000);
  document.addEventListener("visibilitychange",refresh);
  return()=>{active=false;window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
 },[coastal,ocean3d,liveEnabled]);
 const srcDoc=useMemo(()=>coastalDocument.replace("img-src data: https: http:;","img-src data: "+window.location.origin+";"),[]);
 if(!coastal)return <LegacyCustomerLab onExit={onExit} onCoastal={()=>setCoastal(true)}/>;
 return <main className="scl" aria-label="Sterling coastal customer lab" style={{gap:6,padding:8}}>
 <header className="scl-header"><button type="button" onClick={onExit}><ArrowLeft size={16}/> Sterling</button><div><small>PRIVATE · SIMULATED</small><h1>Customer Lab</h1></div><div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end"}}><button type="button" onClick={()=>{setLiveEnabled(false);setOcean3d(v=>!v);}}>{ocean3d?"Coastal 2.5D":"3D ocean"}</button><button type="button" onClick={()=>{setLiveEnabled(false);setOcean3d(false);setCoastal(false);}}>Other offices</button></div></header>
 {ocean3d?<Suspense fallback={<p role="status">Loading 3D ocean…</p>}><CoastalOceanLab/></Suspense>:<iframe ref={frameRef} title="Coastal Office interactive demo" sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={srcDoc} style={{width:"100%",flex:"1 1 0",minHeight:0,border:"1px solid #9bafbd55",borderRadius:12,background:"#131a21"}}/>}
 <footer>Sample links only · Weather opt-in · Original dashboard unchanged</footer>
 </main>;
}
