import React,{useEffect,useRef,useState} from "react";
import ConnectionInfo from "../ConnectionInfo";
import {getToken} from "../../api/client";
import {inspectReceiptStatement,compareReceipt} from "./financialReceiptPreview.mjs";

const box="rounded-xl border border-white/15 bg-white/5 p-3 space-y-2";
const button="min-h-11 w-full rounded-xl border border-white/20 px-3 py-2 text-xs font-bold text-white";
const field="min-h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3 text-sm";
const money=cents=>cents===null?"Review":(cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
export default function FinancialConnectionsPanel({accountId,canManagePM,onNavigate}){
 const [provider,setProvider]=useState("VENMO"),[rows,setRows]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[step,setStep]=useState("sources");
 const [receipt,setReceipt]=useState({date:"",amount:"",reference:""}),[invalidated,setInvalidated]=useState(false),[checked,setChecked]=useState(false);
 const live=useRef(false),version=useRef(0);
 const clear=()=>{version.current++;setRows(null);setReceipt({date:"",amount:"",reference:""});setChecked(false);setBusy(false);setError("")};
 useEffect(()=>{live.current=true;
  const invalidate=e=>{if(e.key==="sw_token"||e.key===null){clear();setInvalidated(true)}};
  window.addEventListener("storage",invalidate);return()=>{live.current=false;version.current++;window.removeEventListener("storage",invalidate)};
 },[]);
 const choose=(value)=>{clear();setProvider(value);setStep("statement")};
 async function preview(file){
  clear();if(!file)return;const request=version.current,token=getToken();
  if(!/\.csv$/i.test(file.name)||file.size>2000000){setError("Choose an official CSV statement under 2 MB.");return}
  setBusy(true);
  try{
   const text=await file.text();if(!live.current||request!==version.current||getToken()!==token)return;
   setRows(inspectReceiptStatement(text,provider));
  }catch(e){if(live.current&&request===version.current&&getToken()===token)setError(e?.message||"Statement could not be reviewed.")}
  finally{if(live.current&&request===version.current)setBusy(false)}
 }
 if(!accountId||invalidated)return <p role="status">Account identity changed or is not verified. Reopen Settings before reviewing a statement.</p>;
 const match=rows?compareReceipt(rows,receipt):{state:"INCOMPLETE"};
 const duplicateCount=rows?.filter(r=>r.duplicate).length??0;
 const reviewCount=rows?.filter(r=>!r.valid).length??0;
 return <div className="space-y-3">
   <section className="sw-connection-stack"><div className="sw-connection-card"><strong>Read-only financial connections</strong><ConnectionInfo title="Read-only financial connections"><p>Review financial activity without giving SyncWorks permission to move money. Never enter banking passwords, a PIN, or a card number in this panel.</p></ConnectionInfo></div><p>No payments or money movement. Never enter banking passwords, PINs or card numbers.</p></section>
   {step==="sources"?<div className="sw-connection-stack">
    <section className="sw-connection-card"><div><strong>Venmo / Cash App</strong><small>CSV only · direct sync unverified</small></div><ConnectionInfo title="Venmo / Cash App"><p>Direct read-only sync is not verified. Review CSV files from official account statements locally, without sending or importing the file.</p></ConnectionInfo></section><div className="grid grid-cols-2 gap-2"><button type="button" className={button} onClick={()=>choose("VENMO")}>Venmo statement</button><button type="button" className={button} onClick={()=>choose("CASH_APP")}>Cash App statement</button></div>
    <section className="sw-connection-card"><button type="button" className="sw-connection-row-action" onClick={()=>onNavigate("/customer/finance?panel=connections")}><strong>Bank & credit accounts</strong><small>Read-only · Plaid deferred</small></button><ConnectionInfo title="Bank & credit accounts"><p>Open the existing read-only Finance connections to check verified provider and status. Plaid setup is deferred; no institution link starts here.</p></ConnectionInfo></section>
    <section className="sw-connection-card"><button type="button" className="sw-connection-row-action" onClick={()=>onNavigate("/settings?tab=CONNECTIONS&registry=1&return=%2Fcustomer%2Fsettings")}><strong>Email receipts</strong><small>Manual review · no automatic matching</small></button><ConnectionInfo title="Email receipts"><p>Review provider receipts by date, signed amount and transaction ID. Automatic receipt discovery and ledger matching are not enabled.</p></ConnectionInfo></section>
    {canManagePM?<section className="sw-connection-card"><button type="button" className="sw-connection-row-action" onClick={()=>onNavigate("/pm/payment-setup")}><strong>Rental payment setup</strong><small>Separate PM payment controls</small></button><ConnectionInfo title="Rental payment setup"><p>Property management payment controls remain separate from read-only imports.</p></ConnectionInfo></section>:null}
   </div>:<>
    <button type="button" className={button} onClick={()=>{clear();setStep("sources")}}>← All financial connections</button>
    <section className={box}><h3 className="text-sm font-black">1. Get your {provider==="VENMO"?"Venmo":"Cash App"} statement</h3><p className="text-xs text-slate-300">Sign in directly to your official provider account, open account statements or transaction history, and download the statement in CSV format if available. Do not upload passwords or screenshots of account credentials.</p></section>
    <section className={box}><h3 className="text-sm font-black">2. Preview your CSV on this device</h3><p className="text-xs text-slate-300">The selected file is read locally for this preview only. It is not uploaded, imported into your ledger, or retained when you leave this panel.</p>
    <input aria-label="Choose official statement CSV" type="file" accept=".csv,text/csv" disabled={busy} className="max-w-full text-xs" onChange={e=>{const file=e.target.files?.[0];e.target.value="";preview(file)}}/>
    {busy?<p role="status">Checking local statement…</p>:null}{error?<p role="alert" className="text-amber-200 text-xs">{error}</p>:null}
    {rows?<div className="space-y-2"><p role="status" className="text-xs">{rows.length} rows · {duplicateCount} duplicate-ID rows · {reviewCount} incomplete rows. Existing ledger duplicates have not been checked.</p>{rows.slice(0,50).map(r=><div key={r.line} className="grid grid-cols-[1fr_auto] gap-1 rounded-lg border border-white/10 p-2 text-xs"><span>{r.date||"Date unverified"} · {r.reference||"Missing reference"}</span><strong>{money(r.amountCents)}</strong><span className="text-slate-300">{r.duplicate?"Duplicate ID — hold":!r.valid?"Needs review":r.status||"Status not supplied"}</span></div>)}{rows.length>50?<p className="text-xs">Showing first 50 rows; duplicate counts include all previewed rows.</p>:null}<button type="button" className={button} onClick={clear}>Clear preview</button></div>:null}</section>
    {rows?<section className={box}><h3 className="text-sm font-black">3. Compare a receipt</h3><p className="text-xs text-slate-300">Enter the actual received/sent date, signed amount and provider ID from a receipt email or statement. A match is only a proposed candidate, not proof of settlement or tenant responsibility.</p>
     <label className="block text-xs">Receipt date<input type="date" className={field} value={receipt.date} onChange={e=>{setChecked(false);setReceipt(x=>({...x,date:e.target.value}))}}/></label>
     <label className="block text-xs">Signed amount<input inputMode="decimal" className={field} value={receipt.amount} onChange={e=>{setChecked(false);setReceipt(x=>({...x,amount:e.target.value}))}}/></label>
     <label className="block text-xs">Provider transaction ID<input className={field} maxLength={180} value={receipt.reference} onChange={e=>{setChecked(false);setReceipt(x=>({...x,reference:e.target.value}))}}/></label>
     <p role="status" className="text-xs">{({INCOMPLETE:"Enter all three receipt details.",AMBIGUOUS:"Duplicate or ambiguous provider ID — hold for review.",NOT_FOUND:"No matching provider ID in this statement.",DIFFERENT:"ID found but date or amount differs — do not post.",STATUS_REVIEW:"The statement status is not settled or is unknown — hold for review.",CANDIDATE:"One exact ID/date/amount candidate in this statement. Verify provider status and check existing ledger."})[match.state]}</p>
     {match.state==="CANDIDATE"?<label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>I reviewed the candidate and understand no ledger record has been posted.</label>:null}
    </section>:null}
    <section className={box}><h3 className="text-sm font-black">4. Reconcile only after review</h3><p className="text-xs text-slate-300">This preview cannot post payments. Compare against existing records first, then separately use an authorized ledger entry if the receipt is verified and not already recorded. No automatic import, payment or connection activation.</p>
     {canManagePM&&checked&&match.state==="CANDIDATE"?<button type="button" className={button} onClick={()=>onNavigate("/pm/payments")}>Open PM ledger for separate review</button>:null}</section>
   </>}
 </div>
}
