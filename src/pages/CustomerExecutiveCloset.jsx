import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const TABS = ["Today","Wardrobe","Grooming","Style playbook","Shopping","Measurements","Athletic wear","Reminders"];
const GUIDES = [
  ["Interview / board meeting","Navy suit, white shirt, burgundy or navy tie, dark brown dress shoes. Check shoulder fit and trouser break."],
  ["Donor lunch / headshot","Sand sport coat, white open-collar shirt, navy trousers, brown loafers."],
  ["Everyday leadership","Navy blazer, light blue Oxford, khaki chinos, matching belt and loafers."],
  ["Facility visit","Performance polo, tailored stretch trousers, quarter-zip and clean practical shoes."],
  ["Weekend","Knit polo, chinos and clean leather sneakers or suede loafers."]
];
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
function Closet({ownerKey}){
 const key="sw-executive-closet-pilot-v1:"+ownerKey;
 const [data,setData]=useState(()=>read(key));const [tab,setTab]=useState("Today");
 const [draft,setDraft]=useState({name:"",category:"",price:"",url:"",date:""});
 const [error,setError]=useState("");const [fit,setFit]=useState({});
 function change(next){setData(next);try{localStorage.setItem(key,JSON.stringify(next));setError("");}catch{setError("Could not save on this device. Changes are temporary.");}}
 function add(e,kind){e.preventDefault();if(!draft.name.trim())return;if(kind==="reminders"&&!draft.date)return;if(kind==="shopping"&&draft.url&&!safeUrl(draft.url)){setError("Enter a valid HTTPS store link.");return;}const row={...draft,name:draft.name.trim(),id:uid(),status:"Needed",done:false};change({...data,[kind]:[...data[kind],row]});setDraft({name:"",category:"",price:"",url:"",date:""});}
 function patch(kind,id,values){change({...data,[kind]:data[kind].map(x=>x.id===id?{...x,...values}:x)});}
 function remove(kind,id){change({...data,[kind]:data[kind].filter(x=>x.id!==id)});}
 const due=data.reminders.filter(x=>!x.done&&x.date<=today());
 const input=(name,placeholder,type="text")=><input className={field} aria-label={placeholder} placeholder={placeholder} type={type} value={draft[name]} onChange={e=>setDraft({...draft,[name]:e.target.value})} required={name==="name"||name==="date"}/>;
 return <main className="mx-auto max-w-3xl px-4 pb-28 pt-6 space-y-4" data-executive-closet="pilot">
 <header className="space-y-1"><Link className="text-sm underline" to="/customer">Back to Personal</Link><h1 className="text-2xl font-bold">Executive Closet</h1><p className="text-sm">Private founder pilot · Executive Playbook</p><p className="text-xs opacity-80">This preview stores lists on this browser only, not in your SyncWorks account. Avoid entering sensitive data or using a shared device. Measurements below are temporary. Reminders appear here only; no notifications or orders are sent.</p></header>
 <nav aria-label="Executive Closet sections" className="flex flex-wrap gap-2">{TABS.map(t=><button type="button" className={button+(tab===t?" font-bold ring-2 ring-current":"")} aria-pressed={tab===t} key={t} onClick={()=>{setTab(t);setDraft({name:"",category:"",price:"",url:"",date:""});}}>{t}</button>)}</nav>
 {error&&<p role="alert">{error}</p>}
 {tab==="Today"&&<><section className={panel}><h2 className="font-semibold">Executive readiness</h2><p>Choose an occasion, plan an outfit, check grooming and review outstanding purchases.</p><p>{data.wardrobe.length} wardrobe items · {data.shopping.filter(x=>x.status!=="Purchased").length} open purchases · {due.length} due reminders</p></section><Guide items={GUIDES.slice(0,3)}/></>}
 {tab==="Grooming"&&<Guide items={GROOMING}/>}
 {tab==="Style playbook"&&<Guide items={GUIDES}/>}
 {tab==="Athletic wear"&&<Guide items={ATHLETIC}/>}
 {tab==="Wardrobe"&&<><form className={panel} onSubmit={e=>add(e,"wardrobe")}><h2 className="font-semibold">Add owned clothing</h2>{input("name","Item / color")}{input("category","Category / fit / size notes")}<button className={button}>Add item</button></form>{data.wardrobe.map(x=><article className={panel} key={x.id}><strong>{x.name}</strong><p>{x.category}</p><button className={button} onClick={()=>remove("wardrobe",x.id)}>Remove</button></article>)}</>}
 {tab==="Shopping"&&<><form className={panel} onSubmit={e=>add(e,"shopping")}><h2 className="font-semibold">Add to shopping list</h2>{input("name","Item")}{input("category","Category")}{input("price","Estimated price")}{input("url","HTTPS product link","url")}<button className={button}>Save item</button></form>{data.shopping.map(x=><article key={x.id} className={panel}><strong>{x.name}</strong><p>{x.category} {x.price&&"· "+x.price}</p><select className={field} aria-label={"Purchase status for "+x.name} value={x.status} onChange={e=>patch("shopping",x.id,{status:e.target.value})}>{["Needed","Saved","In cart (manual)","Purchased","Received"].map(s=><option key={s}>{s}</option>)}</select>{safeUrl(x.url)&&<a className="underline block" href={safeUrl(x.url)} target="_blank" rel="noopener noreferrer">Open retailer</a>}<button className={button} onClick={()=>remove("shopping",x.id)}>Remove</button></article>)}</>}
 {tab==="Measurements"&&<><p className="text-sm">Use a flexible tape. Take measurements over light clothing; compare with each brand’s size guide. Values are not saved in this preview.</p>{FIT.map(([name,tip])=><label key={name} className={panel+" block"}><strong>{name}</strong><p className="text-sm">{tip}</p><input className={field} placeholder="Value and unit" value={fit[name]||""} onChange={e=>setFit({...fit,[name]:e.target.value})}/></label>)}</>}
 {tab==="Reminders"&&<><form className={panel} onSubmit={e=>add(e,"reminders")}><h2 className="font-semibold">Add an in-app reminder</h2>{input("name","Reminder")}{input("date","Due date","date")}<button className={button}>Save reminder</button></form>{data.reminders.map(x=><article className={panel} key={x.id}><label className="flex gap-2 items-center"><input type="checkbox" checked={x.done} onChange={e=>patch("reminders",x.id,{done:e.target.checked})}/><strong>{x.name}</strong></label><p>{x.date} {!x.done&&x.date<=today()?"· Due":""}</p><button className={button} onClick={()=>remove("reminders",x.id)}>Remove</button></article>)}</>}
 </main>;
}
export default function CustomerExecutiveCloset(){const {user}=useAuth();const email=String(user?.email||"").trim().toLowerCase();if(email!=="jacoblord7@outlook.com")return null;return <Closet key={email} ownerKey={email}/>;}
