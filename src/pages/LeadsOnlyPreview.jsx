import {BUSINESS_FEE_DISCLOSURE,BUSINESS_PLAN_REPLACEMENT,MONTHLY_PLATFORM_FEE_REVIEW,OVERDUE_PLATFORM_FEE_REVIEW,modulePrice} from "../components/upgrade/approvedModuleCatalog.mjs";
import React, {useEffect,useRef,useState} from "react";
import {Navigate,useNavigate} from "react-router-dom";
import {useAuth} from "../auth/AuthContext";
import api from "../api/client";
import {ArrowUpRight,RefreshCw,Inbox,Lock,X} from "lucide-react";
import "./LeadsOnlyPreview.css";
import {mobileBusinessChoices,mobileSelectedBusiness} from "../components/customer/customerMobileLayout.mjs";
import {leadPreviewReceipt,leadMarketplaceReceipt} from "../components/customer/leadPreviewReceipt.mjs";

const upgrades=[["Scheduling & dispatch","Turn accepted opportunities into scheduled jobs."],["Invoicing & payments","Send invoices and collect payments in one place."],["AI business employees","Explore optional assistants for your growing business."]];
const stage=l=>String(l?.status==="WON"?"WON":l?.stage_name||l?.status||"UNKNOWN").toUpperCase();
const title=l=>l?.title||l?.name||l?.full_name||l?.contact_name||"Customer opportunity";
export default function LeadsOnlyPreview(){
 const {user}=useAuth();
 if(!user?.id)return <Navigate to="/customer" replace/>;
 return <AccountLeads key={String(user.id)}/>;
}
function AccountLeads(){
 const {user,myBusinesses,activeBusinessId}=useAuth();
 const navigate=useNavigate();
 const pilot=Boolean(user?.id);
 const surface=useRef(null);
 const [selected,setSelected]=useState("");
 const [data,setData]=useState({key:"",state:"idle",rows:[]});
 const [refresh,setRefresh]=useState(0);
 const [opened,setOpened]=useState(null);
 const [upgradeBusinessId,setUpgradeBusinessId]=useState("");
 const [dismissed,setDismissed]=useState(false);
 const businesses=mobileBusinessChoices(myBusinesses);
 const businessId=mobileSelectedBusiness(businesses,selected,activeBusinessId);
 const valid=businesses.some(m=>String(m.id)===businessId);
 useEffect(()=>{
  setOpened(null);setUpgradeBusinessId("");setData({key:businessId,state:"idle",rows:[]});
  if(!pilot||!businessId||!valid)return;
  let alive=true;
  const controller=new AbortController();
  const load=async()=>{
   setData({key:businessId,state:"loading",rows:[]});
   try{
    const response=await api.get("/sales/prospects/business-preview/",{params:{business_id:businessId},timeout:12000,signal:controller.signal});
    if(!alive)return;
    const verified=leadPreviewReceipt(response.data,businessId);
    if(!verified)throw Error("Business lead response could not be verified.");
    setData({key:businessId,state:"ready",...verified,marketplace:leadMarketplaceReceipt(response.data,businessId)});
   }catch(e){if(alive)setData({key:businessId,state:"error",rows:[],error:e?.code==="ECONNABORTED"?"The lead list took too long. Please retry.":e?.response?.data?.detail||e.message||"Unable to load leads."});}
  };
  load();return()=>{alive=false;controller.abort();};
 },[pilot,businessId,valid,user?.id,refresh]);
 useEffect(()=>{
  const el=surface.current,header=document.querySelector("[data-syncworks-global-header]");
  if(!el||!header)return;
  let frame=0;
  const measure=()=>{frame=0;const rect=header.getBoundingClientRect();if(rect.height)el.style.setProperty("--lp-top",Math.ceil(rect.bottom)+"px");};
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const observer=typeof ResizeObserver==="function"?new ResizeObserver(schedule):null;
  observer?.observe(header);schedule();window.addEventListener("resize",schedule);window.visualViewport?.addEventListener("resize",schedule);
  return()=>{observer?.disconnect();cancelAnimationFrame(frame);window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);};
 },[]);
 const ready=data.key===businessId&&data.state==="ready"&&valid;
 const rows=ready?data.rows:[];
 const visibleOpened=ready&&opened&&rows.some(row=>String(row.id)===String(opened.id))?opened:null;
 const counts=ready?data.counts:null;
 const upgrade=ready&&upgradeBusinessId===businessId;
 const workspace=businesses.find(m=>String(m.id)===businessId);
 const workspaceName=workspace?.name||workspace?.business_name||"Selected business";
 const marketplace=ready?data.marketplace:null;
 const openUpgrade=()=>{if(ready){setOpened(null);setUpgradeBusinessId(businessId);}};
 const closeDetails=()=>{setOpened(null);setUpgradeBusinessId("");};
 const select=e=>{const id=e.target.value;closeDetails();setData({key:id,state:"idle",rows:[]});setSelected(id);};
 return <main ref={surface} className="sw-leads-preview" aria-label="Leads Only workspace">
 <header className="lp-head"><div><small>LEADS ONLY · BUSINESS WORKSPACE</small><h1>Lead Command Center</h1></div><button type="button" onClick={()=>setRefresh(v=>v+1)} aria-label="Refresh leads"><RefreshCw size={19}/></button></header>
 <div className="lp-business"><label>Business <select value={valid?businessId:""} onChange={select}><option value="">Select business</option>{businesses.map(m=><option key={m.id} value={String(m.id)}>{m.name||m.business_name||"Business "+m.id}</option>)}</select></label><small>Read-only workspace · No plan changes</small></div>
 <section className="lp-stats" aria-label="Lead totals">{[["CRM new",counts?.new],["CRM other",counts?.other],["CRM won",counts?.won]].map(([label,value])=><div key={label}><small>{label}</small><strong>{ready?value:"—"}</strong></div>)}</section>
 <section className="lp-inbox" data-lead-list={ready&&rows.length?"populated":"compact"}><header><h2>Existing CRM prospects</h2><span>{ready?counts.total:"—"}</span></header>{ready&&counts.total>rows.length&&<small>Showing {rows.length} most recent opportunities.</small>}<p className="lp-marketplace-summary"><strong>Eligible Marketplace leads: </strong>{marketplace?.eligibleCount!=null?marketplace.eligibleCount:"Not verified"}. {marketplace?.eligibleCount!=null?"Count is limited to this workspace.":"Marketplace entitlement and exact routing must be verified first."} Business email alerts are not enabled.</p><div className="lp-list">
 {!valid?<p>Select a business you own to review its existing leads.</p>:data.key===businessId&&data.state==="error"?<div role="alert"><p>{String(data.error)}</p><button onClick={()=>setRefresh(v=>v+1)}>Retry loading leads</button></div>:!ready?<p role="status" className="lp-loading">Loading business leads…</p>:rows.length===0?<div className="lp-empty"><Inbox size={20}/><p>No existing leads in this business.</p><small>Only verified business-linked leads are shown.</small></div>:rows.map((l,i)=><button type="button" className="lp-lead" key={l.id??i} onClick={()=>setOpened(l)}><span>{title(l)}</span><small>{stage(l).replaceAll("_"," ")}</small></button>)}
 </div></section>
 {!dismissed&&<section className="lp-promo"><div><small>GROW WITH SYNCWORKS</small><strong>Turn leads into jobs.</strong><p>Schedule, invoice and manage customers in one place.</p><button type="button" onClick={openUpgrade} disabled={!ready}>Explore CRM <ArrowUpRight size={15}/></button></div><button type="button" aria-label="Dismiss upgrade promotion" onClick={()=>setDismissed(true)}><X size={18}/></button></section>}
 <nav className="lp-nav" aria-label="Leads preview navigation"><button onClick={closeDetails}>Leads</button><button onClick={openUpgrade} disabled={!ready}>Upgrade</button><button onClick={()=>navigate("/customer")}>Personal</button></nav>
 {(visibleOpened||upgrade)&&<div className="lp-shade" onClick={closeDetails}><section role="dialog" aria-modal="true" aria-label={upgrade?"Explore CRM":"Lead details"} className="lp-drawer" onClick={e=>e.stopPropagation()}><header><h2>{upgrade?"Explore CRM":title(visibleOpened)}</h2><button aria-label="Close details" onClick={closeDetails}><X/></button></header>{upgrade?<><p>Review Full Business for <strong>{workspaceName}</strong> (workspace #{businessId}). Upgrading would keep this business, customers, tickets, configuration and history. This is a review only: no new business, subscription change or charge.</p><p>Leads Only: {modulePrice("LEADS")}. Full Business Metered: {modulePrice("SBO")} ($20 more); Full Business Flat: {modulePrice("SBO_FLAT")}. {BUSINESS_PLAN_REPLACEMENT} {BUSINESS_FEE_DISCLOSURE} No checkout or paid entitlement is enabled here.</p><p>{MONTHLY_PLATFORM_FEE_REVIEW} {OVERDUE_PLATFORM_FEE_REVIEW}</p>{upgrades.map(([h,d])=><div className="lp-feature" key={h}><Lock size={16}/><div><strong>{h}</strong><p>{d}</p></div></div>)}<button type="button" onClick={closeDetails}>Back to this workspace</button></>:<><p>Status: {stage(visibleOpened)}</p><p>{visibleOpened?.notes||visibleOpened?.description||visibleOpened?.summary||"No request summary available."}</p><small>Responses and lead conversion are not enabled in this preview.</small></>}</section></div>}
 </main>;
}
