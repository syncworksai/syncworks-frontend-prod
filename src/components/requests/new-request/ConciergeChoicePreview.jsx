import React,{useId,useState} from "react";
import {CONTACT_CHOICES,reviewChoices,reviewContactChoices,privateAppointmentIntent,reviewPrivateAppointment} from "./conciergeChoicePreviewModel.mjs";
import "./ConciergeChoicePreview.css";

// Unmounted prototype: local callback only; not a data write, consent to a
// provider, or a ticket. Future parent must pin its authenticated session.
export function ConciergeChoicePreview({question,options,multiple=false,manualAllowed=false,onConfirm=()=>{}}){
 const group=useId(),[selected,setSelected]=useState([]),[manual,setManual]=useState(""),[receipt,setReceipt]=useState(null);
 const choose=id=>{setReceipt(null);setSelected(old=>multiple?(old.includes(id)?old.filter(x=>x!==id):[...old,id]):[id]);if(!multiple&&id!=="manual")setManual("");};
 const reviewed=reviewChoices({options,selected,multiple,manualAllowed,manual});
 const rows=manualAllowed?[...options,{id:"manual",label:"Other / type an answer"}]:options;
 return <section className="sw-choice-preview" aria-label="Choice review"><fieldset><legend>{question}</legend><p>{multiple?"Select all that apply, then confirm.":"Choose one answer, then continue."}</p>
 <div className="sw-choice-grid">{rows.map(row=><label key={row.id} className="sw-choice-tap"><input type={multiple?"checkbox":"radio"} name={group} checked={selected.includes(row.id)} onChange={()=>choose(row.id)}/><span>{row.label}</span></label>)}</div>
 {selected.includes("manual")&&<label>Type your answer<input value={manual} onChange={e=>{setManual(e.target.value);setReceipt(null);}} maxLength={200}/></label>}
 <button type="button" disabled={!reviewed} onClick={()=>{setReceipt(reviewed);onConfirm(reviewed)}}>Confirm and continue</button>
 {receipt&&<p role="status">Answer reviewed locally. Nothing sent.</p>}</fieldset></section>;
}
export function ConciergeContactPreview({onReview=()=>{}}){
 const [channels,setChannels]=useState([]),[email,setEmail]=useState(""),[phone,setPhone]=useState(""),[consent,setConsent]=useState(false),[receipt,setReceipt]=useState(null);
 const needEmail=channels.includes("email"),needPhone=channels.some(x=>x==="call"||x==="text");
 const clearConsent=()=>{setConsent(false);setReceipt(null)};
 const toggle=id=>{const next=channels.includes(id)?channels.filter(x=>x!==id):[...channels,id];setChannels(next);if(!next.includes("email"))setEmail("");if(!next.some(x=>x==="call"||x==="text"))setPhone("");clearConsent()};
 const reviewed=reviewContactChoices({channels,email,phone,consent});
 return <section className="sw-choice-preview" aria-label="Contact preference review"><fieldset><legend>How would you like to be contacted?</legend><p>Select one or more. Only the selected contact fields will appear in this local review. Nothing is shared or sent.</p>
 <div className="sw-choice-grid">{CONTACT_CHOICES.map(row=><label className="sw-choice-tap" key={row.id}><input type="checkbox" checked={channels.includes(row.id)} onChange={()=>toggle(row.id)}/><span>{row.label}</span></label>)}</div>
 {needEmail&&<label>Email address<input type="email" value={email} onChange={e=>{setEmail(e.target.value);clearConsent()}} maxLength={254}/></label>}
 {needPhone&&<label>Phone number<input type="tel" value={phone} onChange={e=>{setPhone(e.target.value);clearConsent()}} maxLength={40}/></label>}
 {!!channels.length&&<label className="sw-choice-tap"><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);setReceipt(null)}}/><span>I reviewed these selected contact details. I understand this preview does not share them.</span></label>}
 <button type="button" disabled={!reviewed} onClick={()=>{setReceipt(reviewed);onReview(reviewed)}}>Review selected contact preferences</button>
 {receipt&&<p role="status">Local preview only. No message, call or request sent.</p>}
 </fieldset></section>;
}
export function PrivateAppointmentPlanPreview({intent,onReview=()=>{}}){
 const type=privateAppointmentIntent(intent),[preferredDate,setPreferredDate]=useState(""),[preferredTime,setPreferredTime]=useState(""),[clinic,setClinic]=useState(""),[receipt,setReceipt]=useState(null);
 if(type==="EXPLICIT_DANGER")return <p className="sw-choice-preview" role="alert">If there is an emergency or immediate danger, stop here and contact local emergency services. This tool cannot assess medical urgency or dispatch help.</p>;
 if(type!=="PRIVATE_APPOINTMENT_PLAN")return <p className="sw-choice-preview">No appointment workflow is verified. Keep any next steps private; no request will be sent.</p>;
 const reviewed=reviewPrivateAppointment({preferredDate,preferredTime,clinic});
 const change=(setter,value)=>{setter(value);setReceipt(null)};
 return <section className="sw-choice-preview" aria-label="Private appointment planning"><fieldset><legend>Plan a private appointment</legend><p>Keep it local and unsent. No medical symptoms, records, insurance information or appointment booking are requested here.</p>
 <label>Preferred date<input type="date" value={preferredDate} onChange={e=>change(setPreferredDate,e.target.value)}/></label><label>Preferred time<input type="time" value={preferredTime} onChange={e=>change(setPreferredTime,e.target.value)}/></label>
 <label>Known clinic (optional)<input value={clinic} maxLength={120} onChange={e=>change(setClinic,e.target.value)}/></label><button type="button" disabled={!reviewed} onClick={()=>{setReceipt(reviewed);onReview(reviewed)}}>Review private plan</button>
 {receipt&&<p role="status">Private plan only. Appointment not booked or confirmed.</p>}</fieldset></section>;
}
