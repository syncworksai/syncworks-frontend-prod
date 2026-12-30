import React,{useEffect,useRef,useState} from "react";
import api,{getToken} from "../../../api/client";
import {EMPTY_REVIEWED_ADDRESS,reviewedAddressDraft,findOwnedReviewedDuplicate,verifiedReviewedSave,reviewedAddressLabel} from "./reviewedSavedAddressModel.mjs";
import "./ReviewedSavedAddress.css";

const SAVE_PATH="/identity/locations/save-reviewed/";

// Deliberately not a form: Concierge's parent form controls the ride draft.
// Only the explicit confirm button can request a private saved-place write.
export default function ReviewedSavedAddress({enteredValue,profile,onComplete,onCancel,onBusy,onUncertain,client=api,readSession=getToken}){
 const [fields,setFields]=useState(EMPTY_REVIEWED_ADDRESS),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[held,setHeld]=useState(false),[sessionValid,setSessionValid]=useState(true);
 const session=useRef(readSession()),alive=useRef(true),invalidated=useRef(false),lock=useRef(false),controller=useRef(null);
 const current=()=>alive.current&&!invalidated.current&&!!session.current&&readSession()===session.current;
 const review=reviewedAddressDraft(fields),duplicate=review.valid?findOwnedReviewedDuplicate(profile,review.payload):null;
 const edit=(key,value)=>{if(!current()||lock.current)return;setFields(previous=>({...previous,[key]:value}));setConfirmed(false);setError("");};
 useEffect(()=>{
  alive.current=true;
  const invalidate=()=>{if(!invalidated.current&&(!session.current||readSession()!==session.current)){invalidated.current=true;controller.current?.abort();lock.current=false;setFields(EMPTY_REVIEWED_ADDRESS);setConfirmed(false);setBusy(false);setSessionValid(false);setHeld(true);setError("");onBusy?.(false);}};
  window.addEventListener("storage",invalidate);window.addEventListener("focus",invalidate);const timer=window.setInterval(invalidate,250);
  return()=>{alive.current=false;controller.current?.abort();window.clearInterval(timer);window.removeEventListener("storage",invalidate);window.removeEventListener("focus",invalidate);};
 },[readSession]);
 async function save(){
  if(!current()||!review.valid||!confirmed||held||lock.current)return;
  if(duplicate){lock.current=true;onComplete?.({row:duplicate,created:false,server:false});return;}
  lock.current=true;setBusy(true);onBusy?.(true);setError("");
  const active=new AbortController();controller.current=active;
  try{
   const result=await client.post(SAVE_PATH,review.payload,{signal:active.signal,timeout:10000});
   if(!current()||active.signal.aborted)return;
   const receipt=verifiedReviewedSave(result,review.payload);
   if(!receipt){setHeld(true);onUncertain?.();setError("The save could not be confirmed. Reopen Concierge to check your saved places before trying again.");return;}
   onComplete?.(receipt);
  }catch{
   if(current()&&!active.signal.aborted){setHeld(true);onUncertain?.();setError("Could not confirm the save. No automatic retry; reopen Concierge to check your saved places.");}
  }finally{
   if(current()&&!active.signal.aborted){lock.current=false;setBusy(false);onBusy?.(false);}
   if(controller.current===active)controller.current=null;
  }
 }
 if(!current()||!sessionValid)return <div role="alert">Your account changed. Reopen Concierge before saving any address.</div>;
 return <section className="sw-reviewed-address" aria-label="Review address to save" onKeyDown={e=>{if(e.key==="Enter"&&e.target instanceof HTMLInputElement)e.preventDefault();}}>
  <h4>Save a private address</h4>
  <p>Currently entered: <strong>{enteredValue}</strong></p>
  <p>Enter the actual address below and review it. Place names or text are not verified or converted into an address. No online lookup, location tracking, default change or ride booking.</p>
  <label>Saved place label<input value={fields.label} onChange={e=>edit("label",e.target.value)} maxLength={80} disabled={busy||held} placeholder="e.g. Gym"/></label>
  <label>Street address<input value={fields.street} onChange={e=>edit("street",e.target.value)} maxLength={220} disabled={busy||held} placeholder="Actual street address"/></label>
  <label>Unit / apartment (optional)<input value={fields.unit} onChange={e=>edit("unit",e.target.value)} maxLength={120} disabled={busy||held}/></label>
  <div className="sw-reviewed-address-area"><label>City<input value={fields.city} onChange={e=>edit("city",e.target.value)} maxLength={100} disabled={busy||held}/></label><label>State<input value={fields.state} onChange={e=>edit("state",e.target.value)} maxLength={2} disabled={busy||held} placeholder="AL"/></label><label>ZIP<input value={fields.zip} onChange={e=>edit("zip",e.target.value)} maxLength={5} inputMode="numeric" disabled={busy||held}/></label></div>
  {!review.valid&&<p role="status">{review.reason}</p>}
  {duplicate&&<p role="status">This exact address is already saved as <strong>{reviewedAddressLabel(duplicate)}</strong>. It will be reused without renaming it.</p>}
  {review.valid&&<label className="sw-reviewed-address-consent"><input type="checkbox" checked={confirmed} disabled={busy||held} onChange={e=>setConfirmed(e.target.checked)}/> I reviewed these address fields and want to save or reuse this address privately in my account.</label>}
  {error&&<p role="alert">{error}</p>}
  <div className="sw-reviewed-address-actions"><button type="button" disabled={busy} onClick={()=>onCancel?.()}>Cancel save</button><button type="button" disabled={!review.valid||!confirmed||busy||held} onClick={save}>{busy?"Saving…":duplicate?"Use existing address":"Save and use address"}</button></div>
 </section>;
}
