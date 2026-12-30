import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../api/client";
import PilotVerifiedRequests from "./PilotVerifiedRequests";
const STAGES=["NEW","CONTACTED","QUALIFIED","INVITED","ONBOARDED"];
const ACTIONS={WITHDRAW_PILOT:"Withdraw pilot contact",WITHDRAW_MARKETING:"Withdraw marketing only",ERASE:"Erase matching contact details"};
const panel="rounded-xl border border-[#39332b] bg-[#141414] p-3";
const btn="min-h-10 rounded-xl border border-[#5b5043] px-3 text-sm text-[#e0c5a0] disabled:opacity-50";
const blankPrivacy=()=>({id:null,email:"",action:"WITHDRAW_PILOT",verified:false,confirmed:false});
export default function PilotInterestQueue(){
  const [open,setOpen]=useState(false),[data,setData]=useState(null),[filter,setFilter]=useState(""),[page,setPage]=useState(1),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [privacyOpen,setPrivacyOpen]=useState(false),[privacy,setPrivacy]=useState(blankPrivacy),[receipt,setReceipt]=useState(null);
  const seq=useRef(0),tokenRef=useRef(null);
  function clearPrivacy(){setPrivacy(blankPrivacy());setPrivacyOpen(false);setReceipt(null);}
  useEffect(()=>{const clear=()=>{const token=getToken();if(tokenRef.current!==token){seq.current++;tokenRef.current=token;setData(null);setOpen(false);setBusy(false);setError("");clearPrivacy();}};window.addEventListener("storage",clear);window.addEventListener("focus",clear);const timer=setInterval(clear,1000);return()=>{clearInterval(timer);window.removeEventListener("storage",clear);window.removeEventListener("focus",clear);seq.current++;};},[]);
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
    finally{if(token===getToken())setBusy(false);}
  }
  function preparePrivacy(action,row=null){
    setReceipt(null);setPrivacy({id:row?.id??null,email:"",action,verified:false,confirmed:false});setPrivacyOpen(true);
  }
  async function submitPrivacy(event){
    event.preventDefault();
    const token=getToken();if(!token||token!==tokenRef.current||busy||!privacy.email.trim()||!privacy.verified||!privacy.confirmed)return;
    if(!window.confirm("Apply this verified privacy request to every matching pilot-interest record? No other SyncWorks account or communication is changed."))return;
    const body={confirmed_email:privacy.email.trim(),action:privacy.action,identity_verified:true,confirm_scope:true,...(privacy.id?{id:privacy.id}:{})};
    setBusy(true);setError("");setReceipt(null);
    try{
      const r=await api.post("/platform/pilot-interest/privacy/",body,{expectedAuthToken:token});
      if(token===getToken()){
        if(!Number.isInteger(r.data?.receipt_id)||!Number.isInteger(r.data?.affected)||r.data?.action!==body.action){setError("Privacy action receipt not confirmed.");return;}
        setReceipt({id:r.data.receipt_id,count:r.data.affected,action:r.data.action});setPrivacy(blankPrivacy());setPrivacyOpen(false);await load(1);
      }
    }catch{if(token===getToken())setError("Privacy action not confirmed. Refresh before retrying; no external message was sent.");}
    finally{if(token===getToken())setBusy(false);}
  }
  const usable=data&&tokenRef.current===getToken();
  const formatDate=value=>value?new Date(value).toLocaleDateString():"Not available";
  return <section className={panel}>
    <div className="flex items-center justify-between gap-2"><div><h3 className="text-base font-bold text-[#e0c5a0]">Pilot interest · opt-in</h3><small>Private household & business funnel. No automatic outreach.</small></div><button className={btn} onClick={()=>{if(open){seq.current++;setData(null);setOpen(false);clearPrivacy();}else{setOpen(true);load(1);}}}>{open?"Close":"Open"}</button></div>
    {open&&<div className="mt-3 grid gap-3">
      <PilotVerifiedRequests />
      <div className="flex gap-2 flex-wrap"><select className={btn+" bg-black"} value={filter} onChange={e=>{setFilter(e.target.value);load(1,e.target.value);}}><option value="">All stages</option>{[...STAGES,"CLOSED"].map(s=><option key={s}>{s}</option>)}</select><button className={btn} disabled={busy} onClick={()=>load(page)}>Refresh</button><button className={btn} onClick={()=>preparePrivacy("WITHDRAW_PILOT")}>Verified privacy request</button></div>
      {error&&<p role="alert" className="text-red-200 text-sm">{error}</p>}
      {receipt&&<p role="status" className="text-sm text-[#e0c5a0]">Privacy action confirmed: {ACTIONS[receipt.action]} · {receipt.count} matching record(s) · receipt #{receipt.id}. No message sent.</p>}
      {usable&&<>
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">{STAGES.map(s=><div className={panel} key={s}><span className="text-xs">{s}</span><strong className="block text-lg">{data.metrics?.stage?.find(x=>x.stage===s)?.count||0}</strong></div>)}<div className={panel}><span className="text-xs">Follow-up due</span><strong className="block text-lg">{data.metrics?.follow_up_due||0}</strong></div><div className={panel}><span className="text-xs">Retention due · contact hidden</span><strong className="block text-lg">{data.metrics?.retention_due||0}</strong></div></div>
        <p className="text-xs text-neutral-300">Sources: {data.metrics?.source?.map(x=>x.source+" "+x.count).join(" · ")||"None"} • {data.metrics?.intent?.map(x=>x.intent+" "+x.count).join(" · ")||"No interest recorded"}</p>
        {!data.privacy_ready&&<p className="text-xs text-[#e0c5a0]">Intake privacy approval or configuration is pending. Privacy requests must not be marked processed without a confirmed receipt.</p>}
        {data.rows.map(row=>{const i=STAGES.indexOf(row.stage),next=i>=0?STAGES[i+1]:null,pilot=row.pilot_contact_active===true,marketing=row.marketing_contact_active===true;return <article key={row.id} className={panel}>
          <div className="flex justify-between gap-2"><strong className="break-all">{row.name||row.email}</strong><small>{row.stage}</small></div>
          <small className="block break-all">{row.name?row.email:""} · {row.intent} · {row.company||row.locality||""} · {row.source}{row.campaign?" / "+row.campaign:""}</small>
          <p className="text-xs mt-2">Pilot contact: {pilot?"Active until "+formatDate(row.pilot_expires_at):"Not permitted (closed, expired or withdrawn)"}. Marketing: {marketing?"Active until "+formatDate(row.marketing_expires_at):"Not permitted"}. {pilot?"Follow-up: "+(row.next_follow_up_at?new Date(row.next_follow_up_at).toLocaleString():"Not scheduled"):"No pilot follow-up"}</p>
          <div className="flex gap-2 flex-wrap mt-2">{pilot&&next&&<button className={btn} disabled={busy} onClick={()=>update(row,{stage:next})}>Mark {next.toLowerCase()}</button>}{pilot&&row.stage!=="CLOSED"&&<button className={btn} disabled={busy} onClick={()=>update(row,{stage:"CLOSED"})}>Close interest</button>}{pilot&&<label className="text-xs">Follow-up date<input aria-label="Follow-up date" type="date" className={btn+" bg-black block"} disabled={busy} onChange={e=>{if(e.target.value)update(row,{next_follow_up_at:new Date(e.target.value+"T12:00:00").toISOString()});}}/></label>}
          {pilot&&<button className={btn} onClick={()=>preparePrivacy("WITHDRAW_PILOT",row)}>Prepare pilot withdrawal</button>}{marketing&&<button className={btn} onClick={()=>preparePrivacy("WITHDRAW_MARKETING",row)}>Prepare marketing withdrawal</button>}<button className={btn} onClick={()=>preparePrivacy("ERASE",row)}>Prepare erasure</button></div>
        </article>;})}
        {!data.rows.length&&<p>No visible interests with active contact scope.</p>}
        <div className="flex gap-2"><button className={btn} disabled={page<=1||busy} onClick={()=>load(page-1)}>Previous</button><span>Page {page}</span><button className={btn} disabled={!data.has_next||busy} onClick={()=>load(page+1)}>Next</button></div>
      </>}
      {privacyOpen&&<form className={panel+" grid gap-3"} onSubmit={submitPrivacy}>
        <h4 className="font-bold">Verified privacy request</h4>
        <p className="text-xs">Only use this after verifying the requester controls the exact contact address through an authorized channel. Do not collect identity documents here. This applies to all matching records in this pilot queue, not other accounts. Pilot and marketing permissions are independent; erasure removes all matching contact details and leaves only a time-limited pseudonymous suppression plus non-identifying receipt.</p>
        <label className="grid gap-1 text-sm">Exact verified email<input className={btn+" bg-black"} type="email" autoComplete="off" required value={privacy.email} onChange={e=>setPrivacy(p=>({...p,email:e.target.value,verified:false,confirmed:false}))}/></label>
        <label className="grid gap-1 text-sm">Requested privacy action<select className={btn+" bg-black"} value={privacy.action} onChange={e=>setPrivacy(p=>({...p,action:e.target.value,confirmed:false}))}>{Object.entries(ACTIONS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label className="flex gap-2 text-sm"><input type="checkbox" required checked={privacy.verified} onChange={e=>setPrivacy(p=>({...p,verified:e.target.checked}))}/>I have independently verified the requester controls this address.</label>
        <label className="flex gap-2 text-sm"><input type="checkbox" required checked={privacy.confirmed} onChange={e=>setPrivacy(p=>({...p,confirmed:e.target.checked}))}/>I confirm this exact scope applies to all matching pilot-interest records.</label>
        <div className="flex gap-2"><button className={btn} disabled={busy||!privacy.email.trim()||!privacy.verified||!privacy.confirmed} type="submit">Apply verified privacy request</button><button type="button" className={btn} onClick={()=>{setPrivacy(blankPrivacy());setPrivacyOpen(false);}}>Cancel</button></div>
      </form>}
    </div>}
  </section>;
}
