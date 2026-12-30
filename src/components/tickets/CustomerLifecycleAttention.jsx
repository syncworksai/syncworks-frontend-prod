import React,{useRef,useState} from "react";
import api,{getToken} from "../../api/client";
import {customerLifecycle,customerLifecycleAction,PROVIDER_DECLINE_REASONS,providerDeclineAllowed} from "./customerRequestLifecycle.mjs";

const cls="rounded-xl border border-amber-400/30 px-3 py-2 text-sm font-semibold disabled:opacity-50";
function useExplicitAction(ticket,refresh){
 const [busy,setBusy]=useState(false),[hold,setHold]=useState(false),[error,setError]=useState("");
 const locked=useRef(false),token=getToken();
 async function submit(endpoint,payload){
  if(!endpoint||locked.current||hold||!token||token!==getToken())return;
  locked.current=true;setBusy(true);setError("");
  try{await api.post(`/tickets/${ticket.id}/${endpoint}/`,payload,{expectedAuthToken:token,timeout:12000});await refresh();}
  catch{setHold(true);setError("The result could not be confirmed. Refresh the request before trying again.");}
  finally{setBusy(false);locked.current=false;}
 }
 return {busy,hold,error,submit};
}

export function CustomerLifecycleAttention({ticket,onRefresh,onOpenMessages,onOpenInvoice}){
 const r=customerLifecycle(ticket);
 const [choice,setChoice]=useState("");
 const {busy,hold,error,submit}=useExplicitAction(ticket,onRefresh);
 if(!r)return null;
 const neutralReview=r.requiresReviewForChanges&&!r.attention&&r.state==="active";
 if(!r.attention&&!neutralReview&&!r.events.length)return null;
 const endpoint=customerLifecycleAction(ticket,choice,true);
 return <section className="rounded-2xl border border-amber-400/30 bg-slate-950/60 p-4" aria-label="Request lifecycle">
  {neutralReview&&<><h3 className="font-bold">Request changes</h3><p className="mt-2 text-sm">Changes or cancellation require review with your provider. Your request continues normally unless the provider confirms a change.</p><div className="mt-3 flex flex-wrap gap-2"><button className={cls} onClick={onOpenMessages}>Contact provider</button><button className={cls} onClick={onOpenInvoice}>Review invoice</button></div></>}
  {r.attention&&<><h3 className="font-bold text-amber-100">{r.label}</h3>
   <p className="mt-2 text-sm">{r.state==="needs_attention"?"Your request needs your decision. If available below, you can return it to Marketplace or cancel it. Nothing happens automatically.":"This request requires review. Work and billing history remain intact; contact the provider or review the invoice."}</p>
   {r.state==="review_required"&&<div className="mt-3 flex flex-wrap gap-2"><button className={cls} onClick={onOpenMessages}>Messages / review issue</button><button className={cls} onClick={onOpenInvoice}>Review invoice</button></div>}
   {!choice&&!hold&&<div className="mt-3 flex flex-wrap gap-2">{r.canReroute&&<button className={cls} onClick={()=>setChoice("reroute")}>Return to Marketplace</button>}{r.canCancel&&<button className={cls} onClick={()=>setChoice("cancel")}>Cancel request</button>}</div>}
   {choice&&endpoint&&!hold&&<div className="mt-3" role="group" aria-label="Confirm request action"><p className="mb-2 text-sm">{choice==="reroute"?"Send this same ticket for eligible Marketplace routing? Provider availability is not guaranteed.":"Cancel this request? This will not erase its history."}</p><button className={cls} disabled={busy} onClick={()=>submit(endpoint,{})}>{busy?"Submitting…":choice==="reroute"?"Confirm return to Marketplace":"Confirm cancellation"}</button><button className={cls} disabled={busy} onClick={()=>setChoice("")}>Back</button></div>}
  </>}
  {error&&<p role="alert" className="mt-2 text-sm">{error}</p>}{hold&&<button className={cls} disabled={busy} onClick={onRefresh}>Refresh request</button>}
  {!!r.events.length&&<><h3 className="mt-3 font-bold">Recorded request history</h3><ol className="mt-2 space-y-2">{r.events.map((e,i)=><li key={e.type+e.at+i} className="text-sm"><strong>{e.label}</strong>{e.business_name?<> · {e.business_name}</>:null}<div className="text-xs text-slate-400">Ticket #{e.ticket_number} · {new Date(e.at).toLocaleString()}</div></li>)}</ol></>}
 </section>;
}

export function ProviderDeclineReview({ticket,onRefresh}){
 const [reason,setReason]=useState(""),[review,setReview]=useState(false);
 const {busy,hold,error,submit}=useExplicitAction(ticket,onRefresh);
 if(ticket?.provider_can_decline_assigned!==true)return null;
 const allowed=providerDeclineAllowed(ticket,reason,review);
 return <section className="rounded-2xl border border-amber-400/30 p-4"><h3 className="font-bold">Decline assigned request</h3><p className="text-sm">Return this request to the customer for a decision. Do not cancel or erase it.</p>
 <label className="block mt-2 text-sm">Reason <select className="block rounded bg-slate-900 p-2" value={reason} disabled={review||busy||hold} onChange={e=>setReason(e.target.value)}><option value="">Choose reason</option>{PROVIDER_DECLINE_REASONS.map(r=><option key={r} value={r}>{r}</option>)}</select></label>
 {!review&&!hold&&<button className={cls} disabled={!providerDeclineAllowed(ticket,reason,true)} onClick={()=>setReview(true)}>Review decline</button>}
 {review&&!hold&&<div className="mt-2"><p className="text-sm">Confirm this decline? The customer chooses what happens next.</p><button className={cls} disabled={!allowed||busy} onClick={()=>submit("decline-assigned",{reason})}>Confirm decline</button><button className={cls} disabled={busy} onClick={()=>setReview(false)}>Back</button></div>}
 {error&&<p role="alert">{error}</p>}{hold&&<button className={cls} onClick={onRefresh}>Refresh request</button>}
 </section>;
}
