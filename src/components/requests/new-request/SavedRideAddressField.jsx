import React,{useId,useMemo,useState} from "react";
import {Link} from "react-router-dom";
import {matchSavedRideLocations,savedRideLocations} from "./savedRideLocations.mjs";
import {reviewedAddressLabel} from "./reviewedSavedAddressModel.mjs";
import ReviewedSavedAddress from "./ReviewedSavedAddress";

// Buttons are native, keyboard-accessible and never fill a field until selected.
export default function SavedRideAddressField({field,value,profile,onChange,onSaved,onReviewOpenChange,onReviewBusyChange,saveBlocked=false,onSaveUncertain}){
 const inputId=useId(),hintId=useId(),[selected,setSelected]=useState(null),[reviewOpen,setReviewOpen]=useState(false),[saveNotice,setSaveNotice]=useState(null);
 const choices=useMemo(()=>matchSavedRideLocations(profile,value),[profile,value]);
 const choosing=!!selected&&selected.address===value;
 const update=next=>{setSelected(null);setSaveNotice(null);onChange(next);};
 const closeReview=()=>{setReviewOpen(false);onReviewOpenChange?.(false);onReviewBusyChange?.(false);};
 const complete=receipt=>{const own=savedRideLocations({source:"IDENTITY",savedLocations:[receipt.row]})[0];if(!own){onSaveUncertain?.();closeReview();return;}onSaved?.(receipt);setSelected(own);onChange(own.address);setSaveNotice({id:own.id,text:receipt.created?"Saved privately as "+reviewedAddressLabel(receipt.row)+".":"Already saved as "+reviewedAddressLabel(receipt.row)+". Reusing this address."});closeReview();};
 return <div className="min-w-0 space-y-2">
  <label htmlFor={inputId} className="block text-sm font-semibold">{field.question}</label>
  <input id={inputId} aria-label={field.label} aria-describedby={hintId} autoComplete="off" disabled={reviewOpen} value={value} onChange={e=>update(e.target.value)} maxLength={560} type="text" placeholder={field.placeholder} className="block w-full min-w-0 rounded-lg border border-current/25 p-2 text-base bg-transparent"/>
  <p id={hintId} className="text-xs opacity-80">Choose an address already saved to your account, or type the full street address, city, state and ZIP manually. No online place search.</p>
  {!reviewOpen&&!choosing&&choices.length>0&&<ul aria-label="Matching saved locations" className="space-y-2">
   {choices.map(row=><li key={row.id}><button type="button" onClick={()=>{setSelected(row);onChange(row.address);}} className="block w-full min-w-0 rounded-lg border border-current/25 p-2 text-left break-words">
    <span className="block text-sm font-semibold">{row.label}</span><span className="block text-xs opacity-80">{row.address}</span>
   </button></li>)}
  </ul>}
  {choosing?<p role="status" className="text-xs">{saveNotice?.id===selected.id?saveNotice.text:("Selected saved address: "+selected.label+". Review before continuing.")}</p>:value.trim()&&!choices.length&&!reviewOpen?<p role="status" className="text-xs">No matching saved address. Enter the full address manually; new places are not looked up.</p>:null}
  {reviewOpen?<ReviewedSavedAddress enteredValue={value} profile={profile} onComplete={complete} onCancel={closeReview} onBusy={onReviewBusyChange} onUncertain={onSaveUncertain}/>:<>
   {value.trim()&&!choosing&&!saveBlocked&&<button type="button" onClick={()=>{setReviewOpen(true);onReviewOpenChange?.(true);}} className="rounded-lg border border-current/30 px-3 py-2 text-sm min-h-11">Save this address</button>}
   {saveBlocked&&<p role="status" className="text-xs">A save was not confirmed. Reopen Concierge to check your saved places before trying again.</p>}
   <Link to="/profile?panel=location" className="block text-xs underline">Manage saved places in Profile (leaves this draft)</Link>
  </>}
 </div>;
}
