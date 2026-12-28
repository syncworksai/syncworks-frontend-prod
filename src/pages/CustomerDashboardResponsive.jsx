import "../components/customer/DesktopCustomerCockpit.css";
import "../components/customer/DesktopTeamDockV29.css";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {createPortal} from "react-dom";
import "../styles/personalMidnight.css";
import { Activity, Home, Inbox, LayoutGrid, MoreHorizontal } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import CustomerNewRequest from "./CustomerNewRequest";
import api, {getToken} from "../api/client";
import {boundedHomeRead,validHomeList} from "../components/customer/mobileHomeReads.mjs";
import {peekHomeSnapshot,fetchHomeSnapshot} from "../api/homeSnapshot";
import { fetchPersonalCalendarEvents } from "../api/personalCalendarAgenda";
import { getIdentityProfile } from "../api/identity";
import { readCurrentWeatherSnapshot } from "../api/liveContext";
import { getFreeHomeForecast } from "../api/homeForecast";
import { homeWeatherDisplayAllowed } from "../api/currentWeatherSnapshot.mjs";
import { useAuth } from "../auth/AuthContext";
import {readPokerResume} from "../games/pokerResume.mjs";
import {readFeatureResumes} from "../utils/featureResume.mjs";
import CustomerDashboard from "./CustomerDashboard.jsx";
import MobileCustomerCommandCenter from "../components/customer/MobileCustomerCommandCenter";
import CustomerWorkspace, { useWorkspaceAppearance } from "../components/customer/CustomerWorkspace";
import SyncAssistantStickyDock from "../components/sync/SyncAssistantStickyDock";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";

const DAY_TRADING_EMAIL = "jacoblord7@outlook.com";

function safeList(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.results)) return value.results;
  return [];
}

function firstName(user) {
  const name = String(user?.first_name || user?.name || "").trim();
  if (name) return name.split(/\s+/)[0];
  const email = String(user?.email || "").trim();
  return email ? email.split("@")[0] : "there";
}

export default function CustomerDashboardResponsive() {
  const nav = useNavigate();
  const location = useLocation();
  const conciergeOpen = new URLSearchParams(location.search).get("concierge") === "1";
  const conciergeOverlay = conciergeOpen ? <div className="sw-concierge-dashboard-overlay" role="region" aria-label="Service request pop-out"><CustomerNewRequest embedded /></div> : null;
  const { user, isAuthed, profiles, customerSettings } = useAuth();
  const [workspaceAppearance, updateWorkspaceAppearance] = useWorkspaceAppearance();
  const [tickets, setTickets] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [identity, setIdentity] = useState(null);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [weatherProof,setWeatherProof]=useState({owner:"",weather:null,forecast:null});
  const [loading, setLoading] = useState(true);
  const phoneMode = useCustomerPhoneMode();
  const snapshotOwner=String(user?.id||user?.email||"");
  const weatherEnabled=homeWeatherDisplayAllowed({user,profiles,customerSettings});
  const liveWeather=isAuthed&&weatherEnabled&&weatherProof.owner===snapshotOwner?weatherProof.weather:null;
  const forecast=isAuthed&&weatherEnabled&&weatherProof.owner===snapshotOwner?weatherProof.forecast:null;
  const forecastReason=forecast?.reason;
  const weatherState=!weatherEnabled||forecastReason==="DISPLAY_DISABLED"?"disabled":forecast?.available?"forecast":forecastReason==="SAVED_HOME_REQUIRED"||forecastReason==="SAVED_COORDINATES_REQUIRED"?"location_required":forecastReason==="US_ONLY"?"us_only":liveWeather&&!forecast?"ready":forecast?"unavailable":"loading";
  const [snapshotProof,setSnapshotProof]=useState({owner:"",calendar:"loading",tasks:"loading",tickets:"loading",invoices:"loading"});
  const snapshotStatus=snapshotProof.owner===snapshotOwner?snapshotProof:{calendar:"loading",tasks:"loading",tickets:"loading",invoices:"loading"};
  const snapshotGeneration=useRef(0);
  const mobileReadRef=useRef(null);
  const dayTradingEnabled = String(user?.email || "").trim().toLowerCase() === DAY_TRADING_EMAIL;

  // Preserve one-screen command center on desktop as well. Only its three
  // dashboard rails may scroll internally; other application routes are free.
  useEffect(() => {
    if (phoneMode) return undefined;
    document.documentElement.classList.add("sw-customer-desktop-home-locked");
    document.body.classList.add("sw-customer-desktop-home-locked");
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.classList.remove("sw-customer-desktop-home-locked");
      document.body.classList.remove("sw-customer-desktop-home-locked");
    };
  }, [phoneMode]);

  // Customer phone home is a fixed-height cockpit. Lock only this route's document
  // scroll; drawers/sheets keep their own scrolling and other pages are unaffected.
  useEffect(() => {
    if (!phoneMode) return undefined;
    document.documentElement.classList.add("sw-customer-home-scroll-locked");
    document.body.classList.add("sw-customer-home-scroll-locked");
    window.scrollTo(0, 0);
    return () => {
      document.documentElement.classList.remove("sw-customer-home-scroll-locked");
      document.body.classList.remove("sw-customer-home-scroll-locked");
    };
  }, [phoneMode]);


  // Set the supported browser/PWA theme-color only while the dark phone Home
  // is mounted. Static manifest and iOS status-bar settings stay unchanged.
  useEffect(() => {
    if (!phoneMode || workspaceAppearance.theme === "light") return undefined;
    const themeColor=document.querySelector('meta[name="theme-color"]');
    if(!themeColor)return undefined;
    const previous=themeColor.getAttribute("content");
    themeColor.setAttribute("content","#000000");
    return ()=>{
      if(themeColor.getAttribute("content")!=="#000000")return;
      if(previous===null)themeColor.removeAttribute("content");
      else themeColor.setAttribute("content",previous);
    };
  }, [phoneMode,workspaceAppearance.theme]);

  async function loadDesktopSnapshot() {
    const generation=++snapshotGeneration.current;
    setLoading(true);setTickets([]);setInvoices([]);setCalendarEvents([]);setSnapshotProof({owner:snapshotOwner,calendar:"loading",tickets:"loading",invoices:"loading"});
    const update=(key,status)=>{if(generation===snapshotGeneration.current)setSnapshotProof(old=>({...old,[key]:status}));};
    const read=async(key,promise,save)=>{
      try{const value=await promise;if(generation!==snapshotGeneration.current)return;const status=save(value)||"ready";update(key,status);}
      catch{if(generation!==snapshotGeneration.current)return;save(null);update(key,"unavailable");}
    };
    await Promise.all([
      read("tickets",api.get("/tickets/"),value=>{setTickets(safeList(value?.data));return value?.data?.next?"partial":"ready"}),
      read("invoices",api.get("/sync-ai/customer/invoices/"),value=>{setInvoices(safeList(value?.data));return value?.data?.next?"partial":"ready"}),
      read("identity",getIdentityProfile(),setIdentity),
      read("calendar",fetchPersonalCalendarEvents(),value=>setCalendarEvents(safeList(value))),
    ]);
    if(generation===snapshotGeneration.current)setLoading(false);
  }

  async function loadMobileSnapshot(){
    const token=getToken();
    if(!phoneMode||!isAuthed||!snapshotOwner||!token){
      setSnapshotProof({owner:snapshotOwner,calendar:"unavailable",tasks:"unavailable",tickets:"unavailable",invoices:"unavailable"});
      return;
    }
    const active=mobileReadRef.current;
    if(active?.owner===snapshotOwner&&active.token===token&&!active.controller.signal.aborted)return active.promise;
    active?.controller.abort();
    const controller=new AbortController(), generation=++snapshotGeneration.current;
    const scope={owner:snapshotOwner,token,controller,promise:null};
    mobileReadRef.current=scope;
    const current=()=>snapshotGeneration.current===generation&&!controller.signal.aborted&&getToken()===token;
    const previous=peekHomeSnapshot(snapshotOwner);
    setLoading(true);setTickets([]);setInvoices([]);setCalendarEvents(previous?[...previous.events,...previous.tasks]:[]);
    setSnapshotProof({owner:snapshotOwner,calendar:previous?.events_complete?"stale":"loading",tasks:previous?.tasks_complete?"stale":"loading",tickets:"loading",invoices:"loading"});
    const status=(key,state)=>{if(current())setSnapshotProof(old=>old.owner===snapshotOwner?{...old,[key]:state}:old)};
    const read=async(key,request,save)=>{
      try{
        const value=await boundedHomeRead(request,{signal:controller.signal});
        if(!current())return;
        status(key,save(value)||"ready");
      }catch{status(key,"unavailable");}
    };
    scope.promise=Promise.all([
      (async()=>{try{
        const value=await boundedHomeRead(options=>fetchHomeSnapshot(snapshotOwner,options),{signal:controller.signal,attemptMs:8000,retry:false});
        if(!current())return;
        setCalendarEvents([...value.events,...value.tasks]);status("calendar",value.events_complete?"ready":"partial");status("tasks",value.tasks_complete?"ready":"partial");
      }catch{status("calendar",previous?.events_complete?"stale":"unavailable");status("tasks",previous?.tasks_complete?"stale":"unavailable");}})(),
      read("tickets",options=>api.get("/tickets/",{...options,params:{scope:"customer"}}),value=>{setTickets(validHomeList(value?.data));return value?.data?.next?"partial":"ready";}),
      read("invoices",options=>api.get("/sync-ai/customer/invoices/",options),value=>{setInvoices(validHomeList(value?.data));return value?.data?.next?"partial":"ready";}),
    ]).finally(()=>{if(current())setLoading(false);if(mobileReadRef.current===scope)mobileReadRef.current=null;});
    return scope.promise;
  }
  const load=()=>phoneMode?loadMobileSnapshot():loadDesktopSnapshot();
  useEffect(() => { if(phoneMode)return;loadDesktopSnapshot();return()=>{snapshotGeneration.current++}; }, [phoneMode,user?.id]);
  useEffect(()=>{
    if(!phoneMode)return;
    void loadMobileSnapshot();
    const refresh=()=>{if(document.visibilityState!=="hidden")void loadMobileSnapshot();};
    window.addEventListener("focus",refresh);window.addEventListener("syncworks:tasks-changed",refresh);window.addEventListener("sw:calendar-updated",refresh);
    const expiry=window.setInterval(()=>{if(!peekHomeSnapshot(snapshotOwner))refresh();},60000);
    return()=>{window.clearInterval(expiry);snapshotGeneration.current++;mobileReadRef.current?.controller.abort();mobileReadRef.current=null;window.removeEventListener("focus",refresh);window.removeEventListener("syncworks:tasks-changed",refresh);window.removeEventListener("sw:calendar-updated",refresh);};
  },[phoneMode,snapshotOwner,isAuthed]);

  useEffect(() => {
    // Phone Home is read-only; schedule preparation remains available from Sydney.
    if (phoneMode || String(user?.email||"").trim().toLowerCase() !== "jacoblord7@outlook.com") return;
    let active=true;
    let lastRun="";
    let inFlight=false;
    const prepare=async()=>{
      const day=new Date().toLocaleDateString("en-CA");
      if(inFlight||lastRun===day)return;
      inFlight=true;
      try{
        await api.post("/sync-ai/assist/pilot/chief/schedule/",{mode:"auto"},{timeout:45000});
        if(!active)return;
        lastRun=day;
        window.dispatchEvent(new Event("syncworks:tasks-changed"));
      }catch(err){if(active)console.warn("Sydney calendar preparation unavailable",err?.response?.status||"connection");}
      finally{inFlight=false;}
    };
    prepare();
    window.addEventListener("focus",prepare);
    const timer=window.setInterval(prepare,15*60*1000);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",prepare);};
  }, [user?.email,phoneMode]);
  useEffect(() => {
    if(phoneMode)return;
    const refreshCalendar = () => { const generation=snapshotGeneration.current;fetchPersonalCalendarEvents().then(rows=>{if(generation===snapshotGeneration.current){setCalendarEvents(rows);setSnapshotProof(old=>({...old,calendar:"ready"}));}}).catch(()=>{if(generation===snapshotGeneration.current)setSnapshotProof(old=>({...old,calendar:"unavailable"}));}); };
    window.addEventListener("focus", refreshCalendar);
    window.addEventListener("syncworks:tasks-changed",refreshCalendar);
    return () => {window.removeEventListener("focus", refreshCalendar);window.removeEventListener("syncworks:tasks-changed",refreshCalendar);};
  }, [user?.id,phoneMode]);
  useEffect(()=>{
    if(!phoneMode)return;
    // Free NWS Home forecast uses existing authenticated saved coordinates on
    // the server. No GPS, paid forecast fallback, periodic provider polling or provisioning.
    let active=true;
    const current=()=>isAuthed&&weatherEnabled?readCurrentWeatherSnapshot():null;
    const update=()=>{
      if(!active)return;
      setWeatherProof(old=>({owner:snapshotOwner,weather:current(),forecast:old.owner===snapshotOwner?old.forecast:null}));
      if(!isAuthed||!snapshotOwner||!weatherEnabled)return;
      getFreeHomeForecast().then(result=>{if(active&&result)setWeatherProof({owner:snapshotOwner,weather:current(),forecast:result});});
    };
    update();
    window.addEventListener("focus",update);window.addEventListener("sw:identity-updated",update);
    const visible=()=>{if(document.visibilityState==="visible")update();};
    document.addEventListener("visibilitychange",visible);
    const cacheOnly=window.setInterval(()=>{if(active)setWeatherProof(old=>({...old,owner:snapshotOwner,weather:current()}));},60000);
    return()=>{active=false;window.clearInterval(cacheOnly);window.removeEventListener("focus",update);window.removeEventListener("sw:identity-updated",update);document.removeEventListener("visibilitychange",visible);};
  },[phoneMode,isAuthed,snapshotOwner,weatherEnabled]);

  const openTickets = useMemo(() => tickets.filter((item) => !["COMPLETED", "CLOSED", "CANCELLED", "CANCELED", "PAID"].includes(String(item?.status || "").toUpperCase())), [tickets]);
  const dueInvoices = useMemo(() => invoices.filter((item) => !["PAID", "VOID"].includes(String(item?.derived_state || item?.status || "").toUpperCase())), [invoices]);
  const totalDue = useMemo(() => dueInvoices.reduce((sum, item) => sum + Number(item?.balance_due ?? item?.total ?? 0), 0), [dueInvoices]);
  const profilePhotoUrl = String(identity?.identity?.profile_photo_url || "").trim();
  const todayEvents = calendarEvents.filter(item => String(item?.status||"ACTIVE").toUpperCase()!=="CANCELLED" && !["TASK","PROJECT"].includes(String(item?.metadata?.entity_type || "").toUpperCase()) && item?.start_at && new Date(item.start_at).toDateString() === new Date().toDateString());
  const overdueCount = dueInvoices.filter(item => ["OVERDUE", "PAST_DUE"].includes(String(item?.derived_state || item?.status || "").toUpperCase())).length;
  const weatherAlerts = weatherState!=="disabled"&&Array.isArray(liveWeather?.alerts) ? liveWeather.alerts : [];
  const calendarTasks = calendarEvents.filter(item => String(item?.status||"ACTIVE").toUpperCase()!=="CANCELLED" && String(item?.metadata?.entity_type || "").toUpperCase() === "TASK" && !["DONE","ARCHIVED"].includes(String(item?.metadata?.task_status || "OPEN").toUpperCase()));
  const futureEvents = calendarEvents.filter(item => {
    if (!item?.start_at || ["TASK","PROJECT"].includes(String(item?.metadata?.entity_type || "").toUpperCase())) return false;
    const time = new Date(item.start_at).getTime();
    return time > Date.now() && time <= Date.now() + 7 * 86400000;
  }).sort((a,b) => new Date(a.start_at) - new Date(b.start_at));
  const nextAppointment = futureEvents[0];
  const notificationItems = snapshotProof.owner!==snapshotOwner?[]:[
    ...(snapshotStatus.invoices==="ready" && overdueCount ? [{ id: "overdue", label: `${overdueCount} overdue payment${overdueCount === 1 ? "" : "s"}`, route: "/customer/finance", kind: "finance" }] : []),
    ...(snapshotStatus.invoices==="ready" && dueInvoices.length > overdueCount ? [{ id: "payments", label: `${dueInvoices.length - overdueCount} payment${dueInvoices.length - overdueCount === 1 ? "" : "s"} to review`, route: "/customer/finance", kind: "finance" }] : []),
    ...weatherAlerts.slice(0, 1).map((item) => ({ id: "weather-alert", label: String(item?.event || item?.headline || "Weather advisory"), route: "/customer/weather", kind: "weather" })),
    ...(snapshotStatus.tasks==="ready" && calendarTasks.length ? [{ id: "todo-open", label: `${calendarTasks.length} open to-do${calendarTasks.length === 1 ? "" : "s"}`, route: "/customer/tasks", kind: "todo" }] : []),
    ...(snapshotStatus.calendar==="ready" && nextAppointment ? [{ id: `upcoming-${nextAppointment.id}`, label: `${nextAppointment.title || "Appointment"} · ${new Date(nextAppointment.start_at).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}`, route: "/calendar", kind: "calendar" }] : []),
  ];
  // Brief is rules-based: do not call AI or claim an empty feed while a read failed.
  const mobileBrief = [
    snapshotStatus.calendar==="ready"?(todayEvents.length?`${todayEvents.length} event${todayEvents.length===1?"":"s"} today.`:"No scheduled events today."):"Calendar not yet verified.",
    snapshotStatus.invoices==="ready"?(overdueCount?`${overdueCount} overdue payment${overdueCount===1?"":"s"} need attention.`:dueInvoices.length?`${dueInvoices.length} payment item${dueInvoices.length===1?"":"s"} to review.`:"No urgent payment alerts."):"Payment summary not yet verified.",
    snapshotStatus.tickets==="ready"?(openTickets.length?`${openTickets.length} active service request${openTickets.length===1?"":"s"}.`:"No active service requests."):"Requests not yet verified."
  ].join(" ");

  if (!phoneMode) {
    return (
      <div className="sw-workspace-root sw-desktop-customer-cockpit" data-workspace-theme={workspaceAppearance.theme} data-workspace-motion={workspaceAppearance.motion} data-workspace-compact={workspaceAppearance.compact} data-sw-layout="landscape" data-sw-visual="midnight">
        <CustomerWorkspace settings={workspaceAppearance} update={updateWorkspaceAppearance} dayTradingEnabled={dayTradingEnabled} />
        <CustomerDashboard workspaceTheme={workspaceAppearance.theme} />
        {workspaceAppearance.theme === "legacy" ? <SyncAssistantStickyDock displayName={firstName(user)} defaultMinimized /> : null}
        {conciergeOverlay}
      </div>
    );
  }

  return (
    <div className="sw-workspace-root sw-customer-mobile-viewport sw-customer-simple-viewport px-3 text-slate-100" data-customer-mobile-home="true" data-workspace-theme={workspaceAppearance.theme} data-workspace-motion={workspaceAppearance.motion} data-workspace-compact={workspaceAppearance.compact} data-sw-layout="portrait" data-sw-visual="midnight">
      <CustomerWorkspace settings={workspaceAppearance} update={updateWorkspaceAppearance} phoneMode dayTradingEnabled={dayTradingEnabled} />
      <MobileCustomerCommandCenter key={snapshotOwner}
        name={firstName(user)}
        theme={workspaceAppearance.theme}
        brief={mobileBrief}
        attentionCount={notificationItems.length}
        attentionUserKey={String(user?.id || user?.email || "local") }
        todayEvents={todayEvents.length}
        calendarEvents={["ready","stale"].includes(snapshotStatus.calendar)?calendarEvents:[]}
        openTickets={openTickets.length}
        weatherValue="Weather"
        weather={weatherState==="forecast"?forecast:liveWeather}
        weatherState={weatherState}
        notifications={notificationItems}
        taskRows={["ready","stale","partial"].includes(snapshotStatus.tasks)?calendarTasks:[]}
        snapshotStatus={snapshotStatus}
        onAskSydney={text=>nav("/sync?return="+encodeURIComponent("/customer"),{state:text?{victoriaPrompt:text}:undefined})}
        onRefresh={load}
        founderPilot={String(user?.email||"").trim().toLowerCase()==="jacoblord7@outlook.com"}
        workout={null}
        minimums={totalDue.toLocaleString("en-US", { style: "currency", currency: "USD" })}
        businessConnected={false}
        pmConnected={false}
        tenantConnected={false}
        onNavigate={nav}
        onOpenWorkspace={area => window.dispatchEvent(new CustomEvent("sw:workspace-open", { detail: area }))}
      />

      {conciergeOverlay?createPortal(conciergeOverlay,document.body):null}
      {/* App-level RoleAwareMobileNav owns the single bottom bar and its SYNC action.
           Do not render a second sticky nav here. */}
    </div>
  );
}
