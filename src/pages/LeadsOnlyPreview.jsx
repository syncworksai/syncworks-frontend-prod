import React, {useEffect,useState} from "react";
import {Navigate,useNavigate} from "react-router-dom";
import {useAuth} from "../auth/AuthContext";
import api,{getActiveBusinessId} from "../api/client";
import {ArrowUpRight,RefreshCw,Inbox,Lock,X} from "lucide-react";
import "./LeadsOnlyPreview.css";
import "./ServiceWorkspaceTheme.css";
import {useBusinessWorkspaceTheme} from "../hooks/useBusinessWorkspaceTheme";

const upgrades=[["Scheduling & dispatch","Turn accepted opportunities into scheduled jobs."],["Invoicing & payments","Send invoices and collect payments in one place."],["AI business employees","Explore optional assistants for your growing business."]];
const rowsOf=d=>Array.isArray(d)?d:Array.isArray(d?.results)?d.results:[];
const stage=l=>String(l?.stage_name||l?.stage?.name||l?.status||l?.stage||"NEW").toUpperCase();
const title=l=>l?.title||l?.name||l?.full_name||l?.contact_name||"Customer opportunity";
export default function LeadsOnlyPreview(){
 const {user,myBusinesses,activeBusinessId,setActiveBusinessId}=useAuth();
 const navigate=useNavigate();
 const {theme}=useBusinessWorkspaceTheme();
 const pilot=Boolean(user?.id);
 const [selected,setSelected]=useState("");
 const [data,setData]=useState({key:"",state:"idle",rows:[]});
 const [refresh,setRefresh]=useState(0);
 const [opened,setOpened]=useState(null);
 const [upgrade,setUpgrade]=useState(false);
 const [dismissed,setDismissed]=useState(false);
 const businesses=(Array.isArray(myBusinesses)?myBusinesses:[]).map(m=>m?.business&&typeof m.business==="object"?m.business:m).filter(m=>m?.id);
 const businessId=String(selected||activeBusinessId||"");
 const valid=businesses.some(m=>String(m.id)===businessId);
 useEffect(()=>{
  setOpened(null);setData({key:businessId,state:"idle",rows:[]});
  if(!pilot||!businessId||!valid)return;
  let alive=true;
  const load=async()=>{
   setData({key:businessId,state:"loading",rows:[]});
   try{
    if(String(getActiveBusinessId()||"")!==businessId)throw Error("Select this business in the main menu first.");
    const owned=await api.get("/businesses/"+encodeURIComponent(businessId)+"/");
    if(!user?.id||String(owned.data?.owner)!==String(user.id))throw Error("Business ownership could not be verified.");
    if(!alive)return;
    if(String(getActiveBusinessId()||"")!==businessId)throw Error("Business selection changed. Refresh to retry.");
    const response=await api.get("/sales/leads/");
    if(!alive)return;
    if(String(getActiveBusinessId()||"")!==businessId)throw Error("Business selection changed. Refresh to retry.");
    setData({key:businessId,state:"ready",rows:rowsOf(response.data)});
   }catch(e){if(alive)setData({key:businessId,state:"error",rows:[],error:e?.response?.data?.detail||e.message||"Unable to load leads."});}
  };
  load();return()=>{alive=false;};
 },[pilot,businessId,valid,user?.id,refresh]);
 if(!pilot)return <Navigate to="/customer" replace/>;
 const rows=data.key===businessId&&data.state==="ready"&&String(getActiveBusinessId()||"")===businessId?data.rows:[];
 const won=rows.filter(l=>/WON|CONVERT/.test(stage(l))).length;
 const fresh=rows.filter(l=>stage(l)==="NEW").length;
 const select=e=>{const id=e.target.value;setOpened(null);setData({key:id,state:"idle",rows:[]});setSelected(id);if(id)setActiveBusinessId?.(id);};
 return <main className="sw-service-theme sw-leads-preview" data-sw-business-theme={theme} aria-label="Leads Only workspace">
 <header className="lp-head"><div><small>LEADS ONLY · BUSINESS WORKSPACE</small><h1>Lead Command Center</h1></div><button type="button" onClick={()=>setRefresh(v=>v+1)} aria-label="Refresh leads"><RefreshCw size={19}/></button></header>
 <div className="lp-business"><label>Business <select value={valid?businessId:""} onChange={select}><option value="">Select business</option>{businesses.map(m=><option key={m.id} value={String(m.id)}>{m.name||m.business_name||"Business "+m.id}</option>)}</select></label><small>Read-only workspace · No plan changes</small></div>
 <section className="lp-stats" aria-label="Lead totals">{[["New",fresh],["Other",rows.length-fresh-won],["Won",won]].map(([label,value])=><div key={label}><small>{label}</small><strong>{data.state==="ready"&&valid?value:"—"}</strong></div>)}</section>
 <section className="lp-inbox"><header><h2>Incoming opportunities</h2><span>{data.state==="ready"?rows.length:"—"}</span></header><div className="lp-list">
 {!valid?<p>Select a business you own to review its existing leads.</p>:data.state==="error"?<div role="alert"><p>{String(data.error)}</p><button onClick={()=>setRefresh(v=>v+1)}>Retry loading leads</button></div>:data.state!=="ready"?<p role="status">Loading business leads…</p>:rows.length===0?<div className="lp-empty"><Inbox size={28}/><p>No existing leads.</p><small>Marketplace delivery is not connected yet.</small></div>:rows.map((l,i)=><button type="button" className="lp-lead" key={l.id??i} onClick={()=>setOpened(l)}><span>{title(l)}</span><small>{stage(l).replaceAll("_"," ")}</small></button>)}
 </div></section>
 {!dismissed&&<section className="lp-promo"><div><small>GROW WITH SYNCWORKS</small><strong>Ready to do more with your leads?</strong><button type="button" onClick={()=>setUpgrade(true)}>Explore Full Business <ArrowUpRight size={15}/></button></div><button type="button" aria-label="Dismiss upgrade promotion" onClick={()=>setDismissed(true)}><X size={18}/></button></section>}
 <nav className="lp-nav" aria-label="Leads preview navigation"><button onClick={()=>{setOpened(null);setUpgrade(false);}}>Leads</button><button onClick={()=>setUpgrade(true)}>Upgrade</button><button onClick={()=>navigate("/customer")}>Personal</button></nav>
 {(opened||upgrade)&&<div className="lp-shade" onClick={()=>{setOpened(null);setUpgrade(false);}}><section role="dialog" aria-modal="true" aria-label={upgrade?"Explore Full Business":"Lead details"} className="lp-drawer" onClick={e=>e.stopPropagation()}><header><h2>{upgrade?"Explore Full Business":title(opened)}</h2><button aria-label="Close details" onClick={()=>{setOpened(null);setUpgrade(false);}}><X/></button></header>{upgrade?<><p>Keep the same business and lead history when upgrading. Plan changes are not enabled in this pilot.</p>{upgrades.map(([h,d])=><div className="lp-feature" key={h}><Lock size={16}/><div><strong>{h}</strong><p>{d}</p></div></div>)}</>:<><p>Status: {stage(opened)}</p><p>{opened?.notes||opened?.description||opened?.summary||"No request summary available."}</p><small>Responses and lead conversion are not enabled in this preview.</small><button onClick={()=>{setOpened(null);setUpgrade(true);}}>Explore job conversion</button></>}</section></div>}
 </main>;
}
