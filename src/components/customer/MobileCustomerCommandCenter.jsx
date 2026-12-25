import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, CalendarDays, ChevronRight, ClipboardList, Inbox, LayoutGrid, ListTodo, Plus, Search, ArrowUpRight, Sparkles, WalletCards, Archive, RotateCcw, CheckCircle2, X, Settings, Users } from "lucide-react";
import "./MobileCustomerCommandCenter.css";
import {markWorkspaceTask} from "../../api/syncWorkspaceRecords";
import "./MobileAttentionTopV35.css";
import "./CustomerSimpleMobile.css";
import {quickUpdateLabel} from "./customerMobileLayout.mjs";


export default function MobileCustomerCommandCenter({ name, brief, attentionCount, todayEvents, calendarEvents = [], openTickets, weather, weatherState, notifications = [], workout, minimums, businessConnected, pmConnected, tenantConnected, onNavigate, onOpenWorkspace, theme, attentionUserKey = "local", taskRows = [], founderPilot = false, snapshotStatus={}, onAskSydney, onRefresh }) {
  const [now, setNow] = useState(() => new Date());
  const [activePanel, setActivePanel] = useState(null);
  const [sydneyDraft,setSydneyDraft]=useState("");
  const [appsQuery,setAppsQuery]=useState("");
  const [inboxCount,setInboxCount]=useState(null);
  const homeRef=useRef(null);
  useEffect(()=>{
    const onCount=event=>{if(String(event.detail?.owner)!==String(attentionUserKey)||event.detail?.scope!=="PERSONAL")return;setInboxCount(event.detail.available&&Number.isFinite(event.detail.count)?event.detail.count:null)};
    setInboxCount(null);window.addEventListener("syncworks:mobile-inbox-count",onCount);window.dispatchEvent(new Event("syncworks:request-mobile-inbox-count"));
    return()=>window.removeEventListener("syncworks:mobile-inbox-count",onCount);
  },[attentionUserKey]);
  useEffect(()=>{
    const viewport=homeRef.current?.closest("[data-customer-mobile-home]");if(!viewport)return;
    let frame=0;
    const rect=selector=>{const el=document.querySelector(selector);if(!el)return null;const value=el.getBoundingClientRect();return value.width>0&&value.height>0&&window.getComputedStyle(el).display!=="none"?value:null;};
    const px=(key,value)=>{const next=Math.max(0,Math.round(value))+"px";if(viewport.style.getPropertyValue(key)!==next)viewport.style.setProperty(key,next);};
    const measure=()=>{frame=0;const top=rect("[data-syncworks-global-header]");const nav=rect("nav[data-simple-customer-nav]");if(top)px("--sw-simple-top",top.bottom);if(nav)px("--sw-simple-bottom",Math.max(0,innerHeight-nav.top)+6);else viewport.style.removeProperty("--sw-simple-bottom");};
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
    measure();window.addEventListener("resize",schedule);window.visualViewport?.addEventListener("resize",schedule);
    const mutations=new MutationObserver(schedule);mutations.observe(document.body,{childList:true,subtree:true});
    return()=>{window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);mutations.disconnect();if(frame)cancelAnimationFrame(frame)};
  },[]);
  const [taskError,setTaskError]=useState(""),[taskBusy,setTaskBusy]=useState(null);
  async function finishTask(item){setTaskBusy(item.id);setTaskError("");try{await markWorkspaceTask(item,"DONE");}catch{setTaskError("Could not save task completion. Try again.");}finally{setTaskBusy(null);}}
  const archiveKey = `sw_home_attention_archive_v1:${attentionUserKey}`;
  const [archivedNotices, setArchivedNotices] = useState(() => {
    try { const rows = JSON.parse(localStorage.getItem(archiveKey) || "[]"); return Array.isArray(rows) ? rows : []; }
    catch { return []; }
  });
  useEffect(() => {
    try { const rows = JSON.parse(localStorage.getItem(archiveKey) || "[]"); setArchivedNotices(Array.isArray(rows) ? rows : []); }
    catch { setArchivedNotices([]); }
  }, [archiveKey]);
  function storeArchived(next) {
    setArchivedNotices(next);
    try { localStorage.setItem(archiveKey, JSON.stringify(next)); } catch { /* optional storage */ }
  }
  function archiveAttention(item) {
    storeArchived([...archivedNotices.filter(row => row.id !== item.id), { ...item, archived_at: new Date().toISOString() }].slice(-100));
  }
  function archiveAll(items) {
    const byId = new Map(archivedNotices.map(item => [item.id, item]));
    for (const item of items) byId.set(item.id, { ...item, archived_at: new Date().toISOString() });
    storeArchived([...byId.values()].slice(-100));
  }
  function restoreAttention(id) { storeArchived(archivedNotices.filter(item => item.id !== id)); }

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 15000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", tick); document.removeEventListener("visibilitychange", tick); };
  }, []);
  const open = (route) => { setActivePanel(null); onNavigate(route); };
  const attentionItems=notifications.filter(item=>!archivedNotices.some(row=>row.id===item.id));
  const quickUpdates=[
    {label:"Tasks",detail:quickUpdateLabel(snapshotStatus.calendar,taskRows.length,"open task","open tasks"),icon:ListTodo,tone:"tasks",route:"/customer/tasks"},
    {label:"Calendar",detail:quickUpdateLabel(snapshotStatus.calendar,todayEvents,"event today","events today"),icon:CalendarDays,tone:"calendar",route:"/calendar"},
    {label:"Inbox",detail:inboxCount===null?"Open messages":`${inboxCount} unread`,icon:Inbox,tone:"inbox",route:"/customer/inbox"},
    {label:"Requests",detail:quickUpdateLabel(snapshotStatus.tickets,openTickets,"active request","active requests"),icon:ClipboardList,tone:"requests",route:"/customer/tickets"},
  ];
  return (
    <section ref={homeRef} className="sw-simple-mobile-home" data-simple-theme={theme} aria-label="Mobile customer home">
      <header className="sw-simple-home-heading">
        <div><h1>Home</h1><p>Hi, {name} · {now.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})}</p></div>
        <button type="button" className="sw-simple-icon" onClick={()=>setActivePanel("updates")} aria-label="Review alerts and updates"><Bell size={20}/>{attentionItems.length>0&&<span className="sw-simple-badge">{Math.min(99,attentionItems.length)}</span>}</button>
      </header>
      <button type="button" className="sw-simple-need" onClick={()=>open("/customer?concierge=1")}><Plus size={21}/><span><strong>Need Someone?</strong><small>Request a service in seconds</small></span><ChevronRight size={20}/></button>
      <form className="sw-simple-ask" onSubmit={event=>{event.preventDefault();onAskSydney?.(sydneyDraft.trim());}}>
        <Sparkles size={20} aria-hidden="true"/><input aria-label="Ask Sydney" placeholder="Ask Sydney…" value={sydneyDraft} maxLength={3000} onChange={event=>setSydneyDraft(event.target.value)}/>
        <button type="submit" aria-label="Open Sydney conversation with draft"><ArrowUpRight size={21}/></button>
      </form>
      <section className="sw-simple-updates" aria-label="Quick Updates">
        <h2>Quick Updates</h2>
        <div className="sw-simple-update-grid">{quickUpdates.map(({label,detail,icon:Icon,tone,route})=><button key={label} type="button" onClick={()=>open(route)} data-tone={tone}><Icon aria-hidden="true" size={20}/><strong>{label}</strong><small>{detail}</small></button>)}</div>
      </section>
      <form className="sw-simple-app-search" onSubmit={event=>{event.preventDefault();onOpenWorkspace({area:"apps",query:appsQuery.trim()});}}>
        <Search size={20} aria-hidden="true"/><input aria-label="Search apps" placeholder="Search apps…" value={appsQuery} maxLength={100} onChange={event=>setAppsQuery(event.target.value)}/><button type="submit" aria-label="Open Apps search">Apps <ChevronRight size={16}/></button>
      </form>
      <details className="sw-simple-brief"><summary><Sparkles size={16}/> Daily brief <ChevronRight size={16}/></summary>
        <p>{brief}</p>
        <div className="sw-simple-brief-actions"><button type="button" onClick={()=>setActivePanel("day")}>My day</button><button type="button" onClick={()=>setActivePanel("updates")}>Review updates</button><button type="button" onClick={()=>open("/customer/weather")}>Weather</button><button type="button" onClick={onRefresh}>Refresh</button></div>
      </details>
      <div className="sw-simple-more"><button type="button" onClick={()=>onOpenWorkspace("appearance")}><Settings size={16}/> Settings</button><button type="button" onClick={()=>onOpenWorkspace("office")}><LayoutGrid size={16}/> Office</button><button type="button" onClick={()=>window.dispatchEvent(new Event("sw:mobile-ai-team-open"))}><Users size={16}/> AI team</button></div>
      {activePanel && createPortal(<div className="sw-mobile-sheet-backdrop sw-mobile-attention-top-backdrop" onClick={() => setActivePanel(null)} role="presentation">
        <div className="sw-mobile-sheet sw-mobile-attention-top-sheet" role="dialog" aria-modal="true" aria-label={activePanel === "archive" ? "Attention archive" : activePanel === "day" ? "Today's agenda" : "Needs attention"} onClick={e => e.stopPropagation()}>
          <div className="sw-mobile-sheet-head sw-mobile-attention-sticky-head">
            <strong>{activePanel === "day" ? "Your day" : activePanel === "archive" ? "Attention archive" : "Needs attention"}</strong>
            <button type="button" onClick={() => setActivePanel(null)} aria-label="Close notifications"><X size={19}/></button>
          </div>
          <div className="sw-mobile-attention-scroll">
            {activePanel === "day" ? <>
              <p>{snapshotStatus.calendar==="ready"?(todayEvents ? `${todayEvents} calendar event(s) today.` : "No events on your calendar today."):"Calendar is not verified yet. Open the calendar to check."}</p>
              <button type="button" onClick={() => open("/calendar")}><CalendarDays size={18}/> Open calendar</button>
              <button type="button" onClick={() => open("/customer/tasks")}><LayoutGrid size={18}/> Open to-dos</button>
            </> : activePanel === "archive" ? <>
              <p>Archived reminders remain here until restored. Your actual appointments, tasks, and payment records are unchanged.</p>
              {archivedNotices.length ? [...archivedNotices].reverse().map(item =>
                <div className="sw-mobile-attention-entry" key={item.id}>
                  <button type="button" className="sw-mobile-attention-entry-label" onClick={() => open(item.route)}>{item.label}<ChevronRight size={14}/></button>
                  <button type="button" className="sw-mobile-attention-dismiss" aria-label={`Restore ${item.label}`} onClick={() => restoreAttention(item.id)}><RotateCcw size={17}/></button>
                </div>
              ) : <p>No archived reminders.</p>}
              <button type="button" className="sw-mobile-attention-archive-link" onClick={() => setActivePanel("updates")}>Back to attention</button>
            </> : <>
              <div className="sw-mobile-attention-toolbar">
                <span>{attentionItems.length} to review</span>
                <button type="button" onClick={() => setActivePanel("archive")}><Archive size={15}/> Archive ({archivedNotices.length})</button>
                {attentionItems.length > 0 && <button type="button" onClick={() => archiveAll(attentionItems)}>Clear All</button>}
              </div>
              <div className="sw-mobile-task-attention">
                <strong>Open to-dos ({snapshotStatus.calendar==="ready"?taskRows.length:"not verified"})</strong>
                <p>Uncompleted tasks stay open tomorrow. Complete them here, or open your full To-do list.</p>
                {taskError&&<p role="alert">{taskError}</p>}
                {taskRows.slice(0,8).map(task=><div className="sw-mobile-attention-entry" key={task.id}>
                  <span className="sw-mobile-attention-entry-label">{task.title}</span>
                  <button type="button" className="sw-mobile-attention-dismiss" disabled={taskBusy===task.id} onClick={()=>finishTask(task)} aria-label={`Complete ${task.title}`}><CheckCircle2 size={18}/></button>
                </div>)}
              </div>
              {attentionItems.length ? attentionItems.map(item =>
                <div className="sw-mobile-attention-entry" key={item.id}>
                  <button type="button" className="sw-mobile-attention-entry-label" onClick={() => open(item.route)}>{item.label}<ChevronRight size={14}/></button>
                  <button type="button" className="sw-mobile-attention-dismiss" aria-label={`Dismiss ${item.label} to archive`} title="Archive reminder" onClick={() => archiveAttention(item)}><X size={17}/></button>
                </div>
              ) : <p>No reminders from the available records. Check Archive to review dismissed reminders.</p>}
              <button type="button" onClick={()=>{setActivePanel(null);window.dispatchEvent(new Event("sync-assistant:open-alerts"));}}><Bell size={18}/> All SYNC alerts</button>
              <p className="sw-mobile-attention-footnote">Dismiss and Clear All archive only these Home reminders; they never complete tasks, cancel events, or resolve bills.</p>
              <button type="button" onClick={() => open("/customer/tasks")}><LayoutGrid size={18}/> To-do list</button>
              <button type="button" onClick={() => open("/calendar")}><CalendarDays size={18}/> Upcoming calendar</button>
              <button type="button" onClick={() => open("/customer/finance")}><WalletCards size={18}/> Finance & payments</button>
            </>}
          </div>
        </div>
      </div>, document.body)}

    </section>
  );
}
