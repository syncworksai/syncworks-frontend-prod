import React,{useEffect,useRef,useState} from "react";
import api from "../../api/client";

const field="min-h-11 w-full rounded-xl border border-white/20 bg-black/40 px-3 py-2 text-sm text-white";
const label="block space-y-1 text-xs font-semibold text-slate-200";
export default function PMApprovedCharge({tenant,workspace,month,onSaved}){
 const [model,setModel]=useState({entry_date:"",category:"UTILITY",amount:"",evidence_reference:"",basis:"",confirmed:false,work_order_id:""});
 const [orders,setOrders]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const live=useRef(true),posting=useRef(false);
 const path="/pm-hub/billing/tenants/"+tenant.id+"/approved-charge/";
 const headers={"X-PM-Workspace-ID":String(workspace.id)};
 useEffect(()=>{
   live.current=true;let valid=true;
   api.get(path,{headers,params:{month}}).then(r=>{if(valid)setOrders(Array.isArray(r.data?.work_orders)?r.data.work_orders:[])})
    .catch(()=>{if(valid)setOrders(false)});
   return()=>{live.current=false;valid=false};
 },[path,workspace.id,month]);
 const change=(key,value)=>{setError("");setModel(old=>({...old,[key]:value,confirmed:key==="confirmed"?value:false,...(key==="category"?{work_order_id:""}:{})}))};
 const valid=model.entry_date.startsWith(month+"-")&&/^\d+(\.\d{1,2})?$/.test(model.amount)&&Number(model.amount)>0&&model.evidence_reference.trim().length>=3&&model.basis.trim().length>=10&&model.confirmed;
 async function save(){
   if(!valid||posting.current||!live.current)return;
   posting.current=true;setBusy(true);setError("");
   try{
     const response=await api.post(path,{...model,month,work_order_id:model.category==="REPAIR"&&model.work_order_id?Number(model.work_order_id):null},{headers});
     if(live.current)onSaved(Boolean(response.data?.duplicate));
   }catch(err){
     if(live.current)setError(typeof err?.response?.data?.detail==="string"?err.response.data.detail:"Charge not confirmed. Check the ledger before retrying using the same evidence reference.");
   }finally{posting.current=false;if(live.current)setBusy(false)}
 }
 return <div className="space-y-3 pb-3">
   <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-xs leading-5"><strong className="text-white">{tenant.full_name} · {month}</strong><p>Only add a documented charge that the tenant is responsible for under the applicable lease and rules. Maintenance alone does not create a tenant charge. This is not a payment or money transfer.</p></div>
   {error?<p role="alert" className="rounded-xl border border-rose-400/35 bg-rose-950/30 p-3 text-xs">{error}</p>:null}
   <label className={label}>Charge type<select className={field} value={model.category} onChange={e=>change("category",e.target.value)} disabled={busy}><option value="UTILITY">Utility</option><option value="REPAIR">Approved repair / maintenance</option><option value="OTHER">Other approved charge</option></select></label>
   <div className="grid grid-cols-2 gap-2"><label className={label}>Charge date<input className={field} type="date" min={month+"-01"} value={model.entry_date} onChange={e=>change("entry_date",e.target.value)} disabled={busy}/></label><label className={label}>Amount ($)<input className={field} inputMode="decimal" value={model.amount} onChange={e=>change("amount",e.target.value)} disabled={busy}/></label></div>
   {model.category==="REPAIR"?<label className={label}>Related work order (optional)
     <select className={field} disabled={busy||!Array.isArray(orders)} value={model.work_order_id} onChange={e=>change("work_order_id",e.target.value)}><option value="">No link selected</option>{Array.isArray(orders)?orders.map(o=><option key={o.id} value={o.id}>#{o.id} {o.title} · {o.status}</option>):null}</select>
     <span className="font-normal text-slate-300">{orders===false?"Work orders could not be verified. No link available.":orders===null?"Checking work orders…":orders.length===0?"No verified work order in this month.":"Only work orders verified for this resident, property and month."}</span></label>:null}
   <label className={label}>Evidence reference (unique invoice or document ID)<input className={field} maxLength={120} value={model.evidence_reference} onChange={e=>change("evidence_reference",e.target.value)} disabled={busy}/></label>
   <label className={label}>Tenant responsibility / supporting evidence<textarea className={field} rows={3} maxLength={1000} value={model.basis} onChange={e=>change("basis",e.target.value)} disabled={busy}/></label>
   <label className="flex items-start gap-2 rounded-xl border border-white/15 p-3 text-xs"><input type="checkbox" checked={model.confirmed} disabled={busy} onChange={e=>change("confirmed",e.target.checked)}/><span>I reviewed supporting evidence, confirmed tenant responsibility and checked that I have not already charged this item.</span></label>
   <button className="min-h-11 w-full rounded-xl bg-[#e8d8b4] px-3 text-sm font-black text-black disabled:opacity-40" type="button" onClick={save} disabled={!valid||busy}>{busy?"Saving…":"Post approved charge"}</button>
 </div>
}

export function PMMonthWorkOrders({tenant,workspace,month}){
 const [orders,setOrders]=useState(null);
 useEffect(()=>{let current=true;setOrders(null);
   api.get("/pm-hub/billing/tenants/"+tenant.id+"/approved-charge/",{headers:{"X-PM-Workspace-ID":String(workspace.id)},params:{month}})
     .then(r=>{if(current)setOrders(Array.isArray(r.data?.work_orders)?r.data.work_orders:[])})
     .catch(()=>{if(current)setOrders(false)});
   return()=>{current=false};
 },[tenant.id,workspace.id,month]);
 return <section className="rounded-lg border border-white/15 p-2 text-xs"><h4 className="font-bold">Related maintenance</h4><p className="text-[10px] text-slate-300">Work orders are not automatically charged to residents.</p>
 {orders===null?<p>Checking…</p>:orders===false?<p>Work orders unavailable.</p>:!orders.length?<p>No verified related work orders.</p>:orders.map(o=><p key={o.id} className="mt-1">#{o.id} {o.title} · {o.status}</p>)}</section>;
}
