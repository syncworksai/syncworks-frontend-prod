import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {useLocation,useNavigate} from "react-router-dom";
import {AVATARS,getAvatarPhotoForUser,getAvatarFallbackPhotoForUser} from "../sync/JarvisAvatar";
import { Bell, CalendarDays, ChevronRight, ClipboardList, Inbox, LayoutGrid, ListTodo, Sparkles, WalletCards, Archive, RotateCcw, CheckCircle2, X, Newspaper, CloudSun, Sun, Cloud, CloudRain, CloudSnow, CloudLightning, CloudFog, Moon, ListChecks, Mail, ClipboardCheck, SlidersHorizontal, NotebookText, UserRound, Users, BriefcaseBusiness, Dumbbell, Wallet, Trophy, ContactRound, Utensils } from "lucide-react";
import { useAuth } from "../../auth/AuthContext";

import "./MobileCustomerCommandCenter.css";
import HomeProfilePhoto from "./HomeProfilePhoto";
import {markWorkspaceTask} from "../../api/syncWorkspaceRecords";
import "./MobileAttentionTopV35.css";
import "./CustomerSimpleMobile.css";
import useSydneyLauncherAccess from "./useSydneyLauncherAccess";
import SydneyQuickChat from "./SydneyQuickChat";
import SydneyFreeGuide from "./SydneyFreeGuide";
import {SYDNEY_PORTRAIT} from "../sync/sydneyPortrait.mjs";
import {getToken} from "../../api/client";
import {quickUpdateLabel,todayCalendarSnapshot,homeTaskGlance,homeTodayTaskCount,nextHomeAppointment,mobileBusinessChoices,homeGreeting} from "./customerMobileLayout.mjs";
import {homeWeatherGlance} from "./homeWeatherGlance.mjs";
import {sevenDayForecastRows} from "../../api/freeHomeForecast.mjs";




export default function MobileCustomerCommandCenter({ name, brief, canReviewWeatherTask = false, attentionCount, todayEvents, calendarEvents = [], openTickets, weather, weatherState, notifications = [], workout, minimums, businessConnected, pmConnected, tenantConnected, onNavigate, onOpenWorkspace, theme, attentionUserKey = "local", taskRows = [], founderPilot = false, snapshotStatus={}, onAskSydney, onRefresh }) {
  const {visible:sydneyLauncherVisible,free:sydneyFreeVerified}=useSydneyLauncherAccess();
  const {user,myBusinesses,setMode,setActiveBusinessId}=useAuth();
  const location=useLocation(),navigate=useNavigate();
  const businessChoices=mobileBusinessChoices(Array.isArray(myBusinesses)?myBusinesses.filter(row=>row?.workspace_hidden!==true):[]);
  const cardsOwner=String(user?.id||"");
  const quickOwnerRef=useRef(cardsOwner);quickOwnerRef.current=cardsOwner;
  const [sydneyQuick,setSydneyQuick]=useState(null);
  const [freeGuide,setFreeGuide]=useState(null);
  const quickSession=getToken();
  const quickCurrent=sydneyQuick?.owner===cardsOwner&&sydneyQuick?.session===quickSession?sydneyQuick:null;
  useEffect(()=>{setSydneyQuick(null);setFreeGuide(null)},[cardsOwner,quickSession]);
  function openSydneyQuick(){const owner=cardsOwner,session=getToken();if(!sydneyLauncherVisible||!owner||!session||owner!==quickOwnerRef.current||session!==getToken())return;setSydneyQuick(current=>current?.open&&current.owner===owner&&current.session===session?current:{owner,session,open:true,draft:current?.owner===owner&&current?.session===session?current.draft:"",receipt:current?.owner===owner&&current?.session===session?current.receipt:null});}
  const closeSydneyQuick=()=>setSydneyQuick(current=>current?{...current,open:false}:null);
  const chiefPortrait=AVATARS.find(avatar=>avatar.id==="executive-female");
  const sydneyPhoto=getAvatarPhotoForUser(chiefPortrait,user)||SYDNEY_PORTRAIT;
  const sydneyFallback=getAvatarFallbackPhotoForUser(chiefPortrait,user)||SYDNEY_PORTRAIT;
  const [sydneyPhotoFailed,setSydneyPhotoFailed]=useState(false);
  useEffect(()=>setSydneyPhotoFailed(false),[sydneyPhoto,user?.id]);
  const [now, setNow] = useState(() => new Date());
  const [activePanel, setActivePanel] = useState(null);
  const homeRef=useRef(null);
  const [headerAttentionSlot,setHeaderAttentionSlot]=useState(null);
  const attentionTrigger=useRef(null),attentionClose=useRef(null),attentionDialog=useRef(null),returnFocus=useRef(null);
  const [attentionPage,setAttentionPage]=useState(0);
  const showPanel=panel=>{setAttentionPage(0);setActivePanel(panel)};
  const closePanel=()=>{attentionDialog.current?.close();setActivePanel(null);};
  useEffect(()=>{const briefOpen=()=>showPanel("brief");window.addEventListener("sw:home-brief-open",briefOpen);return()=>window.removeEventListener("sw:home-brief-open",briefOpen)},[]);
  useEffect(()=>{const query=new URLSearchParams(location.search);if(query.get("brief")==="1"){showPanel("brief");query.delete("brief");navigate({pathname:location.pathname,search:query.toString(),hash:location.hash},{replace:true});}},[location.pathname,location.search,location.hash,navigate]);
  useEffect(()=>{if(!activePanel)return;returnFocus.current=document.activeElement;const dialog=attentionDialog.current;if(dialog&&!dialog.open)dialog.showModal();attentionClose.current?.focus();return()=>{if(dialog?.open)dialog.close();requestAnimationFrame(()=>returnFocus.current?.focus())}},[Boolean(activePanel)]);
  useEffect(()=>{
    const viewport=homeRef.current?.closest("[data-customer-mobile-home]");if(!viewport)return;
    let frame=0;
    const rect=selector=>{const el=document.querySelector(selector);if(!el)return null;const value=el.getBoundingClientRect();return value.width>0&&value.height>0&&window.getComputedStyle(el).display!=="none"?value:null;};
    const px=(key,value)=>{const next=Math.max(0,Math.round(value))+"px";if(viewport.style.getPropertyValue(key)!==next)viewport.style.setProperty(key,next);};
    const measure=()=>{frame=0;const slot=document.querySelector("[data-syncworks-global-header][data-phone-menu=true] [data-home-attention-slot]");setHeaderAttentionSlot(current=>current===slot?current:slot);const top=rect("[data-syncworks-global-header]");const nav=rect("nav[data-simple-customer-nav],nav.sw-role-mobile-nav");if(top)px("--sw-simple-top",Math.max(top.bottom,window.visualViewport?.offsetTop||0));if(nav)px("--sw-simple-bottom",Math.max(0,innerHeight-nav.top)+6);else viewport.style.removeProperty("--sw-simple-bottom");};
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
  const open = (route) => { returnFocus.current=null;closePanel(); onNavigate(route); };
  const attentionItems=notifications.filter(item=>!archivedNotices.some(row=>row.id===item.id));
  const calendarSnapshot=todayCalendarSnapshot(calendarEvents,now,snapshotStatus.calendar);
  const nextAppointment=calendarSnapshot.state==="ready"&&calendarSnapshot.events.length>=3?null:nextHomeAppointment(calendarEvents,now,snapshotStatus.calendar);
  const weatherCard=homeWeatherGlance(weatherState,weather,now.getTime());
  const weekRows=weatherState==="forecast"?sevenDayForecastRows(weather,now.getTime()):[];
  const WeatherIcon=({sun:Sun,cloud:Cloud,rain:CloudRain,snow:CloudSnow,storm:CloudLightning,fog:CloudFog,moon:Moon,mixed:CloudSun})[weatherCard.icon]||CloudSun;
  const taskGlance=homeTaskGlance(taskRows,now,snapshotStatus.tasks||snapshotStatus.calendar);
  let localTasks=[];try{if(cardsOwner){const value=JSON.parse(localStorage.getItem("syncworks.personal.tasks.v2."+encodeURIComponent(cardsOwner))||"[]");if(Array.isArray(value))localTasks=value;}}catch{}
  const tasksDetail=homeTodayTaskCount(taskRows,localTasks,now,snapshotStatus.tasks||snapshotStatus.calendar);
  function selectBusiness(id){
    if(!cardsOwner||!getToken()||!businessChoices.some(row=>row.id===String(id)))return;
    setActiveBusinessId?.(String(id));setMode?.("SBO");open("/sbo");
  }
  function openBusinesses(){
    if(businessChoices.length===1)selectBusiness(businessChoices[0].id);
    else showPanel("businesses");
  }
  const quickUpdates=[
    {label:"Requests",detail:quickUpdateLabel(snapshotStatus.tickets,openTickets,"active request","active requests"),icon:ClipboardCheck,tone:"requests",route:"/customer/tickets"},
    {label:"Business",detail:businessChoices.length?businessChoices.length+" workspace"+(businessChoices.length===1?"":"s"):"My businesses",icon:BriefcaseBusiness,tone:"business",action:openBusinesses},
    {label:"Workout",detail:"Training & fitness",icon:Dumbbell,tone:"fitness",route:"/customer/health?focus=workout"},
    {label:"Nutrition",detail:"Meals & goals",icon:Utensils,tone:"nutrition",route:"/customer/health?focus=nutrition"},
    {label:"Finance",detail:"Money & budget",icon:Wallet,tone:"finance",route:"/customer/finance"},
    {label:"Social",detail:"Groups & community",icon:Users,tone:"social",route:"/connect"},
  ];
  const listItems=activePanel==="archive"?[...archivedNotices].reverse():activePanel==="tasks"?taskRows:attentionItems;
  const pageCount=Math.max(1,Math.ceil(listItems.length/3)),pageIndex=Math.min(attentionPage,pageCount-1);
  const pageItems=listItems.slice(pageIndex*3,pageIndex*3+3);
  const panelTitle=({archive:"Attention archive",day:"Your day",brief:"Daily Brief",tasks:"Tasks to complete",reminders:"Reminders",updates:"Needs attention",businesses:"My businesses",weather:"7-day forecast"})[activePanel];
  const showSyncAlerts=()=>{returnFocus.current=null;closePanel();requestAnimationFrame(()=>window.dispatchEvent(new Event("sync-assistant:open-alerts")));};
  const attentionButton=<button type="button" ref={attentionTrigger} className="sw-simple-icon sw-home-header-attention" onClick={()=>showPanel("updates")} aria-label="Review alerts and updates"><Bell size={20} aria-hidden="true"/>{attentionItems.length>0&&<span className="sw-simple-badge">{Math.min(99,attentionItems.length)}</span>}</button>;
  return (
    <section ref={homeRef} className="sw-simple-mobile-home" data-simple-theme={theme} aria-label="Mobile customer home">
      {headerAttentionSlot&&createPortal(attentionButton,headerAttentionSlot)}
      <div className="sw-simple-home-content">
      <header className="sw-simple-home-heading">
        <div className="sw-simple-home-title"><h1 className="sw-home-photo-mobile-heading"><span>{homeGreeting(now)},</span><span className="sw-home-name-row"><span title={name}>{name}</span><HomeProfilePhoto name={name} owner={cardsOwner} onOpen={()=>open("/profile")}/></span></h1><p className="sw-simple-local-clock"><time dateTime={now.toISOString()}>{now.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})} · {now.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time></p></div><div className="sw-simple-home-actions">
        <button type="button" className="sw-simple-weather" data-weather-kind={weatherCard.kind} data-weather-moisture={weatherCard.moisture||weatherCard.wind?"true":undefined} onClick={()=>showPanel("weather")} aria-label={`Open 7-day forecast. ${weatherCard.label}`} title="Open 7-day forecast">
          <span className="sw-weather-main"><WeatherIcon size={19} strokeWidth={1.8} aria-hidden="true"/>{weatherCard.temperature?<><strong className="sw-weather-temperature">{weatherCard.temperature}</strong><span className="sw-weather-condition">{weatherCard.condition}</span></>:<strong className="sw-weather-status">Weather</strong>}</span>
          {weatherCard.temperature?<><span className="sw-weather-sub"><span>{weatherCard.period}</span>{weatherCard.precip&&<b>{weatherCard.precip}</b>}</span><span className="sw-weather-meta"><span>{weatherCard.source}</span><span>{weatherCard.freshness}</span></span>{(weatherCard.moisture||weatherCard.wind)&&<span className="sw-weather-moisture">{weatherCard.moisture?.humidity&&<span>Humidity {weatherCard.moisture.humidity}</span>}{weatherCard.moisture?.dewPoint&&<span>Dew {weatherCard.moisture.dewPoint}</span>}{weatherCard.wind&&<span>Wind {weatherCard.wind}</span>}</span>}</>:<><span className="sw-weather-sub sw-weather-status-line"><span>{weatherCard.condition}</span></span><span className="sw-weather-meta"><span>{weatherCard.period}</span></span></>}
        </button>
        </div></header>{!headerAttentionSlot&&attentionButton}
      <section className="sw-simple-calendar-snapshot" aria-label="Today's calendar snapshot" onClick={event=>{if(!event.target.closest("button"))open("/calendar")}}>
        <header><h2><CalendarDays size={19} aria-hidden="true"/> Today's calendar</h2><button type="button" onClick={()=>open("/calendar")}>Open calendar <ChevronRight size={16}/></button></header>
        {snapshotStatus.calendar==="stale"?<p role="status">Last checked calendar · refreshing when available</p>:null}
        {calendarSnapshot.state==="ready"?<ul>{calendarSnapshot.events.map((event,index)=><li key={event.id||event.start_at+"-"+index}>{event.all_day?<span>All day</span>:<time dateTime={event.start_at}>{new Date(event.start_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</time>}<span>{String(event.title||"Untitled event")}</span></li>)}</ul>:<p role="status">{calendarSnapshot.state==="loading"?"Loading your calendar…":calendarSnapshot.state==="unavailable"?"Calendar unavailable. Open calendar to check.":calendarSnapshot.state==="finished"?"No more events today.":"No events scheduled today."}</p>}
        {nextAppointment?<div className="sw-simple-next-event"><span>Next · {new Date(nextAppointment.start_at).toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})}</span><strong>{String(nextAppointment.title||"Untitled event")}{nextAppointment.all_day?" · All day":" · "+new Date(nextAppointment.start_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</strong></div>:null}
      </section>
      <section className="sw-simple-updates" aria-label="Quick Updates">
        <div className="sw-simple-update-grid">{quickUpdates.map(({label,detail,icon:Icon,tone,route,action})=><button key={label} type="button" onClick={action||(()=>open(route))} data-tone={tone}><span className="sw-simple-app-icon"><Icon aria-hidden="true" size={22} strokeWidth={1.9}/></span><strong>{label}</strong><small>{detail}</small></button>)}</div>
      </section>
      </div>
      {sydneyLauncherVisible&&<div className="sw-simple-sydney-footer"><button type="button" aria-label="Open Sydney conversation" title="Sydney" onClick={openSydneyQuick}>{sydneyPhoto&&!sydneyPhotoFailed?<img className="sw-simple-sydney-portrait" src={sydneyPhoto} alt="" onError={event=>{if(sydneyFallback&&event.currentTarget.src!==new URL(sydneyFallback,window.location.href).href)event.currentTarget.src=sydneyFallback;else setSydneyPhotoFailed(true)}}/>:<UserRound size={28} aria-hidden="true"/>}</button></div>}
      {sydneyFreeVerified&&<div className="sw-simple-sydney-footer sw-simple-sydney-free"><button type="button" aria-label="Meet Sydney, free SyncWorks guide" onClick={()=>{if(cardsOwner&&quickSession&&quickSession===getToken())setFreeGuide({owner:cardsOwner,session:quickSession})}}><Sparkles size={19}/><span><strong>Meet Sydney</strong><small>Free setup &amp; navigation help</small></span><ChevronRight size={16}/></button></div>}
      {sydneyFreeVerified&&freeGuide?.owner===cardsOwner&&freeGuide?.session===quickSession&&<SydneyFreeGuide key={cardsOwner} portrait={SYDNEY_PORTRAIT} onDismiss={()=>setFreeGuide(null)} onViewPlans={()=>{setFreeGuide(null);open("/upgrade?product=assistant")}}/>}
      {activePanel && createPortal(<dialog ref={attentionDialog} data-attention-theme={theme} className="sw-home-attention-dialog" aria-labelledby="sw-home-attention-title" onCancel={e=>{e.preventDefault();closePanel()}} onClick={e=>{if(e.target===e.currentTarget)closePanel()}}>
        <div className="sw-home-attention-inner">
          <header className="sw-home-attention-head"><div>{!["updates","brief","businesses","weather"].includes(activePanel)&&<button type="button" aria-label="Back to attention" onClick={()=>showPanel("updates")}>‹</button>}<h2 id="sw-home-attention-title">{panelTitle}</h2></div><button ref={attentionClose} type="button" onClick={closePanel} aria-label={activePanel==="businesses"?"Close businesses":activePanel==="brief"?"Close Daily Brief":activePanel==="weather"?"Close weather forecast":"Close notifications"}><X size={19}/></button></header>
          <div className="sw-home-attention-body">
            {activePanel==="weather"?<div className="sw-home-seven-day"><p>{weatherState==="forecast"&&weather?.locationCity?`Saved location: ${weather.locationCity}`:"Saved-location forecast"} · Free</p>{weekRows.length?<> <p>Forecast high and overnight low when available. Temperatures in °F; precip. shows the highest available period chance.</p><ul aria-label="Seven-day forecast">{weekRows.map(row=><li key={row.key}><div><strong>{row.label}</strong><span>{row.available?(row.condition?`${row.period}: ${row.condition}`:"Conditions unavailable"):"Forecast unavailable"}</span></div><div className="sw-home-week-values"><strong aria-label={`High ${row.high===null?"unavailable":Math.round(row.high)+" degrees Fahrenheit"}, low ${row.low===null?"unavailable":Math.round(row.low)+" degrees Fahrenheit"}`}>H {row.high===null?"—":Math.round(row.high)+"°"} / L {row.low===null?"—":Math.round(row.low)+"°"}</strong>{row.rain!==null&&<small>Precip. {Math.round(row.rain)}%</small>}{row.wind&&<small>{row.period} wind {row.wind}</small>}</div></li>)}</ul></>:<p role="status">{weatherState==="loading"?"Forecast is loading…":weatherState==="disabled"?"Weather display is turned off.":weatherState==="location_required"?"Choose a saved Home location for the free forecast.":weatherState==="us_only"?"The free forecast is available for U.S. locations only.":"The seven-day forecast is not available right now."}</p>}{weatherState==="location_required"&&<button type="button" onClick={()=>open("/profile?panel=location&return=%2Fcustomer")}>Set Home location <ChevronRight size={16}/></button>}{weatherState==="disabled"&&<button type="button" onClick={()=>open("/profile")}>Weather preferences <ChevronRight size={16}/></button>}</div>:activePanel==="businesses"?<div className="sw-home-business-list">{businessChoices.length?businessChoices.map(row=><button type="button" key={row.id} onClick={()=>selectBusiness(row.id)}><BriefcaseBusiness size={18}/><span>{row.name}</span><ChevronRight size={16}/></button>):<><p>No connected businesses are available. Create or connect a business to open its dashboard.</p><button type="button" onClick={()=>open("/onboarding/business")}>Add a business <ChevronRight size={16}/></button></>}</div>:activePanel==="brief"?<>
              <p className="sw-simple-brief-explainer">Your free daily overview from SyncWorks records. No AI credits used.</p><p>{brief}</p>
              <div className="sw-home-attention-grid"><button type="button" onClick={()=>showPanel("day")}>My day</button><button type="button" onClick={()=>open("/customer/weather")}>Weather</button>{canReviewWeatherTask&&<button type="button" onClick={()=>open("/customer/tasks")}>Review weather-related task</button>}<button type="button" onClick={onRefresh}>Refresh brief</button></div>
            </>:activePanel==="day"?<>
              <p>{snapshotStatus.calendar==="ready"?(todayEvents?`${todayEvents} calendar event(s) today.`:"No events on your calendar today."):"Calendar is not verified yet. Open the calendar to check."}</p>
              <div className="sw-home-attention-grid"><button type="button" onClick={()=>open("/calendar")}><CalendarDays size={18}/> Open calendar</button><button type="button" onClick={()=>open("/customer/tasks")}><LayoutGrid size={18}/> Open to-dos</button></div>
            </>:activePanel==="updates"?<>
              <p className="sw-home-attention-intro">{attentionItems.length} Home reminder{attentionItems.length===1?"":"s"} to review</p>
              <div className="sw-home-attention-grid">
                <button type="button" onClick={()=>showPanel("reminders")}><Bell size={18}/><strong>Reminders</strong><small>{attentionItems.length} to review</small></button>
                <button type="button" onClick={()=>showPanel("tasks")}><ListChecks size={18}/><strong>Tasks</strong><small>{snapshotStatus.tasks==="ready"?`${taskRows.length} open`:"Not verified"}</small></button>
                <button type="button" onClick={()=>showPanel("archive")}><Archive size={18}/><strong>Archive</strong><small>{archivedNotices.length} saved</small></button>
                <button type="button" onClick={showSyncAlerts}><Bell size={18}/><strong>All SYNC alerts</strong><small>View inbox</small></button>
              </div>
              <div className="sw-home-attention-links"><button type="button" onClick={()=>open("/customer/tasks")}>To-do list <ChevronRight size={14}/></button><button type="button" onClick={()=>open("/calendar")}>Upcoming calendar <ChevronRight size={14}/></button><button type="button" onClick={()=>open("/customer/finance")}>Finance & payments <ChevronRight size={14}/></button></div>
            </>:<>
              <p className="sw-home-attention-intro">{activePanel==="archive"?"Restore dismissed reminders. Actual records are unchanged.":activePanel==="tasks"?"Complete verified tasks here or open the full To-do list.":"Dismissed reminders go to Archive. Actual tasks, appointments and bills stay unchanged."}</p>
              {activePanel==="tasks"&&taskError&&<p role="alert">{taskError}</p>}
              {pageItems.length?pageItems.map(item=><div className="sw-home-attention-row" key={item.id}>
                {activePanel==="tasks"?<span>{item.title}</span>:<button type="button" className="sw-home-attention-row-label" onClick={()=>open(item.route)}>{item.label}<ChevronRight size={14}/></button>}
                {activePanel==="tasks"?<button type="button" data-semantic="complete" disabled={taskBusy===item.id||snapshotStatus.tasks!=="ready"} onClick={()=>finishTask(item)} aria-label={`Complete ${item.title}`}><CheckCircle2 size={18}/></button>:activePanel==="archive"?<button type="button" onClick={()=>restoreAttention(item.id)} aria-label={`Restore ${item.label}`}><RotateCcw size={17}/></button>:<button type="button" onClick={()=>archiveAttention(item)} aria-label={`Dismiss ${item.label} to archive`}><Archive size={17}/></button>}
              </div>):<p>{activePanel==="archive"?"No archived reminders.":activePanel==="tasks"?"No tasks from the available records.":"No reminders from the available records."}</p>}
            </>}
          </div>
          {["archive","tasks","reminders"].includes(activePanel)&&<footer className="sw-home-attention-footer"><div className="sw-home-attention-pager"><button type="button" disabled={pageIndex===0} onClick={()=>setAttentionPage(pageIndex-1)}>Previous</button><span>{pageIndex+1} / {pageCount}</span><button type="button" disabled={pageIndex+1>=pageCount} onClick={()=>setAttentionPage(pageIndex+1)}>Next</button></div>{activePanel==="reminders"&&attentionItems.length>0&&<button type="button" onClick={()=>archiveAll(attentionItems)}>Archive all reminders</button>}{activePanel==="tasks"&&<button type="button" onClick={()=>open("/customer/tasks")}>Open To-do list</button>}</footer>}
        </div>
      </dialog>,document.body)}

      {sydneyLauncherVisible&&quickCurrent?.open&&<SydneyQuickChat key={cardsOwner} owner={cardsOwner} session={quickCurrent.session} portrait={sydneyPhotoFailed?sydneyFallback:sydneyPhoto} draft={quickCurrent.draft} receipt={quickCurrent.receipt} setReceipt={receipt=>setSydneyQuick(current=>current?.owner===cardsOwner&&current?.session===getToken()?{...current,receipt}:current)} setDraft={draft=>setSydneyQuick(current=>current?.owner===cardsOwner&&current?.session===getToken()?{...current,draft}:current)} onDismiss={closeSydneyQuick} onExpand={draft=>{closeSydneyQuick();onAskSydney?.(draft)}}/>}
    </section>
  );
}
