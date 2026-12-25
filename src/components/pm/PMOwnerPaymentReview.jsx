import React,{useEffect,useState} from "react";
import api from "../../api/client";

const dollars=v=>Number(v||0).toLocaleString("en-US",{style:"currency",currency:"USD"});
export default function PMOwnerPaymentReview({tenantId,workspaceId,ledgerRevision,onRecordPayment}){
 const [review,setReview]=useState(null),[error,setError]=useState("");
 const [postedMonths,setPostedMonths]=useState({}),[housingUnpaid,setHousingUnpaid]=useState(null);
 const [resultKey,setResultKey]=useState("");const requestKey=String(workspaceId)+":"+String(tenantId);
 useEffect(()=>{
  let alive=true;
  if(!tenantId||!workspaceId){setReview(null);return()=>{alive=false;};}
  api.get(`/pm-hub/billing/tenants/${tenantId}/owner-payment-review/`,
    {headers:{"X-PM-Workspace-ID":String(workspaceId)}})
   .then(r=>{if(alive){setReview(r.data?.report||null);setPostedMonths(r.data?.posted_by_month||{});setHousingUnpaid(r.data?.posted_housing_unpaid??null);setResultKey(requestKey);setError("");}})
   .catch(e=>{if(alive){setReview(null);setError(e?.response?.data?.detail||"Owner payment review unavailable.");}});
  return()=>{alive=false;};
 },[tenantId,workspaceId,ledgerRevision]);
 if(error)return null;
 if(!review||resultKey!==requestKey)return null;
 const pending=Number(review.pending_tenant_receipts_without_dated_transactions||0);
 const fees=Number(review.existing_late_fees||0);
 const reportRows=new Map((review.months||[]).map(r=>[r.month,r]));
 const allMonths=[...new Set([...reportRows.keys(),...Object.keys(postedMonths)])].sort();
 const temporaryTotal=(review.months||[]).reduce((sum,row)=>sum+Number(row.temporary_reconciliation_credit||0),0);
 return <section className="rounded-xl border border-amber-400/30 bg-[#07111f] p-3 sm:p-4" aria-label="Owner reported payment reconciliation">
  <div className="flex flex-wrap items-start justify-between gap-2">
   <div><div className="text-[10px] font-black uppercase tracking-wider text-amber-200">Reconciliation · Owner's updated spreadsheet</div>
    <h2 className="mt-1 text-sm font-black text-white">Payments reported vs ledger posted</h2>
    <p className="mt-1 text-[11px] text-slate-400">The monthly spreadsheet is preserved. Undated payments do not become ledger receipts until they are matched to the actual transaction dates.</p></div>
   <span className="rounded-lg border border-amber-400/25 px-2 py-1 text-[10px] text-amber-200">{pending>0?"Receipt matching needed":"Matched"}</span>
  </div>
  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
   {[
    ["Tenant owed · posted",review.posted_tenant_balance],
    ["Receipts requiring actual dates",pending],
    ["Temporary non-cash credits",temporaryTotal],
    ["Tenant owed · if verified",review.provisional_tenant_balance_if_verified],
    ["Rent only · if verified",Number(review.provisional_tenant_balance_if_verified||0)-fees],
    ["Posted housing unpaid",housingUnpaid],
    ["Historical housing claim · verify separately",review.housing_separate]
   ].map(([title,val],i)=><div key={title} className="rounded-lg border border-slate-700 bg-black/25 p-2.5">
    <div className="text-[10px] text-slate-400">{title}</div>
    <div className={`mt-1 text-base font-black ${i===2?"text-cyan-200":i===1?"text-amber-200":"text-white"}`}>{val===null?"Unavailable":dollars(val)}</div>
   </div>)}
  </div>
  <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[480px] text-left text-[11px]">
   <thead><tr className="border-b border-slate-700 text-slate-400"><th className="p-2">Month</th><th className="p-2">Reported tenant</th><th className="p-2">Posted in SyncWorks</th><th className="p-2">Temporary credit</th><th className="p-2">Dates to match</th></tr></thead>
   <tbody>{allMonths.map(month=>{const row=reportRows.get(month);return <tr key={month} className="border-b border-slate-800">
    <td className="p-2 font-bold">{month}</td>
    <td className="p-2">{row?dollars(row.reported_tenant_paid):"Not reported"}</td>
    <td className="p-2">{dollars(postedMonths[month]?.tenant??row?.tenant_paid_already_posted??0)}</td>
    <td className="p-2">{row?dollars(row.temporary_reconciliation_credit??0):"—"}</td>
    <td className="p-2 font-bold">{row?dollars(row.tenant_payment_not_yet_posted):"—"}</td>
   </tr>})}</tbody>
  </table></div>
  <div className="mt-3 rounded-lg border border-amber-400/20 bg-amber-500/5 p-2.5 text-[11px] text-amber-100">
   <strong>Late fees:</strong> {dollars(review.existing_late_fees)} already posted. Up to {dollars(review.potential_additional_late_fees_unposted)} more was previously identified for review, <strong>not assessed</strong>. Unmatched receipts need exact dates before assessing additional fees. Existing fee dates require verification against the signed lease.
  </div>
  {temporaryTotal>0?<p role="alert" className="mt-2 text-[11px] text-amber-200">Temporary reconciliation credits are non-cash accounting entries already included in the posted balance. Reverse before entering actual dated receipts.</p>:null}
  {pending>0&&temporaryTotal===0?<button type="button" onClick={onRecordPayment} className="mt-3 min-h-10 w-full rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 text-xs font-black text-cyan-100">Record confirmed individual receipt dates →</button>:null}
  <p className="mt-2 text-[10px] leading-4 text-slate-500">This review does not apply any deposit or create receipts. Enter only individual actual receipt dates and amounts. Historical housing claims are not the current posted housing balance.</p>
 </section>;
}
