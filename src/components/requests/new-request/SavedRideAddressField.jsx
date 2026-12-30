import React,{useId,useMemo,useState} from "react";
import {matchSavedRideLocations} from "./savedRideLocations.mjs";

// Buttons are native, keyboard-accessible and never fill a field until selected.
export default function SavedRideAddressField({field,value,profile,onChange}){
 const inputId=useId(),hintId=useId(),[selected,setSelected]=useState(null);
 const choices=useMemo(()=>matchSavedRideLocations(profile,value),[profile,value]);
 const choosing=!!selected&&selected.address===value;
 const update=next=>{setSelected(null);onChange(next);};
 return <div className="min-w-0 space-y-2">
  <label htmlFor={inputId} className="block text-sm font-semibold">{field.question}</label>
  <input id={inputId} aria-label={field.label} aria-describedby={hintId} autoComplete="off" value={value} onChange={e=>update(e.target.value)} maxLength={560} type="text" placeholder={field.placeholder} className="block w-full min-w-0 rounded-lg border border-current/25 p-2 text-base bg-transparent"/>
  <p id={hintId} className="text-xs opacity-80">Choose an address already saved to your account, or type the full street address, city, state and ZIP manually. No online place search.</p>
  {!choosing&&choices.length>0&&<ul aria-label="Matching saved locations" className="space-y-2">
   {choices.map(row=><li key={row.id}><button type="button" onClick={()=>{setSelected(row);onChange(row.address);}} className="block w-full min-w-0 rounded-lg border border-current/25 p-2 text-left break-words">
    <span className="block text-sm font-semibold">{row.label}</span><span className="block text-xs opacity-80">{row.address}</span>
   </button></li>)}
  </ul>}
  {choosing?<p role="status" className="text-xs">Selected saved address: {selected.label}. Review before continuing.</p>:value.trim()&&!choices.length?<p role="status" className="text-xs">No matching saved address. Enter the full address manually; new places are not looked up.</p>:null}
 </div>;
}
