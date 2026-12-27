import React,{useState} from "react";
import api from "../../api/client";
import useFounderAudience from "./useFounderAudience";
import "./FounderAudienceDirectory.css";

const CLASSES={USERS:["UNCLASSIFIED","REAL_USER","BETA_TESTER","TEST_ACCOUNT","INTERNAL","DEMO","BILLING_RESTRICTED","SUSPENDED"],BUSINESSES:["UNCLASSIFIED","REAL_BUSINESS","PILOT","TEST","INTERNAL","DEMO","EXCLUDED"]};
export function ClassificationReview({row,audience,onSaved}){
 const [open,setOpen]=useState(false),[kind,setKind]=useState(row.classification||"UNCLASSIFIED"),[note,setNote]=useState(""),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function save(){
  if(busy||!confirmed||note.trim().length<15)return;
  setBusy(true);setError("");
  try{
   await api.post("/platform/broadcasts/classification/"+audience+"/"+row.id+"/",{classification:kind,expected_classification:row.classification,expected_revision:row.classification_revision??null,note:note.trim(),confirm:true});
   setOpen(false);onSaved();
  }catch(err){setError(err?.response?.data?.detail||"Classification not saved. Refresh and review again.");}
  finally{setBusy(false)}
 }
 return open?<div className="sw-founder-classification">
  <strong>Review this {audience==="USERS"?"account":"business"} only</strong><p>No access, billing, membership or demo/KPI settings change. Operational outreach only; marketing is not enabled.</p>
  <label>Classification<select value={kind} disabled={busy} onChange={e=>{setKind(e.target.value);setConfirmed(false)}}>{CLASSES[audience].map(value=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
  <label>Review evidence<textarea maxLength={1000} rows={3} value={note} disabled={busy} onChange={e=>{setNote(e.target.value);setConfirmed(false)}} placeholder="How do you know this record is real, pilot, or internal?"/></label>
  <label className="sw-founder-outreach-check"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> Confirm this one-record classification.</label>
  {error&&<p role="alert">{error}</p>}<div className="sw-founder-outreach-options"><button type="button" disabled={busy} onClick={()=>{setOpen(false);setConfirmed(false);setNote("");setError("")}}>Cancel</button><button type="button" disabled={busy||!confirmed||note.trim().length<15} onClick={save}>{busy?"Saving…":"Save classification"}</button></div>
 </div>:<button type="button" onClick={()=>{setKind(row.classification||"UNCLASSIFIED");setOpen(true)}}>Review classification</button>;
}
export function AudienceRow({row,audience,children}){
 const business=audience==="BUSINESSES";
 return <article className="sw-founder-audience-row"><div className="sw-founder-audience-contact"><strong>{row.name}</strong><span>{business?row.owner_email:row.email}</span></div>
  <div className="sw-founder-audience-meta">
   {business?<><span>Owner email: {row.owner_email_verified?"Verified":"Not verified"}</span><span>Business email: {row.business_email_review_method==="MANUAL_REVIEW"?"Manually reviewed":"Not reviewed"}</span><span>{row.verification_status?.replaceAll("_"," ")||"Unverified"} · {row.active_members_count} active members · {row.customer_records_count} customer records</span>{row.business_email&&<span>Business: {row.business_email}</span>}</>:<><span>{row.role||"User"} · {row.email_verified?"Verified email":"Email not verified"} · {row.owned_businesses_count} businesses</span><span>{row.active_memberships_count} active memberships {row.is_staff?"· Staff":""}{row.is_superuser?" · Superuser":""}{row.is_platform_admin?" · Platform admin":""}</span>{row.date_joined&&<span>Joined {String(row.date_joined).slice(0,10)} · Last login {row.last_login?String(row.last_login).slice(0,10):"—"}</span>}</>}
   <span>Outreach: {(row.classification||"UNCLASSIFIED").replaceAll("_"," ")} · {row.classification_reviewed?"Reviewed":"Review required"}</span><span className={row.eligible?"sw-founder-ready":"sw-founder-muted"}>{row.eligible?"Eligible for internal inbox":row.exclusion_reason||"Unavailable"}</span>
  </div>{children}
 </article>;
}
export function DirectoryControls({directory,audience}){
 const d=directory;
 return <><div className="sw-founder-audience-search"><input aria-label={audience==="BUSINESSES"?"Search businesses and owners":"Search registered users"} value={d.input} onChange={event=>d.setInput(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();d.search()}}} placeholder={audience==="BUSINESSES"?"Business or owner email":"Name or email"}/><button type="button" onClick={d.search}>Search</button><button type="button" onClick={d.refresh}>Refresh</button></div>
 {d.error&&<p role="alert">{d.error}</p>}{d.loading?<p role="status">Loading directory…</p>:d.data?<p role="status">{d.data.count} matching · {d.data.total} registered</p>:null}</>;
}
export function DirectoryPages({directory:d}){
 return d.data?<div className="sw-founder-audience-pages"><button type="button" disabled={d.page<=1} onClick={d.previous}>Previous</button><span>Page {d.page}</span><button type="button" disabled={!d.data.next_page} onClick={d.next}>Next</button></div>:null;
}
export default function FounderAudienceDirectory({audience,selected=[],onToggle,onMessage}){
 const directory=useFounderAudience(audience);
 return <div className="sw-founder-audience"><DirectoryControls directory={directory} audience={audience}/>
  <div className="sw-founder-audience-list">{directory.data?.results.map(row=><AudienceRow key={row.id} row={row} audience={audience}>
    {onToggle&&<label className="sw-founder-audience-check"><input type="checkbox" checked={selected.includes(row.id)} disabled={!row.eligible&&!selected.includes(row.id)} onChange={()=>onToggle(row.id)}/> Select {audience==="BUSINESSES"?"owner":"user"}</label>}
    {onMessage&&<ClassificationReview row={row} audience={audience} onSaved={directory.refresh}/>}
    {onMessage&&<button type="button" disabled={!row.eligible} onClick={()=>onMessage(row.id)}>Prepare message</button>}
  </AudienceRow>)}</div>
  {directory.data?.count===0&&<p>No matching records.</p>}<DirectoryPages directory={directory}/>
 </div>;
}
