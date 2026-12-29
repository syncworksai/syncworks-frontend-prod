import React, {useEffect,useState} from "react";
import {Bell,BriefcaseBusiness,CalendarDays,ChevronRight,ClipboardCheck,CloudSun,Dumbbell,Inbox,LayoutGrid,ListChecks,NotebookText,RefreshCw,Sparkles,Users,Wallet,Trophy,ContactRound} from "lucide-react";
import {useAuth} from "../../auth/AuthContext";
import {quickUpdateLabel,todayCalendarSnapshot,homeTodayTaskCount,nextHomeAppointment} from "./customerMobileLayout.mjs";
import {homeWeatherGlance} from "./homeWeatherGlance.mjs";
import {HOME_CARD_CHOICES,readHomeCards} from "./homeCardPreferences.mjs";
import useSydneyLauncherAccess from "./useSydneyLauncherAccess";
import "./DesktopCustomerHome.css";

const cardIcons={fitness:Dumbbell,finance:Wallet,sports:Trophy,projects:BriefcaseBusiness,weather:CloudSun,contacts:ContactRound,inbox:Inbox};
const calendarTime=event=>event.all_day?"All day":new Date(event.start_at).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
export default function DesktopCustomerHome({name,theme,brief,snapshotStatus,calendarEvents,taskRows,openTickets,notifications,weather,weatherState,onNavigate,onOpenWorkspace,onRefresh}){
 const {user}=useAuth();
 const owner=String(user?.id||"");
 const {visible:sydneyVisible}=useSydneyLauncherAccess();
 const [now,setNow]=useState(()=>new Date());
 const [cards,setCards]=useState(()=>readHomeCards(owner,window.localStorage));
 useEffect(()=>{const update=()=>setCards(readHomeCards(owner,window.localStorage));update();const changed=e=>{if(String(e.detail?.owner)===owner)update()};window.addEventListener("sw:home-cards-change",changed);window.addEventListener("storage",update);return()=>{window.removeEventListener("sw:home-cards-change",changed);window.removeEventListener("storage",update)};},[owner]);
 useEffect(()=>{const tick=()=>setNow(new Date());const interval=window.setInterval(tick,30000);window.addEventListener("focus",tick);return()=>{window.clearInterval(interval);window.removeEventListener("focus",tick)};},[]);
 let localTasks=[];try{if(owner){const raw=JSON.parse(localStorage.getItem("syncworks.personal.tasks.v2."+encodeURIComponent(owner))||"[]");if(Array.isArray(raw))localTasks=raw;}}catch{}
 const calendar=todayCalendarSnapshot(calendarEvents,now,snapshotStatus.calendar);
 const next=calendar.state==="ready"&&calendar.events.length>=3?null:nextHomeAppointment(calendarEvents,now,snapshotStatus.calendar);
 const forecast=homeWeatherGlance(weatherState,weather,now.getTime());
 const shortcuts=[
  {label:"Tasks",detail:homeTodayTaskCount(taskRows,localTasks,now,snapshotStatus.tasks||snapshotStatus.calendar),icon:ListChecks,route:"/customer/tasks"},
  {label:"Requests",detail:quickUpdateLabel(snapshotStatus.tickets,openTickets,"active request","active requests"),icon:ClipboardCheck,route:"/customer/tickets"},
  {label:"Social",detail:"Groups & community",icon:Users,route:"/connect"},
  {label:"Business",detail:"Jobs, invoices & more",icon:BriefcaseBusiness,action:()=>onOpenWorkspace("business")},
  ...cards.map(id=>{const card=HOME_CARD_CHOICES.find(row=>row.id===id);return card?{...card,icon:cardIcons[id]||LayoutGrid}:null;}).filter(Boolean)
 ];
 return <main className="sw-desktop-home" data-desktop-home-theme={theme==="light"?"light":"glass"} aria-label="Personal desktop home">
  <div className="sw-desktop-home-inner">
   <header className="sw-desktop-home-heading">
    <div><h1>Home</h1><p>Hi, {name}</p><time dateTime={now.toISOString()}>{now.toLocaleDateString([],{weekday:"long",month:"long",day:"numeric"})} · {now.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}</time></div>
    <button className="sw-desktop-home-weather sw-desktop-home-panel" onClick={()=>onNavigate(weatherState==="location_required"?"/profile?panel=location&return=%2Fcustomer":"/customer/weather")} type="button" aria-label={forecast.label} title={forecast.label}>
     <CloudSun size={30} aria-hidden="true"/><div><strong>{forecast.temperature||"Weather"} <span>{forecast.condition}</span></strong><small>{[forecast.source,forecast.period,forecast.precip,forecast.freshness].filter(Boolean).join(" · ")}</small>{forecast.moisture&&<small>{[forecast.moisture.humidity&&"Humidity "+forecast.moisture.humidity,forecast.moisture.dewPoint&&"Dew "+forecast.moisture.dewPoint].filter(Boolean).join(" · ")}</small>}</div><ChevronRight size={18} aria-hidden="true"/>
    </button>
   </header>
   <nav className="sw-desktop-home-actions" aria-label="Quick navigation">
    <button type="button" className="sw-desktop-home-primary" onClick={()=>onNavigate("/customer?concierge=1")}><Sparkles size={20}/> Need Someone?</button>
    <button type="button" onClick={()=>onNavigate("/calendar")}><CalendarDays size={20}/> Calendar</button>
    <button type="button" onClick={()=>onNavigate("/customer/inbox")}><Inbox size={20}/> Inbox</button>
    <button type="button" onClick={()=>onOpenWorkspace("apps")}><LayoutGrid size={20}/> Apps</button>
    {sydneyVisible&&<button type="button" onClick={()=>onNavigate("/sync?return=%2Fcustomer")}><Sparkles size={20}/> Sydney</button>}
   </nav>
   <div className="sw-desktop-home-columns">
    <section className="sw-desktop-home-shortcuts" aria-label="Quick updates"><h2>Quick updates</h2><div className="sw-desktop-home-grid">{shortcuts.map(({label,detail,icon:Icon,route,action})=><button key={label} type="button" className="sw-desktop-home-panel sw-desktop-home-tile" onClick={action||(()=>onNavigate(route))}><Icon size={28} strokeWidth={1.8} aria-hidden="true"/><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={17} aria-hidden="true"/></button>)}</div>
     <section className="sw-desktop-home-panel sw-desktop-home-brief"><header><h2><NotebookText size={20}/> Daily Brief</h2><button type="button" onClick={onRefresh}><RefreshCw size={16}/> Refresh</button></header><p>{brief}</p><small>Based on your SyncWorks records. No AI credits used.</small></section>
    </section>
    <aside className="sw-desktop-home-side" aria-label="Schedule and reminders">
     <section className="sw-desktop-home-panel sw-desktop-home-calendar"><header><h2><CalendarDays size={20}/> Today's calendar</h2><button type="button" onClick={()=>onNavigate("/calendar")}>Open <ChevronRight size={16}/></button></header>
      {snapshotStatus.calendar==="stale"&&<p role="status">Last checked calendar · refreshing when available</p>}
      {calendar.state==="ready"?<ul>{calendar.events.map((event,index)=><li key={event.id||event.start_at+"-"+index}><small>{calendarTime(event)}</small><span>{event.title||"Untitled event"}</span></li>)}</ul>:<p role="status">{calendar.state==="loading"?"Loading your calendar…":calendar.state==="unavailable"?"Calendar unavailable. Open calendar to check.":calendar.state==="finished"?"No more events today.":"No events scheduled today."}</p>}
      {next&&<div className="sw-desktop-home-next"><small>Next · {new Date(next.start_at).toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"})}</small><strong>{next.title||"Untitled event"} · {calendarTime(next)}</strong></div>}
     </section>
     <section className="sw-desktop-home-panel sw-desktop-home-reminders"><header><h2><Bell size={20}/> Needs attention</h2><button type="button" onClick={()=>window.dispatchEvent(new Event("sync-assistant:open-alerts"))}>All alerts <ChevronRight size={16}/></button></header>
      {notifications.length?<ul>{notifications.map(item=><li key={item.id}><button type="button" onClick={()=>onNavigate(item.route)}>{item.label}<ChevronRight size={16}/></button></li>)}</ul>:<p role="status">{["calendar","tasks","tickets","invoices"].every(key=>snapshotStatus[key]==="ready")?"No Home reminders to review.":"Checking reminders from your connected records."}</p>}
     </section>
    </aside>
   </div>
  </div>
 </main>
}
