import React,{useEffect,useState} from "react";
import api from "../../api/client";

const roles=[["Sydney","Oversight"],["Sophia","Research"],["Yasmine","Research"],["Kylee","Verification"],["Olivia","Recruitment"],["Naomi","Marketing"],["Rebecca","Onboarding"]];
const empty={name:"",category:"",city:"Montgomery",state:"AL",website:"",phone:"",source_url:"",source_basis:"OWNER_SITE"};
const btn="rounded-lg border border-current px-3 py-2 text-sm disabled:opacity-40";
const field="w-full min-w-0 rounded-lg border border-current bg-transparent p-2";
const errorText=e=>typeof e?.response?.data?.detail==="string"?e.response.data.detail:JSON.stringify(e?.response?.data||{})!=="{}"?JSON.stringify(e.response.data):e.message;
export default function MarketplaceAcquisition(){
 const [rows,setRows]=useState(null),[demand,setDemand]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[draft,setDraft]=useState(empty),[review,setReview]=useState(null),[checked,setChecked]=useState(false),[allowed,setAllowed]=useState(false),[page,setPage]=useState(1),[more,setMore]=useState(false),[showCreate,setShowCreate]=useState(false);
 async function load(p=1){
  setBusy(true);setError("");
  const [a,b]=await Promise.allSettled([api.get("/marketplace/candidates/",{params:{page:p}}),api.get("/marketplace/demand/summary/")]);
  setRows(a.status==="fulfilled"?(Array.isArray(a.value.data)?a.value.data:a.value.data.results||[]):null);
  setMore(a.status==="fulfilled"&&Boolean(a.value.data?.next));setPage(p);
  setDemand(b.status==="fulfilled"?b.value.data:null);
  if(a.status==="rejected"||b.status==="rejected")setError("Some marketplace endpoints are unavailable. Verify backend deployment; unavailable counts are not zero.");
  setBusy(false);
 }
 useEffect(()=>{load();},[]);
 async function create(e){e.preventDefault();setBusy(true);setError("");try{await api.post("/marketplace/candidates/",draft);setDraft(empty);setShowCreate(false);await load();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 async function decide(row,action){setBusy(true);setError("");try{await api.post("/marketplace/candidates/"+row.id+"/decision/",{action,source_checked:checked,publication_permitted:allowed});setReview(null);setChecked(false);setAllowed(false);await load(page);}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 return <section className="flex min-h-0 flex-col gap-3" aria-label="Marketplace acquisition">
 <header className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">Marketplace acquisition</h2><p className="text-xs opacity-75">Founder-controlled research and publication. No automatic outreach.</p></div><button className={btn} disabled={busy} onClick={()=>load(page)}>Refresh</button></header>
 <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{roles.map(([name,role])=><div key={name} className="rounded-xl border border-current/20 p-2"><strong>{name}</strong><p className="text-xs">{role}</p><p className="text-xs opacity-70">Assignment integration pending</p></div>)}</div>
 {error&&<p role="alert" className="text-sm">{error}</p>}
 <div className="rounded-xl border border-current/20 p-3"><h3 className="font-bold">Seven-day search interest</h3><p className="text-xs opacity-75">Distinct accounts, not leads. Groups below five are suppressed.</p>{demand===null?<p>Unavailable</p>:!demand.results?.length?<p>No reportable groups</p>:demand.results.map((d)=><div key={d.category_key+d.city+d.state} className="flex justify-between gap-2 py-1 text-sm"><span>{d.category_key} · {d.city}, {d.state}</span><strong>{d.unique_customers}</strong></div>)}</div>
 <div className="flex items-center justify-between"><h3 className="font-bold">Directory approval queue</h3><button className={btn} disabled={busy||rows===null} onClick={()=>setShowCreate(v=>!v)}>{showCreate?"Cancel":"Add candidate"}</button></div>
 {showCreate&&<form onSubmit={create} className="grid gap-2 rounded-xl border border-current/20 p-3 sm:grid-cols-2">{Object.keys(empty).filter(k=>k!=="source_basis").map(k=><label key={k} className="text-xs">{k.replaceAll("_"," ")}<input className={field} required={!["website","phone"].includes(k)} value={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.value})}/></label>)}<label className="text-xs">Source basis<select className={field} value={draft.source_basis} onChange={e=>setDraft({...draft,source_basis:e.target.value})}><option value="OWNER_SITE">Business website</option><option value="OWNER_SUBMISSION">Owner submission</option><option value="LICENSED">Licensed source</option></select></label><button className={btn} disabled={busy}>Save research draft</button></form>}
 {rows===null?<p>Queue unavailable</p>:rows.length===0?<p>No candidates on this page.</p>:rows.map(row=><article key={row.id} className="rounded-xl border border-current/20 p-3 break-words"><strong>{row.name}</strong><p className="text-xs">{row.category} · {row.city}, {row.state} · {row.status}</p><p className="text-xs">{row.phone} {row.website}</p><p className="text-xs">Source: {row.source_url} ({row.source_basis})</p><div className="mt-2 flex flex-wrap gap-2">{row.status==="DRAFT"&&<button className={btn} disabled={busy} onClick={()=>{setReview(row.id);setChecked(false);setAllowed(false);}}>Review</button>}{row.status==="VERIFIED"&&<button className={btn} disabled={busy} onClick={()=>{if(window.confirm("Publish this verified external listing?"))decide(row,"PUBLISH");}}>Publish</button>}{row.status!=="REMOVED"&&<button className={btn} disabled={busy} onClick={()=>{if(window.confirm("Remove this listing from the directory?"))decide(row,"REMOVE");}}>Remove</button>}</div>{review===row.id&&<div className="mt-2 grid gap-2 text-sm"><label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> I verified public contact accuracy</label><label><input type="checkbox" checked={allowed} onChange={e=>setAllowed(e.target.checked)}/> I confirmed source publication rights</label><button className={btn} disabled={busy||!checked||!allowed} onClick={()=>decide(row,"VERIFY")}>Mark verified</button></div>}</article>)}
 <div className="flex gap-2"><button className={btn} disabled={busy||page===1} onClick={()=>load(page-1)}>Previous</button><button className={btn} disabled={busy||!more} onClick={()=>load(page+1)}>Next</button></div>
 </section>;
}
