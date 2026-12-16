import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import api, { getToken, getActiveBusinessId } from "../api/client";
import { fetchPersonalCalendarEvents } from "../api/personalCalendarAgenda";
import { captureTaskPayload, findCaptureTask, CAPTURE_GROUPS } from "./executiveClosetCapture.mjs";

// Scoped to this pilot; the global application palette is not modified.
const CLOSET_CONTRAST_CSS = `
[data-executive-closet="pilot"] { color: #e2e8f0 !important; background: #111c28; color-scheme: dark; border-radius: 16px; }
[data-executive-closet="pilot"] :is(h1,h2,h3,strong,label,p,small,span,button,a,input,select,option) { color: inherit; }
[data-executive-closet="pilot"] :is(h1,h2,h3,strong) { color: #f8fafc !important; }
[data-executive-closet="pilot"] :is(p,small,label,span) { color: #dbe5ef !important; }
[data-executive-closet="pilot"] :is(article,section,form) { background: #182633; border-color: #526575; }
[data-executive-closet="pilot"] button { background: #223444; color: #f1f5f9 !important; border-color: #617689; font-size: .875rem; min-height: 44px; }
[data-executive-closet="pilot"] button[aria-pressed="true"] { background: #214759; border-color: #7dd3fc; color: #fff !important; }
[data-executive-closet="pilot"] button:disabled { opacity: .65; }
[data-executive-closet="pilot"] :is(input:not([type="checkbox"]):not([type="range"]),select,option) { background: #0f1a25; color: #f8fafc !important; border-color: #617689; }
[data-executive-closet="pilot"] input::placeholder { color: #a7bacb; opacity: 1; }
[data-executive-closet="pilot"] a { color: #a5e4ff !important; }
[data-executive-closet="pilot"] :is(button,a,input,select):focus-visible { outline: 2px solid #7dd3fc; outline-offset: 2px; }
[data-executive-closet="pilot"] input:is([type="checkbox"],[type="range"]) { accent-color: #67c9ed; }
[data-executive-closet="pilot"] nav { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 6px; }
[data-executive-closet="pilot"] nav button { padding: 7px 4px; line-height: 1.2; overflow-wrap: anywhere; }
@media (max-width: 360px) { [data-executive-closet="pilot"] nav { grid-template-columns: repeat(2,minmax(0,1fr)); } }
/* Fixed workspace between the existing application header and bottom navigation. */
html:has([data-closet-anchor="true"]), body:has([data-closet-anchor="true"]) { overflow: hidden !important; overscroll-behavior: none; }
[data-executive-closet="pilot"][data-closet-anchor="true"] {
 position: fixed; top: var(--closet-top,65px); bottom: var(--closet-bottom,12px); left: 12px; right: 12px; margin: 0 auto;
 width: auto; max-width: 820px; padding: 10px !important; display: flex; flex-direction: column; gap: 8px;
 overflow: hidden; box-sizing: border-box; z-index: 30;
}
[data-closet-anchor="true"] > * { margin-top: 0 !important; margin-bottom: 0 !important; }
[data-closet-anchor="true"] .closet-heading { display:flex; justify-content:space-between; align-items:center; gap:8px; flex:none; }
[data-closet-anchor="true"] .closet-heading h1 { font-size:clamp(1.1rem,4.4vw,1.5rem); line-height:1.15; margin:0; }
[data-closet-anchor="true"] .closet-heading p { font-size:.72rem; margin:2px 0 0; }
[data-closet-anchor="true"] .closet-home { display:flex; flex-direction:column; flex:1; min-height:0; justify-content:space-between; gap:8px; }
[data-closet-anchor="true"] .closet-home-summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:5px; flex:none; }
[data-closet-anchor="true"] .closet-home-summary button { min-height:48px; padding:5px 2px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; }
[data-closet-anchor="true"] .closet-home-summary strong { font-size:1.15rem; line-height:1; }
[data-closet-anchor="true"] .closet-home-summary span { font-size:.68rem; }
[data-closet-anchor="true"] nav.closet-sections { grid-template-columns: repeat(3,minmax(0,1fr)); grid-auto-rows:minmax(0,1fr); flex:1; min-height:0; align-content:stretch; gap:6px; }
[data-closet-anchor="true"] nav.closet-sections button { min-height:0; padding:5px 3px; font-size:clamp(.68rem,3.1vw,.9rem); line-height:1.15; overflow-wrap:anywhere; }
[data-closet-anchor="true"] nav.closet-sections button:first-child { background:#214759; border-color:#7dd3fc; }
[data-closet-anchor="true"] .closet-privacy { font-size:.7rem; line-height:1.25; flex:none; margin:0; }
[data-closet-anchor="true"] .closet-drawer { min-height:0; flex:1; display:flex; flex-direction:column; border:1px solid #526575; border-radius:12px; overflow:hidden; }
[data-closet-anchor="true"] .closet-drawer-head { flex:none; display:flex; align-items:center; justify-content:space-between; gap:8px; padding:7px 10px; border-bottom:1px solid #526575; }
[data-closet-anchor="true"] .closet-drawer-head h2 { margin:0; font-size:1rem; }
[data-closet-anchor="true"] .closet-drawer-body { min-height:0; flex:1; overflow-y:auto; overflow-x:hidden; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; padding:9px; display:flex; flex-direction:column; gap:10px; }
[data-closet-anchor="true"] .closet-drawer-body > * { flex-shrink:0; }
@media(max-height:480px) { [data-closet-anchor="true"] .closet-heading p, [data-closet-anchor="true"] .closet-home-summary { display:none; } }
@media(max-width:639px) { [data-executive-closet="pilot"][data-closet-anchor="true"] { top:var(--closet-top,123px); bottom:var(--closet-bottom,calc(90px + env(safe-area-inset-bottom))); left:8px; right:8px; } }

/* Room artwork is intentionally absent until reviewed assets and private delivery are ready. */
[data-closet-anchor="true"] { isolation:isolate; --room-wall:#192834; --room-floor:#111b24; --room-glow:#83b4ce; --room-ink:#f1f5f9; --room-muted:#dbe5ef; --room-glass:rgba(23,40,54,.83); --room-field:#14222f; --room-border:#8199aa; --room-active:#284b61; --room-link:#c0eaff; --room-image:none; color:var(--room-ink)!important; background:var(--room-wall)!important; }
[data-closet-anchor="true"][data-room-theme="light"] { --room-wall:#e5dfd1; --room-floor:#b7a78e; --room-glow:#fff5dc; --room-ink:#241f19; --room-muted:#3e352b; --room-glass:rgba(255,251,241,.88); --room-field:#fffaf1; --room-border:#8a7659; --room-active:#e5cfaa; --room-link:#164e63; color-scheme:light; }
[data-closet-anchor="true"][data-room-theme="future"] { --room-wall:#131d36; --room-floor:#0d1529; --room-glow:#5ed4ff; --room-glass:rgba(15,30,51,.86); --room-border:#689cbb; --room-active:#1c4761; --room-link:#b9eeff; }
[data-closet-anchor="true"][data-room-scene="collection"][data-room-theme="dark"] { --room-wall:#312530; --room-floor:#1b1520; --room-glow:#d8a888; --room-glass:rgba(49,36,48,.86); --room-field:#211a25; --room-border:#ae8f9b; --room-active:#634451; --room-link:#f6d8b9; }
[data-closet-anchor="true"][data-room-scene="collection"][data-room-theme="light"] { --room-wall:#e9dbca; --room-floor:#baa08c; --room-glow:#fff0da; --room-glass:rgba(255,248,238,.89); --room-field:#fff9f2; --room-border:#9e796c; --room-active:#e9cfc5; --room-link:#684333; }
[data-closet-anchor="true"][data-room-scene="collection"][data-room-theme="future"] { --room-wall:#261e38; --room-floor:#171326; --room-glow:#e1a2cb; --room-glass:rgba(44,29,61,.86); --room-field:#251b34; --room-border:#bb91bc; --room-active:#62466b; --room-link:#f3cfe8; }
[data-closet-anchor="true"] .closet-room-scene { position:absolute; inset:0; z-index:-1; pointer-events:none; overflow:hidden; border-radius:inherit; }
[data-closet-anchor="true"] .closet-room-layer { position:absolute; inset:0; }
[data-closet-anchor="true"] .closet-room-architecture { background:var(--room-image),linear-gradient(112deg,var(--room-floor),transparent 35%,transparent 65%,var(--room-floor)),var(--room-wall); background-size:cover; background-position:center; }
[data-closet-anchor="true"] .closet-room-cabinetry { inset:8% 7% 24%; border:1px solid var(--room-border); opacity:.40; background:repeating-linear-gradient(90deg,transparent 0%,transparent 23%,var(--room-border) 23.4%,transparent 24%); box-shadow:inset 0 0 38px var(--room-floor); }
[data-closet-anchor="true"] .closet-room-floor { top:70%; background:linear-gradient(180deg,var(--room-wall),var(--room-floor)); clip-path:polygon(25% 0,75% 0,100% 100%,0 100%); opacity:.88; }
[data-closet-anchor="true"] .closet-room-light { background:radial-gradient(ellipse at 50% 8%,var(--room-glow),transparent 56%); opacity:.24; }
[data-closet-anchor="true"] .closet-room-scene { animation:closet-room-enter .48s cubic-bezier(.2,.75,.3,1) both; }
@keyframes closet-room-enter { from { opacity:.45; transform:scale(1.055); } to { opacity:1; transform:scale(1); } }
[data-closet-anchor="true"] .closet-drawer { animation:closet-room-drawer .22s ease-out both; }
@keyframes closet-room-drawer { from { opacity:.5; transform:translateY(7px); } to { opacity:1; transform:translateY(0); } }
[data-closet-anchor="true"] :is(h1,h2,h3,strong,button,input,select,option) { color:var(--room-ink)!important; }
[data-closet-anchor="true"] :is(p,small,label,span) { color:var(--room-muted)!important; }
[data-closet-anchor="true"] :is(article,section,form,.closet-drawer) { background:var(--room-glass); border-color:var(--room-border); }
[data-closet-anchor="true"] :is(button,.closet-drawer) { backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px); }
[data-closet-anchor="true"] button { background:var(--room-glass); border-color:var(--room-border); box-shadow:inset 0 1px 0 rgba(255,255,255,.10); }
[data-closet-anchor="true"] :is(button[aria-pressed="true"],nav.closet-sections button:first-child) { background:var(--room-active); border-color:var(--room-border); color:var(--room-ink)!important; }
[data-closet-anchor="true"] :is(input:not([type="checkbox"]):not([type="range"]),select,option) { background:var(--room-field); border-color:var(--room-border); color:var(--room-ink)!important; }
[data-closet-anchor="true"] input::placeholder { color:var(--room-muted); }
[data-closet-anchor="true"] a { color:var(--room-link)!important; }
[data-closet-anchor="true"] .closet-drawer-head { border-color:var(--room-border); }
[data-closet-anchor="true"] .closet-theme-controls { display:flex; align-items:center; gap:4px; flex:none; }
[data-closet-anchor="true"] .closet-theme-controls button { flex:1; min-height:32px; font-size:.72rem; padding:4px; }
[data-closet-anchor="true"] .closet-theme-controls span { font-size:.68rem; }
@media(prefers-reduced-motion:reduce) { [data-closet-anchor="true"] :is(.closet-room-scene,.closet-drawer) { animation:none; } }
@media(max-height:400px) { [data-closet-anchor="true"] .closet-theme-controls span { display:none; } }

`;

const TABS = ["Today","Personal Balance","Wardrobe","Photo checklist","Outfit builder","Grooming","Style playbook","Shopping","Measurements","Athletic wear","Reminders"];
const GUIDES = [
  ["Interview / board meeting","Navy suit, white shirt, burgundy or navy tie, dark brown dress shoes. Check shoulder fit and trouser break."],
  ["Lunch / social event","Sand sport coat, white open-collar shirt, navy trousers, brown loafers."],
  ["Everyday smart casual","Navy blazer, light blue Oxford, khaki chinos, matching belt and loafers."],
  ["Active day","Performance polo, tailored stretch trousers, quarter-zip and clean practical shoes."],
  ["Weekend","Knit polo, chinos and clean leather sneakers or suede loafers."]
];
const AUDIT = ["Unreviewed","Keep","Restyle","Restore","Tailor","Replace eventually","Donate or sell"];
const SLOTS = ["Top","Bottom","Layer","Shoes","Accessories"];
const blankOutfit = () => Object.fromEntries(SLOTS.map(s=>[s,""]));
const freshDraft = () => ({name:"",category:"",price:"",url:"",date:"",slot:"Top",color:"",fitNotes:"",action:"Unreviewed"});
const GROOMING = [
  ["Haircut","Medium-length layered scissor cut, preserve front length, remove temple bulk, soft low taper. No skin fade."],
  ["Daily hair","Towel dry gently, apply heat protectant and light styling cream, blow-dry on medium heat upward and backward; cool air and a little flexible paste."],
  ["Beard","Start chin at 8 mm, reduce to 5–6 mm if needed, outer chin 4 mm, jaw 3 mm; allow mustache to grow before trimming to 3 mm. Clean neckline conservatively."],
  ["Skincare","Morning gentle cleanser, moisturizer and broad-spectrum SPF 30+. Evening cleanse and moisturize."],
  ["Maintenance","Check beard every 2–3 days; inspect haircut shape every 3–4 weeks. Adjust to growth and comfort."]
];
const ATHLETIC = [
  ["Gym","Breathable fitted training shirt, flexible shorts or joggers, appropriate training shoes. Allow free movement."],
  ["Athletic casual","Performance polo or crewneck, tapered joggers or stretch chinos, clean sneakers."],
  ["Lounge","Soft neutral tee, coordinated joggers and a clean quarter-zip. Avoid overly tight fits."],
  ["Fit test","Squat, reach overhead, sit and walk. Check waistband, shoulder movement and fabric transparency."]
];
const FIT = [["Chest","Tape around fullest chest, level under arms."],["Shoulders","Measure across back from shoulder seam to shoulder seam with help."],["Neck","Measure around base of neck with room for a finger."],["Sleeve","Measure from shoulder seam to wrist, elbow slightly bent."],["Waist","Measure where trousers sit, tape comfortably snug."],["Inseam","Measure from crotch to intended hem, wearing relevant shoes."],["Hips","Measure around fullest seat."],["Thigh","Measure around fullest upper thigh."],["Shoe","Measure both feet standing; fit larger foot. Check brand size chart."]];
const initial = () => ({wardrobe:[],shopping:[{id:"guard-kit",name:"3–13 mm adjustable trimmer guards",category:"Grooming",status:"Needed",price:"",url:""}],reminders:[]});
const read = key => {try {const x=JSON.parse(localStorage.getItem(key));return x && Array.isArray(x.wardrobe)&&Array.isArray(x.shopping)&&Array.isArray(x.reminders)?x:initial();}catch{return initial();}};
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
const uid=()=>globalThis.crypto?.randomUUID?.() || String(Date.now())+Math.random();
const panel="rounded-xl border border-slate-400/30 p-4 space-y-2";
const field="w-full rounded-lg border border-slate-400/50 bg-transparent px-3 py-2";
const button="rounded-lg border border-slate-400/50 px-3 py-2";
const safeUrl = value => {try {const u=new URL(value);return u.protocol==="https:"?u.href:null;}catch{return null;}};
function Guide({items}){return <div className="space-y-3">{items.map(([title,detail])=><article className={panel} key={title}><h3 className="font-semibold">{title}</h3><p className="text-sm">{detail}</p></article>)}</div>;}
// Demonstration only: fixed sample choices, no real inventory, persistence, network or notifications.
const COLLECTION_DEMO_DRAWERS = [
 ["Basics",["Plain cotton top","Neutral socks"]],
 ["Layers",["Smooth base layer","Light cardigan"]],
 ["Athletic",["Training shorts","Breathable shirt"]],
 ["Evening",["Soft lounge set","Light robe"]],
 ["Care",["Laundry bag","Garment brush"]],
 ["Wishlist",["Replacement basics","Storage organizer"]]
];
const COLLECTION_DEMO_TASKS = ["Choose an activity-appropriate outfit","Check fit and comfort","Set aside laundry","Prepare tomorrow's clothing"];
const COLLECTION_DEMO_LEVELS = ["Minimal","Simple","Discreet","Athletic","Coordinated","Layered","Styled","Refined","Complete","Full presentation"];
function PrivateCollectionPreview(){
 const [drawer,setDrawer]=useState("");
 const [level,setLevel]=useState(5);
 const [checks,setChecks]=useState({});
 const [activity,setActivity]=useState("Everyday");
 const [sample,setSample]=useState("");
 const reset=()=>{setDrawer("");setLevel(5);setChecks({});setActivity("Everyday");setSample("");};
 return <section className={panel} data-private-collection-demo="true">
  <header><h2 className="text-lg font-semibold">Personal Balance</h2><p className="text-sm">Room design preview only · sample items · changes reset when you leave this section. Independent appearance is temporary. Private PIN access is not enabled. Real inventory, private notes, assistant access and reminders are disabled until secure storage and authorization are verified.</p></header>
  <div className="grid grid-cols-2 gap-2" aria-label="Sample collection drawers">{COLLECTION_DEMO_DRAWERS.map(([name])=><button type="button" className={button+(drawer===name?" ring-2 ring-current":"")} aria-pressed={drawer===name} key={name} onClick={()=>{setDrawer(drawer===name?"":name);setSample("");}}>{name}</button>)}</div>
  {drawer&&<section className={panel}><h3 className="font-semibold">{drawer} — sample drawer</h3>{COLLECTION_DEMO_DRAWERS.find(([name])=>name===drawer)?.[1].map(name=><button type="button" key={name} className={button+" block w-full text-left"+(sample===name?" ring-2 ring-current":"")} aria-pressed={sample===name} onClick={()=>setSample(name)}>{name}</button>)}</section>}
  <section className={panel}><h3 className="font-semibold">Daily style level</h3><label className="block">Activity<select className={field} value={activity} onChange={e=>setActivity(e.target.value)}>{["Everyday","Work","Gym","Home","Rest"].map(v=><option key={v}>{v}</option>)}</select></label><p>Level {level}/10 · {COLLECTION_DEMO_LEVELS[level-1]}</p><input aria-label="Sample daily style level" className="w-full" type="range" min="1" max="10" step="1" value={level} onChange={e=>setLevel(Number(e.target.value))}/><p className="text-sm">Choose freely; comfort and activity take priority over any style target.</p>{activity==="Gym"&&<p className="text-sm">Choose breathable clothing that allows full movement.</p>}</section>
  <section className={panel}><h3 className="font-semibold">Sample daily routine</h3><p>{COLLECTION_DEMO_TASKS.filter(t=>checks[t]).length}/{COLLECTION_DEMO_TASKS.length} complete</p>{COLLECTION_DEMO_TASKS.map(t=><label className="flex items-center gap-2" key={t}><input type="checkbox" checked={!!checks[t]} onChange={e=>setChecks(prev=>({...prev,[t]:e.target.checked}))}/>{t}</label>)}</section>
  <section className={panel}><h3 className="font-semibold">Personal-care coaching</h3><p className="text-sm">Planned: opt-in personal reflection and wardrobe coaching. Not connected to Sydney in this preview.</p></section>
  <button type="button" className={button} onClick={reset}>Reset sample preview</button>
 </section>;
}

// Visual-only room preview. No asset requests, secrets, personal records or assistant calls.
const ROOM_THEMES = ["light","dark","future"];
const COLLECTION_IDLE_MS = 120000; // Sample-only UI timeout, never an authorization boundary.
function ClosetRoomScene({scene,theme}){
 return <div className="closet-room-scene" key={scene+":"+theme} aria-hidden="true"><div className="closet-room-layer closet-room-architecture"/><div className="closet-room-layer closet-room-cabinetry"/><div className="closet-room-layer closet-room-floor"/><div className="closet-room-layer closet-room-light"/></div>;
}
function ClosetThemeControls({theme,onChange}){
 return <div className="closet-theme-controls" role="group" aria-label="Room appearance"><span>Appearance</span>{ROOM_THEMES.map(value=><button type="button" key={value} className={button} aria-pressed={theme===value} onClick={()=>onChange(value)}>{value[0].toUpperCase()+value.slice(1)}</button>)}</div>;
}

function Closet({ownerKey}){
 const key="sw-executive-closet-pilot-v1:"+ownerKey;
 const [data,setData]=useState(()=>read(key));const [tab,setTab]=useState("Today");
 const [draft,setDraft]=useState(freshDraft);
 const [executiveTheme,setExecutiveTheme]=useState("dark");
 const [collectionTheme,setCollectionTheme]=useState("dark");
 const collectionPreview=tab==="Personal Balance";
 const [previewNotice,setPreviewNotice]=useState("");
 React.useEffect(()=>{
   if(!collectionPreview)return;
   let timer;let deadline=Date.now()+COLLECTION_IDLE_MS;let closed=false;
   const close=()=>{if(closed)return;closed=true;window.clearTimeout(timer);setPreviewNotice("Sample room closed. Reopen to start a new preview.");setTab("Today");};
   const expire=()=>{if(Date.now()>=deadline){close();return true;}return false;};
   const schedule=()=>{window.clearTimeout(timer);timer=window.setTimeout(()=>{if(!expire())schedule();},Math.max(1,deadline-Date.now()));};
   const activity=event=>{if(closed||expire()||!event.isTrusted||document.hidden)return;deadline=Date.now()+COLLECTION_IDLE_MS;schedule();};
   const visibility=()=>{if(document.hidden)close();else expire();};
   const root=anchorRef.current;
   if(document.hidden){close();return;}
   schedule();
   for(const name of ["pointerdown","keydown","input","touchstart","wheel"])root?.addEventListener(name,activity,{passive:true});
   document.addEventListener("visibilitychange",visibility);window.addEventListener("pagehide",close);
   return()=>{closed=true;window.clearTimeout(timer);for(const name of ["pointerdown","keydown","input","touchstart","wheel"])root?.removeEventListener(name,activity);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",close);};
 },[collectionPreview]);
 const roomTheme=collectionPreview?collectionTheme:executiveTheme;
 const anchorRef=React.useRef(null);
 React.useLayoutEffect(()=>{
   const root=anchorRef.current;if(!root)return;
   const header=document.querySelector('[data-syncworks-global-header="true"]');
   const nav=document.querySelector('nav.sw-role-mobile-nav');
   const measure=()=>{
     const h=header?.getBoundingClientRect(),n=nav?.getBoundingClientRect();
     const viewport=window.visualViewport;
     const visibleBottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
     const top=h&&h.height>0?h.bottom+8:8;
     const bottom=n&&n.height>0&&n.top>top?Math.max(window.innerHeight-n.top+8,window.innerHeight-visibleBottom+8):Math.max(8,window.innerHeight-visibleBottom+8);
     root.style.setProperty('--closet-top',Math.max(8,top)+'px');
     root.style.setProperty('--closet-bottom',bottom+'px');
   };
   measure();const frame=window.requestAnimationFrame(measure);
   const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;
   if(header)observer?.observe(header);if(nav)observer?.observe(nav);
   window.addEventListener('resize',measure);window.visualViewport?.addEventListener('resize',measure);window.visualViewport?.addEventListener('scroll',measure);
   return()=>{window.cancelAnimationFrame(frame);observer?.disconnect();window.removeEventListener('resize',measure);window.visualViewport?.removeEventListener('resize',measure);window.visualViewport?.removeEventListener('scroll',measure);};
 },[]);
 function openSection(next){setTab(next==="Personal Balance"?"Collection access":next);setDraft(freshDraft());setError("");setPreviewNotice("");}

 const [error,setError]=useState("");const [fit,setFit]=useState({});
 const [taskBusy,setTaskBusy]=useState(false);const [taskNotice,setTaskNotice]=useState("");const [captureDue,setCaptureDue]=useState("");
 const taskLock=React.useRef(false);
 const [outfit,setOutfit]=useState(blankOutfit);const [occasion,setOccasion]=useState(GUIDES[0][0]);const [outfitName,setOutfitName]=useState("");
 function change(next){setData(next);try{localStorage.setItem(key,JSON.stringify(next));setError("");}catch{setError("Could not save on this device. Changes are temporary.");}}
 function add(e,kind){e.preventDefault();if(!draft.name.trim())return;if(kind==="reminders"&&!draft.date)return;if(kind==="shopping"&&draft.url&&!safeUrl(draft.url)){setError("Enter a valid HTTPS store link.");return;}const row={...draft,name:draft.name.trim(),id:uid(),status:"Needed",done:false};change({...data,[kind]:[...data[kind],row]});setDraft(freshDraft());}
 function patch(kind,id,values){change({...data,[kind]:data[kind].map(x=>x.id===id?{...x,...values}:x)});}
 function remove(kind,id){change({...data,[kind]:data[kind].filter(x=>x.id!==id),...(kind==="wardrobe"?{outfits:(data.outfits||[]).map(o=>({...o,items:Object.fromEntries(Object.entries(o.items).filter(([,v])=>v!==id))}))}:{})});}
 function saveOutfit(e){e.preventDefault();const items=Object.fromEntries(Object.entries(outfit).filter(([slot,id])=>data.wardrobe.some(x=>x.id===id&&x.slot===slot&&x.action!=="Donate or sell")));if(!items.Top||!items.Bottom||!items.Shoes)return;change({...data,outfits:[...(data.outfits||[]),{id:uid(),name:outfitName.trim()||occasion,occasion,items}]});setOutfit(blankOutfit());setOutfitName("");}
 async function createCaptureReminder(e){
 e.preventDefault();if(taskLock.current||!captureDue)return;
 const token=getToken(),business=getActiveBusinessId();if(!token){setTaskNotice("Sign in again before saving a task.");return;}
 const valid=()=>token===getToken()&&business===getActiveBusinessId();
 taskLock.current=true;setTaskBusy(true);setTaskNotice("");
 try{
 const rows=await fetchPersonalCalendarEvents();if(!valid())return;
 const existing=findCaptureTask(rows);
 if(existing){setTaskNotice("A wardrobe photography task already exists. Open Tasks to view or change its due date.");return;}
 const payload=captureTaskPayload(captureDue,new Date(),Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Chicago");
 const saved=await api.post("/personal-calendar/events/",payload);if(!valid())return;
 if(!saved.data?.id)throw new Error("Missing task ID");
 window.dispatchEvent(new Event("syncworks:tasks-changed"));
 setTaskNotice("Wardrobe photography reminder saved to Personal Tasks.");
 }catch{if(valid())setTaskNotice("Task save could not be confirmed. Check Personal Tasks before retrying.");}
 finally{taskLock.current=false;setTaskBusy(false);}
 }
 const due=data.reminders.filter(x=>!x.done&&x.date<=today());
 const input=(name,placeholder,type="text")=><input className={field} aria-label={placeholder} placeholder={placeholder} type={type} value={draft[name]} onChange={e=>setDraft({...draft,[name]:e.target.value})} required={name==="name"||name==="date"}/>;
 return <main ref={anchorRef} data-closet-anchor="true" data-executive-closet="pilot" data-room-theme={roomTheme} data-room-scene={collectionPreview?"collection":"executive"}>
 <style>{CLOSET_CONTRAST_CSS}</style>
 <ClosetRoomScene key={(collectionPreview?"collection":"executive")+":"+roomTheme} scene={collectionPreview?"collection":"executive"} theme={roomTheme}/>
 <header className="closet-heading"><div><h1>Executive Closet</h1><p>Private founder pilot · Executive Playbook</p></div><Link className="text-xs underline" to="/customer">Back to Personal</Link></header>
 <ClosetThemeControls theme={roomTheme} onChange={collectionPreview?setCollectionTheme:setExecutiveTheme}/>
 {tab==="Today"?<div className="closet-home">
 <div className="closet-home-summary" aria-label="Wardrobe summary"><button type="button" className={button} onClick={()=>openSection("Wardrobe")}><strong>{data.wardrobe.length}</strong><span>Wardrobe</span></button><button type="button" className={button} onClick={()=>openSection("Shopping")}><strong>{data.shopping.filter(x=>!["Purchased","Received"].includes(x.status)).length}</strong><span>Shopping</span></button><button type="button" className={button} onClick={()=>openSection("Reminders")}><strong>{due.length}</strong><span>Due today</span></button></div>
 <nav aria-label="Executive Closet sections" className="closet-sections">{TABS.filter(t=>t!=="Today").map(t=><button type="button" className={button} key={t} onClick={()=>openSection(t)}>{t}</button>)}<button type="button" className={button} onClick={()=>openSection("Privacy & help")}>Privacy &amp; help</button></nav>
 {previewNotice&&<p role="status" className="closet-privacy">{previewNotice}</p>}
 <p className="closet-privacy">Device-only pilot. Do not enter sensitive data. Private photo upload and push notifications are not available.</p>
 </div>:<div className="closet-drawer" aria-label={tab+" drawer"}><div className="closet-drawer-head"><h2>{tab}</h2><button className={button} type="button" onClick={()=>openSection("Today")} aria-label="Close section">Close ×</button></div><div className="closet-drawer-body" key={tab}>
 {error&&<p role="alert">{error}</p>}
 {tab==="Privacy & help"&&<section className={panel}><h3>Executive readiness</h3><p>Use what you own, restyle or repair, tailor where worthwhile, then shop only for genuine gaps.</p><p>This preview stores lists on this browser only, not in your SyncWorks account. Avoid entering sensitive data or using a shared device. Measurements are temporary. Local reminders appear here only; the photo checklist can create a dated task in Personal Tasks. No push notifications or orders are sent.</p><Guide items={GUIDES.slice(0,3)}/></section>}
 {tab==="Photo checklist"&&<><section className={panel}><h2 className="font-semibold">Wardrobe photo preparation</h2><p>Start with what you own. Photograph one garment at a time in neutral light, include the front and any size label, and note fit or damage. Avoid faces, addresses and other private details in the background.</p><p className="text-sm">Private photo upload is not enabled in this pilot. This checklist tracks preparation only; keep photos on your own device for now.</p><p>{CAPTURE_GROUPS.filter(g=>data.captureDone?.[g]).length} of {CAPTURE_GROUPS.length} categories prepared</p>{CAPTURE_GROUPS.map(g=><label key={g} className="flex items-center gap-2"><input type="checkbox" checked={!!data.captureDone?.[g]} onChange={e=>change({...data,captureDone:{...(data.captureDone||{}),[g]:e.target.checked}})}/>{g}</label>)}</section><form className={panel} onSubmit={createCaptureReminder}><h2 className="font-semibold">Remind me to photograph my wardrobe</h2><label className="block">Task due date and time<input className={field} type="datetime-local" value={captureDue} onChange={e=>setCaptureDue(e.target.value)} required/></label><button className={button} disabled={taskBusy||!captureDue}>{taskBusy?"Saving…":"Add to Personal Tasks"}</button><p role="status">{taskNotice}</p><Link className="underline block" to="/customer/tasks">Open Personal Tasks</Link></form></>}
 {tab==="Collection access"&&<section className={panel}><h3>Collection access</h3><p>Only a sample room is available. Secure account verification is not connected; do not enter a PIN or any personal information.</p><p>The sample closes after two minutes without interaction, when the app is hidden, or when you leave it. A new preview must be opened each time.</p><button type="button" className={button+" w-full"} onClick={()=>{setPreviewNotice("");setTab("Personal Balance");}}>Open sample room</button><button type="button" className={button+" w-full"} disabled>Secure access not available</button></section>}
 {tab==="Personal Balance"&&<PrivateCollectionPreview/>}
 {tab==="Grooming"&&<Guide items={GROOMING}/>}
 {tab==="Style playbook"&&<Guide items={GUIDES}/>}
 {tab==="Athletic wear"&&<Guide items={ATHLETIC}/>}
 {tab==="Wardrobe"&&<><form className={panel} onSubmit={e=>add(e,"wardrobe")}><h2 className="font-semibold">Add owned clothing</h2>{input("name","Item name")}{input("color","Color")}{input("category","Brand / garment type")}{input("fitNotes","Fit, size and condition notes")}<label className="block">Outfit category<select className={field} value={draft.slot} onChange={e=>setDraft({...draft,slot:e.target.value})}>{SLOTS.map(s=><option key={s}>{s}</option>)}</select></label><label className="block">Wardrobe review<select className={field} value={draft.action} onChange={e=>setDraft({...draft,action:e.target.value})}>{AUDIT.map(s=><option key={s}>{s}</option>)}</select></label><button className={button}>Add item</button></form>{data.wardrobe.map(x=><article className={panel} key={x.id}><strong>{x.name}</strong><p>{[x.category,x.color,x.fitNotes].filter(Boolean).join(" · ")}</p><label className="block">Outfit category<select className={field} value={x.slot||""} onChange={e=>patch("wardrobe",x.id,{slot:e.target.value})}><option value="">Choose category</option>{SLOTS.map(s=><option key={s}>{s}</option>)}</select></label><label className="block">Review decision<select className={field} value={x.action||"Unreviewed"} onChange={e=>patch("wardrobe",x.id,{action:e.target.value})}>{AUDIT.map(s=><option key={s}>{s}</option>)}</select></label><label className="block">Restyle, cleaning or tailoring plan<input className={field} value={x.plan||""} onChange={e=>patch("wardrobe",x.id,{plan:e.target.value})} placeholder="e.g. hem trousers, polish shoes"/></label><label className="block">Estimated improvement cost (optional)<input className={field} value={x.improvementCost||""} onChange={e=>patch("wardrobe",x.id,{improvementCost:e.target.value})} placeholder="e.g. $15"/></label><button className={button} onClick={()=>remove("wardrobe",x.id)}>Remove</button></article>)}</>}
 {tab==="Outfit builder"&&<><form className={panel} onSubmit={saveOutfit}><h2 className="font-semibold">Build from your owned clothing</h2><p className="text-sm">Manual combinations only. Use the occasion guide for inspiration; inspect fit and color together before buying anything.</p><label className="block">Occasion<select className={field} value={occasion} onChange={e=>setOccasion(e.target.value)}>{GUIDES.map(([name])=><option key={name}>{name}</option>)}{ATHLETIC.slice(0,3).map(([name])=><option key={name}>{name}</option>)}</select></label><Guide items={[...GUIDES,...ATHLETIC].filter(([name])=>name===occasion)}/><label className="block">Outfit name<input className={field} value={outfitName} onChange={e=>setOutfitName(e.target.value)} placeholder="Optional name"/></label>{SLOTS.map(slot=>{const choices=data.wardrobe.filter(x=>x.slot===slot&&x.action!=="Donate or sell");return <label key={slot} className="block">{slot}<select className={field} value={outfit[slot]} onChange={e=>setOutfit({...outfit,[slot]:e.target.value})}><option value="">Choose owned item</option>{choices.map(x=><option key={x.id} value={x.id}>{x.name}{x.color?" · "+x.color:""}{x.action&&x.action!=="Keep"?" ("+x.action+")":""}</option>)}</select>{!choices.length&&<small>No item logged here yet. Check your closet before adding a purchase.</small>}</label>;})}<button className={button} disabled={!["Top","Bottom","Shoes"].every(slot=>data.wardrobe.some(x=>x.id===outfit[slot]&&x.slot===slot&&x.action!=="Donate or sell"))}>Save outfit</button></form>{(data.outfits||[]).map(o=><article className={panel} key={o.id}><strong>{o.name}</strong><p>{o.occasion}</p>{SLOTS.map(slot=>o.items[slot]?<p key={slot}>{slot}: {data.wardrobe.find(x=>x.id===o.items[slot])?.name||"Item unavailable"}</p>:null)}{["Top","Bottom","Shoes"].some(slot=>!data.wardrobe.some(x=>x.id===o.items[slot]&&x.slot===slot&&x.action!=="Donate or sell"))&&<p>Review this outfit: one or more essentials are unavailable.</p>}<button className={button} onClick={()=>change({...data,outfits:(data.outfits||[]).filter(x=>x.id!==o.id)})}>Remove outfit</button></article>)}</>}
 {tab==="Shopping"&&<><form className={panel} onSubmit={e=>add(e,"shopping")}><h2 className="font-semibold">Add to shopping list</h2><p className="text-sm">Check owned alternatives, repair and tailoring first. A missing item is not automatically a purchase.</p>{input("name","Item")}{input("category","Category")}{input("price","Estimated price")}{input("url","HTTPS product link","url")}<button className={button}>Save item</button></form>{data.shopping.map(x=><article key={x.id} className={panel}><strong>{x.name}</strong><p>{x.category} {x.price&&"· "+x.price}</p><select className={field} aria-label={"Purchase status for "+x.name} value={x.status} onChange={e=>patch("shopping",x.id,{status:e.target.value})}>{["Needed","Saved","In cart (manual)","Purchased","Received"].map(s=><option key={s}>{s}</option>)}</select>{safeUrl(x.url)&&<a className="underline block" href={safeUrl(x.url)} target="_blank" rel="noopener noreferrer">Open retailer</a>}<button className={button} onClick={()=>remove("shopping",x.id)}>Remove</button></article>)}</>}
 {tab==="Measurements"&&<><p className="text-sm">Use a flexible tape. Take measurements over light clothing; compare with each brand’s size guide. Values are not saved in this preview.</p>{FIT.map(([name,tip])=><label key={name} className={panel+" block"}><strong>{name}</strong><p className="text-sm">{tip}</p><input className={field} placeholder="Value and unit" value={fit[name]||""} onChange={e=>setFit({...fit,[name]:e.target.value})}/></label>)}</>}
 {tab==="Reminders"&&<><form className={panel} onSubmit={e=>add(e,"reminders")}><h2 className="font-semibold">Add an in-app reminder</h2>{input("name","Reminder")}{input("date","Due date","date")}<button className={button}>Save reminder</button></form>{data.reminders.map(x=><article className={panel} key={x.id}><label className="flex gap-2 items-center"><input type="checkbox" checked={x.done} onChange={e=>patch("reminders",x.id,{done:e.target.checked})}/><strong>{x.name}</strong></label><p>{x.date} {!x.done&&x.date<=today()?"· Due":""}</p><button className={button} onClick={()=>remove("reminders",x.id)}>Remove</button></article>)}</>}
 </div></div>}
 </main>;
}
export default function CustomerExecutiveCloset(){const {user}=useAuth();const email=String(user?.email||"").trim().toLowerCase();if(email!=="jacoblord7@outlook.com")return null;return <Closet key={email} ownerKey={email}/>;}
