import React, { useState } from "react";

// Local planning only. No persistence, GPS, marketplace handoff, provider
// verification, contact, dispatch, payment, or service-request submission.
export default function RidePlanningDraft({savedProviders=[]}) {
  const [choice,setChoice]=useState("");
  const [company,setCompany]=useState("");
  const [pickup,setPickup]=useState("");
  const [destination,setDestination]=useState("");
  const [when,setWhen]=useState("");
  const [review,setReview]=useState(false);
  const ready=!!choice && !!pickup.trim() && !!destination.trim() && !!when.trim() && (choice!=="existing" || !!company.trim());
  const choose=value=>{setChoice(value);setCompany("");setReview(false);};
  return <section aria-label="Rideshare planning draft" className="rounded-xl border border-current/25 p-3 space-y-3">
    <p className="text-sm font-semibold">It sounds like you're looking for a rideshare. Do you already have a company you'd like to use, or do you need to find one?</p>
    <p className="text-xs opacity-80">Plan your ride here. Passenger ride booking is not available in Concierge yet. No company, pickup, driver or price is verified.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" aria-pressed={choice==="existing"} onClick={()=>choose("existing")} className="rounded-lg border border-current/30 p-2 text-sm">Use a company I know</button>
      <button type="button" aria-pressed={choice==="find"} onClick={()=>choose("find")} className="rounded-lg border border-current/30 p-2 text-sm">Help me find a company</button>
    </div>
    {choice && !review && <>
      {choice==="existing" ? <>
        {savedProviders.length>0 && <label className="block text-xs">Choose a saved Rolodex company (not verified for rides)
          <select aria-label="Saved Rolodex company" value="" onChange={e=>{if(e.target.value)setCompany(e.target.value);}} className="block w-full rounded-lg bg-[Canvas] border border-current/25 p-2 text-base"><option value="">Choose saved company</option>{savedProviders.filter(row=>row.name).map(row=><option key={row.id} value={row.name}>{row.name}</option>)}</select>
        </label>}
        <label className="block text-xs">Company name<input aria-label="Company name" value={company} onChange={e=>setCompany(e.target.value)} maxLength={120} className="block w-full rounded-lg border border-current/25 p-2 text-base bg-transparent"/></label>
      </> : <p className="text-xs">No verified ride company is available through Concierge yet. You can prepare the trip details and check a trusted ride service directly.</p>}
      <label className="block text-xs">Pickup<input aria-label="Pickup" value={pickup} onChange={e=>setPickup(e.target.value)} maxLength={200} placeholder="Enter pickup address or place" className="block w-full rounded-lg border border-current/25 p-2 text-base bg-transparent"/></label>
      <label className="block text-xs">Destination<input aria-label="Destination" value={destination} onChange={e=>setDestination(e.target.value)} maxLength={200} placeholder="Enter destination address or place" className="block w-full rounded-lg border border-current/25 p-2 text-base bg-transparent"/></label>
      <label className="block text-xs">Date and time<input aria-label="Ride date and time" value={when} onChange={e=>setWhen(e.target.value)} maxLength={100} placeholder="e.g. Today at 8 AM" className="block w-full rounded-lg border border-current/25 p-2 text-base bg-transparent"/></label>
      <button type="button" disabled={!ready} onClick={()=>setReview(true)} className="rounded-lg border border-current/30 p-2 text-sm disabled:opacity-50">Review ride plan</button>
    </>}
    {review && <div className="rounded-lg border border-current/20 p-3 space-y-2" aria-live="polite">
      <h3 className="font-bold text-sm">Your ride plan · not booked</h3>
      <p className="text-sm break-words">Company: {choice==="existing"?company:"Not selected"}</p>
      <p className="text-sm break-words">Pickup: {pickup}</p><p className="text-sm break-words">Destination: {destination}</p><p className="text-sm break-words">When: {when}</p>
      <p className="text-xs">Contact a trusted ride company directly to confirm availability and pricing. This is an unsaved local planning draft. Nothing was sent or charged.</p>
      <button type="button" onClick={()=>setReview(false)} className="underline text-sm">Edit ride plan</button>
    </div>}
  </section>;
}
