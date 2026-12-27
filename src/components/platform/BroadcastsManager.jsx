import React,{useRef,useState} from "react";
import {useLocation} from "react-router-dom";
import api from "../../api/client";
import FounderAudienceDirectory from "./FounderAudienceDirectory";
import {initialAudience,toggleTarget,composerPayload,audienceKey,previewReceipt} from "./founderAudience.mjs";

export default function BroadcastsManager(){
 const location=useLocation();
 const [initial]=useState(()=>initialAudience(location.search));
 const [audience,setAudience]=useState(initial.audience);
 const [selection,setSelection]=useState(initial.selection);
 const [ids,setIds]=useState(initial.ids);
 const [title,setTitle]=useState("");
 const [body,setBody]=useState("");
 const [preview,setPreview]=useState(null);
 const [confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState("");
 const [receipt,setReceipt]=useState(null);
 const [error,setError]=useState("");
 const payload=composerPayload(audience,selection,ids,title,body);
 const key=audienceKey(payload);
 const currentKey=useRef(key);currentKey.current=key;
 const currentPreview=preview?.key===key?preview:null;
 const valid=Boolean(payload.title&&payload.body&&(selection==="ALL"||payload.ids.length));
 const clearReview=()=>{setPreview(null);setConfirmed(false);setError("");setReceipt(null)};
 const chooseAudience=next=>{setAudience(next);setSelection("SELECTED");setIds([]);clearReview()};
 const chooseSelection=next=>{setSelection(next);setIds([]);clearReview()};
 const toggle=id=>{if(selection!=="SELECTED"||busy==="SEND")return;setIds(previous=>toggleTarget(previous,id));clearReview()};
 async function review(){
  if(!valid||busy)return;
  clearReview();setBusy("PREVIEW");
  try{
   const response=await api.post("/platform/broadcasts/",{...payload,operation:"PREVIEW"},{timeout:15000});
   if(currentKey.current!==key)return;
   const result=previewReceipt(response.data,key);
   if(!result)throw new Error("Recipient preview unavailable.");
   setPreview(result);
  }catch(caught){if(currentKey.current===key)setError(caught?.response?.data?.detail||"Unable to review recipients. Try again.");}
  finally{setBusy("")}
 }
 async function send(){
  if(!currentPreview||!confirmed||!currentPreview.recipient_count||busy)return;
  setBusy("SEND");setError("");
  try{
   const response=await api.post("/platform/broadcasts/",{...payload,operation:"SEND",confirm:true,preview_token:currentPreview.preview_token},{timeout:20000});
   const data=response.data;
   if(data?.sent!==true||!Number.isInteger(data.recipients)||data.recipients!==currentPreview.recipient_count||typeof data.campaign_id!=="string")throw new Error("Send result uncertain.");
   setReceipt(data);setPreview(null);setConfirmed(false);setTitle("");setBody("");setIds([]);setSelection("SELECTED");
  }catch(caught){
   if([400,403,409].includes(caught?.response?.status)){setPreview(null);setConfirmed(false)}
   setError(caught?.response?.data?.detail||"Send outcome could not be confirmed. Retry the same confirmation to check for an existing receipt; it won't send twice.");
  }finally{setBusy("")}
 }
 return <section className="sw-founder-outreach"><header><h2 className="text-lg font-black">Communications</h2><p>Message one person, multiple people, or all eligible accounts. Business messages go to the registered owners only, not employees or customer lists. Operational account or service notices only. Marketing is not enabled. Internal inbox only; no email, SMS or automatic sends.</p></header>
 {receipt&&<div role="status" className="sw-founder-outreach-block sw-founder-receipt"><strong>{receipt.already_sent?"Previously sent":"Sent"} to {receipt.recipients} unique inboxes</strong><p>Audited receipt: {receipt.campaign_id}</p></div>}
 {error&&<p role="alert">{error}</p>}
 <div className="sw-founder-outreach-block"><strong>1 · Audience</strong><div className="sw-founder-outreach-options"><button type="button" aria-pressed={audience==="USERS"} disabled={Boolean(busy)} onClick={()=>chooseAudience("USERS")}>Registered users</button><button type="button" aria-pressed={audience==="BUSINESSES"} disabled={Boolean(busy)} onClick={()=>chooseAudience("BUSINESSES")}>Business owners</button></div><div className="sw-founder-outreach-options"><button type="button" disabled={Boolean(busy)} aria-pressed={selection==="SELECTED"} onClick={()=>chooseSelection("SELECTED")}>One or multiple</button><button type="button" disabled={Boolean(busy)} aria-pressed={selection==="ALL"} onClick={()=>chooseSelection("ALL")}>All eligible</button></div>
 {selection==="ALL"?<p>All eligible {audience==="BUSINESSES"?"business owners":"registered users"}, not just search results. Only explicitly reviewed real users or pilot accounts/businesses may receive a notice. Unclassified, test, demo, internal, inactive, unverified and opted-out targets are excluded.</p>:<div className="sw-founder-outreach-options"><p>{ids.length} selected across pages.</p><button type="button" disabled={!ids.length||Boolean(busy)} onClick={()=>{setIds([]);clearReview()}}>Clear selection</button></div>}
 {selection==="SELECTED"&&<FounderAudienceDirectory key={audience} audience={audience} selected={ids} onToggle={toggle}/>}
 </div>
 <div className="sw-founder-outreach-block"><strong>2 · Message draft</strong><label>Title<input value={title} maxLength={180} disabled={busy==="SEND"} onChange={event=>{setTitle(event.target.value);clearReview()}} placeholder="Account or service update"/></label><label>Message<textarea value={body} maxLength={5000} disabled={busy==="SEND"} onChange={event=>{setBody(event.target.value);clearReview()}} placeholder="Your message…"/></label><button type="button" disabled={!valid||Boolean(busy)} onClick={review}>{busy==="PREVIEW"?"Reviewing…":"Preview exact recipients"}</button></div>
 {currentPreview&&<div className="sw-founder-outreach-block"><strong>3 · Review and confirm</strong><p>{currentPreview.target_count} targets · {currentPreview.recipient_count} unique eligible inboxes · {currentPreview.excluded_count} excluded{currentPreview.duplicate_owner_count? " · "+currentPreview.duplicate_owner_count+" duplicate owners removed":""}</p>
 {currentPreview.recipient_sample.length>0&&<div><p>Recipient preview (first {currentPreview.recipient_sample.length} of {currentPreview.recipient_count})</p>{currentPreview.recipient_sample.map(row=><p key={row.id}>{row.email}</p>)}</div>}
 {currentPreview.excluded_count>0&&<p>Excluded: {Object.entries(currentPreview.excluded_sample.reduce((counts,row)=>({...counts,[row.reason]:(counts[row.reason]||0)+1}),{})).map(([reason,count])=>count+" "+reason).join("; ")}{currentPreview.excluded_count>currentPreview.excluded_sample.length?" (partial sample)":""}</p>}
 <strong>{payload.title}</strong><p style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{payload.body}</p><p>Preview valid for five minutes. If the message or recipient eligibility changes, a new review is required.</p>
 <label className="sw-founder-outreach-check"><input type="checkbox" checked={confirmed} disabled={Boolean(busy)||!currentPreview.recipient_count} onChange={event=>setConfirmed(event.target.checked)}/> I approve this operational (not promotional) internal message to these {currentPreview.recipient_count} unique inboxes.</label>
 <button type="button" className="sw-founder-send" disabled={!confirmed||!currentPreview.recipient_count||Boolean(busy)} onClick={send}>{busy==="SEND"?"Sending…":"Confirm send to "+currentPreview.recipient_count+" inboxes"}</button></div>}
 </section>;
}
