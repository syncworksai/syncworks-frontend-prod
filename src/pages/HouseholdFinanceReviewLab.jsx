import React,{useEffect,useRef,useState} from "react";
import {Link,Navigate,useSearchParams} from "react-router-dom";
import {useAuth} from "../auth/AuthContext";
import api,{getToken} from "../api/client";
import {HOUSEHOLD_LAB_SOURCE,HOUSEHOLD_INVITE_PREVIEW_PATH,LAB_SCOPES,emptyLabScopes,labInitial,validLabReceipt,labEvent,labInviteEvent,labOwnerView} from "./householdFinanceLabModel.mjs";
import {boundedHomeRead} from "../components/customer/mobileHomeReads.mjs";
import "./HouseholdFinanceReviewLab.css";

const ENDPOINT="/household/finance-review-lab/";
const labels={summary:"Summary",balances:"Recorded balances",bills:"Bills / due dates",income:"Expected income",transactions:"Transaction categories",budgets:"Budgets",debt_plan:"Debt plan",with_ai:"Whitney → Sydney review"};
const people=[["alex","Alex · demo owner"],["sam","Sam · demo partner"],["pending","Taylor · invited demo member"],["visitor","Morgan · other household"],["admin","Admin · not a member"]];
const money=v=>typeof v==="string"&&/^\d+(\.\d{1,2})?$/.test(v)?"$"+Number(v).toFixed(2):"Not recorded";
const reviewStatus=value=>value==="EXPECTED_RECEIPT_UNVERIFIED"?"Expected receipt needs verification":value==="EXPECTED_NOT_VERIFIED"?"Expected, not received-confirmed":value==="PAST_DUE_DATE_REVIEW"?"Recorded date passed; review":value==="DUE_DATE_REVIEW"?"Recorded due date; review":"Review only";

export default function HouseholdFinanceReviewLab(){
 const {user,isAuthed}=useAuth();
 if(!isAuthed||String(user?.email||"").trim().toLowerCase()!=="jacoblord7@outlook.com")return <Navigate to="/customer" replace/>;
 return <LabScope key={String(user.id)} owner={String(user.id)}/>;
}
function LabScope({owner}){
 const [params]=useSearchParams();
 const [request,setRequest]=useState(labInitial),[result,setResult]=useState(null),[draft,setDraft]=useState(emptyLabScopes),[busy,setBusy]=useState(true),[error,setError]=useState(""),[tab,setTab]=useState(()=>params.get("view")==="invite"?"invite":"consent");
 const [bounds,setBounds]=useState({top:74,bottom:84});
 const generation=useRef(0),controller=useRef(null);
 useEffect(()=>{
   let frame=0;
   const measure=()=>{const h=window.innerHeight,v=window.visualViewport;const header=document.querySelector("[data-syncworks-global-header]")?.getBoundingClientRect();const docks=[...document.querySelectorAll("nav[data-simple-customer-nav],nav.sw-role-mobile-nav")].map(node=>node.getBoundingClientRect()).filter(r=>r.height>0&&r.top>h/2&&r.top<h);const top=Math.max(v?.offsetTop||0,header?.height&&header.bottom<200?header.bottom:58);const end=Math.min(v?v.offsetTop+v.height:h,docks.length?Math.min(...docks.map(r=>r.top)):h-(window.innerWidth<768?80:8));setBounds(old=>{const next={top:Math.ceil(top),bottom:Math.max(0,Math.ceil(h-Math.max(top+1,end)))};return old.top===next.top&&old.bottom===next.bottom?old:next;});};
   const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};
   const mo=new MutationObserver(queue);mo.observe(document.body,{childList:true,subtree:true});queue();window.addEventListener("resize",queue);window.visualViewport?.addEventListener("resize",queue);window.visualViewport?.addEventListener("scroll",queue);
   return()=>{cancelAnimationFrame(frame);mo.disconnect();window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("scroll",queue)};
 },[]);
 async function preview(next,{initial=false,event=false}={}){
   const token=getToken(),id=++generation.current;controller.current?.abort();const stop=new AbortController();controller.current=stop;
   const current=()=>generation.current===id&&!stop.signal.aborted&&token===getToken();
   setBusy(true);setResult(null);setError("");
   if(!event)setRequest(next);
   if(!owner||!token){setError("Founder session could not be verified.");setBusy(false);return;}
   try{
     const res=await boundedHomeRead(options=>initial?api.get(ENDPOINT,{...options,expectedAuthToken:token}):api.post(ENDPOINT,next,{...options,expectedAuthToken:token}),{signal:stop.signal,attemptMs:12000,retry:false});
     if(!current())return;
     if(!validLabReceipt(res.data,next,owner))throw new Error("Unverified simulation receipt");
     setRequest(next);setResult(res.data);setDraft({...emptyLabScopes(),...res.data.own_preferences});
   }catch(error){
     if(current())setError(error?.response?.data?.source===HOUSEHOLD_LAB_SOURCE?error.response.data.detail:"Demo could not be verified. Try again; no records or permissions were changed.");
   }finally{if(current())setBusy(false);}
 }
 useEffect(()=>{preview(labInitial(),{initial:true});return()=>{generation.current++;controller.current?.abort();};},[]);
 function change(field,value){preview({...request,[field]:value});}
 function act(type,member){const next=labEvent(request,result,type,draft,member);if(next)preview(next,{event:true});}
 function inviteAct(type){const next=labInviteEvent(request,result,type);if(next)preview(next,{event:true});}
 const isOwner=labOwnerView(request);
 const progress=result?.own_consent_current?"Current fictional audience confirmed":"Private / review required";
 return <div data-household-finance-lab="true" style={{"--lab-top":bounds.top+"px","--lab-bottom":bounds.bottom+"px"}}>
   <header className="sw-hflab-header"><Link to="/customer/finance?panel=household" aria-label="Back to Household Finance">‹ Finance</Link><div><h1>Household Finance Lab</h1><p>DEMO MODE · fictional accounts</p></div><button type="button" onClick={()=>preview(labInitial(),{initial:true})} disabled={busy}>Reset</button></header>
   <div className="sw-hflab-controls">
     <label>Household<select value={request.household} disabled={busy} onChange={e=>change("household",e.target.value)}><option value="home-demo">Demo home</option><option value="other-demo">Other demo household</option></select></label>
     <label>Simulated person<select value={request.viewer} disabled={busy} onChange={e=>change("viewer",e.target.value)}>{people.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
     <label>Review window<select value={request.period} disabled={busy} onChange={e=>change("period",e.target.value)}><option value="daily">Daily</option><option value="weekly">Weekly</option></select></label>
   </div>
   <nav className="sw-hflab-tabs" aria-label="Household finance lab views">{[["invite","Invite link"],["consent","Consent & plan"],["whitney","Whitney → Sydney"],["audit","Access audit"]].map(([id,label])=><button type="button" key={id} aria-current={tab===id?"page":undefined} onClick={()=>setTab(id)}>{label}</button>)}</nav>
   <main className="sw-hflab-scroll">
     <p className="sw-hflab-note">This is an isolated simulation, not your real finance or spouse's records. No bank connection, real permission changes, payments, provider calls or messages. Changes disappear on reset.</p>
     {busy?<p role="status" className="sw-hflab-card">Preparing verified demo…</p>:error?<section role="alert" className="sw-hflab-error"><strong>Preview unavailable</strong><p>{error}</p><button type="button" onClick={()=>preview(request)}>Retry selected view</button></section>:result?<>
       {tab==="invite"&&<InviteCard isOwner={isOwner&&request.household==="home-demo"} result={result} onAction={inviteAct} onConsent={()=>setTab("consent")} />}
       {tab==="consent"&&<>
         <section className="sw-hflab-card"><h2>Your fictional sharing choices</h2><p>Switch to Sam's simulated account, select categories and confirm. Return to Alex to see only what Sam approved. A change in audience invalidates old grants. Connection does not grant permission.</p><p role="status" className="sw-hflab-status">{progress} · audience revision {result.audience_revision}</p>
           <div className="sw-hflab-audience"><strong>Current audience</strong>{result.audience.map(person=><span key={person.person}>{person.name} · {person.status==="ACTIVE"?"Active":person.status==="INVITED"?"Invited – no access":"Removed – no access"}</span>)}</div>
           <div className="sw-hflab-scope-grid">{LAB_SCOPES.map(key=><label key={key}><span>{labels[key]}</span><input type="checkbox" checked={draft[key]===true} onChange={e=>setDraft(old=>({...old,[key]:e.target.checked}))}/></label>)}</div>
           <button className="sw-hflab-primary" type="button" disabled={busy} onClick={()=>act("grant")}>Confirm selected choices for current audience (demo)</button>
           <div className="sw-hflab-actions"><button type="button" onClick={()=>act("preference")}>Change preferences · withdraw old grant</button><button type="button" className="sw-hflab-revoke" onClick={()=>act("revoke")}>Revoke sharing</button></div>
           {isOwner&&request.household==="home-demo"&&<details><summary>Test audience changes (simulated)</summary><p>Membership changes require each data owner to confirm the new audience again. They do not automatically grant financial access.</p><div className="sw-hflab-actions">{result.audience.find(p=>p.person==="pending")?.status==="ACTIVE"?<button type="button" onClick={()=>act("remove","pending")}>Remove Taylor (demo)</button>:<button type="button" onClick={()=>setTab("invite")}>Preview invitation lifecycle</button>}{result.audience.find(p=>p.person==="sam")?.status==="ACTIVE"?<button type="button" onClick={()=>act("remove","sam")}>Remove Sam (demo)</button>:<button type="button" onClick={()=>act("join","sam")}>Rejoin Sam (demo)</button>}</div></details>}
         </section>
         <section className="sw-hflab-card"><h2>Household cash-flow & debt view</h2><p>Records remain separate by owner. Any displayed balance is a recorded demo planning value, not verified bank cash.</p>{result.members.map(row=><PersonCard key={row.person} row={row}/>)}</section>
       </>}
       {tab==="whitney"&&<section className="sw-hflab-card"><h2>{request.period==="daily"?"Daily":"Weekly"} Whitney review for Sydney</h2><p>{result.demo_date} through {result.through} · Recorded schedules only. No provider connection or external send.</p><div className="sw-hflab-glance"><span>Scheduled demo bills<strong>{money(result.whitney.scheduled_demo_bill_total)}</strong></span><span>Upcoming expected demo income<strong>{money(result.whitney.upcoming_demo_expected_income)}</strong></span></div><p className="sw-hflab-status">Balance not verified · Draft only · Not sent</p><p>{result.whitney.coverage}</p>{result.whitney.members.map(row=><PersonCard key={row.person} row={{...row,visibility:"CONSENTED_REVIEW"}}/>)}<h3>Review-only reminder drafts</h3>{result.whitney.draft_reminders.length?result.whitney.draft_reminders.map((row,index)=><div className="sw-hflab-record" key={row.owner+"-"+index}><strong>{row.date} · {row.kind==="RECEIPT_REVIEW"?"Expected receipt review":"Bill review"}</strong><p>{row.draft}</p><small>Nothing was scheduled or sent.</small></div>):<p>No permitted demo reminder drafts for this window.</p>}</section>}
       {tab==="audit"&&<section className="sw-hflab-card"><h2>Simulated access & consent audit</h2><p>Current viewer {result.viewer} · household {result.household} · audience revision {result.read_receipt.revision}. Read receipt only, not durable authorization.</p>{result.audit.length?result.audit.map(row=><div key={row.id} className="sw-hflab-record"><strong>{row.id} · {row.action.replaceAll("_"," ")}</strong><p>{row.actor} · audience revision {row.revision}{row.member?" · "+row.member:""}</p>{row.scopes&&<small>{LAB_SCOPES.filter(key=>row.scopes[key]).map(key=>labels[key]).join(", ")||"No categories shared"}</small>}</div>):<p>All fictional partner permissions start private.</p>}<p className="sw-hflab-note">Real sharing needs a reviewed durable consent authority and revocable receipts. This simulation does not grant access to any actual member or create audit records in a live database.</p></section>}
     </>:<p role="status">Select a fictional view to start.</p>}
   </main>
 </div>;
}
function InviteCard({isOwner,result,onAction,onConsent}){
 const [notice,setNotice]=useState("");
 const url=typeof window!=="undefined"?window.location.origin+HOUSEHOLD_INVITE_PREVIEW_PATH:HOUSEHOLD_INVITE_PREVIEW_PATH;
 const invite=result.invite,live=invite&&["ISSUED","REQUESTED"].includes(invite.status);
 const targetActive=result.audience.some(person=>person.person==="pending"&&person.status==="ACTIVE");
 const states={ISSUED:"Demo invitation created · waiting for addressee",REQUESTED:"Join requested · waiting for manager approval",USED:"Demo invitation used · member joined; financial sharing still off",REVOKED:"Revoked · this demo invitation is unusable",EXPIRED:"Expired · this demo invitation is unusable",AUDIENCE_CHANGED:"Audience changed · issue a new demo invitation"};
 const copy=async()=>{try{await navigator.clipboard.writeText(url);setNotice("Founder preview entry copied. It is not a live household invite.");}catch{setNotice("Select and copy the preview address manually. It opens only the founder lab.");}};
 return <section className="sw-hflab-card">
   <h2>Invite & connect · demonstration</h2><p>A family member will join from their own account, then explicitly choose the finance categories to share. This preview only simulates those steps; no real invitation, recipient, account link, permission change, or message is created.</p>
   {!isOwner?<p className="sw-hflab-status">Select Alex · demo owner in Demo home to manage this fictional invitation.</p>:<>
     <ol className="sw-hflab-steps"><li>Create an expiring invitation for a fictional addressee.</li><li>Simulate Taylor signing in and requesting membership.</li><li>Approve the request. Previous audience grants are withdrawn.</li><li>Taylor signs into a separate profile and chooses sharing. Finance is private until consent.</li></ol>
     <p className="sw-hflab-status" role="status">{invite?states[invite.status]:"No demo invitation yet"}</p>
     {live&&<p>Simulated time remaining: {invite.hours_remaining} hours. One use; no live token is returned.</p>}
     {!live&&!targetActive&&<button type="button" className="sw-hflab-primary" onClick={()=>onAction("invite_issue")}>Create demo invitation</button>}
     {invite?.status==="ISSUED"&&<button type="button" className="sw-hflab-primary" onClick={()=>onAction("invite_accept")}>Simulate Taylor sign-in & request join</button>}
     {invite?.status==="REQUESTED"&&<button type="button" className="sw-hflab-primary" onClick={()=>onAction("invite_admit")}>Approve fictional join request</button>}
     {live&&<div className="sw-hflab-actions"><button type="button" className="sw-hflab-revoke" onClick={()=>onAction("invite_revoke")}>Revoke demo invitation</button><button type="button" onClick={()=>onAction("invite_advance_time")}>Simulate expiration (25h)</button></div>}
     {targetActive&&<button type="button" onClick={onConsent}>Review consent & plan (no finance shared yet)</button>}
     <div className="sw-hflab-record"><strong>Founder preview address only</strong><p>This link opens a new private demo. It does not carry invitation state or grant access.</p><label className="sw-hflab-copylabel">Preview link<input readOnly value={url} onFocus={event=>event.target.select()}/></label><button type="button" onClick={copy}>Copy demo entry link</button>{notice&&<p role="status">{notice}</p>}</div>
   </>}
 </section>;
}
function PersonCard({row}){
 const d=row.details||{},privateRow=row.visibility==="PRIVATE";
 return <article className="sw-hflab-person"><h3>{row.name}{row.is_self?" · own view":""}</h3><p className="sw-hflab-status">{privateRow?"Private – no shared data":row.visibility==="OWN_PRIVATE_VIEW"?"Own fictional records":row.visibility==="CONSENTED_REVIEW"?"Included in review":"Owner-approved demo categories"}</p>
   {!privateRow&&<>
     {d.summary_note&&<p>{d.summary_note}</p>}
     {d.balance&&<div className="sw-hflab-record">Recorded demo planning figure: {money(d.balance.recorded_demo_amount)}<small>Balance not bank-verified.</small></div>}
     {d.bills&&<><h4>Bills</h4>{d.bills.length?d.bills.map((b,i)=><div className="sw-hflab-record" key={b.name+i}>{b.name} · {money(b.amount)} · {b.date}<small>{reviewStatus(b.status)}</small></div>):<p>No recorded demo bills in this window.</p>}</>}
     {d.expected_income&&<><h4>Expected income</h4>{d.expected_income.length?d.expected_income.map((i,k)=><div className="sw-hflab-record" key={i.name+k}>{i.name} · {money(i.amount)} · {i.date}<small>{reviewStatus(i.status)}</small></div>):<p>No recorded expected demo income in this window.</p>}{d.next_recorded_paycheck&&<div className="sw-hflab-record"><strong>Next recorded paycheck</strong> · {d.next_recorded_paycheck.date} · {money(d.next_recorded_paycheck.amount)}<small>Expected, not a verified receipt.</small></div>}</>}
     {d.debt_plan&&<div className="sw-hflab-record"><strong>Recorded debt plan</strong> · {d.debt_plan.name} · {money(d.debt_plan.balance)}; minimum {money(d.debt_plan.minimum)}<small>Planning record only; no payment initiated.</small></div>}
     {d.transaction_category_totals&&<div className="sw-hflab-record">Recorded transaction categories: {d.transaction_category_totals.map(t=>t.category+" "+money(t.recorded_amount)).join(", ")}</div>}
     {d.monthly_demo_budget&&<div className="sw-hflab-record">Recorded monthly demo budget: {money(d.monthly_demo_budget)}</div>}
   </>}
 </article>;
}
