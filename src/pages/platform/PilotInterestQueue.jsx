import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../api/client";
const STAGES=["NEW","CONTACTED","QUALIFIED","INVITED","ONBOARDED"];
const panel="rounded-xl border border-[#39332b] bg-[#141414] p-3";
const btn="min-h-10 rounded-xl border border-[#5b5043] px-3 text-sm text-[#e0c5a0] disabled:opacity-50";
export default function PilotInterestQueue() {
  const [open,setOpen]=useState(false),[data,setData]=useState(null),[filter,setFilter]=useState(""),[page,setPage]=useState(1),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const seq=useRef(0),tokenRef=useRef(null);
  useEffect(()=>{const clear=()=>{if(tokenRef.current!==getToken()){seq.current++;setData(null);setOpen(false);setBusy(false);setError("");}};window.addEventListener("storage",clear);window.addEventListener("focus",clear);const timer=setInterval(clear,1000);return()=>{clearInterval(timer);window.removeEventListener("storage",clear);window.removeEventListener("focus",clear);seq.current++;};},[]);
  async function load(targetPage=1,targetFilter=filter){
    const token=getToken();tokenRef.current=token;const n=++seq.current;setBusy(true);setError("");setData(null);
    try{
      const r=await api.get("/platform/pilot-interest/",{params:{page:targetPage,...(targetFilter?{stage:targetFilter}:{})},expectedAuthToken:token});
      if(n===seq.current&&token===getToken()){if(!Array.isArray(r.data?.rows)){setError("Private pilot interest response was unavailable.");return;}setData(r.data);setPage(targetPage);}
    }catch{if(n===seq.current&&token===getToken())setError("Private pilot interest queue unavailable.");}
    finally{if(n===seq.current)setBusy(false);}
  }
  async function update(row,patch){
    const token=getToken();if(!token||token!==tokenRef.current||busy)return;
    if(!window.confirm("Record this manual review change? No message or invitation is sent."))return;
    setBusy(true);setError("");
    try{await api.patch("/platform/pilot-interest/",{id:row.id,stage:row.stage,confirmed_manual:true,...patch},{expectedAuthToken:token});
      if(token===getToken())await load(page);
    }catch{if(token===getToken())setError("Manual review was not confirmed. Refresh before retrying.");}
    finally{setBusy(false);}
  }
  const usable=data&&tokenRef.current===getToken();
  return <section className={panel}><div className="flex items-center justify-between gap-2"><div><h3 className="text-base font-bold text-[#e0c5a0]">Pilot interest · opt-in</h3><small>Private household & business funnel. No automatic outreach.</small></div><button className={btn} onClick={()=>{if(open){seq.current++;setData(null);setOpen(false);}else{setOpen(true);load(1);}}}>{open?"Close":"Open"}</button></div>
    {open&&<div className="mt-3 grid gap-3">
      <div className="flex gap-2 flex-wrap"><select className={btn+" bg-black"} value={filter} onChange={e=>{setFilter(e.target.value);load(1,e.target.value);}}><option value="">All stages</option>{[...STAGES,"CLOSED"].map(s=><option key={s}>{s}</option>)}</select><button className={btn} disabled={busy} onClick={()=>load(page)}>Refresh</button></div>
      {error&&<p role="alert" className="text-red-200 text-sm">{error}</p>}
      {usable&&<>
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">{STAGES.map(s=><div className={panel} key={s}><span className="text-xs">{s}</span><strong className="block text-lg">{data.metrics?.stage?.find(x=>x.stage===s)?.count||0}</strong></div>)}<div className={panel}><span className="text-xs">Follow-up due</span><strong className="block text-lg">{data.metrics?.follow_up_due||0}</strong></div></div>
        <p className="text-xs text-neutral-300">Sources: {data.metrics?.source?.map(x=>x.source+" "+x.count).join(" · ")||"None"} • {data.metrics?.intent?.map(x=>x.intent+" "+x.count).join(" · ")||"No interest recorded"}</p>
        {data.rows.map(row=>{const i=STAGES.indexOf(row.stage), next=i>=0?STAGES[i+1]:null;return <article key={row.id} className={panel}>
          <div className="flex justify-between gap-2"><strong className="break-all">{row.name||row.email}</strong><small>{row.stage}</small></div>
          <small className="block break-all">{row.name?row.email:""} · {row.intent} · {row.company||row.locality||""} · {row.source}{row.campaign?" / "+row.campaign:""}</small>
          <p className="text-xs mt-2">Pilot contact consented. Marketing: {row.marketing_opt_in?"Opted in":"Not opted in"}. Follow-up: {row.next_follow_up_at?new Date(row.next_follow_up_at).toLocaleString():"Not scheduled"}</p>
          <div className="flex gap-2 flex-wrap mt-2">{next&&<button className={btn} disabled={busy} onClick={()=>update(row,{stage:next})}>Mark {next.toLowerCase()}</button>}{row.stage!=="CLOSED"&&<button className={btn} disabled={busy} onClick={()=>update(row,{stage:"CLOSED"})}>Close interest</button>}{row.marketing_opt_in&&<button className={btn} disabled={busy} onClick={()=>update(row,{revoke_marketing:true})}>Withdraw marketing</button>}<label className="text-xs">Follow-up date<input aria-label="Follow-up date" type="date" className={btn+" bg-black block"} disabled={busy} onChange={e=>{if(e.target.value)update(row,{next_follow_up_at:new Date(e.target.value+"T12:00:00").toISOString()});}}/></label></div>
        </article>;})}
        {!data.rows.length&&<p>No matching interests.</p>}
        <div className="flex gap-2"><button className={btn} disabled={page<=1||busy} onClick={()=>load(page-1)}>Previous</button><span>Page {page}</span><button className={btn} disabled={!data.has_next||busy} onClick={()=>load(page+1)}>Next</button></div>
      </>}
    </div>}
  </section>;
}
