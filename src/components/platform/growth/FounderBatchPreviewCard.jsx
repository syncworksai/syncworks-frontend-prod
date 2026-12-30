import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../../api/client";
const btn="rounded-xl min-h-10 px-3 border border-[#5b5043] text-[#e0c5a0] text-sm disabled:opacity-50";
const field="rounded-xl bg-black/50 border border-[#39332b] px-2 py-2 w-full text-sm";
const future=()=>{const d=new Date();d.setUTCDate(d.getUTCDate()+2);return d.toISOString().slice(0,10)>"2027-01-06"?d.toISOString().slice(0,10):"2027-01-06";};
function dayAfter(day,i){const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);}
function seed(){const start=future();return Array.from({length:7},(_,i)=>({day:dayAfter(start,i),time:"09:00",caption:"Fictional SyncWorks pilot post "+(i+1),hash:String(i+1).padStart(64,"0"),name:"Fictional image "+(i+1),facebook:true,instagram:true,manual:{},receipts:{},ai:true}));}
function centralStamp(day,time){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!/^\d{2}:\d{2}$/.test(time))throw new Error("Date and time required.");
  const approx=new Date(day+"T"+time+":00Z");
  const tz=new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",timeZoneName:"shortOffset"}).formatToParts(approx).find(x=>x.type==="timeZoneName")?.value||"";
  const match=tz.match(/^GMT([+-])(\d{1,2})(?::(\d{2}))?$/);
  if(!match)throw new Error("Central time offset unavailable.");
  const stamp=day+"T"+time+":00"+match[1]+match[2].padStart(2,"0")+":"+(match[3]||"00");
  const local=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(stamp));
  const p=Object.fromEntries(local.map(x=>[x.type,x.value]));
  if([p.year,p.month,p.day].join("-")!==day||p.hour+":"+p.minute!==time)throw new Error("Invalid Central daylight-saving time.");
  return stamp;
}
function payload(days){return days.flatMap(day=>["facebook","instagram"].filter(target=>day[target]).map(target=>({platform:target,scheduled_at:centralStamp(day.day,day.time),caption:day.caption,asset_sha256:day.hash,asset_url:"",manual:!!day.manual[target],manual_receipt:day.manual[target]?(day.receipts[target]||""):"",ai_generated:day.ai})));}
export default function FounderBatchPreviewCard(){
  const [open,setOpen]=useState(false),[days,setDays]=useState(seed),[page,setPage]=useState(0),[preview,setPreview]=useState(null),[reviewed,setReviewed]=useState(false),[approved,setApproved]=useState(false),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
  const token=useRef(getToken()),epoch=useRef(0);
  function resetReview(){epoch.current++;setPreview(null);setReviewed(false);setApproved(false);setNotice("");setBusy(false);}
  useEffect(()=>{const clear=()=>{if(token.current!==getToken()){token.current=getToken();resetReview();setDays(seed());setPage(0);setOpen(false);}};const timer=setInterval(clear,1000);window.addEventListener("focus",clear);window.addEventListener("storage",clear);return()=>{clearInterval(timer);window.removeEventListener("focus",clear);window.removeEventListener("storage",clear);epoch.current++;};},[]);
  function edit(i,patch){resetReview();setDays(old=>old.map((day,index)=>index===i?{...day,...patch}:day));}
  async function file(i,file){if(!file)return;resetReview();const n=epoch.current,t=getToken();try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await file.arrayBuffer()))).map(x=>x.toString(16).padStart(2,"0")).join("");if(n===epoch.current&&t===getToken())edit(i,{hash,name:file.name});}catch{if(n===epoch.current)setNotice("Local image hash unavailable. No file was uploaded.");}}
  async function simulate(){
    resetReview();const n=epoch.current,t=getToken();setBusy(true);
    try{const rows=payload(days);if(rows.length===0)throw new Error("Select at least one channel.");const r=await api.post("/platform-growth/founder-publishing/preview/",{simulation:true,rows},{expectedAuthToken:t});
      if(n===epoch.current&&t===getToken()&&r.data?.simulation===true&&r.data?.persisted===false&&Array.isArray(r.data.rows))setPreview(r.data);
    }catch(e){if(n===epoch.current&&t===getToken())setNotice(e?.response?.data?.detail||e.message||"Simulation unavailable.");}
    finally{if(n===epoch.current)setBusy(false);}
  }
  return <section className="rounded-2xl border border-[#39332b] bg-[#141414] p-4 text-[#f3e3ca]">
    <div className="flex justify-between gap-2"><div><h3 className="font-semibold">Weekly social batch</h3><p className="text-xs text-neutral-300">Founder simulation only · no publication, uploads or live schedule</p></div><button className={btn} onClick={()=>{if(open)resetReview();setOpen(!open);}}>{open?"Close batch":"Open batch preview"}</button></div>
    {open&&<div className="mt-3 grid gap-3">
      <p className="text-xs">December 30–January 5 have been scheduled manually. Preview starts January 6 or later. Each day can target Facebook and Instagram separately; manual receipts are excluded from automated rows.</p>
      <div className="flex justify-between items-center gap-2"><button className={btn} onClick={()=>setPage(p=>p-1)} disabled={page===0}>Previous day</button><span className="text-xs">Day {page+1} of 7</span><button className={btn} onClick={()=>setPage(p=>p+1)} disabled={page===6}>Next day</button></div>
      <div className="grid grid-cols-2 gap-2"><label>Date (CT)<input className={field} type="date" value={days[page].day} onChange={e=>edit(page,{day:e.target.value})}/></label><label>Time (CT)<input className={field} type="time" value={days[page].time} onChange={e=>edit(page,{time:e.target.value})}/></label></div>
      <label>Caption<textarea className={field} rows={3} maxLength={2200} value={days[page].caption} onChange={e=>edit(page,{caption:e.target.value})}/></label>
      <label className="text-xs">Image attachment (local hash only; no upload)<input type="file" accept="image/jpeg,image/png" className={field} onChange={e=>{const selected=e.target.files?.[0];const index=page;file(index,selected);}}/></label>
      <p className="text-xs break-all">{days[page].name} · SHA-256 {days[page].hash}</p>
      <label className="text-xs flex gap-2"><input type="checkbox" checked={days[page].ai} onChange={e=>edit(page,{ai:e.target.checked})}/>Illustrative AI-generated artwork</label>
      {["facebook","instagram"].map(target=><div className="rounded-xl border border-[#39332b] p-2 grid gap-2" key={target}><label className="flex gap-2 text-sm"><input type="checkbox" checked={days[page][target]} onChange={e=>edit(page,{[target]:e.target.checked})}/>{target==="facebook"?"Facebook":"Instagram"}</label>
        {days[page][target]&&<><label className="flex gap-2 text-xs"><input type="checkbox" checked={!!days[page].manual[target]} onChange={e=>edit(page,{manual:{...days[page].manual,[target]:e.target.checked}})}/>Already scheduled externally (simulation)</label>{days[page].manual[target]&&<label className="text-xs">Manual {target} receipt<input className={field} value={days[page].receipts[target]||""} onChange={e=>edit(page,{receipts:{...days[page].receipts,[target]:e.target.value}})}/></label>}</>}
      </div>)}
      <button className={btn} disabled={busy} onClick={simulate}>Simulate seven-day batch</button>
      {notice&&<p className="text-sm" role="alert">{notice}</p>}
      {preview&&<div className="rounded-xl border border-[#39332b] p-3 grid gap-2"><h4>Simulation results</h4><p className="text-sm">{preview.rows.length} channel rows · {preview.rows.filter(r=>r.manual).length} manual receipts · {preview.rows.filter(r=>!r.manual).length} would be queued</p>
        <p className="text-xs break-all">Review fingerprint: {preview.manifest_hash}</p><label className="flex gap-2 text-xs"><input type="checkbox" checked={reviewed} onChange={e=>{setReviewed(e.target.checked);setApproved(false);}}/>I reviewed dates, times, captions, image hashes and targets in this simulation.</label>
        <button className={btn} disabled={!reviewed||approved} onClick={()=>setApproved(true)}>Mark batch reviewed (simulation)</button>{approved&&<><p role="status">Simulation reviewed. No real schedule or publication created.</p><button className={btn} onClick={()=>{setApproved(false);setReviewed(false);}}>Revoke simulated review</button></>}
        <small>Live approval remains disabled until provider grants, immutable public JPEG storage and duplicate reconciliation have been verified.</small></div>}
    </div>}
  </section>;
}
