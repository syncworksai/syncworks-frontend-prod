import React,{useCallback,useEffect,useRef,useState} from "react";
import api,{getToken} from "../../api/client";
import {satisfactionReceipt,satisfactionSubmission} from "./customerSatisfactionReceipt.mjs";

const COMPLETE_STATUSES=["COMPLETED","INVOICED","PAID","CLOSED"];
const buttonClass="min-h-11 rounded-2xl border border-slate-700 px-3 py-2 text-xs font-bold disabled:opacity-50";
const ratings=["","Poor","Needs improvement","Okay","Good","Excellent"];

function providerName(ticket){
 return ticket?.assigned_business_name||ticket?.assigned_business_card?.name||ticket?.business_name||ticket?.business?.name||ticket?.assigned_business?.name||"your provider";
}

export default function CustomerCompletionReviewCard({ticket,ticketId,onBookAgain,onOpenMessages,onCloseTicket,onAfterChange,closeBusy=false}){
 const status=String(ticket?.status||"").toUpperCase();
 if(!COMPLETE_STATUSES.includes(status))return null;
 return <CompletionReview key={String(ticketId)} {...{ticket,ticketId,onBookAgain,onOpenMessages,onCloseTicket,onAfterChange,closeBusy,status}}/>;
}

function CompletionReview({ticket,ticketId,onBookAgain,onOpenMessages,onCloseTicket,onAfterChange,closeBusy,status}){
 const [receipt,setReceipt]=useState(null),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [rating,setRating]=useState(0),[confirm,setConfirm]=useState(false),[hold,setHold]=useState(false);
 const [issueMode,setIssueMode]=useState(false),[comment,setComment]=useState(""),[issueSent,setIssueSent]=useState(false),[issueHold,setIssueHold]=useState(false);
 const locked=useRef(false),generation=useRef(0),controller=useRef(null);
 const token=getToken();
 const refresh=useCallback(async()=>{
  const current=++generation.current;
  controller.current?.abort();const abort=new AbortController();controller.current=abort;
  setReceipt(null);setRating(0);setConfirm(false);setHold(false);setError("");setLoading(true);
  if(!token||token!==getToken()){setLoading(false);return;}
  try{
   const result=await api.get(`/tickets/${ticketId}/satisfaction/`,{signal:abort.signal,timeout:12000,expectedAuthToken:token,params:{scope:"customer"}});
   if(current!==generation.current||abort.signal.aborted||token!==getToken())return;
   const r=satisfactionReceipt(result.data,ticketId);
   if(!r)throw Error("Unverified satisfaction response");
   setReceipt(r);
  }catch{if(current===generation.current&&!abort.signal.aborted){setError("Service rating is not available or could not be verified.");}}
  finally{if(current===generation.current&&!abort.signal.aborted)setLoading(false);}
 },[ticketId,token]);
 useEffect(()=>{void refresh();return()=>{generation.current++;controller.current?.abort();};},[refresh]);

 async function sendRating(){
  const payload=satisfactionSubmission(receipt,ticketId,rating,confirm);
  if(!payload||hold||locked.current||!token||token!==getToken())return;
  locked.current=true;setBusy(true);setError("");
  try{
   const result=await api.post(`/tickets/${ticketId}/satisfaction/`,payload,{timeout:12000,expectedAuthToken:token,params:{scope:"customer"}});
   if(token!==getToken())return;
   const verified=satisfactionReceipt(result.data,ticketId);
   if(!verified?.submitted||verified.rating!==payload.rating)throw Error("Rating receipt not verified");
   setReceipt(verified);setConfirm(false);
  }catch{setHold(true);setError("Rating result is not confirmed. Check the saved rating before trying again.");}
  finally{locked.current=false;setBusy(false);}
 }

 async function sendIssue(){
  if(!comment.trim()||locked.current||issueHold||!token||token!==getToken())return;
  locked.current=true;setBusy(true);setError("");
  try{
   await api.post("/ticket-messages/",{ticket:ticketId,body:"Customer reported a service issue:\n"+comment.trim()},{timeout:12000,expectedAuthToken:token});
   if(token!==getToken())return;
   setIssueSent(true);setComment("");
  }catch{setIssueHold(true);setError("Issue message result is uncertain. Check your conversation before sending another note.");}
  finally{locked.current=false;setBusy(false);}
 }
 const paid=status==="PAID"||Boolean(ticket?.paid_at);
 const completed=Boolean(ticket?.completed_at)||["COMPLETED","INVOICED","PAID"].includes(status);
 return <section className="rounded-[2rem] border border-emerald-400/20 bg-slate-950/75 p-4" aria-label="Service completion review">
  <h2 className="font-bold text-white">Request review</h2>
  <p className="text-xs text-slate-400">{providerName(ticket)} · Ticket #{ticketId}</p>
  <p className="mt-2 text-sm">Work: {completed?"Completed":"Closed; completion not confirmed"}. Payment: {paid?"Paid":"Not confirmed paid"}.</p>
  {loading&&<p role="status" className="mt-3 text-xs">Checking service rating…</p>}
  {!issueMode&&receipt?.submitted&&<div className="mt-4 rounded-2xl border border-emerald-400/25 p-3" role="status"><strong>Rating saved: {receipt.rating}/5</strong><p className="text-sm">{ratings[receipt.rating]}. One rating per completed request.</p></div>}
  {!issueMode&&receipt?.eligible&&!receipt.submitted&&!hold&&<div className="mt-4 rounded-2xl border border-slate-700 p-3"><h3 className="font-bold">Optional service rating</h3><p className="text-xs">Choose one rating for this request. Nothing is sent automatically. Reports or comments in Messages are separate.</p>
   <div className="mt-3 flex flex-wrap gap-1">{[1,2,3,4,5].map(value=><button key={value} type="button" className={buttonClass+" text-2xl "+(value<=rating?"text-amber-200":"text-slate-600")} aria-label={`${value} star${value===1?"":"s"}`} aria-pressed={rating===value} disabled={confirm||busy} onClick={()=>{setRating(value);setError("");}}>★</button>)}</div>
   <p className="mt-2 text-sm">{ratings[rating]||"Choose a rating"}</p>
   {!confirm?<button className={buttonClass} disabled={!rating||busy} onClick={()=>setConfirm(true)}>Review rating</button>:<div className="mt-2"><p className="text-sm">Submit {rating}/5? This is one rating for this request.</p><button className={buttonClass} disabled={busy} onClick={sendRating}>{busy?"Submitting…":"Confirm rating"}</button><button className={buttonClass} disabled={busy} onClick={()=>setConfirm(false)}>Back</button></div>}
  </div>}
  {!issueMode&&!loading&&(!receipt||hold)&&<button type="button" className={buttonClass+" mt-2"} disabled={busy} onClick={refresh}>Check rating status</button>}
  {issueMode&&<div className="mt-4 rounded-2xl border border-rose-400/20 p-3"><h3 className="font-bold">Report a service issue</h3>
   {issueSent?<><p role="status">Issue report sent to your request conversation.</p><button className={buttonClass} onClick={onOpenMessages}>Open messages</button></>:<>
    <p className="text-xs">Describe what needs attention. This is a message, not a satisfaction score.</p>
    <textarea aria-label="Describe issue" className="mt-2 w-full rounded-xl bg-slate-900 p-3" disabled={busy||issueHold} value={comment} maxLength={1000} onChange={e=>setComment(e.target.value)} rows={4}/>
    {!issueHold&&<button className={buttonClass} disabled={!comment.trim()||busy} onClick={sendIssue}>Send issue report</button>}
    {issueHold&&<button className={buttonClass} onClick={onOpenMessages}>Check messages</button>}
   </>}
   <button className={buttonClass} disabled={busy} onClick={()=>setIssueMode(false)}>Back to review</button>
  </div>}
  {error&&<p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
  <div className="mt-4 grid grid-cols-2 gap-2"><button className={buttonClass} onClick={onBookAgain}>Book again</button><button className={buttonClass} disabled={busy} onClick={()=>setIssueMode(true)}>Report issue</button><button className={buttonClass} onClick={onOpenMessages}>Open messages</button></div>
  {status!=="CLOSED"&&onCloseTicket&&<button type="button" className={buttonClass+" mt-2 w-full"} onClick={onCloseTicket} disabled={closeBusy||busy}>{closeBusy?"Closing request…":"Close this request"}</button>}
  {status==="CLOSED"&&<p className="mt-2 text-xs">This request is closed.</p>}
 </section>;
}
