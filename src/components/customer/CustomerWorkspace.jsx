import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import api from "../../api/client";
import { Palette, LayoutGrid, X, CalendarDays, ListTodo, Inbox, BriefcaseBusiness, Building2, Wallet, QrCode, ContactRound, Heart, Flame, TrendingUp, Spade, ShoppingBag, Users, CloudSun, MapPinned, Settings, RotateCcw, Search, Trophy, Sparkles, Folder, House, ReceiptText, ClipboardList, ChevronRight } from "lucide-react";
import { MobileNavSettings } from "../navigation/RoleAwareMobileNav";
import useCustomerPhoneMode from "./useCustomerPhoneMode";
import OfficeExecutiveSnapshot from "./OfficeExecutiveSnapshot";
import "./CustomerWorkspace.css";
import {useAnchoredPhoneDrawer,usePhoneDrawerFocus} from "../shell/useAnchoredPhoneDrawer";
import "./OfficeThemeIntegrationV16.css";
import "./OfficeDrawersV21.css";
import "./MobileWorkspaceMotion.css";
import "./CustomerAppsPaged.css";
import {matchesMobileApp,mobileAppsBounds,mobileAppTone,MOBILE_APP_GROUPS,mobileAppGroupForPath,mobileBusinessChoices,mobileSelectedBusiness} from "./customerMobileLayout.mjs";

export const WORKSPACE_THEMES = ["legacy", "classic", "future", "modern", "light"];
const SETTINGS_KEY = "sw_workspace_appearance_v1";
const DEFAULTS = { theme: "legacy", motion: true, compact: false };
export const OFFICE_CATEGORIES = [
  {id:"daily",name:"Daily",description:"Your agenda, tasks, messages and requests",items:[["Calendar","/calendar",CalendarDays],["Tasks","/customer/tasks",ListTodo],["Inbox","/customer/inbox",Inbox],["New service request","/customer/new-request",LayoutGrid]]},
  {id:"personal",name:"Personal",description:"Money, wellbeing and your groups",items:[["Finance","/customer/finance",Wallet],["Messages","/customer/inbox",Inbox],["SYNCFIT","/customer/health",Heart],["Groups","/connect",Users],["Rolodex","/customer/rolodex",ContactRound],["My QR","/customer/my-qr",QrCode]]},
  {id:"business",name:"Business",description:"Work, properties and service operations",items:[["Business","/sbo",BriefcaseBusiness],["Portfolio Dashboard","/pm",LayoutGrid],["Services","/customer/marketplace",LayoutGrid]]},
  {id:"apps",name:"Apps",description:"All your applications, modules and everyday tools",items:[["Personal Projects","/customer/projects?scope=personal",BriefcaseBusiness],["Business Projects","/customer/projects?scope=business",BriefcaseBusiness],["Games","/customer/games",Spade],["Social","/connect",Users],["Rolodex","/customer/rolodex",ContactRound],["My QR","/customer/my-qr",QrCode],["Shop Assist","/customer/store",ShoppingBag],["Weather","/customer/weather",CloudSun],["Traffic","/customer/traffic",MapPinned],["Local","/customer/discover",MapPinned],["Day Trade","/customer/day-trading-futures",TrendingUp]]},
];
const APPS = [
  ["Calendar", "/calendar", CalendarDays], ["Tasks", "/customer/tasks", ListTodo],
  ["Messages", "/customer/inbox", Inbox], ["Rolodex", "/customer/rolodex", ContactRound], ["My QR", "/customer/my-qr", QrCode], ["Business", "/sbo", BriefcaseBusiness],
  ["Portfolio Dashboard", "/pm", LayoutGrid], ["Finance", "/customer/finance", Wallet],
  ["SYNCFIT", "/customer/health", Heart], ["Day Trade", "/customer/day-trading-futures", TrendingUp],
  ["Games", "/customer/games", Spade], ["Shop Assist", "/customer/store", ShoppingBag],
  ["Social", "/connect", Users], ["Weather", "/customer/weather", CloudSun],
  ["Traffic", "/customer/traffic", MapPinned], ["Settings", "/customer/settings", Settings],
];
export function readWorkspaceAppearance() {
  try {
    const value = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    return { ...DEFAULTS, ...value, theme: WORKSPACE_THEMES.includes(value?.theme) ? value.theme : "legacy" };
  } catch { return DEFAULTS; }
}
export function saveWorkspaceAppearance(next) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch { /* restricted storage */ }
  window.dispatchEvent(new CustomEvent("sw:workspace-appearance", { detail: next }));
}
export function useWorkspaceAppearance() {
  const [settings, setSettings] = useState(readWorkspaceAppearance);
  useEffect(() => {
    const onChange = () => setSettings(readWorkspaceAppearance());
    window.addEventListener("sw:workspace-appearance", onChange);
    window.addEventListener("storage", onChange);
    return () => { window.removeEventListener("sw:workspace-appearance", onChange); window.removeEventListener("storage", onChange); };
  }, []);
  const update = (next) => {
    const updated = { ...settings, ...next };
    saveWorkspaceAppearance(updated);
    setSettings(updated);
  };
  return [settings, update];
}
export function WorkspaceAppearancePanel({ settings, update }) {
  const phoneMode=useCustomerPhoneMode();
  const nav=useNavigate();
  return <div className="sw-workspace-preferences">
    <p>{phoneMode?"Pick the atmosphere you prefer. Your selection applies instantly and your original layout remains available.":"Desktop Home uses a clean black-glass dashboard. Clean Light changes the app appearance; choose an office atmosphere and open the optional office view if you prefer a room."}</p>
    <div className="sw-workspace-theme-grid">{[
      ["legacy", phoneMode?"Original":"Black glass", phoneMode?"Current SyncWorks interface":"Standard app dashboard"],
      ["classic", "Classic Office", "Walnut, brass and warm light"],
      ["future", "SyncWorks Future", "Electric blue and violet"],
      ["modern", "Modern Dark", "Minimal and refined"],
      ["light", "Clean Light", "Bright and airy"],
    ].map(([id, label, detail]) => <button type="button" key={id} aria-pressed={settings.theme === id} className={`sw-workspace-theme sw-workspace-theme-${id} ${settings.theme === id ? "selected" : ""}`} onClick={() => update({theme:id})}><span className="sw-workspace-theme-sample">{id !== "legacy" && <img src={`/office-themes/${id === "classic" ? "classic-office" : id === "future" ? "syncworks-future" : id === "modern" ? "modern-dark" : "clean-light"}-preview.webp`} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true; }} />}</span><strong>{label}</strong><small>{detail}</small>{settings.theme === id && <span className="sw-workspace-check">✓ Selected</span>}</button>)}</div>
    {!phoneMode&&<button type="button" className="sw-workspace-reset" onClick={()=>nav("/customer?view=immersive")}>Open optional office view</button>}
    <label className="sw-workspace-option"><input type="checkbox" checked={settings.motion} onChange={e => update({motion:e.target.checked})}/> Immersive page transitions</label>
    <label className="sw-workspace-option"><input type="checkbox" checked={settings.compact} onChange={e => update({compact:e.target.checked})}/> Compact dashboard spacing</label>
    <button type="button" className="sw-workspace-reset" onClick={() => update(DEFAULTS)}><RotateCcw size={15}/> Restore original appearance</button>
    <small>Preferences are saved on this device. Account-wide syncing can be added when a preferences API is available.</small>
  </div>;
}
export default function CustomerWorkspace({ settings, update, phoneMode = false, dayTradingEnabled = false }) {
  const nav = useNavigate();
  const location = useLocation();
  const { user,myBusinesses,activeBusinessId,setActiveBusinessId,setMode } = useAuth();
  const forgeEnabled = String(user?.email || "").trim().toLowerCase() === "jacoblord7@outlook.com";
  const privateExecutivePilot = forgeEnabled;
  const [panel, setPanel] = useState(null);
  const mobileCatalogRef=useRef(null);
  const [closing, setClosing] = useState(false);
  const [appsPage, setAppsPage] = useState(0);
  const [mobileAppQuery,setMobileAppQuery]=useState("");
  const [mobileAppGroup,setMobileAppGroup]=useState("All");
  const [mobilePage,setMobilePage]=useState(0);
  const [chosenBusiness,setChosenBusiness]=useState("");
  const [propertyProof,setPropertyProof]=useState({owner:"",status:"idle",workspace:null});
  const businessChoices=mobileBusinessChoices(myBusinesses);
  const businessId=mobileSelectedBusiness(businessChoices,chosenBusiness,activeBusinessId);
  const owner=String(user?.id||"");
  useEffect(()=>{setChosenBusiness("");setPropertyProof({owner:"",status:"idle",workspace:null})},[owner]);
  useEffect(()=>setMobilePage(0),[mobileAppGroup,mobileAppQuery]);
  const [narrowApps, setNarrowApps] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const media=window.matchMedia("(max-width: 767px)");
    const update=()=>setNarrowApps(media.matches);
    update();
    media.addEventListener?.("change",update);
    return()=>media.removeEventListener?.("change",update);
  }, []);
  useEffect(()=>setAppsPage(0),[panel,narrowApps]);
  useEffect(()=>{if(!phoneMode)return;window.dispatchEvent(new CustomEvent("sw:simple-apps-state",{detail:{open:panel==="apps"}}));return()=>window.dispatchEvent(new CustomEvent("sw:simple-apps-state",{detail:{open:false}}));},[panel,phoneMode]);
  useEffect(() => { const open = (event) => { const area=typeof event?.detail==="string"?event.detail:event?.detail?.area;if (["office", "apps", "appearance", "daily", "personal", "business"].includes(area)) { setClosing(false);setMobileAppQuery(area==="apps"?String(event?.detail?.query||"").slice(0,100):"");setMobileAppGroup(area==="apps"&&MOBILE_APP_GROUPS.includes(event?.detail?.group)?event.detail.group:"All");setPanel(area); } }; window.addEventListener("sw:workspace-open", open); return () => window.removeEventListener("sw:workspace-open", open); }, []);
  useEffect(() => {
    if (!panel) return;
    const onKey = e => { if (e.key === "Escape") setPanel(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [panel]);
  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const target = query.get("workspace");
    if (["office", "apps", "appearance", "daily", "personal", "business"].includes(target)) {
      setClosing(false);
      setMobileAppQuery("");setMobileAppGroup("All");
      setPanel(target);
      query.delete("workspace");
      nav({ pathname: location.pathname, search: query.toString(), hash: location.hash }, { replace: true });
    }
  }, [location.pathname, location.search, location.hash, nav]);
  const activeCategory = OFFICE_CATEGORIES.find((category) => category.id === panel);
  // Apps is the complete public catalog; Office categories are filtered views.
  // Deduplicate aliases by destination while retaining the primary app label.
  const completeApps = [...new Map([...APPS, ...OFFICE_CATEGORIES.flatMap(category => category.items)].reverse().map(item => [item[1], item])).values()].reverse();
  const apps = [
    ...(panel === "apps" ? completeApps : activeCategory ? activeCategory.items : APPS).filter(([name,path]) => (dayTradingEnabled || name !== "Day Trade") && (path !== "/customer/projects?scope=business" || forgeEnabled)),
    ...(dayTradingEnabled && (panel === "business" || panel === "apps") ? [["Freelance Work", "/customer/freelance/overview", BriefcaseBusiness]] : []),
    ...(forgeEnabled && (panel === "apps" || panel === "personal") ? [["The Forge", "/customer/forge", Flame],["Secure Wallet (Pilot)", "/customer/secure-wallet", Wallet]] : []),
    ...(privateExecutivePilot && panel === "personal" ? [["Executive Closet", "/customer/executive-closet", ShoppingBag]] : []),
    ...(privateExecutivePilot && panel === "personal" ? [["Vision Board", "/customer/vision-board", Sparkles]] : []),
    ...(privateExecutivePilot && panel === "personal" ? [["Command Center","/customer/command-center",ClipboardList]] : []),
  ];
  const appsPerPage=narrowApps?6:9;
  const appsPages=Math.max(1,Math.ceil(apps.length/appsPerPage));
  const currentAppsPage=Math.min(appsPage,appsPages-1);
  const visibleApps=panel==="apps"?apps.slice(currentAppsPage*appsPerPage,(currentAppsPage+1)*appsPerPage):apps;
  const mobileAppPanel=phoneMode&&panel==="apps";
  useAnchoredPhoneDrawer(mobileCatalogRef,phoneMode&&Boolean(panel)&&!mobileAppPanel);
  usePhoneDrawerFocus(mobileCatalogRef,phoneMode&&Boolean(panel),".sw-office-theme-drawer",true);
  const needPropertyProof=mobileAppPanel&&(mobileAppGroup==="Property"||Boolean(mobileAppQuery.trim()));
  useEffect(()=>{if(!needPropertyProof||!owner)return;let live=true;setPropertyProof({owner,status:"loading",workspace:null});api.get("/pm-hub/workspaces/current/",{timeout:8000}).then(({data})=>{if(live)setPropertyProof({owner,status:data?.id&&data?.name?"ready":"unavailable",workspace:data?.id&&data?.name?{id:data.id,name:String(data.name)}:null})}).catch(()=>{if(live)setPropertyProof({owner,status:"unavailable",workspace:null})});return()=>{live=false}},[needPropertyProof,owner]);
  useEffect(()=>{if(!mobileAppPanel)return;const dismiss=()=>{setClosing(false);setPanel(null);};window.addEventListener("sw:workspace-close",dismiss);return()=>window.removeEventListener("sw:workspace-close",dismiss);},[mobileAppPanel]);
  useLayoutEffect(()=>{
    if(!mobileAppPanel)return;
    const overlay=mobileCatalogRef.current;
    if(!overlay)return;
    let frame=0;
    const header=document.querySelector('[data-syncworks-global-header="true"]');
    const navBar=document.querySelector('nav[data-simple-customer-nav="true"]');
    const measure=()=>{
      frame=0;
      const headerRect=header?.getBoundingClientRect();
      const navRect=navBar?.getBoundingClientRect();
      const viewport=window.visualViewport;
      const bounds=mobileAppsBounds(window.innerHeight,headerRect?.height?headerRect.bottom:null,navRect?.height?navRect.top:null,viewport?.offsetTop,viewport?.height);
      overlay.style.setProperty("--sw-apps-top",bounds.top+"px");
      overlay.style.setProperty("--sw-apps-bottom",bounds.bottom+"px");
      overlay.dataset.appsShort=bounds.short?"true":"false";
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure)};
    measure();
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(schedule):null;
    if(header)observer?.observe(header);
    if(navBar)observer?.observe(navBar);
    window.addEventListener("resize",schedule);
    window.visualViewport?.addEventListener("resize",schedule);
    window.visualViewport?.addEventListener("scroll",schedule);
    return()=>{observer?.disconnect();window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("scroll",schedule);if(frame)cancelAnimationFrame(frame);};
  },[mobileAppPanel]);
  const mobileApps=[...new Map([...apps,["Requests","/customer/tickets",LayoutGrid],["Sydney plans","/upgrade?product=assistant",Sparkles],["AI Workforce","/sync/assist/employees",Users],["AI Team","/customer?workspace=ai-team",Users],["SYNCSPORTS","/connect/sports",Trophy],["Office","/customer?workspace=office",BriefcaseBusiness],...(forgeEnabled?[["Sydney briefing","/sync/assist/chief",Sparkles]]:[]),...(privateExecutivePilot?[["Executive Closet","/customer/executive-closet",ShoppingBag]]:[]),...(privateExecutivePilot?[["Vision Board","/customer/vision-board",Sparkles]]:[]),...(privateExecutivePilot?[["Command Center","/customer/command-center",ClipboardList]]:[])].map(row=>[row[1],row])).values()];
  const propertyReady=propertyProof.owner===owner&&propertyProof.status==="ready";
  const businessShortcuts=businessChoices.length?[["Invoices","/sbo/invoices",ReceiptText],["Customers","/sbo/customers",Users],["Jobs & requests","/tickets",ClipboardList],["Business finance","/sbo/finance",Wallet],["Business settings","/sbo/settings",Settings]]:[];
  const propertyShortcuts=propertyReady?[["Properties","/pm/properties",Building2],["Rent & ledger","/pm/payments",ReceiptText],["Residents","/pm/tenants",Users],["Work orders","/pm/work-orders",ClipboardList],["Property calendar","/pm/calendar",CalendarDays],["Property settings","/pm/settings",Settings]]:[];
  const folderApps=[...new Map([...mobileApps,...businessShortcuts,...propertyShortcuts,["Add a Business","/onboarding/business",BriefcaseBusiness],["Add a PM Company","/onboarding/property-management",House]].map(row=>[row[1],row])).values()];
  const searchActive=Boolean(mobileAppQuery.trim());
  const folderOverview=mobileAppPanel&&mobileAppGroup==="All"&&!searchActive;
  const filteredMobileApps=folderApps.filter(([name,path])=>(searchActive||mobileAppGroup==="All"||mobileAppGroupForPath(path)===mobileAppGroup)&&matchesMobileApp(name,path,mobileAppQuery));
  const mobilePageCount=Math.max(1,Math.ceil(filteredMobileApps.length/8));
  const currentMobilePage=Math.min(mobilePage,mobilePageCount-1);
  const displayedApps=mobileAppPanel?filteredMobileApps.slice(currentMobilePage*8,(currentMobilePage+1)*8):visibleApps;
  const chooseFolder=group=>{setMobileAppQuery("");setMobileAppGroup(group);setMobilePage(0)};
  const motionActive = settings.motion && !(typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const close = () => { setClosing(true); window.setTimeout(() => { setPanel(null); setClosing(false); }, motionActive ? 360 : 0); };
  const go = (path) => { if(mobileAppPanel&&(path==="/tickets"||path==="/sbo"||path.startsWith("/sbo/"))){if(!businessChoices.length){setPanel(null);nav("/onboarding/business");return}if(!businessId){chooseFolder("Business");return}setActiveBusinessId?.(businessId);setMode?.("SBO");setPanel(null);nav(path);return}if(mobileAppPanel&&(path==="/pm"||path.startsWith("/pm/"))){if(!propertyReady){if(path==="/pm"&&propertyProof.status!=="loading"){setPanel(null);nav("/onboarding/property-management")}return}setMode?.("PM");setPanel(null);nav(path);return}if(phoneMode&&path==="/customer?workspace=ai-team"){setPanel(null);window.dispatchEvent(new Event("sw:mobile-ai-team-open"));return;} setClosing(true); window.setTimeout(() => { setPanel(null); nav(path); }, motionActive ? 300 : 0); };
  return <>
    {panel && createPortal(<div ref={mobileCatalogRef} className={`sw-workspace-overlay sw-workspace-overlay-themed ${closing ? "sw-workspace-overlay-closing" : ""}`} data-office-drawer-theme={settings.theme} data-office-drawer-motion={settings.motion} data-workspace-transition={panel === "office" || ["daily","personal","business"].includes(panel) ? "hologram" : panel === "appearance" ? "side" : "bottom"} data-motion-layout={phoneMode ? "phone" : "desktop"} data-workspace-panel={panel} data-simple-apps={mobileAppPanel?"true":undefined} onMouseDown={close}>
      <aside className="sw-workspace-drawer sw-office-theme-drawer" role="dialog" aria-modal="true" aria-label={panel === "appearance" ? "Appearance settings" : "Workspace launcher"} onMouseDown={e => e.stopPropagation()}>
        <header><div>{!mobileAppPanel&&<span className="sw-workspace-eyebrow">SYNCWORKS / PERSONAL</span>}<h2>{mobileAppPanel?"Apps":panel === "appearance" ? "Appearance settings" : (activeCategory?.name || (panel === "office" ? "Your office" : "Your apps"))}</h2></div><button type="button" className="sw-workspace-close" onClick={close} aria-label="Close"><X size={20}/></button></header>
        {panel !== "appearance" ? <>{!mobileAppPanel&&<p className="sw-workspace-description">{activeCategory?.description || "Choose a category, then open the tool you need. Games keep their dedicated interface."}</p>}{(panel === "office" || (panel === "apps"&&!mobileAppPanel)) && <div className="sw-office-drawer-categories">{OFFICE_CATEGORIES.map(({id,name}) => <button type="button" key={id} onClick={() => setPanel(id)}>{name}</button>)}</div>}{mobileAppPanel&&<div className="sw-simple-app-controls"><label className="sw-simple-app-filter"><Search size={18}/><input aria-label="Search all apps" placeholder="Search apps…" maxLength={100} value={mobileAppQuery} onChange={event=>setMobileAppQuery(event.target.value)}/></label><div className="sw-simple-app-groups" role="group" aria-label="App categories">{MOBILE_APP_GROUPS.map(group=><button type="button" key={group} aria-pressed={mobileAppGroup===group&&!searchActive} onClick={()=>chooseFolder(group)}>{group}</button>)}</div>{searchActive?<button type="button" className="sw-simple-app-dashboards" onClick={()=>setMobileAppQuery("")}>Clear search · return to {mobileAppGroup}<span aria-hidden="true">×</span></button>:mobileAppGroup!=="All"?<button type="button" className="sw-simple-app-dashboards" onClick={()=>chooseFolder("All")}>← All folders</button>:<button type="button" className="sw-simple-app-dashboards" onClick={()=>{setPanel(null);window.dispatchEvent(new Event("sw:dashboards-open"));}}>Switch dashboards <span aria-hidden="true">›</span></button>}{!searchActive&&mobileAppGroup==="Business"&&businessChoices.length>0&&<label className="sw-app-business-picker">Business workspace<select aria-label="Select business workspace" value={businessId} onChange={event=>setChosenBusiness(event.target.value)}><option value="">Choose a business</option>{businessChoices.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>}{!searchActive&&mobileAppGroup==="Property"&&<p className="sw-app-scope-status">{propertyReady?propertyProof.workspace.name:propertyProof.status==="loading"?"Checking property access…":"Open Portfolio Dashboard or create a PM workspace"}</p>}</div>}
        {panel !== "office" && <div className={panel==="apps"?"sw-workspace-app-pages":""}>
          {folderOverview?<div className="sw-app-folder-grid">{[["Personal",ContactRound,"Calendar, tasks & everyday life"],["Business",BriefcaseBusiness,"Invoices, customers & jobs"],["Property",House,"Properties, residents & rent"],["Other",Folder,"Sports, games & useful tools"]].map(([group,Icon,detail])=><button type="button" key={group} onClick={()=>chooseFolder(group)}><span className="sw-app-folder-icon"><Icon size={24}/></span><strong>{group}</strong><small>{detail}</small><ChevronRight size={16}/></button>)}</div>:<div className="sw-workspace-app-grid">{displayedApps.map(([name, path, Icon]) => <button type="button" key={path} data-mobile-app-tone={mobileAppPanel?mobileAppTone(path):undefined} onClick={() => go(path)}><Icon size={22}/><span>{name}</span></button>)}</div>}
          {mobileAppPanel&&!folderOverview&&mobilePageCount>1&&<nav className="sw-app-folder-pagination" aria-label="Folder pages"><button type="button" disabled={currentMobilePage===0} onClick={()=>setMobilePage(value=>Math.max(0,value-1))}>← Previous</button><span aria-live="polite">{currentMobilePage+1} / {mobilePageCount}</span><button type="button" disabled={currentMobilePage>=mobilePageCount-1} onClick={()=>setMobilePage(value=>Math.min(mobilePageCount-1,value+1))}>Next →</button></nav>}
          {mobileAppPanel&&!folderOverview&&!displayedApps.length&&<p role="status" className="sw-simple-app-empty">No matching apps. Try another word or category.</p>}
          {panel==="apps" && !mobileAppPanel && <nav className="sw-workspace-app-pagination" aria-label="Apps pages">
            <button type="button" disabled={currentAppsPage===0} onClick={()=>setAppsPage(p=>Math.max(0,p-1))}>← Previous</button>
            <span aria-live="polite">Page {currentAppsPage+1} of {appsPages}</span>
            <button type="button" disabled={currentAppsPage>=appsPages-1} onClick={()=>setAppsPage(p=>Math.min(appsPages-1,p+1))}>Next →</button>
          </nav>}
        </div>}{activeCategory && !mobileAppPanel && <button type="button" className="sw-workspace-reset" onClick={() => setPanel("office")}>← All categories</button>}</> : <><WorkspaceAppearancePanel settings={settings} update={update}/>{phoneMode && <><p className="sw-workspace-description">Home uses Home, Concierge and Apps. These shortcut settings remain available for your other personal screens.</p><MobileNavSettings /></>}</>}
      </aside>
    </div>, document.body)}
  </>;
}
