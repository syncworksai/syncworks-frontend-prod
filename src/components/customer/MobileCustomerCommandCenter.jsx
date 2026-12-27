import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, CalendarDays, ChevronRight, ClipboardList, Inbox, LayoutGrid, ListTodo, Sparkles, WalletCards, Archive, RotateCcw, CheckCircle2, X, Newspaper, Settings, CloudSun, ListChecks, Mail, ClipboardCheck, SlidersHorizontal, NotebookText, UserRound, Users, BriefcaseBusiness, Dumbbell, Wallet, Trophy, ContactRound } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";
import { AVATARS,getAvatarPhotoForUser,getAvatarFallbackPhotoForUser } from "../sync/JarvisAvatar";
import "./MobileCustomerCommandCenter.css";
import {markWorkspaceTask} from "../../api/syncWorkspaceRecords";
import "./MobileAttentionTopV35.css";
import "./CustomerSimpleMobile.css";
import useSydneyLauncherAccess from "./useSydneyLauncherAccess";
import {quickUpdateLabel,todayCalendarSnapshot,homeTaskGlance} from "./customerMobileLayout.mjs";
import {weatherGlanceRain} from "../../api/currentWeatherSnapshot.mjs";
import {HOME_CARD_CHOICES,readHomeCards} from "./homeCardPreferences.mjs";
import {freeForecastLabel} from "../../api/freeHomeForecast.mjs";


export default function MobileCustomerCommandCenter({ name, brief, attentionCount, todayEvents, calendarEvents = [], openTickets, weather, weatherState, notifications = [], workout, minimums, businessConnected, pmConnected, tenantConnected, onNavigate, onOpenWorkspace, theme, attentionUserKey = "local", taskRows = [], founderPilot = false, snapshotStatus={}, onAskSydney, onRefresh }) {
  const {visible:sydneyLauncherVisible,verify:verifySydneyAccess}=useSydneyLauncherAccess();
  const {user}=useAuth();
  const cardsOwner=String(user?.id||"");
  const [cardSelection,setCardSelection]=useState(()=>readHomeCards(cardsOwner,window.localStorage));
  useEffect(()=>{const update=()=>setCardSelection(readHomeCards(cardsOwner,window.localStorage));update();const changed=e=>{if(String(e.detail?.owner)===cardsOwner)update()};window.addEventListener("sw:home-cards-change",changed);window.addEventListener("storage",update);return()=>{window.removeEventListener("sw:home-cards-change",changed);window.removeEventListener("storage",update)}},[cardsOwner]);
  const chiefPortrait=AVATARS.find(avatar=>avatar.role==="Chief of Staff")||AVATARS[0];
  const sydneyPhoto=getAvatarPhotoForUser(chiefPortrait,user);
  const sydneyFallback=getAvatarFallbackPhotoForUser(chiefPortrait,user);
  const [sydneyPhotoFailed,setSydneyPhotoFailed]=useState(false);
  useEffect(()=>setSydneyPhotoFailed(false),[sydneyPhoto,user?.id]);
  const [now, setNow] = useState(() => new Date());
  const [activePanel, setActivePanel] = useState(null);
  const homeRef=useRef(null);
  const attentionTrigger=useRef(null),attentionClose=useRef(null);
  useEffect(()=>{if(!activePanel)return;attentionClose.current?.focus();const key=e=>{if(e.key==="Escape")setActivePanel(null)};window.addEventListener("keydown",key);return()=>{window.removeEventListener("keydown",key);requestAnimationFrame(()=>attentionTrigger.current?.focus())}},[Boolean(activePanel)]);
  useEffect(()=>{
    const viewport=homeRef.current?.closest("[data-customer-mobile-home]");if(!viewport)return;
    let frame=0;
    const rect=selector=>{const el=document.querySelector(selector);if(!el)return null;const value=el.getBoundingClientRect();return value.width>0&&value.height>0&&window.getComputedStyle(el).display!=="none"?value:null;};
    const px=(key,value)=>{const next=Math.max(0,Math.round(value))+"px";if(viewport.style.getPropertyValue(key)!==next)viewport.style.setProperty(key,next);};
    const measure=()=>{frame=0;const top=rect("[data-syncworks-global-header]");const nav=rect("nav[data-simple-customer-nav],nav.sw-role-mobile-nav");if(top)px("--sw-simple-top",Math.max(top.bottom,window.visualViewport?.offsetTop||0));if(nav)px("--sw-simple-bottom",Math.max(0,innerHeight-nav.top)+6);else viewport.style.removeProperty("--sw-simple-bottom");};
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
  const calendarSnapshot=todayCalendarSnapshot(calendarEvents,now,snapshotStatus.calendar);
  const rainSummary=weatherState==="ready"?weatherGlanceRain(weather,now.getTime()):"";
  const freeForecast=weatherState==="forecast"?freeForecastLabel(weather,now.getTime()):null;
  const taskGlance=homeTaskGlance(taskRows,now,snapshotStatus.calendar);
  const tasksDetail=taskGlance.overdue>0?`${taskGlance.overdue} overdue · ${taskRows.length} open`:taskGlance.urgent>0?`${taskGlance.urgent} urgent · ${taskRows.length} open`:quickUpdateLabel(snapshotStatus.calendar,taskRows.length,"open task","open tasks");
  const quickUpdates=[
    {label:"Tasks",detail:tasksDetail,icon:ListChecks,tone:"tasks",route:"/customer/tasks"},
    {label:"Requests",detail:quickUpdateLabel(snapshotStatus.tickets,openTickets,"active request","active requests"),icon:ClipboardCheck,tone:"requests",route:"/customer/tickets"},
    {label:"Social",detail:"Groups & community",icon:Users,tone:"social",route:"/connect"},
    {label:"Business",detail:"Jobs, invoices & more",icon:BriefcaseBusiness,tone:"business",action:()=>onOpenWorkspace({area:"apps",group:"Business"})},
    ...cardSelection.map(id=>{const card=HOME_CARD_CHOICES.find(row=>row.id===id);const icons={fitness:Dumbbell,finance:Wallet,sports:Trophy,projects:BriefcaseBusiness,weather:CloudSun,contacts:ContactRound,inbox:Mail};return {...card,icon:icons[id],tone:id};}),
  ];
  return (
    <section ref={homeRef} className="sw-simple-mobile-home" data-simple-theme={theme} aria-label="Mobile customer home">
      <div className="sw-simple-home-content">
      <header className="sw-simple-home-heading">
        <div className="sw-simple-home-title"><h1>Home</h1><p className="sw-simple-greeting">Hi, {name}</p><p className="sw-simple-local-clock"><time dateTime={now.toISOString()}>{now.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})} · {now.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time></p></div><div className="sw-simple-home-actions">
        <button type="button" className="sw-simple-weather" onClick={()=>open(weatherState==="location_required"?"/profile?panel=location&return=%2Fcustomer":"/customer/weather")} aria-label={freeForecast?`Open weather; ${freeForecast.period} NWS Home forecast ${freeForecast.temperature}, ${freeForecast.condition}${freeForecast.rain?", "+freeForecast.rain:""}; fetched ${freeForecast.freshness}`:weatherState==="ready"&&Number.isFinite(weather?.current?.temp_f)?`Open weather, recent conditions ${Math.round(weather.current.temp_f)} degrees Fahrenheit`:weatherState==="location_required"?"Set a saved Home location in Profile for forecast":weatherState==="disabled"?"Open weather; automatic display off":"Open weather forecast"}><CloudSun size={19} aria-hidden="true"/><span>{freeForecast?freeForecast.temperature:weatherState==="ready"&&Number.isFinite(weather?.current?.temp_f)?`${Math.round(weather.current.temp_f)}°`:"Weather"}<small>{freeForecast?`${freeForecast.period} · ${freeForecast.condition}`:weatherState==="ready"?(weather?.current?.description||"Recent conditions"):weatherState==="disabled"?"Display off":weatherState==="location_required"?"Set Home in Profile":weatherState==="us_only"?"US forecast only":weatherState==="loading"?"Loading forecast…":"Forecast unavailable"}</small>{freeForecast?<><small className="sw-simple-weather-rain">{freeForecast.rain||"Precip. unavailable"}</small><small className="sw-simple-weather-source">Home · NWS · {freeForecast.freshness}</small></>:rainSummary?<small className="sw-simple-weather-rain">{rainSummary}</small>:null}</span></button>
        </div></header><div className="sw-simple-home-tools"><span>Quick access</span><button type="button" className="sw-simple-icon" onClick={()=>open("/customer/settings")} aria-label="Settings"><Settings size={18}/></button><button type="button" className="sw-simple-icon" onClick={()=>setActivePanel("brief")} aria-label="Daily Brief"><NotebookText size={18}/></button><button type="button" ref={attentionTrigger} className="sw-simple-icon" onClick={()=>setActivePanel("updates")} aria-label="Review alerts and updates"><Bell size={20}/>{attentionItems.length>0&&<span className="sw-simple-badge">{Math.min(99,attentionItems.length)}</span>}</button></div>
      <section className="sw-simple-updates" aria-label="Quick Updates">
        <div className="sw-simple-update-grid">{quickUpdates.map(({label,detail,icon:Icon,tone,route,action})=><button key={label} type="button" onClick={action||(()=>open(route))} data-tone={tone}><span className="sw-simple-app-icon"><Icon aria-hidden="true" size={22} strokeWidth={1.9}/></span><strong>{label}</strong><small>{detail}</small></button>)}</div>
      </section>
      <section className="sw-simple-calendar-snapshot" aria-label="Today's calendar snapshot">
        <header><h2><CalendarDays size={19} aria-hidden="true"/> Today's calendar</h2><button type="button" onClick={()=>open("/calendar")}>Open calendar <ChevronRight size={16}/></button></header>
        {calendarSnapshot.state==="ready"?<ul>{calendarSnapshot.events.map((event,index)=><li key={event.id||event.start_at+"-"+index}>{event.all_day?<span>All day</span>:<time dateTime={event.start_at}>{new Date(event.start_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time>}<span>{String(event.title||"Untitled event")}</span></li>)}</ul>:<p role="status">{calendarSnapshot.state==="loading"?"Loading your calendar…":calendarSnapshot.state==="unavailable"?"Calendar unavailable. Open calendar to check.":calendarSnapshot.state==="finished"?"No more events today.":"No events scheduled today."}</p>}
      </section>
      </div>
      {sydneyLauncherVisible&&<div className="sw-simple-sydney-footer"><button type="button" aria-label="Open Sydney conversation" title="Sydney" onClick={async()=>{if(await verifySydneyAccess())onAskSydney?.();}}>{sydneyPhoto&&!sydneyPhotoFailed?<img className="sw-simple-sydney-portrait" src={sydneyPhoto} alt="" onError={event=>{if(sydneyFallback&&event.currentTarget.src!==new URL(sydneyFallback,window.location.href).href)event.currentTarget.src=sydneyFallback;else setSydneyPhotoFailed(true)}}/>:<UserRound size={28} aria-hidden="true"/>}</button></div>}
      {activePanel && createPortal(<div data-attention-theme={theme} className="sw-mobile-sheet-backdrop sw-mobile-attention-top-backdrop" onClick={() => setActivePanel(null)} role="presentation">
        <div className="sw-mobile-sheet sw-mobile-attention-top-sheet" role="dialog" aria-modal="true" aria-label={activePanel === "archive" ? "Attention archive" : activePanel === "day" ? "Today's agenda" : activePanel === "brief" ? "Daily Brief" : "Needs attention"} onClick={e => e.stopPropagation()}>
          <div className="sw-mobile-sheet-head sw-mobile-attention-sticky-head">
            <strong>{activePanel === "day" ? "Your day" : activePanel === "archive" ? "Attention archive" : activePanel === "brief" ? "Daily Brief" : "Needs attention"}</strong>
            <button ref={attentionClose} type="button" onClick={() => setActivePanel(null)} aria-label="Close notifications"><X size={19}/></button>
          </div>
          <div className="sw-mobile-attention-scroll">
            {activePanel === "brief" ? <>
              <p className="sw-simple-brief-explainer">Your free daily overview from SyncWorks records. No AI credits used.</p>
              <p>{brief}</p>
              <button type="button" onClick={()=>setActivePanel("day")}>My day</button><button type="button" onClick={()=>open("/customer/weather")}>Weather</button><button type="button" onClick={onRefresh}>Refresh brief</button>
            </> : activePanel === "day" ? <>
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
                <strong>Tasks to complete {snapshotStatus.calendar!=="ready"?"(not verified)":""}</strong>
                <p>Complete here or open your full To-do list.</p>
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
