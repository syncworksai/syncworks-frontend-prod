import {readActiveWorkoutMarker} from "../customer-health/healthOwnedRecovery.mjs";
import {syncfitCenterConfig, syncfitDockReserve, SYNCFIT_COACH_ACCESS, SYNCFIT_COACH_ACCESS_REQUEST, SYNCFIT_DOCK_OPEN} from "../customer-health/healthCoachDock.mjs";
import { requestWorkspaceAppearance } from "../customer/workspaceAppearanceNavigation.mjs";
import React, { useEffect, useMemo, useState } from "react";
import {createPortal} from "react-dom";
import { AVATARS, getAvatarPhotoForUser } from "../sync/JarvisAvatar";
import { getPilotAgentsForUser } from "../sync/pilotAgentRoster";
import OfficeAgentDock from "../customer/OfficeAgentDockV27";
import useCustomerPhoneMode from "../customer/useCustomerPhoneMode";
import {SIMPLE_CUSTOMER_TABS,SIMPLE_CONTEXT_CHOICES,simpleCustomerTabs,simpleCustomerModule} from "../customer/customerMobileLayout.mjs";
import { useLocation, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Inbox, ListTodo,
  ClipboardList,
  Home,
  LayoutGrid,
  MapPinned,
  Plus,
  MessageSquareText,
  Settings,
  Sparkles,
  Trophy,
  Users,
  Wrench,
} from "lucide-react";

import api from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import "./RoleAwareMobileNav.css";
import {contextualRouteMode} from "./routeOwnership.mjs";
import "./SimpleCustomerModuleShell.css";

const STORAGE_PREFIX = "sw_mobile_nav_v1";

const ITEM_LIBRARY = {
  agents: {label:"Agents",icon:Users,routes:{CUSTOMER:"/sync/assist/employees"}},
  home: { label: "Home", icon: Home, routes: { CUSTOMER: "/customer", SBO: "/sbo", EMPLOYEE: "/employee", PM: "/pm" } },
  requests: { label: "Requests", icon: ClipboardList, routes: { CUSTOMER: "/customer/tickets", SBO: "/tickets", EMPLOYEE: "/tickets", PM: "/tickets" } },
  schedule: { label: "Schedule", icon: CalendarDays, routes: { CUSTOMER: "/calendar", SBO: "/calendar", EMPLOYEE: "/calendar", PM: "/pm/calendar" } },
  inbox: { label: "Messages", icon: MessageSquareText, routes: { CUSTOMER: "/customer/inbox", SBO: "/sbo/inbox", EMPLOYEE: "/employee/inbox", PM: "/inbox" } },
  customers: { label: "Customers", icon: Users, routes: { SBO: "/sbo/customers", EMPLOYEE: "/tickets", PM: "/pm" } },
  marketplace: { label: "Marketplace", icon: LayoutGrid, routes: { CUSTOMER: "/customer", SBO: "/tickets", EMPLOYEE: "/tickets", PM: "/tickets" } },
  sports: { label: "Sports", icon: Trophy, routes: { CUSTOMER: "/connect/sports" } },
  map: { label: "Map", icon: MapPinned, routes: { CUSTOMER: "/calendar", SBO: "/calendar", EMPLOYEE: "/calendar", PM: "/pm/calendar" } },
  tools: { label: "Tools", icon: Wrench, routes: { CUSTOMER: "/customer/settings", SBO: "/sbo/settings", EMPLOYEE: "/employee/settings", PM: "/pm/settings" } },
  workspace: { label: "Office", icon: LayoutGrid, routes: { CUSTOMER: "/customer?workspace=office" } },
  apps: { label: "Apps", icon: LayoutGrid, routes: { CUSTOMER: "/customer?workspace=apps" } },
  appearance: { label: "Settings", icon: Settings, routes: { CUSTOMER: "/customer?workspace=appearance" } },
  new_request: { label: "Request", icon: Wrench, routes: { CUSTOMER: "/customer/new-request" } },
  health: { label: "Health", icon: Home, routes: { CUSTOMER: "/customer/health" } },
  more: { label: "More", icon: Settings, routes: { CUSTOMER: "/settings", SBO: "/sbo/settings", EMPLOYEE: "/employee/settings", PM: "/pm/settings" } },
};

const DEFAULTS = {
  CUSTOMER: ["home", "workspace", "apps", "appearance"],
  SBO: ["home", "requests", "inbox", "more"],
  EMPLOYEE: ["home", "schedule", "inbox", "requests"],
  PM: ["home", "schedule", "inbox", "more"],
};

const ALLOWED = {
  CUSTOMER: ["home", "workspace", "apps", "appearance", "new_request", "health", "requests", "schedule", "inbox", "marketplace", "sports", "map", "tools", "more"],
  SBO: ["home", "requests", "schedule", "inbox", "customers", "marketplace", "map", "tools", "more"],
  EMPLOYEE: ["home", "requests", "schedule", "inbox", "customers", "map", "tools", "more"],
  PM: ["home", "requests", "schedule", "inbox", "customers", "map", "tools", "more"],
};

function storageKey(mode, user) {
  const identity = user?.id || user?.pk || user?.email || "anon";
  return `${mode === "CUSTOMER" ? "sw_mobile_nav_v3" : STORAGE_PREFIX}:${identity}:${mode}`;
}

function readPreference(mode, user) {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(mode, user)) || "null");
    if (!Array.isArray(parsed) || parsed.length !== 4) return DEFAULTS[mode];
    const allowed = new Set(ALLOWED[mode] || []);
    const unique = [...new Set(parsed.filter((item) => allowed.has(item)))];
    return unique.length === 4 ? unique : DEFAULTS[mode];
  } catch {
    return DEFAULTS[mode];
  }
}

function writePreference(mode, user, items) {
  try {
    localStorage.setItem(storageKey(mode, user), JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("sw:mobileNavChanged", { detail: { mode } }));
  } catch {
    // no-op
  }
}

const SIMPLE_CONTEXT_LABELS={schedule:"Calendar",inbox:"Inbox",requests:"Requests",tasks:"Tasks",settings:"Settings"};
const SIMPLE_CONTEXT_ROUTES={schedule:"/calendar",inbox:"/customer/inbox",requests:"/customer/tickets",tasks:"/customer/tasks",settings:"/customer/settings"};
const SIMPLE_CONTEXT_ICONS={schedule:CalendarDays,inbox:Inbox,requests:ClipboardList,tasks:ListTodo,settings:Settings};
function readSimpleContext(user){try{return simpleCustomerTabs(JSON.parse(localStorage.getItem(`sw_mobile_simple_context_v1:${user.id}`)||"null")).filter(id=>SIMPLE_CONTEXT_CHOICES.includes(id))}catch{return ["schedule","inbox"]}}
function writeSimpleContext(user,items){if(!user?.id)return;try{localStorage.setItem(`sw_mobile_simple_context_v1:${user.id}`,JSON.stringify(items));window.dispatchEvent(new CustomEvent("sw:mobileNavChanged",{detail:{mode:"CUSTOMER"}}))}catch{}}

function routeFor(itemId, mode) {
  return ITEM_LIBRARY[itemId]?.routes?.[mode] || "/";
}

function routeMatches(pathname, target) {
  if (String(target || "").includes("?workspace=")) return false;
  const cleanTarget = String(target || "").split("?")[0];
  if (["/customer", "/sbo", "/employee", "/pm"].includes(cleanTarget)) return pathname === cleanTarget;
  return pathname.startsWith(cleanTarget);
}

function centerConfig(mode) {
  if (mode === "CUSTOMER") return { label: "SYNC", route: "/sync", sync: true };
  if (mode === "SBO") return { label: "New Call", route: "/sbo/quick-intake" };
  if (mode === "EMPLOYEE") return { label: "Ticket", route: "/tickets" };
  if (mode === "PM") return { label: "Request", route: "/tickets" };
  return null;
}

function PreviewItem({ itemId }) {
  const item = ITEM_LIBRARY[itemId];
  const Icon = item?.icon || Home;
  return <div className="sw-nav-settings-preview-item"><Icon aria-hidden="true" /><span>{item?.label || itemId}</span></div>;
}

export function MobileNavSettings({initialScope}={}) {
  const { user, mode } = useAuth();
  const [scope, setScope] = useState(["CUSTOMER","SBO","EMPLOYEE","PM"].includes(initialScope)?initialScope:["CUSTOMER", "SBO", "EMPLOYEE", "PM"].includes(mode) ? mode : "CUSTOMER");
  const [items, setItems] = useState(() => readPreference(scope, user));
  const [saved, setSaved] = useState("");
  const [simpleContext,setSimpleContext]=useState(()=>readSimpleContext(user));

  useEffect(() => {setItems(readPreference(scope,user));setSimpleContext(readSimpleContext(user))}, [scope,user]);

  function changeSlot(index, nextValue) {
    setSaved("");
    setItems((current) => current.includes(nextValue) ? current : current.map((item, itemIndex) => itemIndex === index ? nextValue : item));
  }

  function save() {
    writePreference(scope, user, items);
    if(scope==="CUSTOMER")writeSimpleContext(user,simpleContext);
    setSaved("Navigation saved.");
  }

  function reset() {
    const defaults = [...DEFAULTS[scope]];
    setItems(defaults);
    writePreference(scope, user, defaults);
    if(scope==="CUSTOMER"){setSimpleContext(["schedule","inbox"]);writeSimpleContext(user,["schedule","inbox"])}
    setSaved("Reset to role defaults.");
  }

  const center = centerConfig(scope);

  return (
    <section className="sw-nav-settings-card">
      <div className="sw-nav-settings-head"><span>Mobile quick access</span><h3>Customize your sticky buttons</h3><p>{scope==="CUSTOMER"?"Home, Concierge and Apps stay fixed. Choose two quick shortcuts below; your four saved classic shortcuts remain available on other personal screens.":"The center action stays fixed. Choose the four surrounding shortcuts."}</p></div>
      <div className="sw-nav-settings-scopes">
        {["CUSTOMER", "SBO", "EMPLOYEE", "PM"].map((item) => <button key={item} type="button" className={scope === item ? "active" : ""} onClick={() => setScope(item)}>{item === "CUSTOMER" ? "Personal" : item === "SBO" ? "Business" : item === "PM" ? "Property" : "Employee"}</button>)}
      </div>
      {scope==="CUSTOMER"&&<div className="sw-nav-settings-grid">{simpleContext.map((id,index)=><label key={index}><span>{index===0?"Left quick shortcut":"Right quick shortcut"}</span><select value={id} onChange={e=>{setSaved("");setSimpleContext(prev=>prev.includes(e.target.value)?prev:prev.map((old,i)=>i===index?e.target.value:old))}}>{SIMPLE_CONTEXT_CHOICES.map(option=><option key={option} value={option} disabled={simpleContext.includes(option)&&option!==id}>{SIMPLE_CONTEXT_LABELS[option]}</option>)}</select></label>)}</div>}
      <div className="sw-nav-settings-preview">
        {items.slice(0, 2).map((itemId) => <PreviewItem key={`left-${itemId}`} itemId={itemId} />)}
        <div className={`sw-nav-settings-center-preview ${center?.sync ? "sync" : ""}`}><div className="sw-nav-settings-center-orb">{center?.sync ? <Sparkles aria-hidden="true" size={25} strokeWidth={2.2} /> : <img src="/brands/syncworks new logo.jpg" alt="" />}</div><span>{center?.label || "Action"}</span></div>
        {items.slice(2, 4).map((itemId) => <PreviewItem key={`right-${itemId}`} itemId={itemId} />)}
      </div>
      <div className="sw-nav-settings-grid">
        {items.map((itemId, index) => <label key={`${scope}-${index}`}><span>Button {index + 1}</span><select value={itemId} onChange={(event) => changeSlot(index, event.target.value)}>{(ALLOWED[scope] || []).map((optionId) => <option key={optionId} value={optionId}>{ITEM_LIBRARY[optionId]?.label || optionId}</option>)}</select></label>)}
      </div>
      {saved ? <div className="sw-nav-settings-saved">{saved}</div> : null}
      <div className="sw-nav-settings-actions"><button type="button" onClick={reset}>Reset defaults</button><button type="button" className="primary" onClick={save}>Save navigation</button></div>
    </section>
  );
}

export default function RoleAwareMobileNav({passive=false}={}) {
  const { user } = useAuth();
  if (user?.id == null || String(user.id).trim() === "") return null;
  return <AccountScopedMobileNav key={String(user.id)} passive={passive} />;
}

/* Direct PM pages bypass App; reuse only the exact role dock without a new
   unread polling loop, desktop navigation, or assistant calls. */
export function PMDirectMobileNav(){
  const [phone,setPhone]=useState(()=>typeof window!=="undefined"&&window.innerWidth<768);
  useEffect(()=>{const sync=()=>setPhone(window.innerWidth<768);window.addEventListener("resize",sync);return()=>window.removeEventListener("resize",sync);},[]);
  return phone?createPortal(<RoleAwareMobileNav passive/>,document.body):null;
}

function AccountScopedMobileNav({passive=false}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, mode, setMode, availableModes } = useAuth();
  const founderPilot = String(user?.email || "").trim().toLowerCase() === "jacoblord7@outlook.com";
  const teamAgents = getPilotAgentsForUser(user, []);
  const pathname = String(location.pathname || "").toLowerCase();
  const navMode = contextualRouteMode(pathname,location.search,mode,availableModes);
  const healthRoute = /^\/customer\/health\/?$/.test(pathname);
  const phoneMode=useCustomerPhoneMode();
  const [syncfitCoachProof,setSyncfitCoachProof]=useState(null);
  useEffect(()=>{
    setSyncfitCoachProof(null);
    if(!healthRoute)return;
    const owner=String(user.id);
    const receive=event=>{if(String(event.detail?.owner??"")===owner)setSyncfitCoachProof(event.detail);};
    window.addEventListener(SYNCFIT_COACH_ACCESS,receive);
    window.dispatchEvent(new CustomEvent(SYNCFIT_COACH_ACCESS_REQUEST,{detail:{owner}}));
    return()=>window.removeEventListener(SYNCFIT_COACH_ACCESS,receive);
  },[healthRoute,user.id]);
  useEffect(()=>{
    if(!healthRoute||!phoneMode)return;
    const root=document.documentElement;
    let frame=0;
    const dock=document.querySelector('nav[data-syncfit-route="true"]');
    const measure=()=>{frame=0;if(!dock)return;const reserve=syncfitDockReserve(window.innerHeight,dock.getBoundingClientRect().top);if(reserve!==null)root.style.setProperty("--syncfit-mobile-dock-reserve",`${reserve}px`);};
    const queue=()=>{if(!frame)frame=window.requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(queue);
    if(dock)observer?.observe(dock);
    queue();window.addEventListener("resize",queue);window.visualViewport?.addEventListener("resize",queue);
    return()=>{observer?.disconnect();window.cancelAnimationFrame(frame);window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);root.style.removeProperty("--syncfit-mobile-dock-reserve");};
  },[healthRoute,phoneMode]);
  const simpleHome=phoneMode&&navMode==="CUSTOMER"&&pathname==="/customer";
  const simpleSydney=phoneMode&&navMode==="CUSTOMER"&&pathname==="/sync"&&new URLSearchParams(location.search).get("return")==="/customer";
  const moduleSurface=phoneMode?simpleCustomerModule(pathname,navMode):"";
  const simpleNav=simpleHome||simpleSydney||Boolean(moduleSurface);
  const chiefAvatar = AVATARS.find(a => a.role === "Chief of Staff") || AVATARS[0];
  const [items, setItems] = useState(() => navMode ? readPreference(navMode, user) : []);
  const [simpleContext,setSimpleContext]=useState(()=>readSimpleContext(user));
  useEffect(()=>{const change=()=>setSimpleContext(readSimpleContext(user));window.addEventListener("sw:mobileNavChanged",change);window.addEventListener("storage",change);return()=>{window.removeEventListener("sw:mobileNavChanged",change);window.removeEventListener("storage",change)}},[user.id]);
  const [unread, setUnread] = useState(0);
  const [unreadAvailable,setUnreadAvailable]=useState(false);
  const [unreadProof,setUnreadProof]=useState(null);
  const [resumeAvailable, setResumeAvailable] = useState(false);
  useEffect(() => {
    const check = () => { try { const owner = String(user?.id || user?.email || ""); setResumeAvailable(Boolean(readActiveWorkoutMarker(localStorage,owner))); } catch { setResumeAvailable(false); } };
    check(); window.addEventListener("syncfit:paused",check); window.addEventListener("storage",check); window.addEventListener("focus",check); return () => { window.removeEventListener("syncfit:paused",check); window.removeEventListener("storage",check); window.removeEventListener("focus",check); };
  }, [user?.id,user?.email,pathname]);
  const [aiTeamOpen, setAiTeamOpen] = useState(false);
  const [simpleAppsOpen,setSimpleAppsOpen]=useState(false);
  useEffect(()=>{const state=event=>setSimpleAppsOpen(Boolean(event.detail?.open));window.addEventListener("sw:simple-apps-state",state);return()=>window.removeEventListener("sw:simple-apps-state",state)},[]);
  const [taskDialogOpen,setTaskDialogOpen]=useState(false);
  const [assistantCounts,setAssistantCounts]=useState({alerts:0,workday:0});
  useEffect(()=>{
    const status=e=>{if(e.detail?.owner == null || String(e.detail.owner)!==String(user.id))return;setAssistantCounts({alerts:Number(e.detail.alerts)||0,workday:Number(e.detail.workday)||0});};
    const dialog=e=>{setTaskDialogOpen(Boolean(e.detail?.open));if(e.detail?.open)setAiTeamOpen(false);};
    setAssistantCounts({alerts:0,workday:0});
    window.addEventListener("syncworks:mobile-assistant-counts",status);
    window.addEventListener("sync-assist:task-dialog",dialog);
    window.dispatchEvent(new Event("syncworks:request-mobile-assistant-counts"));
    return()=>{window.removeEventListener("syncworks:mobile-assistant-counts",status);window.removeEventListener("sync-assist:task-dialog",dialog);};
  },[user?.id]);
  const [mobileAgentId, setMobileAgentId] = useState(null);
  const [mobileAgentPanel,setMobileAgentPanel]=useState("chat");
  // The global dock is rendered outside the themed CustomerWorkspace root.
  // Keep its theme in sync with the user's saved appearance without changing
  // the appearance of non-Customer dashboards.
  const [customerTheme, setCustomerTheme] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem("sw_workspace_appearance_v1") || "{}")?.theme || "legacy"; }
    catch { return "legacy"; }
  });
  useEffect(() => {
    const syncTheme = () => {
      try { setCustomerTheme(JSON.parse(window.localStorage.getItem("sw_workspace_appearance_v1") || "{}")?.theme || "legacy"); }
      catch { setCustomerTheme("legacy"); }
    };
    window.addEventListener("sw:workspace-appearance", syncTheme);
    window.addEventListener("storage", syncTheme);
    return () => {
      window.removeEventListener("sw:workspace-appearance", syncTheme);
      window.removeEventListener("storage", syncTheme);
    };
  }, []);
  useEffect(() => {setAiTeamOpen(false);setMobileAgentId(null);}, [location.pathname, location.search]);

  const hidden = useMemo(() => {
    if (!navMode || pathname === "/leads") return true;
    if (/^\/customer\/games\/softball\/?$/.test(pathname)) return true;
    if (pathname === "/customer/games/table") return true;
    if (pathname === "/customer/games/clubs/room" && new URLSearchParams(location.search).has("room")) return true;
    if (/^\/tickets\/[^/]+\/?$/.test(pathname)) return true;
    if (/^\/connect\/groups\/[^/]+\/sports(?:\/|$)/.test(pathname)) return true;
    return ["/login", "/register", "/upgrade", "/gamecast", "/sports/invite", "/sports/team-invite", "/social/invite"].some((prefix) => pathname.startsWith(prefix));
  }, [navMode, pathname, location.search]);

  useEffect(() => {
    if (!navMode) return undefined;
    const frameId = window.requestAnimationFrame(() => setItems(readPreference(navMode, user)));
    function handleChanged(event) {
      if (event?.detail?.mode === navMode) setItems(readPreference(navMode, user));
    }
    window.addEventListener("sw:mobileNavChanged", handleChanged);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("sw:mobileNavChanged", handleChanged);
    };
  }, [navMode, user]);

  useEffect(() => {
    let cancelled = false;
    setUnreadAvailable(false);setUnreadProof(null);
    if(passive)return;
    async function loadUnread() {
      if (!navMode || hidden) return;
      const scope = ["SBO", "EMPLOYEE"].includes(navMode) ? "BUSINESS" : "PERSONAL";
      try {
        const response = await api.get(`/ticket-conversations/?scope=${scope}&archived=false`);
        if (!cancelled){const count=Number(response?.data?.unread_total);const valid=Number.isFinite(count)&&response?.data?.unread_total!=null;setUnread(Number.isFinite(count)?count:0);setUnreadAvailable(valid);setUnreadProof(valid?{owner:String(user?.id||user?.email||""),scope}:null);}
      } catch {
        if (!cancelled){setUnread(0);setUnreadAvailable(false);setUnreadProof(null);}
      }
    }
    loadUnread();
    const timer = window.setInterval(loadUnread, 60000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [hidden, navMode, pathname,user?.id,user?.email,passive]);
  useEffect(()=>{
    const publish=()=>{const owner=String(user?.id||user?.email||"");const available=unreadAvailable&&unreadProof?.owner===owner&&unreadProof?.scope==="PERSONAL";if(navMode==="CUSTOMER")window.dispatchEvent(new CustomEvent("syncworks:mobile-inbox-count",{detail:{owner,scope:"PERSONAL",count:available?unread:null,available}}))};
    publish();window.addEventListener("syncworks:request-mobile-inbox-count",publish);return()=>window.removeEventListener("syncworks:request-mobile-inbox-count",publish);
  },[navMode,user?.id,user?.email,unread,unreadAvailable,unreadProof]);
  useEffect(()=>{
    const openTeam=()=>{if(!simpleHome)return;if(founderPilot&&teamAgents.length){setMobileAgentId(null);setAiTeamOpen(true);}else navigate("/sync/assist/employees");};
    window.addEventListener("sw:mobile-ai-team-open",openTeam);return()=>window.removeEventListener("sw:mobile-ai-team-open",openTeam);
  },[simpleHome,founderPilot,teamAgents.length,navigate]);
  useEffect(()=>{
    if(!moduleSurface)return;
    const root=document.documentElement;
    let frame=0;
    const measure=()=>{
      frame=0;
      const header=document.querySelector("[data-syncworks-global-header]");
      const dock=document.querySelector("nav[data-simple-customer-surface]");
      if(header&&header.getBoundingClientRect().height)root.style.setProperty("--sw-module-top",`${Math.ceil(header.getBoundingClientRect().bottom)}px`);
      if(dock&&dock.getBoundingClientRect().height)root.style.setProperty("--sw-module-bottom",`${Math.max(0,window.innerHeight-dock.getBoundingClientRect().top)+6}px`);
    };
    const queue=()=>{if(!frame)frame=window.requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver==="undefined"?null:new ResizeObserver(queue);
    for(const selector of ["[data-syncworks-global-header]","nav[data-simple-customer-surface]"]){const el=document.querySelector(selector);if(el)observer?.observe(el);}
    queue();window.addEventListener("resize",queue);window.visualViewport?.addEventListener("resize",queue);
    return()=>{observer?.disconnect();window.cancelAnimationFrame(frame);window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);root.style.removeProperty("--sw-module-top");root.style.removeProperty("--sw-module-bottom");};
  },[moduleSurface,taskDialogOpen]);

  if (hidden) return null;

  const personalPilot=founderPilot&&navMode==="CUSTOMER";
  const center = healthRoute ? syncfitCenterConfig(syncfitCoachProof,user.id) : personalPilot ? {label:"Sydney",route:"/sync/assist/chief",sync:true} : centerConfig(navMode);
  const renderedItems = (personalPilot?["home","workspace","apps","agents"]:items).map((itemId) => {
    const item = ITEM_LIBRARY[itemId];
    const target = routeFor(itemId, navMode);
    return { id: itemId, label: personalPilot&&itemId==="home"?"Dashboards":item?.label || itemId, Icon: item?.icon || Home, target, active: routeMatches(pathname, target), badge: itemId === "inbox" ? (unreadAvailable&&unreadProof?.owner===String(user?.id||user?.email||"")&&unreadProof?.scope===(["SBO","EMPLOYEE"].includes(navMode)?"BUSINESS":"PERSONAL")?unread:0) : personalPilot&&itemId==="agents"?assistantCounts.alerts:0 };
  });
  const openItem = (item) => {
    if(personalPilot&&item.id==="home"){setAiTeamOpen(false);window.dispatchEvent(new Event("sw:dashboards-open"));return;}
    if(personalPilot&&item.id==="agents"){setMobileAgentId(null);setAiTeamOpen(v=>!v);return;}
    if (navMode === "SBO" && item.id === "more") {
      if (pathname === "/sbo") {
        window.dispatchEvent(new Event("sw:sbo-more-open"));
      } else {
        navigate("/sbo?panel=more");
      }
      return;
    }
    const target = item.target;
    const query = new URL(target, window.location.origin);
    const drawer = query.searchParams.get("workspace");
    if (navMode === "CUSTOMER" && drawer === "appearance") {
      requestWorkspaceAppearance();
      return;
    }
    if (navMode === "CUSTOMER" && drawer && pathname === "/customer") {
      window.dispatchEvent(new CustomEvent("sw:workspace-open", { detail: drawer }));
      return;
    }
    navigate(target);
  };

  function openCenter() {
    if(healthRoute){setAiTeamOpen(false);setMobileAgentId(null);window.dispatchEvent(new CustomEvent(SYNCFIT_DOCK_OPEN,{detail:{owner:String(user.id)}}));return;}
    if(personalPilot){setAiTeamOpen(false);setMobileAgentPanel("brief");setMobileAgentId("executive-female");return;}
    // The separate employee dock already opens individual bots and the team tray.
    // The center SYNC button is the direct launch point for the main assistant.
    if (center.sync) {
      setAiTeamOpen(false);
      navigate(`/sync?return=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    navigate(center.route);
  }
  const navigateAssistant = (path) => {
    setAiTeamOpen(false);
    navigate(path);
  };

  return (
    <>
      {founderPilot && mobileAgentId && navMode === "CUSTOMER" && <OfficeAgentDock user={user} placement="launcher" theme={customerTheme} openSignal={1} initialAgentId={mobileAgentId} initialPanel={mobileAgentPanel} key={mobileAgentId+mobileAgentPanel} onDismiss={()=>setMobileAgentId(null)}/>}
      {aiTeamOpen && teamAgents.length > 0 && navMode === "CUSTOMER" && (
        <div className="sw-mobile-ai-team-shade lg:hidden" onClick={() => setAiTeamOpen(false)}>
          <section className="sw-mobile-ai-team-panel" role="dialog" aria-modal="true" aria-label="Your SYNC AI employees" onClick={(event) => event.stopPropagation()}>
            <div className="sw-mobile-ai-team-head">
              <div><span>SYNC ASSIST</span><strong>Your AI employees</strong></div>
              <button type="button" onClick={() => setAiTeamOpen(false)} aria-label="Close AI employee menu">✕</button>
            </div>
            <div className="sw-mobile-ai-team-grid">
              {teamAgents.map((worker) => (
                <button type="button" key={worker.id} onClick={() => {setAiTeamOpen(false);setMobileAgentPanel("chat");setMobileAgentId(worker.id);}} aria-label={`Open ${worker.name}, ${worker.displayTitle || worker.role}`}>
                  <img src={getAvatarPhotoForUser(worker, user)} alt="" loading="lazy" />
                  <strong>{worker.name}</strong>
                  <small>{worker.displayTitle || worker.role}</small>
                </button>
              ))}
            </div>
            <button type="button" className="sw-mobile-ai-team-all" onClick={()=>{setAiTeamOpen(false);window.dispatchEvent(new Event("sync-assistant:open-alerts"));}}>SYNC alerts {assistantCounts.alerts>0?`(${assistantCounts.alerts})`:""}</button>
            {/^\/(?:customer|calendar|sync|inbox)(?:\/|$)/.test(pathname)&&!/^\/customer\/(?:forge|games|health)(?:\/|$)/.test(pathname)&&<button type="button" className="sw-mobile-ai-team-all" onClick={()=>{setAiTeamOpen(false);window.dispatchEvent(new Event("syncworks:piper-open"));}}>Piper · SyncFreelance</button>}
            <button type="button" className="sw-mobile-ai-team-all" onClick={() => navigateAssistant("/sync/assist/employees")}>Manage AI employees</button>
          </section>
        </div>
      )}
      {!simpleHome && !personalPilot && teamAgents.length > 0 && navMode === "CUSTOMER" && pathname === "/customer" && (
        <div className={`sw-mobile-bots-dock lg:hidden ${founderPilot?"sw-mobile-bots-dock-compact":""}`} data-sync-theme={customerTheme} role="group" aria-label="Your docked AI employees">
          
          <div className="sw-mobile-bots-people">
            {teamAgents.slice(0, 4).map((worker) => (
              <button type="button" key={worker.id} aria-label={`Open ${worker.name}, ${worker.role}`}
                onClick={() => {setAiTeamOpen(false);setMobileAgentPanel("chat");setMobileAgentId(worker.id);}}
                title={`${worker.name} · ${worker.role}`}>
                <img src={getAvatarPhotoForUser(worker, user)} alt="" loading="eager" />
                <span>{worker.name}</span>
              </button>
            ))}
          </div>
          <button type="button" className="sw-mobile-bots-expand" onClick={() => setAiTeamOpen(true)} aria-label="View all AI employees"><span aria-hidden="true" className="sw-mobile-bots-more-icon">•••</span><span>More</span></button>
        </div>
      )}
      {resumeAvailable && healthRoute && <button type="button" className="syncfit-return-chip" onClick={() => window.dispatchEvent(new Event("syncfit:resume"))}>↩ Resume workout</button>}
      {simpleNav ? <nav className={"sw-simple-customer-nav"+(taskDialogOpen?" hidden":"")} data-simple-customer-nav="true" data-simple-customer-surface={moduleSurface||undefined} data-sync-theme={customerTheme} aria-label="Personal quick navigation">
        {simpleCustomerTabs(simpleContext).map(id=>{
          const Icon=id==="home"?Home:SIMPLE_CONTEXT_ICONS[id]||LayoutGrid;
          const label=id==="home"?"Home":id==="concierge"?"Concierge":SIMPLE_CONTEXT_LABELS[id]||"Apps";
          const activeContext=Boolean(SIMPLE_CONTEXT_ROUTES[id]&&routeMatches(pathname,SIMPLE_CONTEXT_ROUTES[id]));
          const anyContextActive=simpleContext.some(key=>routeMatches(pathname,SIMPLE_CONTEXT_ROUTES[key]));
          return <button type="button" key={id} aria-current={(id==="home"&&simpleHome&&!simpleAppsOpen&&new URLSearchParams(location.search).get("concierge")!=="1")||(id==="apps"&&simpleHome&&simpleAppsOpen)||(id==="concierge"&&simpleHome&&new URLSearchParams(location.search).get("concierge")==="1")?"page":activeContext?"page":id==="apps"&&moduleSurface&&!anyContextActive?"location":undefined} onClick={()=>{
            setAiTeamOpen(false);
            if(simpleHome&&simpleAppsOpen&&id!=="apps")window.dispatchEvent(new Event("sw:workspace-close"));
            if(["home","concierge","apps"].includes(id)||SIMPLE_CONTEXT_ROUTES[id])setMode("CUSTOMER");
            if(id==="home")navigate("/customer");
            if(id==="concierge")navigate("/customer?concierge=1");
            if(SIMPLE_CONTEXT_ROUTES[id])navigate(SIMPLE_CONTEXT_ROUTES[id]);
            if(id==="apps"){if(simpleHome)window.dispatchEvent(new CustomEvent("sw:workspace-open",{detail:"apps"}));else navigate("/customer?workspace=apps");}
          }}>{id==="concierge"?<img className="sw-simple-concierge-mark" src="/brands/syncworks new logo.jpg" alt=""/>:<Icon size={23} aria-hidden="true"/>}<span>{label}</span>{id==="inbox"&&unreadAvailable&&unreadProof?.owner===String(user?.id||user?.email||"")&&unreadProof?.scope==="PERSONAL"&&unread>0?<i aria-label={`${unread} unread messages`}>{unread>99?"99+":unread}</i>:null}</button>
        })}
      </nav> :       <nav className={`sw-role-mobile-nav lg:hidden ${taskDialogOpen?"hidden":""}`} aria-label="Mobile quick navigation" data-role-theme={customerTheme} data-sync-theme={navMode === "CUSTOMER" ? customerTheme : undefined} data-forge-route={pathname === "/customer/forge" ? "true" : undefined} data-syncfit-route={healthRoute ? "true" : undefined} data-syncfit-phone={healthRoute&&phoneMode ? "true" : undefined} data-pm-nav={navMode==="PM"?"true":undefined}>
        <div className="sw-role-mobile-nav-grid">
          {renderedItems.slice(0, 2).map((item) => <NavButton key={item.id} item={item} onClick={() => openItem(item)} />)}
          <button type="button" className={`sw-role-mobile-nav-center ${center.sync ? "is-sync" : ""}`} onClick={openCenter} aria-label={healthRoute ? center.ariaLabel : personalPilot ? "Open Sydney briefing" : center.sync ? "Open SYNC Assistant" : `New ${center.label}`}>
            <span className="sw-role-mobile-nav-center-orb">{healthRoute?(center.portrait?<img src={center.portrait} alt="" />:<CalendarDays size={26} aria-hidden="true"/>):phoneMode?<img src="/brands/syncworks new logo.jpg" alt="" />:personalPilot ? <img src={getAvatarPhotoForUser(chiefAvatar, user)} alt="" /> : center.sync ? <Sparkles aria-hidden="true" size={27} strokeWidth={2.3} /> : navMode === "SBO" ? <Plus aria-hidden="true" size={31} strokeWidth={2.6} /> : <img src="/brands/syncworks new logo.jpg" alt="" />}</span>
            <span>{center.label}</span>{!healthRoute&&personalPilot&&assistantCounts.workday>0&&<i className="absolute right-1 top-0 rounded-full bg-rose-500 px-1 text-[10px] text-white" aria-label={`${assistantCounts.workday} new workday results`}>{Math.min(99,assistantCounts.workday)}</i>}
          </button>
          {renderedItems.slice(2, 4).map((item) => <NavButton key={item.id} item={item} onClick={() => openItem(item)} />)}
        </div>
      </nav>}

    </>
  );
}

function NavButton({ item, onClick }) {
  const Icon = item.Icon;
  return <button type="button" onClick={onClick} className={item.active ? "active" : ""} aria-current={item.active ? "page" : undefined}><span className="icon"><Icon aria-hidden="true" />{item.badge > 0 ? <i>{item.badge > 99 ? "99+" : item.badge}</i> : null}</span><span>{item.label}</span></button>;
}
