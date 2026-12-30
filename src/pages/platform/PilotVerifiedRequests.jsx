import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../api/client";
const ACTIONS={ACCESS:"Access request",WITHDRAW_PILOT:"Withdraw pilot contact",WITHDRAW_MARKETING:"Withdraw marketing only",ERASE:"Erase pilot-interest information"};
const button="min-h-10 rounded-xl border border-[#5b5043] px-3 text-sm text-[#e0c5a0] disabled:opacity-50";
export default function PilotVerifiedRequests(){
  const [open,setOpen]=useState(false),[rows,setRows]=useState(null),[page,setPage]=useState(1),[busy,setBusy]=useState(false),[error,setError]=useState(""),[receipt,setReceipt]=useState(null),[accessConfirmed,setAccessConfirmed]=useState({});
  const session=useRef(getToken()),seq=useRef(0);
  useEffect(()=>{const clear=()=>{const token=getToken();if(session.current!==token){session.current=token;seq.current++;setOpen(false);setRows(null);setAccessConfirmed({});setReceipt(null);setError("");setBusy(false);}};window.addEventListener("storage",clear);window.addEventListener("focus",clear);const timer=setInterval(clear,1000);return()=>{clearInterval(timer);window.removeEventListener("storage",clear);window.removeEventListener("focus",clear);seq.current++;}},[]);
  async function load(target=1){
    const token=getToken();session.current=token;const n=++seq.current;setBusy(true);setError("");setRows(null);
    try{const r=await api.get("/platform/pilot-interest/privacy-requests/",{params:{page:target},expectedAuthToken:token});if(n===seq.current&&token===getToken()&&Array.isArray(r.data?.rows)){setRows(r.data);setPage(target);}}catch{if(n===seq.current&&token===getToken())setError("Verified requests unavailable.");}finally{if(n===seq.current)setBusy(false);}
  }
  async function resolve(row){
    const token=getToken();if(busy||!token||token!==session.current||(row.action==="ACCESS"&&!accessConfirmed[row.request_id]))return;
    if(!window.confirm("Resolve this mailbox-verified request using only its stated scope? No message or invitation is sent."))return;
    setBusy(true);setError("");
    try{const response=await api.post("/platform/pilot-interest/privacy-requests/",{request_id:row.request_id,action:row.action,confirmed_manual:true,access_handled_confirmed:row.action==="ACCESS"&&accessConfirmed[row.request_id]===true},{expectedAuthToken:token});
      if(token===getToken()){if(!Number.isInteger(response.data?.receipt_id)||response.data?.action!==row.action){setError("No confirmed privacy receipt.");return;}setReceipt({id:response.data.receipt_id,action:row.action,count:response.data.affected});setAccessConfirmed({});await load(1);}
    }catch{if(token===getToken())setError("Resolution not confirmed. Refresh before retrying.");}finally{if(token===getToken())setBusy(false);}
  }
  const visible=rows&&session.current===getToken();
  return <section className="grid gap-3 rounded-xl border border-[#39332b] p-3"><header className="flex justify-between gap-2"><div><h4 className="font-semibold text-[#e0c5a0]">Secure mailbox-verified requests</h4><small>Separate from lead marketing. Confirm actual scope before handling; no automatic messages.</small></div><button className={button} onClick={()=>{if(open){seq.current++;setOpen(false);setRows(null);setReceipt(null);setAccessConfirmed({});}else{setOpen(true);load(1);}}}>{open?"Close verified queue":"Open verified queue"}</button></header>
    {open&&<>
      {error&&<p role="alert" className="text-sm text-red-200">{error}</p>}{receipt&&<p role="status" className="text-sm">Verified request handled: {ACTIONS[receipt.action]} · receipt #{receipt.id} · {receipt.count} record(s). No outgoing message.</p>}
      {visible&&<><p className="text-xs">Pending {rows.pending||0} · Review due over 7 days {rows.review_due||0}</p>{rows.rows.map(row=><article key={row.request_id} className="grid gap-2 rounded-xl bg-[#121212] border border-[#39332b] p-3"><div className="flex justify-between"><strong>{ACTIONS[row.action]||"Unknown scope"}</strong>{row.review_due&&<small>Review due</small>}</div><small className="break-all">{row.email||"No matching contact detail retained"} · {row.matching_count} matching record(s) · mailbox verified {new Date(row.verified_at).toLocaleString()}</small>
        {row.action==="ACCESS"&&<label className="flex gap-2 text-xs"><input type="checkbox" checked={accessConfirmed[row.request_id]===true} onChange={e=>setAccessConfirmed(old=>({...old,[row.request_id]:e.target.checked}))}/>I have already completed the separate verified access response. This button does not disclose or send information.</label>}
        <button className={button} disabled={busy||!ACTIONS[row.action]||(row.action==="ACCESS"&&!accessConfirmed[row.request_id])} onClick={()=>resolve(row)}>{row.action==="ACCESS"?"Mark separately handled":"Apply verified request after review"}</button></article>)}{!rows.rows.length&&<p>No pending verified requests.</p>}<div className="flex gap-2"><button className={button} disabled={busy||page<=1} onClick={()=>load(page-1)}>Previous</button><span>Page {page}</span><button className={button} disabled={busy||!rows.has_next} onClick={()=>load(page+1)}>Next</button><button className={button} disabled={busy} onClick={()=>load(page)}>Refresh</button></div></>}
    </>}
  </section>;
}
