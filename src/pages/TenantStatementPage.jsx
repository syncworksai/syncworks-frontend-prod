import React,{useEffect,useRef,useState} from "react";
import {useNavigate,useParams,useSearchParams} from "react-router-dom";
import api,{getToken} from "../api/client";
import {useAuth} from "../auth/AuthContext";
import ModeBar from "../components/ModeBar";
import {useAnchoredPhoneDrawer} from "../components/shell/useAnchoredPhoneDrawer";
import {statementCsv,statementPath,statementId,statementMatches} from "./tenantStatementMath.mjs";
import "./TenantStatement.css";

const money=v=>v==null?"Not verified":Number(v).toLocaleString("en-US",{style:"currency",currency:"USD"});
const monthLabel=value=>value||"";
function Totals({data}){const t=data.totals;return <div className="sw-statement-totals">
  {[
    ["Tenant balance",t.tenant_balance],["Housing balance",t.housing_balance],["Tenant rent balance",t.tenant_rent_balance],
    ["Late fees net",t.late_fees_net],["Tenant receipts",t.tenant_receipts],["Housing receipts",t.housing_receipts],
    ["Fees charged",t.late_fees_charged],["Fees waived",t.late_fees_waived],["Escrow (separate)",t.escrow_balance]
  ].map(([label,value])=><div key={label}><small>{label}</small><strong>{money(value)}</strong></div>)}
 </div>}
function MonthSummary({data,month}){const summary=data.months.find(x=>x.month===month),reference=data.reference_months.find(x=>x.month===month);
 return <>{reference?<div className="sw-statement-reference"><strong>{reference.label}</strong><p>Reference only; not a posted charge or receipt. {reference.rent!==undefined?`Contract rent ${money(reference.rent)} · Tenant share ${money(reference.tenant)} · Housing share ${money(reference.mha)}`:""}</p></div>:null}
 {summary?<div className="sw-statement-month-summary"><span>Tenant net rent {money(summary.tenant_rent_net)}</span><span>Housing net rent {money(summary.housing_rent_net)}</span><span>Tenant receipts {money(summary.tenant_receipts)}</span><span>Housing receipts {money(summary.housing_receipts)}</span><span>Fees net {money(summary.late_fee_net)}</span></div>:null}</>
}
function Entries({rows}){return <div className="sw-statement-entries">{rows.map(row=><article key={row.id}><div><strong>{row.label} · {row.category.replaceAll("_"," ")}</strong><small>{row.date} · {row.payer} · Entry #{row.id}{row.payment_method?` · ${row.payment_method.replaceAll("_"," ")}`:""}</small>{row.applies_to_month!==row.month?<small>Applied to {row.applies_to_month}; recorded {row.date}</small>:null}{row.posted_effect!==row.statement_effect?<small>Audit entry retained; no duplicate statement effect.</small>:null}</div><div><strong>{money(row.amount)}</strong><small>Tenant running {money(row.tenant_running)}</small><small>Housing running {money(row.housing_running)}</small></div></article>)}</div>}
function Printable({data,months}){return <section className="sw-statement-print"><h1>Tenant account statement</h1><p>{data.management.name} · {data.tenant.name} · {data.tenant.property_name} {data.tenant.unit_label}</p><p>Statement as of {data.statement_date}. Posted records, not a new charge. Housing and escrow separate.</p><Totals data={data}/>{months.map(month=><section key={month}><h2>{monthLabel(month)}</h2><MonthSummary data={data} month={month}/><Entries rows={data.rows.filter(row=>row.month===month)}/></section>)}</section>}

export default function TenantStatementPage({owner=false}) {
 const auth=useAuth(),{tenantId}=useParams(),[params]=useSearchParams();
 const [changed,setChanged]=useState(false);
 useEffect(()=>{const invalidate=e=>{if(e.key==="sw_token"||e.key===null)setChanged(true)};window.addEventListener("storage",invalidate);return()=>window.removeEventListener("storage",invalidate)},[]);
 const accountId=!changed&&auth.isAuthed?statementId(auth.user?.id):null;
 const workspaceId=owner?statementId(params.get("workspace")):null;
 if(!accountId||!statementId(tenantId)||(owner&&!workspaceId))return <main className="p-6" role="status">Reconnect or select an authorized tenant account to open the statement.</main>;
 return <StatementSession key={JSON.stringify([accountId,owner,tenantId,workspaceId])} owner={owner} tenantId={statementId(tenantId)} workspaceId={workspaceId}/>;
}
function StatementSession({owner,tenantId,workspaceId}){
 const nav=useNavigate(),layoutRef=useRef(null);
 const [phone,setPhone]=useState(()=>window.matchMedia("(max-width:767px)").matches);
 useEffect(()=>{const media=window.matchMedia("(max-width:767px)");const update=()=>setPhone(media.matches);media.addEventListener("change",update);return()=>media.removeEventListener("change",update)},[]);
 useAnchoredPhoneDrawer(layoutRef,phone);
 const [data,setData]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[reload,setReload]=useState(0),[month,setMonth]=useState(""),[notice,setNotice]=useState("");
 useEffect(()=>{let active=true;const token=getToken();setLoading(true);setData(null);setError("");setNotice("");
  const path=owner?`/pm-hub/billing/tenants/${tenantId}/statement/`:`/pm-hub/billing/my-account/${tenantId}/statement/`;
  api.get(path,{headers:owner?{"X-PM-Workspace-ID":workspaceId}:{}}).then(({data:result})=>{
    if(!active||!token||getToken()!==token)return;
    if(!statementMatches(result,tenantId)){setError("Statement response could not be verified.");return;}
    setData(result);
  }).catch(()=>{if(active&&getToken()===token)setError("Statement is unavailable for this account.")}).finally(()=>{if(active&&getToken()===token)setLoading(false)});
  return()=>{active=false};
 },[owner,tenantId,workspaceId,reload]);
 const months=data?[...new Set([...data.months.map(x=>x.month),...data.reference_months.map(x=>x.month),...data.rows.map(x=>x.month)])].sort():[];
 const selected=months.includes(month)?month:months.at(-1)||"";
 const download=()=>{if(!data)return;const blob=new Blob([statementCsv(data)],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="SyncWorks-tenant-statement.csv";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);};
 const copyLink=async()=>{if(!owner||!data)return;try{await navigator.clipboard.writeText(window.location.origin+statementPath(tenantId));setNotice("Secure sign-in link copied. Only the connected tenant account can view it.")}catch{setNotice("Copy unavailable. Use this signed-in link: "+window.location.origin+statementPath(tenantId))}};
 return <div data-tenant-statement className="sw-tenant-statement">
  <ModeBar title="Tenant statement" subtitle="Rent, receipts, fees and adjustments"/>
  <main ref={layoutRef} className="sw-statement-screen">
   <header><button type="button" onClick={()=>nav(owner?`/pm/payments?tenant=${tenantId}`:"/tenant")}>Back</button><h1>Tenant statement</h1><button type="button" onClick={()=>setReload(i=>i+1)} disabled={loading}>Refresh</button></header>
   {loading?<p role="status">Loading verified statement…</p>:error?<p role="alert">{error}</p>:data?<><section className="sw-statement-card"><strong>{data.tenant.name}</strong><small>{data.tenant.property_name} {data.tenant.unit_label} · {data.management.name}</small><small>As of {data.statement_date}</small><Totals data={data}/></section>
   <section className="sw-statement-card"><label>Month<select value={selected} onChange={e=>setMonth(e.target.value)}>{months.map(value=><option key={value}>{monthLabel(value)}</option>)}</select></label><MonthSummary data={data} month={selected}/><Entries rows={data.rows.filter(row=>row.month===selected)}/>{!data.rows.some(row=>row.month===selected)?<p>No dated ledger entries this month.</p>:null}</section>
   <p className="sw-statement-note">Running balances preserve dated entries; adjustments may apply to an earlier month. Housing and deposits are separate from tenant rent. A reference-only month does not change the balance.</p>
   <footer><button type="button" onClick={()=>window.print()}>Print / save PDF</button><button type="button" onClick={download}>Download CSV</button>{owner?<button type="button" onClick={copyLink}>Copy tenant sign-in link</button>:null}</footer>{notice?<p role="status">{notice}</p>:null}
   </>:null}
  </main>{data?<Printable data={data} months={months}/>:null}
 </div>;
}
