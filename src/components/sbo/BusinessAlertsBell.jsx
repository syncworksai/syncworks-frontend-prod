import React, {useCallback,useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import useCustomerPhoneMode from "../customer/useCustomerPhoneMode";
import "./BusinessAlertsBell.css";
import {Bell,X,RefreshCw,AlertTriangle,ClipboardList,ChevronRight} from "lucide-react";
import {useNavigate} from "react-router-dom";
import {useAuth} from "../../auth/AuthContext";
import api from "../../api/client";


// Business-specific actionable signals, not personal /me/ notifications.
export default function BusinessAlertsBell(){const {user,activeBusinessId}=useAuth();if(!user?.id)return null;return <ScopedBusinessAlertsBell key={`${user.id}:${activeBusinessId||""}`} owner={String(user.id)} activeBusinessId={activeBusinessId}/>;}
function ScopedBusinessAlertsBell({owner,activeBusinessId}){
 const nav=useNavigate();
 const phoneMode=useCustomerPhoneMode();
 const closeRef=useRef(null);
 const [sourceStatus,setSourceStatus]=useState("loading");
 const generation=useRef(0);
 const [open,setOpen]=useState(false),[alerts,setAlerts]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState("");
 const load=useCallback(async()=>{
   const sequence=++generation.current;
   if(!activeBusinessId){setAlerts([]);setSourceStatus("unavailable");setError("Choose a business to view alerts.");setLoading(false);return;}
   setLoading(true);setError("");
   const results=await Promise.allSettled([api.get("/sync-ai/business/live-operations/",{headers:{"X-Business-Id":String(activeBusinessId)}}).then(response=>response.data||{}),api.get("/business/tech-board/",{headers:{"X-Business-Id":String(activeBusinessId)}}),api.get("/notifications/",{params:{type:"TICKET",unread:true,archived:false}})]);
   if(sequence!==generation.current)return;
   const notices=[];
   if(results[0].status==="fulfilled"){
     const d=results[0].value;
     for(const r of (d.recommendations||[]).slice(0,15))notices.push({id:`ops-${r.type}-${r.ticket_id}`,title:(r.type||"OPERATIONS").replaceAll("_"," "),body:r.message||"Review the service schedule",to:"/sbo/dispatch"});
   }
   if(results[1].status==="fulfilled"){
     const unassigned=results[1].value.data?.unassigned||[];
     if(unassigned.length)notices.push({id:"unassigned",title:`${unassigned.length} unassigned job(s)`,body:"Technician assignment needed",to:"/sbo/tech-board"});
   }
   if(results[2].status==="fulfilled"){
     const rows=Array.isArray(results[2].value.data)?results[2].value.data:results[2].value.data?.results||[];
     for(const item of rows.filter(n=>String(n.data?.business_id)===String(activeBusinessId)&&["BUSINESS_DISPATCH","TECH_JOB_PICKUP_REQUEST"].includes(n.data?.source)).slice(0,25)){
       notices.push({id:`record-${item.id}`,title:item.title||"Business ticket update",body:item.body||"",to:"/sbo/tech-board"});
     }
   }
   const completed=results.filter(r=>r.status==="fulfilled").length;setSourceStatus(completed===3?"ready":completed?"partial":"unavailable");
   if(completed===0)setError("Business alert sources unavailable");else if(completed<3)setError("Some business alert sources are unavailable.");
   setAlerts(notices);setLoading(false);
 },[activeBusinessId]);
 useEffect(()=>{load();const timer=setInterval(load,60000);return()=>{clearInterval(timer);generation.current++};},[load]);
 useEffect(()=>{const show=()=>setOpen(true);window.addEventListener("sw:business-alerts-open",show);return()=>window.removeEventListener("sw:business-alerts-open",show)},[]);
 useEffect(()=>{const publish=()=>window.dispatchEvent(new CustomEvent("sw:business-alerts-count",{detail:{owner,business:String(activeBusinessId||""),count:alerts.length,status:sourceStatus}}));publish();window.addEventListener("sw:request-business-alerts-count",publish);return()=>window.removeEventListener("sw:request-business-alerts-count",publish)},[owner,activeBusinessId,alerts.length,sourceStatus]);
 useEffect(()=>{if(!open)return;if(phoneMode)requestAnimationFrame(()=>closeRef.current?.focus());const handle=e=>{if(e.key==="Escape")setOpen(false);};window.addEventListener("keydown",handle);return()=>window.removeEventListener("keydown",handle)},[open]);
 const content=<div data-business-alert-phone={phoneMode?"true":undefined} className="fixed bottom-24 right-4 z-[310] sm:bottom-5 sm:right-6">
   {!phoneMode&&<button type="button" aria-label={`Business alerts, ${alerts.length} requiring review`} onClick={()=>setOpen(v=>!v)} className="relative grid h-12 w-12 place-items-center rounded-2xl border border-cyan-400/35 bg-[#071a30]/95 text-cyan-100 shadow-lg backdrop-blur-xl"><Bell size={21}/>{alerts.length>0&&<span className="absolute -right-1 -top-1 rounded-full bg-amber-400 px-1.5 text-[11px] font-black text-slate-950">{alerts.length>99?"99+":alerts.length}</span>}</button>}
   {open&&<div role="dialog" aria-modal={phoneMode?"true":undefined} aria-label="Business notifications" data-business-alert-panel="true" className="absolute bottom-14 right-0 flex max-h-[65dvh] w-[min(360px,calc(100vw-30px))] flex-col overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#071226]/95 p-3 text-white shadow-2xl backdrop-blur-xl">
     <div className="mb-2 flex items-center justify-between"><div><strong>Business alerts</strong><p className="text-[11px] text-slate-400">Selected business only · Operations</p></div><div className="flex gap-2"><button onClick={load} aria-label="Refresh business alerts"><RefreshCw size={17} className={loading?"animate-spin":""}/></button><button ref={closeRef} onClick={()=>setOpen(false)} aria-label="Close business alerts"><X size={18}/></button></div></div>
     <div className="min-h-0 space-y-2 overflow-y-auto">{error&&<p className="text-xs text-amber-200">{error}</p>}{!error&&!alerts.length&&<p className="p-3 text-xs text-slate-300">{loading?"Checking business work…":"No actionable business alerts from current dispatch data."}</p>}
     {alerts.map(a=><button key={a.id} onClick={()=>{setOpen(false);nav(a.to);}} className="flex w-full gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-left"><AlertTriangle size={16} className="shrink-0 text-amber-200"/><span className="min-w-0"><strong className="block text-xs">{a.title}</strong><small className="mt-1 block text-slate-300">{a.body}</small></span><ChevronRight size={15} className="ml-auto shrink-0"/></button>)}</div>
     <p className="mt-3 border-t border-white/10 pt-2 text-[10px] text-slate-400">Live dispatch risks and business ticket alerts only; personal notifications remain separate.</p>
   </div>}
 </div>;
 return phoneMode?(open?createPortal(content,document.body):null):content;
}
