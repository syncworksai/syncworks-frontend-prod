import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, Circle, RefreshCw, Plus, Mail, CalendarDays, Clock3, AlertTriangle, X, ListTodo, Settings2, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import "./SyncAssistDailyMobile.css";
import { useAuth } from "../auth/AuthContext";
import { useWorkspaceAppearance } from "../components/customer/CustomerWorkspace";
import "../components/sync/SyncAssistTheme.css";

const ENDPOINT = "/sync-ai/assist/pilot/daily/";
const FILTERS = ["ALL", "PROPERTY", "BUSINESS", "GROWTH", "PERSONAL"];
const PRIORITIES = ["HIGH", "MEDIUM", "LOW"];

export default function SyncAssistDaily() {
  const navigate = useNavigate();
  const {user} = useAuth();
  const [appearance] = useWorkspaceAppearance();
  const authorized = String(user?.email || "").trim().toLowerCase() === "jacoblord7@outlook.com";
  const [data,setData] = useState(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [outlookStatus,setOutlookStatus] = useState(null);
  const [filter,setFilter] = useState("ALL");
  const [showAll,setShowAll] = useState(false);
  const [adding,setAdding] = useState(false);
  const [activeDrawer,setActiveDrawer] = useState(null);
  const [propertyBrief,setPropertyBrief] = useState(null);
  const [propertyBriefError,setPropertyBriefError] = useState("");
  const ticketPath=(item)=>{const match=/^ticket:(\d+):/.exec(String(item?.id||""));return match?`/tickets/${match[1]}`:null;};
  const [form,setForm] = useState({title:"",description:"",priority:"MEDIUM",category:"PERSONAL"});

  async function refresh() {
    setLoading(true);setError("");
    try {const r=await api.get(ENDPOINT,{timeout:20000});setData(r.data);}
    catch(e) {
      const status=e?.response?.status;
      const timedOut=e?.code==="ECONNABORTED"||e?.code==="ETIMEDOUT";
      setError(timedOut?"Daily briefing timed out. Saved employee work is available separately.":status===401||status===403?"Daily briefing access could not be verified. Sign in again if needed.":status?"Daily briefing request failed (HTTP "+status+"). Try again.":"Daily briefing connection failed. Try again.");
    }
    finally {setLoading(false);}
  }
  useEffect(()=>{if(authorized) refresh();},[authorized]);
  useEffect(()=>{
    if(!authorized||activeDrawer!=="connections")return;
    let active=true;
    setOutlookStatus(null);
    api.get("/sync-ai/assist/pilot/outlook/status/").then(r=>{if(active)setOutlookStatus(r.data);}).catch(()=>{if(active)setOutlookStatus({unavailable:true});});
    return ()=>{active=false;};
  },[authorized,activeDrawer]);
  async function showPropertyBrief(){
    setActiveDrawer("property-brief");setPropertyBriefError("");
    try{
      const r=await api.get("/sync-ai/assist/pilot/property-portfolio/brief/");
      setPropertyBrief(r.data);
    }catch(e){setPropertyBriefError(e?.response?.data?.detail||"Sarah's property correspondence brief is unavailable.")}
  }
  async function create(e) {
    e.preventDefault();setLoading(true);setError("");
    try {const r=await api.post(ENDPOINT,form);setData(r.data);setAdding(false);setActiveDrawer(null);setForm({title:"",description:"",priority:"MEDIUM",category:"PERSONAL"});}
    catch(e) {setError(e?.response?.data?.detail || "Couldn't save your to-do.");}
    finally {setLoading(false);}
  }
  async function update(item,status) {
    setLoading(true);setError("");
    try {const r=await api.post(ENDPOINT+"item/",{id:item.id,status});setData(r.data);}
    catch(e) {setError(e?.response?.data?.detail || "Couldn't update this to-do.");}
    finally {setLoading(false);}
  }
  const visible = useMemo(()=>(data?.items || []).filter(i=>filter==="ALL"||i.category===filter).filter(i=>showAll || i.status==="OPEN").slice(0,showAll?250:10),[data,filter,showAll]);
  return <main className="sw-assist-themed sw-daily-page h-[calc(100dvh-155px)] min-h-[350px] overflow-hidden px-3 py-3 text-white" data-assist-theme={appearance.theme} data-assist-motion={appearance.motion?"on":"off"} data-drawer={activeDrawer||"none"}>
    <div className="sw-daily-layout mx-auto flex h-full min-h-0 max-w-5xl flex-col gap-3 overflow-hidden">
      <header className="mb-4 flex items-center justify-between gap-2">
        <button type="button" onClick={()=>navigate("/customer")} className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 px-3 text-sm"><ArrowLeft size={17}/> Home</button>
        <div className="text-right"><div className="text-xs font-black uppercase tracking-[.18em] text-cyan-300">Daily Briefing</div><div className="text-xs text-slate-400">{data?.date || "Your command center"}</div></div>
      </header>
      <section className="sw-daily-hero sw-assist-panel shrink-0 rounded-3xl border p-4">
        <h1 className="text-xl font-black">Sydney · Daily briefing</h1>
        <p className="mt-2 text-sm text-slate-300">Your priorities, employee work and connected business records.</p>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[["Needs action",data?.summary?.open],["Important",data?.summary?.high_priority],["Completed",data?.summary?.done]].map(([label,value])=><div key={label} className="rounded-xl border border-white/15 bg-slate-950/50 p-3 text-center"><div className="text-2xl font-black">{value??"–"}</div><div className="mt-1 text-[11px] text-slate-300">{label}</div></div>)}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={()=>navigate("/sync/assist")} className="sw-daily-neutral-action flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-bold"><ListTodo size={16}/> Employee work</button>
          <button type="button" disabled={loading} onClick={refresh} className="flex min-h-11 items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-950/40 px-4 text-sm font-bold"><RefreshCw size={16}/> {loading?"Loading…":"Refresh"}</button>
          <button type="button" onClick={()=>{setAdding(true);setActiveDrawer("add");}} className="sw-daily-neutral-action flex min-h-10 items-center gap-2 rounded-xl border px-3 text-sm font-bold"><Plus size={16}/> Add to-do</button>
        </div>
      </section>

      {loading&&!data&&<p role="status" className="shrink-0 text-xs">Loading briefing records. Employee jobs can be reviewed independently.</p>}
      {error && <p role="alert" className="mt-3 rounded-xl border border-rose-400/30 p-3 text-sm text-rose-200">{error}</p>}
      {!authorized && <p role="alert" className="mt-4 text-rose-300">Private pilot access only.</p>}
      {adding && <form onSubmit={create} className="sw-daily-form mt-4 space-y-3 rounded-2xl border border-cyan-400/30 bg-slate-900 p-4">
        <div className="sw-daily-drawer-heading"><strong>Add a to-do</strong><button type="button" aria-label="Close task editor" onClick={()=>{setAdding(false);setActiveDrawer(null);}}><X size={19}/></button></div>
        <h2 className="font-black">New to-do</h2>
        <label className="block text-sm">What needs doing?<input required maxLength={140} value={form.title} onChange={e=>setForm(v=>({...v,title:e.target.value}))} className="mt-1 min-h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3" placeholder="e.g. Follow up on inspection"/></label>
        <label className="block text-sm">Details (optional)<textarea rows={2} maxLength={1000} value={form.description} onChange={e=>setForm(v=>({...v,description:e.target.value}))} className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 p-3"/></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs">Priority<select value={form.priority} onChange={e=>setForm(v=>({...v,priority:e.target.value}))} className="mt-1 min-h-11 w-full rounded-lg border border-slate-600 bg-slate-950 p-2">{PRIORITIES.map(v=><option key={v}>{v}</option>)}</select></label>
          <label className="text-xs">Area<select value={form.category} onChange={e=>setForm(v=>({...v,category:e.target.value}))} className="mt-1 min-h-11 w-full rounded-lg border border-slate-600 bg-slate-950 p-2">{FILTERS.filter(v=>v!=="ALL").map(v=><option key={v}>{v}</option>)}</select></label>
        </div>
        <button type="submit" disabled={loading || !form.title.trim()} className="min-h-11 w-full rounded-xl bg-cyan-600 px-3 font-black disabled:opacity-40">Save to today's list</button>
      </form>}

      <button type="button" onClick={()=>window.dispatchEvent(new Event("syncworks:victoria-open"))} className="sw-daily-link sw-assist-panel flex min-h-14 w-full items-center justify-between rounded-2xl border border-purple-400/30 bg-gradient-to-r from-purple-500/15 to-cyan-500/15 p-4 text-left font-black text-cyan-100"><span>Chief of Staff briefing<span className="block text-xs font-normal text-slate-400">Priorities · Unresolved issues · Business & property snapshot</span></span><span aria-hidden="true">→</span></button>
      <button type="button" onClick={showPropertyBrief} className="sw-daily-link sw-assist-panel flex min-h-14 w-full items-center justify-between rounded-2xl border p-3 text-left font-black text-cyan-100"><span>Sarah · Property Briefing<span className="block text-xs font-normal text-slate-400">Portfolio correspondence · Outstanding reviews · Property timelines</span></span><span aria-hidden="true">→</span></button>
      <button type="button" onClick={()=>navigate("/sync/assist/email")} className="sw-daily-link sw-assist-panel flex min-h-14 w-full items-center justify-between rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/15 to-violet-600/15 p-4 text-left font-black text-cyan-100"><span>SYNC Mail Desk<span className="block text-xs font-normal text-slate-400">Connect Outlook · Read inbox · Draft · Send with approval</span></span><span aria-hidden="true">→</span></button>
      <div className="sw-daily-actions"><button type="button" onClick={()=>setActiveDrawer("tasks")}><ListTodo size={17}/> View priorities</button><button type="button" onClick={()=>setActiveDrawer("connections")}><Settings2 size={17}/> Connections</button></div>
      <section className="sw-daily-property-brief mt-3 rounded-xl border p-3">
        <div className="sw-daily-drawer-heading"><strong>Sarah → Sydney · Property Briefing</strong><button type="button" onClick={()=>setActiveDrawer(null)} aria-label="Close property briefing"><X size={18}/></button></div>
        {propertyBriefError&&<p role="alert" className="text-xs text-amber-200">{propertyBriefError}</p>}
        {!propertyBrief&&!propertyBriefError&&<p className="text-xs text-slate-300">Loading property correspondence summary…</p>}
        {propertyBrief&&<div className="space-y-2">
          <div className="grid grid-cols-2 gap-2"><div className="rounded-lg border border-white/15 p-2"><strong>{propertyBrief.portfolio_property_count}</strong><span className="ml-2 text-xs">Properties</span></div><div className="rounded-lg border border-white/15 p-2"><strong>{Object.values(propertyBrief.reviewed_correspondence_by_category||{}).reduce((a,b)=>a+b,0)}</strong><span className="ml-2 text-xs">Reviewed email references</span></div></div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ["Open projects",propertyBrief.operations_totals?.open_projects],
              ["Overdue projects",propertyBrief.operations_totals?.overdue_projects],
              ["Lease dates ≤60d",propertyBrief.operations_totals?.recorded_leases_ending_within_60_days],
            ].map(([label,n])=><div key={label} className="rounded-lg border border-white/15 p-2"><strong className="block text-sm">{n??"—"}</strong><span className="text-[10px] text-slate-400">{label}</span></div>)}
          </div>
          <p className="text-xs text-amber-200">{propertyBrief.coverage_note}</p>
          <div className="max-h-[45vh] space-y-2 overflow-auto overscroll-contain">{(propertyBrief.properties||[]).map(p=><button key={p.id} type="button" onClick={()=>navigate(p.detail_url)} className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/15 p-2 text-left text-xs"><span><strong className="block">{p.name}</strong><span className="text-slate-300">{p.correspondence_count} email references · {p.operations?.overdue_projects||0} overdue projects · {p.operations?.recorded_leases_ending_within_60_days||0} upcoming lease ends</span></span><ExternalLink size={14}/></button>)}</div>
          <p className="text-xs text-slate-400">Sarah's reviewed correspondence is advisory. Sydney should escalate unresolved inspections, rent discrepancies, legal deadlines or emergency work orders only after the relevant records are verified.</p>
        </div>}
      </section>
      <section className="sw-daily-connections mt-4 rounded-2xl border border-amber-400/20 bg-slate-900/50 p-3">
        <div className="sw-daily-drawer-heading"><strong>Connections</strong><button type="button" aria-label="Close connections" onClick={()=>setActiveDrawer(null)}><X size={19}/></button></div>
        <div className="flex items-center gap-2 text-sm font-bold text-amber-200"><Mail size={18}/> {!outlookStatus ? "Checking Outlook connection…" : outlookStatus.unavailable ? "Outlook status unavailable" : outlookStatus?.connected ? "Outlook connected to SYNC Mail Desk" : outlookStatus?.configured ? "Outlook ready to connect" : "Outlook not linked inside SyncWorks"}</div>
        <p className="mt-1 text-xs leading-5 text-slate-400">{!outlookStatus||outlookStatus.unavailable ? "Connection status is not yet verified." : outlookStatus?.connected ? "Outlook can be viewed on demand in Mail Desk. Automated daily email classification and scheduled brief delivery are not enabled yet." : "Outlook is available in ChatGPT, but the app needs its own authorized Microsoft connection before SYNC Assist can read your mailbox. Email and automatic brief delivery are not active here."}</p>
      </section>

      {data?.summary?.open===0 && <section className="sw-daily-diagnostics mt-4 rounded-2xl border border-cyan-400/25 bg-[#0a1830] p-4">
        <h2 className="text-base font-black text-cyan-100">Why is my task list empty?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-300">{data.data_diagnostics?.empty_reason || "No open tasks are currently available in this view."}</p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
          {[
            ["Owned businesses",data.data_diagnostics?.owned_businesses],
            ["Managed businesses",data.data_diagnostics?.managed_businesses_not_in_owner_scan],
            ["PM properties",data.data_diagnostics?.owned_properties],
          ].map(([label,n])=><div key={label} className="rounded-xl border border-white/10 p-2"><strong className="block text-lg text-white">{n ?? "—"}</strong><span className="text-slate-400">{label}</span></div>)}
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-400">Current scanner checks specific open/overdue records; recent service requests and tickets are limited to 30 days. Manager access does not automatically authorize financial scans.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={()=>navigate("/sync/assist")} className="min-h-10 rounded-xl border border-cyan-400/30 px-3 text-xs font-bold text-cyan-100">Check business connections</button>
          <button type="button" onClick={()=>setAdding(true)} className="min-h-10 rounded-xl border border-slate-600 px-3 text-xs font-bold text-white">Add my first task</button>
        </div>
      </section>}
      <section className="sw-daily-tasks mt-5">
        <div className="sw-daily-drawer-heading"><strong>Today’s priorities</strong><button type="button" aria-label="Close priorities" onClick={()=>setActiveDrawer(null)}><X size={19}/></button></div>
        <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-black">Your priorities</h2><label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={showAll} onChange={e=>setShowAll(e.target.checked)}/> Show completed</label></div>
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1">{FILTERS.map(v=><button key={v} type="button" onClick={()=>setFilter(v)} className={`min-h-10 shrink-0 rounded-xl border px-3 text-xs font-black ${filter===v?"border-cyan-400 bg-cyan-900/40 text-cyan-100":"border-slate-700 text-slate-400"}`}>{v[0]+v.slice(1).toLowerCase()}</button>)}</div>
        {visible.length===0 && <p className="rounded-xl border border-white/10 p-4 text-sm text-slate-400">{loading?"Loading your tasks…":"No matching tasks. Add a personal task or connect business records."}</p>}
        <div className="space-y-2">{visible.map(item=><article key={item.id} className="rounded-2xl border border-white/10 bg-slate-900/60 p-3">
          <div className="flex items-start gap-3">
            <button type="button" aria-label={item.status==="DONE"?"Reopen":"Mark complete"} disabled={loading} onClick={()=>update(item,item.status==="DONE"?"OPEN":"DONE")} className="mt-0.5 rounded-full p-2 text-cyan-300">{item.status==="DONE"?<CheckCircle2 size={22}/>:<Circle size={22}/>}</button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-wide"><span className={item.priority==="HIGH"?"text-amber-300":"text-cyan-300"}>{item.priority} priority</span><span className="text-slate-500">{item.category}</span><span className="text-slate-500">{item.source==="syncworks"?"SyncWorks":"My task"}</span></div>
              <h3 className={`mt-1 text-sm font-bold ${item.status==="DONE"?"text-slate-500 line-through":"text-white"}`}>{item.title}</h3>
              {ticketPath(item)&&<button type="button" onClick={()=>navigate(ticketPath(item))} className="sw-daily-record-link mt-2 inline-flex min-h-9 items-center gap-2 rounded-lg border border-cyan-400/40 px-3 text-xs font-bold text-cyan-100"><ExternalLink size={14}/> Review ticket</button>}
              {item.description && <p className="mt-1 text-xs leading-5 text-slate-400">{item.description}</p>}
              <div className="mt-2 flex gap-2">{item.status==="OPEN"?<button type="button" disabled={loading} onClick={()=>update(item,"SNOOZED")} className="flex min-h-9 items-center gap-1 rounded-lg border border-slate-700 px-3 text-xs text-slate-300"><Clock3 size={13}/> Snooze</button>:<button type="button" disabled={loading} onClick={()=>update(item,"OPEN")} className="min-h-9 rounded-lg border border-slate-700 px-3 text-xs text-slate-300">Reopen</button>}</div>
            </div>
          </div>
        </article>)}</div>
        {!showAll && (data?.items?.filter(i=>i.status==="OPEN" && (filter==="ALL" || i.category===filter)).length||0)>10 && <button onClick={()=>setShowAll(true)} className="mt-3 min-h-11 w-full rounded-xl border border-cyan-500/30 text-sm text-cyan-300">Show remaining tasks</button>}
      </section>
      <div className="sw-daily-monitoring mt-5 rounded-2xl border border-slate-700 p-4 text-xs leading-5 text-slate-400">
        <p className="font-bold text-cyan-200">Background monitoring</p>
        <p>Scanner: {data?.connections?.background_scanner==="recent_runs_verified"?"Recently verified":"Not verified"} · Morning email briefing: Not enabled.</p>
        <p className="mt-1">{data?.source_note}</p>
      </div>
    </div>
  </main>;
}
