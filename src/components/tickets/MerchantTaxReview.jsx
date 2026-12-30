import React,{useRef,useState} from "react";
import {merchantReviewPayload,TAX_TREATMENTS} from "./invoiceReviewState.mjs";

export default function MerchantTaxReview({invoice,busy,onReview}){
 const [treatment,setTreatment]=useState(""),[tax,setTax]=useState(""),[reference,setReference]=useState(""),[confirmed,setConfirmed]=useState(false),[failed,setFailed]=useState(false);
 const lock=useRef(false);
 const payload=merchantReviewPayload(invoice,treatment,tax,reference,confirmed);
 async function submit(e){
  e.preventDefault();if(!payload||busy||lock.current||failed)return;
  lock.current=true;try{if(await onReview(payload)!==true)setFailed(true);}catch{setFailed(true);}finally{lock.current=false;}
 }
 return <form onSubmit={submit} className="mt-4 rounded-xl border border-amber-400/30 bg-slate-950 p-4" aria-label="Merchant tax review">
  <h3 className="font-semibold">Merchant tax review required</h3>
  <p className="mt-2 text-xs text-slate-400">Your authorized business operator must verify location, service category, registration, exemptions, effective date, and tax treatment. SyncWorks does not determine the tax rate. Tax is separate from the platform fee. Review only saves the merchant-confirmed tax treatment; it does not issue an invoice or collect payment.</p>
  <label className="mt-3 block text-xs">Verified treatment<select required value={treatment} onChange={e=>{setTreatment(e.target.value);setConfirmed(false);}} disabled={busy||failed} className="mt-1 w-full rounded-lg border border-white/20 bg-slate-950 p-2"><option value="">Choose verified treatment</option>{TAX_TREATMENTS.map(value=><option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}</select></label>
  <label className="mt-3 block text-xs">Merchant-confirmed tax amount (USD)<input required value={tax} onChange={e=>{setTax(e.target.value);setConfirmed(false);}} disabled={busy||failed} inputMode="decimal" placeholder="Enter verified tax amount, including 0.00 if applicable" className="mt-1 w-full rounded-lg border border-white/20 bg-slate-950 p-2"/></label>
  <label className="mt-3 block text-xs">Internal review reference (no customer personal details)<input required maxLength={255} value={reference} disabled={busy||failed} onChange={e=>{setReference(e.target.value);setConfirmed(false);}} className="mt-1 w-full rounded-lg border border-white/20 bg-slate-950 p-2"/></label>
  <label className="mt-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={confirmed} disabled={busy||failed} onChange={e=>setConfirmed(e.target.checked)}/> I explicitly confirm the reviewed tax treatment and amount for this invoice.</label>
  <button type="submit" disabled={!payload||busy||failed} className="mt-3 min-h-11 rounded-xl border border-amber-300/30 px-3 text-sm font-semibold disabled:opacity-40">{busy?"Reviewing…":"Confirm merchant tax review"}</button>
  {failed&&<p role="alert" className="mt-2 text-xs">Review not confirmed. Close and refresh the invoice before trying again.</p>}
 </form>;
}
