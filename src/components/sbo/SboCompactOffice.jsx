import ResponsiveWorkspaceDrawer from "../shell/ResponsiveWorkspaceDrawer";
import "./SboCompactOffice.css";
import {measureBusinessCanvas} from "./businessMobileViewport.mjs";
import "../../styles/SyncWorksMotion.css";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useNavigate } from "react-router-dom";
import { CalendarDays, ClipboardList, DollarSign, Users, X, Settings2, Megaphone, BarChart3, Clock3, Route, Plus, ChevronRight, RefreshCw, Activity, Wrench, PanelLeftClose, QrCode } from "lucide-react";
import api from "../../api/client";
import { getLiveOperations } from "../../api/dispatch";
import TicketQuickMessage from "../tickets/TicketQuickMessage";
import { useAuth } from "../../auth/AuthContext";
import useCustomerPhoneMode from "../customer/useCustomerPhoneMode";
import SubcontractorQuickInvite from "./SubcontractorQuickInvite";
import SboBusinessQr from "./SboBusinessQr";
import BusinessQuickIntake from "../../pages/sbo/BusinessQuickIntake";

const links = {
  more: [["Hire AI Agents","/sync/assist/employees"],["Team & employees","/team/invites"],["HR & timeclock","/sbo/settings/workforce"],["Finance","/sbo/finance"],["Invoices","/sbo/invoices"],["Customers","/sbo/customers"],["Leads & growth","/sbo/leads"],["Social marketing","/sbo/growth"],["Reports","/sbo/reports"],["Partners & subcontractors","/sbo/partners"],["Catalog & pricing","/sbo/catalog"],["Business settings","/sbo/settings"]],
  jobs: [["Job board","/tickets"],["Marketplace","/tickets?view=marketplace&workspace=business"],["New phone request","/sbo/quick-intake"],["Dispatch","/sbo/dispatch"],["Technician board","/sbo/tech-board"]],
  schedule: [["Calendar","/calendar"],["Appointments","/sbo/appointments"]],
  team: [["Employees","/team/invites"],["HR & availability","/sbo/settings/workforce"],["Technician board","/sbo/tech-board"],["Customers","/sbo/customers"],["Import customers","/sbo/customers/import"]],
  finance: [["Invoices","/sbo/invoices"],["Financial overview","/sbo/finance"],["Reports","/sbo/reports"]],
  growth: [["Leads","/sbo/leads"],["Social media","/sbo/growth"]],
  tools: [["Services & pricing","/sbo/catalog"],["Business settings","/sbo/settings"],["Business setup","/sbo/settings/general?setup=1"]],
  operations: [["Dispatch board","/sbo/dispatch"],["Live technician routes","/sbo/tech-board"],["Job history","/tickets"],["Business reports","/sbo/reports"]],
};
const menu = [
  {id:"jobs",title:"Jobs & requests",icon:ClipboardList},
  {id:"schedule",title:"Schedule",icon:CalendarDays},
  {id:"operations",title:"Operations KPIs",icon:Activity},
  {id:"team",title:"Team & customers",icon:Users},
  {id:"finance",title:"Finance",icon:DollarSign},
  {id:"growth",title:"Growth",icon:Megaphone},
  {id:"tools",title:"Tools & settings",icon:Settings2},
  {id:"more",title:"More business tools",icon:Settings2},
];
const readTheme=()=>{try{return JSON.parse(localStorage.getItem("sw_workspace_appearance_v1")||"{}").theme||"legacy";}catch{return "legacy";}};
const fmt=(n)=>new Intl.NumberFormat("en-US").format(Number(n||0));
const sec=(n)=>{const v=Number(n);return Number.isFinite(v)&&v>0?Math.round(v/60):null;};
const finished=(t)=>["completed","complete","closed","done"].includes(String(t?.status||"").toLowerCase());

function MiniBars({rows}) {
  const sorted=(rows||[]).slice(-12);
  const max=Math.max(1,...sorted.map(x=>Number(x?.tickets_completed_count||0)));
  return <div className="flex h-14 items-end gap-1" aria-label="Completed jobs trend, last available KPI periods">
    {sorted.length?sorted.map((r,i)=><div key={i} className="flex-1 rounded-t-sm bg-gradient-to-t from-cyan-600/70 to-fuchsia-400/85" style={{height:`${Math.max(7,100*Number(r?.tickets_completed_count||0)/max)}%`}} title={`${r?.date||"Period"}: ${r?.tickets_completed_count||0} completed`}/>):<div className="text-xs text-slate-400">No KPI history</div>}
  </div>;
}

export default function SboCompactOffice({businessName,loading,err,ticketRows=[],ticketProof,kpiRows=[],openTickets,kpiProof,revenueThisMonth,completedJobs,onRefresh,activeBusinessId}) {
  const nav=useNavigate();
  const {user,myBusinesses=[]}=useAuth();
  const phoneMode=useCustomerPhoneMode();
  const [showBusinessQr,setShowBusinessQr]=useState(false);
  const selectedBusiness=Array.isArray(myBusinesses)?myBusinesses.find(b=>String(b?.business_id||b?.id||b?.business?.id)===String(activeBusinessId)):null;
  const isBusinessOwner=Boolean(selectedBusiness&&(selectedBusiness.is_owner===true||String(selectedBusiness.role||"").toUpperCase()==="OWNER"));
  const isPilot=String(user?.email||"").trim().toLowerCase()==="jacoblord7@outlook.com";
  const readMotion=()=>{try{return JSON.parse(localStorage.getItem("sw_workspace_appearance_v1")||"{}")?.motion!==false;}catch{return true;}};
  const [motionAllowed,setMotionAllowed]=useState(readMotion);
  const [reducedMotion,setReducedMotion]=useState(()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches||false);
  useEffect(()=>{
    const mq=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>setReducedMotion(mq.matches);
    const preference=()=>setMotionAllowed(readMotion());
    mq.addEventListener?.("change",sync);
    window.addEventListener("sw:workspace-appearance",preference);
    window.addEventListener("storage",preference);
    return()=>{mq.removeEventListener?.("change",sync);window.removeEventListener("sw:workspace-appearance",preference);window.removeEventListener("storage",preference);};
  },[]);
  const motionEnabled=motionAllowed&&!reducedMotion;
  const [panel,setPanel]=useState(null);
  const [intakeOpen,setIntakeOpen]=useState(false);
  const go=useCallback((path)=>{if(path==="/sbo/quick-intake"){setPanel(null);setIntakeOpen(true);return;}nav(path,{viewTransition:motionEnabled});},[nav,motionEnabled]);
  const rootRef=useRef(null);
  const triggerRef=useRef(null);
  const [popoverPosition,setPopoverPosition]=useState(null);
  const positionPanel=useCallback((trigger,kind)=>{
    if(!trigger||!rootRef.current||window.matchMedia("(max-width: 767px)").matches){
      setPopoverPosition(null);return;
    }
    const root=rootRef.current.getBoundingClientRect();
    const target=trigger.getBoundingClientRect();
    const width=Math.min(414,Math.max(280,root.width-36));
    const itemCount=(links[kind]||[]).length+(kind==="team"?1:0);
    const desiredHeight=kind==="operations"||kind==="subcontractors"?430:Math.min(430,105+Math.ceil(itemCount/2)*54);
    const height=Math.max(140,Math.min(desiredHeight,root.height-24));
    const centerX=target.left+target.width/2;
    const toLeft=centerX>root.left+root.width*.57;
    const desired=toLeft?target.left-root.left-width-13:target.right-root.left+13;
    const left=Math.max(8,Math.min(root.width-width-8,desired));
    const top=Math.max(8,Math.min(root.height-height-8,target.top-root.top-24));
    const arrowTop=Math.max(20,Math.min(height-22,target.top+target.height/2-root.top-top));
    setPopoverPosition({left,top,width,height,side:toLeft?"right":"left",arrowTop});
  },[]);
  const openPanel=useCallback((next,event)=>{
    const target=event?.currentTarget||null;
    triggerRef.current=target;
    const desktop=window.matchMedia("(min-width: 768px)").matches;
    // Native View Transitions take a true geometry snapshot of the clicked
    // control before morphing to the contextual panel. Existing CSS is fallback.
    if(motionEnabled&&desktop&&!panel&&target&&document.startViewTransition){
      target.style.viewTransitionName="sw-sbo-shared-panel";
      try{
        const transition=document.startViewTransition(()=>{
          target.style.viewTransitionName="none";
          flushSync(()=>{setPanel(next);positionPanel(target,next);});
        });
        transition.finished.catch(()=>{}).finally(()=>{
          target.style.removeProperty("view-transition-name");
        });
        return;
      }catch{
        target.style.removeProperty("view-transition-name");
      }
    }
    setPanel(next);
    positionPanel(target,next);
  },[motionEnabled,panel,positionPanel]);
  useEffect(()=>{
    if(!panel)return;
    const reposition=()=>positionPanel(triggerRef.current,panel);
    window.addEventListener("resize",reposition);
    return()=>window.removeEventListener("resize",reposition);
  },[panel,positionPanel]);
  // Lock only the SBO landing office: the header, main canvas, and dock
  // keep independent fixed anchors instead of moving with document scroll.
  useEffect(()=>{
    const body=document.body;
    const html=document.documentElement;
    body.classList.add("sw-sbo-mobile-locked");
    html.classList.add("sw-sbo-mobile-locked");
    let frame=0;
    const update=()=>{
      window.cancelAnimationFrame(frame);
      frame=window.requestAnimationFrame(()=>{
        const bounds=measureBusinessCanvas();
        body.style.setProperty("--sw-sbo-header-height",bounds.top+"px");
        body.style.setProperty("--sw-sbo-dock-reserve",bounds.bottom+"px");
        if(rootRef.current)rootRef.current.dataset.sboShort=bounds.short?"true":"false";
      });
    };
    const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(update):null;
    const header=document.querySelector("[data-syncworks-global-header=true]");
    const dock=document.querySelector(".sw-role-mobile-nav");
    if(header)observer?.observe(header);
    if(dock)observer?.observe(dock);
    window.addEventListener("resize",update);
    window.visualViewport?.addEventListener("resize",update);
    update();
    return()=>{
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize",update);
      window.visualViewport?.removeEventListener("resize",update);
      body.classList.remove("sw-sbo-mobile-locked");
      html.classList.remove("sw-sbo-mobile-locked");
      body.style.removeProperty("--sw-sbo-header-height");
      body.style.removeProperty("--sw-sbo-dock-reserve");
    };
  },[]);

  useEffect(()=>{
    const openMore=()=>{triggerRef.current=null;setPopoverPosition(null);setPanel("more");};
    window.addEventListener("sw:sbo-more-open",openMore);
    if(new URLSearchParams(window.location.search).get("panel")==="more") {
      setPanel("more");
      triggerRef.current=null;
      setPopoverPosition(null);
      window.history.replaceState(window.history.state,"",window.location.pathname);
    }
    return()=>window.removeEventListener("sw:sbo-more-open",openMore);
  },[]);
  const [quickMessageTicket,setQuickMessageTicket]=useState(null);
  const [theme,setTheme]=useState(readTheme);
  useEffect(()=>{
    if(!window.matchMedia("(max-width: 767px)").matches||theme==="light")return;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(!meta)return;
    const previous=meta.getAttribute("content");meta.setAttribute("content","#000000");
    return()=>{if(meta.getAttribute("content")!=="#000000")return;if(previous==null)meta.removeAttribute("content");else meta.setAttribute("content",previous);};
  },[theme]);
  const [ops,setOps]=useState(null);
  const [opsError,setOpsError]=useState("");
  const [team,setTeam]=useState([]);
  const [refreshKey,setRefreshKey]=useState(0);
  useEffect(()=>{
    const sync=()=>setTheme(readTheme());
    window.addEventListener("sw:workspace-appearance",sync);window.addEventListener("storage",sync);
    return ()=>{window.removeEventListener("sw:workspace-appearance",sync);window.removeEventListener("storage",sync);};
  },[]);
  useEffect(()=>{
    if(!activeBusinessId)return;
    let mounted=true;
    setOps(null);setOpsError("");
    Promise.allSettled([getLiveOperations(),api.get(`/businesses/${activeBusinessId}/members/`)]).then(results=>{
      if(!mounted)return;
      if(results[0].status==="fulfilled")setOps(results[0].value);
      else setOpsError("Live technician metrics unavailable");
      if(results[1].status==="fulfilled"){const d=results[1].value.data;setTeam(Array.isArray(d)?d:d?.results||[]);}
      else setTeam([]);
    });
    return ()=>{mounted=false;};
  },[activeBusinessId,refreshKey]);
  useEffect(()=>{
    if(!panel)return;
    const key=e=>{if(e.key==="Escape")setPanel(null);};
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  },[panel]);
  const staff=ops?.staff||[];
  const summary=ops?.summary||{};
  const mobileKpiReady=!loading&&Boolean(activeBusinessId)&&kpiProof?.ready===true&&kpiProof.business===String(activeBusinessId);
  const mobileOpsReady=Boolean(activeBusinessId)&&String(ops?.business_id||"")===String(activeBusinessId);
  // Desktop summaries use the same current-business proof as the phone.
  // A missing/old response is unavailable, not a zero or another workspace.
  const desktopKpiReady=mobileKpiReady;
  const desktopOpsReady=mobileOpsReady;
  const desktopTicketReady=!loading&&Boolean(activeBusinessId)&&ticketProof?.ready===true&&ticketProof.business===String(activeBusinessId);
  const unassignedStaff=ops ? staff.filter(person=>!(person.jobs||[]).length) : [];
  const assignedStaff=ops ? staff.filter(person=>(person.jobs||[]).length>0) : [];
  const leaderboard=useMemo(()=>{
    const map=new Map();
    for(const m of team){const id=String(m.user||m.user_id||"");if(id)map.set(id,{name:m.user_name||[m.user_first_name,m.user_last_name].filter(Boolean).join(" ")||m.user_email||"Employee",count:0});}
    for(const person of staff){const id=String(person.user_id||"");if(id){const prev=map.get(id)||{name:person.name||"Employee",count:0};map.set(id,{...prev,name:person.name||prev.name});}}
    for(const ticket of ticketRows){if(!finished(ticket))continue;const id=String(ticket.assigned_member||ticket.assigned_member_id||"");if(!map.has(id))continue;map.get(id).count+=1;}
    return [...map.values()].filter(x=>x.count>0).sort((a,b)=>b.count-a.count).slice(0,4);
  },[staff,team,ticketRows]);
  const hours=staff.flatMap(p=>p.jobs||[]).map(j=>sec(j?.clock?.elapsed_seconds)).filter(n=>n!==null);
  const averageMinutes=hours.length?Math.round(hours.reduce((a,b)=>a+b,0)/hours.length):null;
  const priorityTickets=useMemo(()=>ticketRows.filter(ticket=>!finished(ticket)&&!["cancelled","canceled"].includes(String(ticket?.status||"").toLowerCase())).slice(0,6),[ticketRows]);
  const attentionEntries=[
    ...(ops&&Number(summary.at_risk_or_late||0)>0?[{label:`${summary.at_risk_or_late} jobs at risk`,panel:"operations"}]:[]),
    ...(ops&&unassignedStaff.length>0?[{label:`${unassignedStaff.length} schedulable technicians without assignments`,panel:"operations"}]:[]),
    ...(ops&&Number(summary.route_conflicts||0)>0?[{label:`${summary.route_conflicts} route conflicts`,panel:"operations"}]:[]),
  ];
  const lastTicket=ticketRows.find(t=>t?.id||t?.ticket_id);
  const lastTicketId=lastTicket?.id||lastTicket?.ticket_id;
  const visibleLastTicketId=phoneMode||desktopTicketReady?lastTicketId:undefined;
  // A former workspace selection must never power a desktop message action.
  const visibleQuickMessageTicket=phoneMode||desktopTicketReady&&ticketRows.some(row=>String(row?.id||row?.ticket_id||"")===String(quickMessageTicket||""))?quickMessageTicket:null;
  const room=({future:"syncworks-future",classic:"classic-office",modern:"modern-dark",light:"clean-light",legacy:"syncworks-future"}[theme]||"syncworks-future");
  const tile="sw-sbo-glass-tile rounded-2xl px-3 py-3 text-left transition hover:border-cyan-300/70";
  const button=(label,url,i=0)=><button key={url} style={{"--sw-motion-order":Math.min(i,10)}} type="button" onClick={()=>go(url)} className="flex items-center justify-between rounded-xl border border-cyan-400/20 bg-white/[.045] px-3 py-3 text-left text-sm text-white hover:bg-cyan-500/10">{label}<ChevronRight size={16} className="text-cyan-200"/></button>;
  return <div ref={rootRef} className={`sw-sbo-compact ${motionEnabled?"sw-sbo-motion":""} relative isolate h-[calc(100dvh-172px)] min-h-0 overflow-hidden text-white sm:h-[calc(100dvh-110px)] ${theme==="light"?"sw-sbo-light":""}`} style={{"--sw-sbo-room":`url("/office-themes/${room}.webp")`}}>
    <div aria-hidden="true" className="sw-sbo-room-art absolute inset-0 -z-20"/><div aria-hidden="true" className="sw-sbo-room-shade absolute inset-0 -z-10"/>
    <div className="mx-auto grid h-full max-w-[1540px] grid-cols-1 gap-3 px-3 py-3 md:grid-cols-[165px_minmax(0,1fr)_225px] md:px-5 lg:grid-cols-[205px_minmax(0,1fr)_270px]">
      <aside className="sw-sbo-rail hidden min-h-0 flex-col gap-2 rounded-2xl p-3 md:flex">
        <div className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-cyan-300">Business workspace</div>
        {menu.map(item=><button key={item.id} onClick={event=>openPanel(item.id,event)} aria-expanded={panel===item.id} className={`sw-sbo-rail-link flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-left text-sm ${panel===item.id?"is-active":""}`}><item.icon size={17} className="shrink-0 text-cyan-300"/><span>{item.title}</span><ChevronRight size={13} className="ml-auto shrink-0 text-slate-400"/></button>)}
        {isBusinessOwner&&<button type="button" className="sw-sbo-ceo-qr-link mt-auto flex items-center justify-between gap-2 rounded-xl border border-cyan-200/35 bg-slate-900/70 px-3 py-2 text-left text-xs" onClick={()=>setShowBusinessQr(true)}><span className="flex items-center gap-2"><QrCode size={17}/> Business QR & affiliates</span><ChevronRight size={14}/></button>}
      </aside>
      <main className="sw-sbo-office-canvas flex min-h-0 flex-col gap-3">
        <header className="sw-sbo-topbar flex shrink-0 items-start justify-between gap-2 rounded-2xl p-3">
          <div className="sw-sbo-title min-w-0 flex-1"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-cyan-300"><span className="md:hidden">Your office · Today</span><span className="hidden md:inline">Business workspace · Today</span></span><h1 title={businessName||"Business"} className="truncate text-xl font-semibold sm:text-2xl">{businessName||"Business"}</h1><p className="hidden text-xs text-slate-300 sm:block">One command center. Your next action is one tap away.</p></div>
          <div className="sw-sbo-topbar-actions flex gap-2">{isPilot&&<button type="button" title="Assign ticket or business task to AI for review" onClick={()=>nav(visibleLastTicketId?`/sync/assist/assignments?ticket=${visibleLastTicketId}`:"/sync/assist/assignments")} className="sw-sbo-header-action rounded-xl border border-cyan-400/35 px-3 py-2 text-xs text-cyan-200">Assign to AI</button>}{visibleLastTicketId&&<button type="button" title="Message latest ticket" onClick={()=>setQuickMessageTicket(visibleLastTicketId)} className="sw-sbo-header-action rounded-xl border border-cyan-400/35 px-3 py-2 text-xs text-cyan-200">Message</button>}<button aria-label="Refresh dashboard" title="Refresh metrics" onClick={()=>{onRefresh?.();setRefreshKey(v=>v+1);}} className="sw-sbo-refresh rounded-xl border border-white/15 p-2"><RefreshCw size={17} className={loading?"animate-spin":""}/></button><button onClick={()=>go("/sbo/quick-intake")} className="hidden items-center gap-1.5 rounded-xl border border-cyan-300/60 bg-cyan-500/25 px-3 py-2 text-xs font-bold text-cyan-50 md:flex"><Plus size={17}/>New Call</button></div>

        </header>
        {err&&<p role="alert" className="shrink-0 truncate rounded-lg bg-rose-900/45 p-2 text-xs">{err}</p>}
        <section className="sw-sbo-briefing flex shrink-0 items-center justify-between gap-2 rounded-2xl p-3">
          <div className="min-w-0"><div className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">Operations pulse</div><div className="hidden md:block truncate text-xs text-slate-200">{!desktopOpsReady?"Live operations unavailable":summary.at_risk_or_late ? `${summary.at_risk_or_late} job(s) at risk` : unassignedStaff.length ? `${unassignedStaff.length} schedulable technician(s) have no assigned jobs today` : "Review calls, scheduling and team performance"}</div><div className="md:hidden truncate text-xs text-slate-200">{!mobileOpsReady?"Live operations unavailable":summary.at_risk_or_late?`${summary.at_risk_or_late} job(s) at risk`:unassignedStaff.length?`${unassignedStaff.length} schedulable technician(s) unassigned`:"Review calls, scheduling and team performance"}</div><div className="md:hidden text-[10px] text-slate-300">Active clocks: {mobileOpsReady&&summary.active_clocks!=null?fmt(summary.active_clocks):"—"}</div></div>
          <button onClick={event=>openPanel("operations",event)} className="shrink-0 text-xs font-semibold text-cyan-200">Details →</button>
        </section>
        <div className="sw-sbo-kpis hidden md:grid shrink-0 grid-cols-3 gap-2">
          <button className="sw-sbo-stat rounded-xl p-2 text-left" onClick={event=>openPanel("jobs",event)}><strong className="block text-lg text-cyan-200">{desktopKpiReady&&kpiRows.some(row=>row?.tickets_open_count!=null)?fmt(openTickets):"—"}</strong><small className="text-[10px] text-slate-300">Open jobs</small></button>
          <button className="sw-sbo-stat rounded-xl p-2 text-left" onClick={event=>openPanel("operations",event)}><strong className="block text-lg text-amber-200">{desktopOpsReady&&summary.at_risk_or_late!=null?fmt(summary.at_risk_or_late):"—"}</strong><small className="text-[10px] text-slate-300">At risk</small></button>
          <button className="sw-sbo-stat rounded-xl p-2 text-left" onClick={event=>openPanel("operations",event)}><strong className="block text-lg text-emerald-200">{desktopOpsReady&&summary.active_clocks!=null?fmt(summary.active_clocks):"—"}</strong><small className="text-[10px] text-slate-300">Active clocks</small></button>
        </div>
        <div className="sw-sbo-glance" aria-label="Business at a glance">
          <button className="sw-sbo-stat" type="button" onClick={event=>openPanel("jobs",event)}><strong>{mobileKpiReady&&kpiRows.some(row=>row?.tickets_open_count!=null)?fmt(openTickets):"—"}</strong><small>Open jobs</small></button>
          <button className="sw-sbo-stat" type="button" onClick={event=>openPanel("schedule",event)}><strong>{mobileOpsReady&&summary.scheduled_jobs!=null?fmt(summary.scheduled_jobs):"—"}</strong><small>Scheduled today</small></button>
          <button className="sw-sbo-stat" type="button" onClick={event=>openPanel("operations",event)}><strong>{mobileOpsReady&&summary.at_risk_or_late!=null?fmt(summary.at_risk_or_late):"—"}</strong><small>At risk</small></button>
          <button className="sw-sbo-stat" type="button" onClick={()=>nav("/sbo/finance")}><strong>{mobileKpiReady&&kpiRows.length>0&&kpiRows.every(row=>row?.gmv_paid_cents!=null&&Number.isFinite(Number(row.gmv_paid_cents)))?new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:1}).format(revenueThisMonth):"—"}</strong><small>Collected · 30d</small></button>
        </div>
        <div className="sw-sbo-desktop-operations hidden min-h-0 flex-1 gap-3 md:grid" aria-label="Business operations overview">
          <section className="sw-sbo-ops-panel flex min-h-0 flex-col overflow-hidden rounded-2xl border p-3">
            <div className="mb-2 flex shrink-0 items-center justify-between"><h2 className="font-semibold">Live dispatch & assignments</h2><button type="button" className="text-xs text-cyan-200" onClick={()=>go("/sbo/dispatch")}>Open dispatch →</button></div>
            <div className="mb-3 grid shrink-0 grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-lg border border-white/10 bg-white/5 p-2"><strong className="block text-lg">{desktopOpsReady&&summary.scheduled_jobs!=null?fmt(summary.scheduled_jobs):"—"}</strong>Scheduled</div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-2"><strong className="block text-lg">{desktopOpsReady?fmt(assignedStaff.length):"—"}</strong>Assigned techs</div>
              <div className="rounded-lg border border-white/10 bg-white/5 p-2"><strong className="block text-lg">{desktopOpsReady?fmt(unassignedStaff.length):"—"}</strong>Unassigned</div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {opsError&&<p className="text-xs text-amber-200">{opsError}</p>}
              {desktopOpsReady&&staff.length?staff.slice(0,8).map(person=><button type="button" key={person.user_id||person.member_id||person.name} onClick={()=>go("/sbo/tech-board")} className="flex w-full items-center justify-between gap-2 border-t border-white/10 py-2 text-left text-xs">
                <span className="truncate font-semibold">{person.name||"Team member"}</span><span className="shrink-0 text-slate-300">{(person.jobs||[]).length} assigned</span>
              </button>):<div className="py-3">{!ops&&!opsError&&motionEnabled?<div aria-label="Loading technician assignments" role="status" className="space-y-3"><div className="sw-sbo-motion-skeleton h-4 w-3/4"/><div className="sw-sbo-motion-skeleton h-4 w-2/3"/><div className="sw-sbo-motion-skeleton h-4 w-1/2"/></div>:<p className="text-xs text-slate-400">{desktopOpsReady?"No schedulable technicians returned. Solo owners can open dispatch to manage work.":opsError||(ops?"Current business technician assignments unavailable.":"Checking technician assignments…")}</p>}</div>}
            </div>
          </section>
          <section className="sw-sbo-ops-panel flex min-h-0 flex-col overflow-hidden rounded-2xl border p-3">
            <div className="mb-2 flex shrink-0 items-center justify-between"><h2 className="font-semibold">Active work queue</h2><button type="button" className="text-xs text-cyan-200" onClick={()=>go("/tickets")}>All tickets →</button></div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {desktopTicketReady&&priorityTickets.length?priorityTickets.map(ticket=><button type="button" key={ticket.id||ticket.ticket_id} onClick={()=>go(`/tickets/${ticket.id||ticket.ticket_id}`)} className="flex w-full items-center justify-between gap-3 border-b border-white/10 py-3 text-left text-xs">
                <span className="min-w-0"><strong className="block truncate">{ticket.title||ticket.summary||ticket.service_name||`Ticket #${ticket.id||ticket.ticket_id}`}</strong><span className="block truncate text-slate-400">{String(ticket.status||"NEW").replaceAll("_"," ")}</span></span><ChevronRight className="shrink-0 text-cyan-200" size={15}/>
              </button>):<p className="py-3 text-xs text-slate-400">{loading?"Loading tickets…":desktopTicketReady?"No active tickets in the loaded records.":"Current business tickets unavailable. Open the job board or retry."}</p>}
            </div>
            <button type="button" onClick={()=>go("/sbo/quick-intake")} className="mt-2 shrink-0 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-100">+ New customer call</button>
          </section>
        </div>
        <div className="sw-sbo-action-grid grid min-h-0 grid-cols-2 grid-rows-3 gap-2 md:hidden" aria-label="Business quick actions">
          <button type="button" className={tile} onClick={()=>go("/sbo/tech-board")}><Users className="text-cyan-200" size={21}/><span className="sw-sbo-tile-copy"><strong>Tech Board</strong><small>Staff & job progress</small></span></button>
          <button type="button" className={tile} onClick={event=>openPanel("schedule",event)}><CalendarDays className="text-cyan-200" size={21}/><span className="sw-sbo-tile-copy"><strong>Schedule</strong><small>Jobs & appointments</small></span></button>
          <button type="button" className={tile} onClick={()=>go("/sbo/invoices")}><DollarSign className="text-cyan-200" size={21}/><span className="sw-sbo-tile-copy"><strong>Invoicing</strong><small>Billing & payments</small></span></button>
          <button type="button" className={tile} onClick={()=>go("/sbo/leads")}><BarChart3 className="text-cyan-200" size={21}/><span className="sw-sbo-tile-copy"><strong>Leads</strong><small>Sales opportunities</small></span></button>
          <button type="button" className={tile} onClick={()=>go("/sbo/customers")}><ClipboardList className="text-cyan-200" size={21}/><span className="sw-sbo-tile-copy"><strong>Customers</strong><small>Customer records</small></span></button>
          <button type="button" className={tile+" sw-sbo-growth-link"} onClick={()=>go("/sbo/growth")}><Megaphone className="text-cyan-200" size={21}/><span className="sw-sbo-tile-copy"><strong>Growth & Marketing</strong><small>Campaigns & outreach</small></span></button>
        </div>
        <section className="sw-sbo-mobile-team sw-sbo-stat md:hidden" aria-label="Team at a glance">
          <div className="sw-sbo-team-heading"><div><h2>Team now</h2><p>{mobileOpsReady?`${fmt(assignedStaff.length)} assigned · ${fmt(unassignedStaff.length)} unassigned`:"Live assignments unavailable"}</p></div><button type="button" onClick={()=>go("/sbo/tech-board")}>Tech board <ChevronRight size={14}/></button></div>
          {mobileOpsReady&&staff.length>0?<div className="sw-sbo-team-list">{staff.slice(0,2).map(person=><button type="button" key={person.user_id||person.member_id||person.name} onClick={()=>go("/sbo/tech-board")}><span className="truncate">{person.name||"Team member"}</span><small>{fmt((person.jobs||[]).length)} assigned</small></button>)}</div>:<p className="sw-sbo-team-note">{mobileOpsReady?"No schedulable technicians returned.":"Check Details to retry or review current operations."}</p>}
        </section>


      </main>
      <aside className="sw-sbo-rail hidden min-h-0 flex-col gap-3 overflow-hidden rounded-2xl p-3 md:flex">
        <div className="flex items-center justify-between"><strong className="text-sm">Quick intelligence</strong><button onClick={event=>openPanel("operations",event)} aria-label="Open KPI details" className="text-cyan-200"><ChevronRight size={17}/></button></div>
        <section className="sw-sbo-stat shrink-0 rounded-xl p-3"><div className="mb-2 flex justify-between text-xs"><strong>Needs Attention</strong><span className={!desktopOpsReady?"text-slate-400":attentionEntries.length?"text-amber-200":"text-emerald-200"}>{desktopOpsReady?attentionEntries.length:"—"}</span></div>
          <div className="space-y-2">{desktopOpsReady&&attentionEntries.length?attentionEntries.slice(0,3).map((entry,i)=><button type="button" key={i} onClick={event=>openPanel(entry.panel,event)} className="w-full rounded-lg border border-amber-300/20 bg-amber-400/5 px-2 py-2 text-left text-xs text-amber-100">{entry.label} →</button>):<p className="text-xs text-slate-400">{desktopOpsReady?"No operational alerts detected.":"Operations alerts not yet available."}</p>}</div>
        </section>
        <div className="sw-sbo-stat min-h-0 flex-1 overflow-hidden rounded-xl p-3"><div className="mb-2 text-xs font-semibold">Technician leaderboard</div>{desktopOpsReady&&desktopTicketReady&&leaderboard.length?leaderboard.map((person,i)=><div key={i} className="flex justify-between border-b border-white/10 py-2 text-xs"><span className="truncate">{i+1}. {person.name}</span><strong className="ml-2">{person.count}</strong></div>):<p className="text-xs text-slate-400">{desktopOpsReady&&desktopTicketReady?"No completed assignments in the loaded job records.":"Current business assignments unavailable."}</p>}<p className="mt-2 text-[10px] text-slate-400">Completed jobs in loaded records, not all-time totals</p></div>
        <button onClick={event=>openPanel("operations",event)} className="sw-sbo-stat shrink-0 rounded-xl px-3 py-2 text-left text-xs">Route conflicts: {desktopOpsReady&&summary.route_conflicts!=null?fmt(summary.route_conflicts):"—"} · Travel delay: {desktopOpsReady&&summary.traffic_delay_minutes!=null?fmt(summary.traffic_delay_minutes):"—"} min</button>
      </aside>
    </div>
    {intakeOpen&&<BusinessQuickIntake key={String(activeBusinessId||"")} onDismiss={()=>setIntakeOpen(false)} onCreated={()=>{onRefresh?.();setRefreshKey(v=>v+1);}}/>}
    {isBusinessOwner&&showBusinessQr&&<SboBusinessQr businessId={activeBusinessId} businessName={businessName} onClose={()=>setShowBusinessQr(false)}/>}
    {visibleQuickMessageTicket&&<TicketQuickMessage ticketId={visibleQuickMessageTicket} onClose={()=>setQuickMessageTicket(null)}/>}
    {panel&&<ResponsiveWorkspaceDrawer motionEnabled={motionEnabled} label={panel==="subcontractors"?"Subcontractors":menu.find(m=>m.id===panel)?.title||"Operations"} onDismiss={()=>setPanel(null)} desktopProps={{className:"sw-sbo-panel-shade absolute inset-0 z-40 flex items-end justify-end bg-[#010513]/65 p-2 backdrop-blur-sm sm:p-4",onClick:()=>setPanel(null)}}>
      {phoneDrawer=><section data-flow-content={phoneDrawer?"true":undefined} role={phoneDrawer?undefined:"dialog"} aria-modal={phoneDrawer?undefined:"true"} aria-label={phoneDrawer?undefined:panel==="subcontractors"?"Subcontractors":menu.find(m=>m.id===panel)?.title||"Operations"} onClick={e=>e.stopPropagation()} className={`sw-sbo-drawer flex h-auto max-h-[96%] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-cyan-300/40 p-4 text-white shadow-2xl ${!phoneDrawer&&popoverPosition?"sw-sbo-contextual-popout":""}`} data-arrow-side={popoverPosition?.side} style={!phoneDrawer&&popoverPosition?{"--sbo-popout-left":`${popoverPosition.left}px`,"--sbo-popout-top":`${popoverPosition.top}px`,"--sbo-popout-width":`${popoverPosition.width}px`,"--sbo-popout-height":`${popoverPosition.height}px`,"--sbo-arrow-top":`${popoverPosition.arrowTop}px`,"--sw-motion-origin-x":popoverPosition.side==="right"?"100%":"0%","--sw-motion-origin-y":`${Math.round(popoverPosition.arrowTop/popoverPosition.height*100)}%`,"--sw-motion-enter-x":popoverPosition.side==="right"?"12px":"-12px",viewTransitionName:motionEnabled&&popoverPosition?"sw-sbo-shared-panel":undefined}:undefined}>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">{panel==="subcontractors"?"Subcontractors":menu.find(m=>m.id===panel)?.title||"Operations"}</h2><button aria-label="Close drawer" autoFocus={phoneDrawer} onClick={()=>setPanel(null)} className="rounded-xl border border-white/15 p-2"><X size={18}/></button></div>
        {panel==="operations"&&!phoneMode&&!desktopOpsReady&&<p role="status" className="mb-3 rounded-xl border border-white/10 p-3 text-sm text-slate-300">Current business operations unavailable. Retry the dashboard or open dispatch to verify the latest work.</p>}
        {panel==="operations"&&(phoneMode||desktopOpsReady)&&<div className="mb-3 space-y-3 overflow-y-auto text-sm">
          <div className="grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-white/5 p-2"><strong className="block text-xl">{ops?summary.scheduled_jobs:"—"}</strong><small>Scheduled</small></div><div className="rounded-xl bg-white/5 p-2"><strong className="block text-xl">{ops?summary.route_conflicts:"—"}</strong><small>Conflicts</small></div><div className="rounded-xl bg-white/5 p-2"><strong className="block text-xl">{averageMinutes??"—"}</strong><small>Avg clock min*</small></div></div>
          {opsError&&<div className="text-xs text-amber-200">{opsError}</div>}
          <div className="text-xs text-slate-400">*Average elapsed time across available job clocks. Not a completed-call average.</div>
          <div className="rounded-xl border border-cyan-300/20 bg-cyan-500/[.055] p-3">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Technician availability · today</h3><button type="button" onClick={()=>go("/sbo/settings/workforce")} className="text-xs font-bold text-cyan-200">HR settings →</button></div>
            <div className="mt-2 grid grid-cols-2 gap-2"><div className="rounded-lg border border-white/10 p-2"><strong className="block text-lg">{ops?unassignedStaff.length:"—"}</strong><span className="text-xs text-slate-300">No assigned jobs</span></div><div className="rounded-lg border border-white/10 p-2"><strong className="block text-lg">{ops?assignedStaff.length:"—"}</strong><span className="text-xs text-slate-300">Assigned today</span></div></div>
            {unassignedStaff.length ? <div className="mt-2 max-h-32 overflow-auto">{unassignedStaff.map(person=><div key={person.member_id||person.user_id} className="border-t border-white/10 py-2 text-xs">{person.name} <span className="text-slate-400">· {person.title||"Team member"}</span></div>)}</div> : <p className="mt-2 text-xs text-slate-400">{ops?"All schedulable team members have assignments in today's dispatch plan.":"Dispatch availability has not loaded."}</p>}
            <p className="mt-2 text-[10px] text-slate-400">No assignment is not the same as clocked-in idle time. Check availability and shift attendance before reassigning staff.</p>
          </div>
          <h3 className="font-semibold">Technician routes today</h3>
          {staff.length?staff.map(p=><div key={p.user_id} className="rounded-xl border border-white/15 bg-white/5 p-3"><div className="flex justify-between"><strong>{p.name}</strong><span>{p.jobs?.length||0} jobs</span></div>{(p.jobs||[]).map(j=><button key={j.ticket_id} onClick={()=>go(`/tickets/${j.ticket_id}`)} className="mt-2 flex w-full justify-between gap-2 border-t border-white/10 pt-2 text-left text-xs"><span className="truncate">{j.title}</span><span className="shrink-0 text-cyan-200">{j.travel?.minutes??"—"} min travel · {j.risk||"—"}</span></button>)}</div>):<p className="text-slate-400">No schedulable technician routes returned for today.</p>}
        </div>}
        {panel==="subcontractors"?<SubcontractorQuickInvite activeBusinessId={activeBusinessId}/>:<div className="grid min-h-0 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">{(links[panel]||[]).map(([label,url],i)=>button(label,url,i))}{panel==="team"&&isPilot&&<button type="button" onClick={()=>go("/sync/assist/assignments")} className="flex items-center justify-between rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-3 text-left text-sm text-white">Assign work to AI <ChevronRight size={16} className="text-cyan-200"/></button>}{panel==="team"&&isPilot&&<button type="button" onClick={()=>go("/sync/assist/employees")} className="flex items-center justify-between rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-3 text-left text-sm text-white">Manage AI employees <ChevronRight size={16} className="text-cyan-200"/></button>}{panel==="team"&&<button type="button" onClick={event=>openPanel("subcontractors",event)} className="flex items-center justify-between rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3 py-3 text-left text-sm text-white hover:bg-cyan-500/20">Subcontractors · Invite <ChevronRight size={16} className="text-cyan-200"/></button>}</div>}
      </section>}
    </ResponsiveWorkspaceDrawer>}
  </div>;
}
