import React, { useEffect, useMemo, useRef, useState } from "react";
import { getToken } from "../../../api/client";
import SavedRideAddressField from "./SavedRideAddressField";
import {mergeSameSessionSavedLocations} from "./reviewedSavedAddressModel.mjs";
import {clearCustomerRequestProfileCache} from "../../../hooks/useCustomerRequestPrefill";

// Local ride planning only. A separately reviewed private saved-address write
// is optional; no ride persistence, online location lookup, provider verification,
// marketplace handoff, contact, dispatch, payment or service-request submission.
const questions=[
  {key:"destination",question:"Where to?",label:"Destination",placeholder:"Enter destination address or place",max:200},
  {key:"pickup",question:"Where are you coming from?",label:"Pickup",placeholder:"Enter pickup address or place",max:200},
  {key:"when",question:"When do you need the ride?",label:"Ride date and time",placeholder:"e.g. Today at 8 AM",max:100},
  {key:"phone",question:"What phone number would you like to include in your ride plan? (Optional)",label:"Contact phone",placeholder:"Phone number (optional)",max:32,type:"tel",optional:true},
  {key:"details",question:"Any other details, such as luggage or accessibility needs? (Optional)",label:"Ride details",placeholder:"Optional details",max:300,optional:true},
];
const empty={destination:"",pickup:"",when:"",phone:"",details:"",company:""};
export default function RidePlanningDraft({savedProviders=[],savedLocationProfile=null}) {
  const [choice,setChoice]=useState("");
  const [values,setValues]=useState(empty);
  const [step,setStep]=useState(0);
  const session=useRef(getToken());
  const [sessionValid,setSessionValid]=useState(()=>!!session.current);
  const [savedOverlay,setSavedOverlay]=useState([]),[saveReviewOpen,setSaveReviewOpen]=useState(false),[saveReviewBusy,setSaveReviewBusy]=useState(false),[saveBlocked,setSaveBlocked]=useState(false);
  const sameSessionProfile=useMemo(()=>mergeSameSessionSavedLocations(savedLocationProfile,savedOverlay),[savedLocationProfile,savedOverlay]);
  const rememberSaved=receipt=>{if(!session.current||getToken()!==session.current||!receipt?.row)return;setSavedOverlay(previous=>[receipt.row,...previous.filter(row=>row.id!==receipt.row.id)]);if(receipt.server)clearCustomerRequestProfileCache();};
  useEffect(()=>{
    const invalidate=()=>{if(!session.current||getToken()!==session.current){setSessionValid(false);setValues(empty);setChoice("");setStep(0);setSavedOverlay([]);setSaveReviewOpen(false);setSaveReviewBusy(false);setSaveBlocked(true);}};
    window.addEventListener("storage",invalidate);window.addEventListener("focus",invalidate);
    const timer=window.setInterval(invalidate,250);
    return()=>{window.clearInterval(timer);window.removeEventListener("storage",invalidate);window.removeEventListener("focus",invalidate);};
  },[]);
  if(!sessionValid||getToken()!==session.current)return <p role="alert" className="text-sm">Your account changed. Reopen Concierge to start a new ride plan.</p>;
  const field=questions[step];
  const change=(key,value)=>{if(getToken()===session.current)setValues(previous=>({...previous,[key]:value}));};
  const advance=()=>{if(saveReviewOpen||saveReviewBusy)return;if(field&&(field.optional||values[field.key].trim()))setStep(step+1);};
  const choose=value=>{setChoice(value);change("company","");setStep(value==="existing"?6:7);};
  const goBack=()=>setStep(value=>Math.max(0,value===7&&choice==="find"?5:value-1));
  const review=step===7;
  return <section aria-label="Rideshare planning draft" className="rounded-xl border border-current/25 p-3 space-y-3">
    <p className="text-sm font-semibold">It sounds like you're looking for a rideshare.</p>
    <p className="text-xs opacity-80">Passenger ride booking is not available in Concierge yet. This is an unsaved ride planning draft; no company, driver, availability or price is verified. Saving a reusable address is separate and never books a ride.</p>
    {field && <form onSubmit={e=>{e.preventDefault();advance();}} className="space-y-3">
      {step>0 && values[questions[step-1].key] && <p className="ml-5 rounded-lg border border-current/15 p-2 text-sm break-words">{values[questions[step-1].key]}</p>}
      {["destination","pickup"].includes(field.key)?<SavedRideAddressField key={field.key} field={field} value={values[field.key]} profile={sameSessionProfile} onChange={value=>change(field.key,value)} onSaved={rememberSaved} onReviewOpenChange={setSaveReviewOpen} onReviewBusyChange={setSaveReviewBusy} saveBlocked={saveBlocked} onSaveUncertain={()=>setSaveBlocked(true)}/>:<label className="block text-sm font-semibold">{field.question}
        <input key={field.key} aria-label={field.label} value={values[field.key]} onChange={e=>change(field.key,e.target.value)} maxLength={field.max} type={field.type||"text"} placeholder={field.placeholder} className="mt-2 block w-full rounded-lg border border-current/25 p-2 text-base bg-transparent"/>
      </label>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saveReviewOpen||saveReviewBusy||(!field.optional&&!values[field.key].trim())} className="rounded-lg border border-current/30 px-3 py-2 text-sm disabled:opacity-50">Continue ↑</button>
        {field.optional&&<button type="button" onClick={()=>{change(field.key,"");setStep(step+1);}} className="rounded-lg border border-current/25 p-2 text-sm">Skip</button>}
      </div>
    </form>}
    {step===5 && <>
      <p className="text-sm">Do you already have a company you'd like to use, or do you need to find one?</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={()=>choose("existing")} className="rounded-lg border border-current/30 p-2 text-sm">Use a company I know</button>
        <button type="button" onClick={()=>choose("find")} className="rounded-lg border border-current/30 p-2 text-sm">Help me find a company</button>
      </div>
    </>}
    {step===6 && <>
      {savedProviders.length>0 && <label className="block text-xs">Choose a saved Rolodex company (not verified for rides)
        <select aria-label="Saved Rolodex company" value="" onChange={e=>{if(e.target.value)change("company",e.target.value);}} className="block w-full rounded-lg bg-[Canvas] border border-current/25 p-2 text-base"><option value="">Choose saved company</option>{savedProviders.filter(row=>row.name).map(row=><option key={row.id} value={row.name}>{row.name}</option>)}</select>
      </label>}
      <label className="block text-sm">Which company?<input aria-label="Company name" value={values.company} onChange={e=>change("company",e.target.value)} maxLength={120} className="block w-full rounded-lg border border-current/25 p-2 text-base bg-transparent"/></label>
      <button type="button" disabled={!values.company.trim()} onClick={()=>setStep(7)} className="rounded-lg border border-current/30 p-2 text-sm disabled:opacity-50">Review ride plan</button>
    </>}
    {review && <div className="rounded-lg border border-current/20 p-3 space-y-2" aria-live="polite">
      <h3 className="font-bold text-sm">Your ride plan · not booked</h3>
      <p className="text-sm break-words">Company: {choice==="existing"?values.company:"Not selected"}</p>
      <p className="text-sm break-words">Destination: {values.destination}</p><p className="text-sm break-words">Pickup: {values.pickup}</p><p className="text-sm break-words">When: {values.when}</p>
      {values.phone&&<p className="text-sm break-words">Phone: {values.phone}</p>}{values.details&&<p className="text-sm break-words">Details: {values.details}</p>}
      <p className="text-xs">I cannot verify ride company availability or send alerts from this draft. Contact a trusted ride company directly to confirm availability and pricing. No ride request was sent or charged.</p>
      <button type="button" onClick={()=>setStep(0)} className="underline text-sm">Edit ride plan</button>
    </div>}
    {step>0&&!review&&<button type="button" disabled={saveReviewOpen||saveReviewBusy} onClick={goBack} className="underline text-sm disabled:opacity-50">Back</button>}
  </section>;
}
