import "./GlobalModeBarMotion.css";
import DesktopToolSearch from "./DesktopToolSearch";
import DesktopPublicShare from "./DesktopPublicShare";
import {useAnchoredPhoneDrawer,usePhoneDrawerFocus} from "../shell/useAnchoredPhoneDrawer";
import {phoneAlertSurface} from "./phoneAlertSurface.mjs";
import {Home,Building2,House,Users,BriefcaseBusiness,ShieldCheck,Target,Layers,Grid2X2,CalendarDays,Inbox,Settings,UserRound,ClipboardList,Plus,HeartPulse,Trophy,Sparkles,WalletCards,FlaskConical,Headset,BookOpen,Download} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import NotificationsBell from "../NotificationsBell";
import api,{getToken} from "../../api/client";
import {verifiedMobileRoleLinks,portalWorkspaceStatus} from "./verifiedMobileRoleLinks.mjs";
import { requestWorkspaceAppearance } from "../customer/workspaceAppearanceNavigation.mjs";
import useCustomerPhoneMode from "../customer/useCustomerPhoneMode";
import {contextualRouteMode,explicitRouteOwner,parentRouteFor,hasActiveBusinessMembership} from "./routeOwnership.mjs";
import {simpleCustomerModule} from "../customer/customerMobileLayout.mjs";
import {isDesktopOfficeView} from "../customer/desktopHomeView.mjs";
import {webAppInstall} from "./webAppInstall.mjs";

const MENU_ICONS={CUSTOMER:Home,SBO:Building2,PM:House,EMPLOYEE:Users,SALES:BriefcaseBusiness,PLATFORM:ShieldCheck,Office:BriefcaseBusiness,Apps:Grid2X2,"To-do list":ClipboardList,Requests:ClipboardList,"New request":Plus,Health:HeartPulse,Sports:Trophy,Tenant:UserRound,"Property Owner":House,Inbox,Calendar:CalendarDays,Settings};
function MenuGlyph({phone,icon:Icon=Layers,glyph,tone="sky"}){return <span className="sw-global-menu-symbol" data-menu-icon-tone={phone?tone:undefined} aria-hidden="true">{phone?<Icon size={20} strokeWidth={1.8}/>:glyph}</span>}
const GOD_MODE_EMAIL = "jacoblord7@outlook.com";
const MODE_ROUTES = {
  CUSTOMER: { label: "Personal", to: "/customer" },
  SBO: { label: "Business", to: "/sbo" },
  EMPLOYEE: { label: "Employee", to: "/employee" },
  PM: { label: "Property Management", to: "/pm" },
  SALES: { label: "Projects", to: "/sales" },
  PLATFORM: { label: "God Mode", to: "/platform" },
};
const EXTRA_ROUTES = [
  { label: "Tenant", to: "/tenant" },
  { label: "Property Owner", to: "/investor/properties" },
  { label: "Inbox", to: "/inbox" },
  { label: "Calendar", to: "/calendar" },

  { label: "Settings", to: "/settings" },
];
const BAR_HEIGHT = 57;
const MOBILE_SAFE_TOP = 58;
const MOBILE_SHELL_TOP = BAR_HEIGHT + MOBILE_SAFE_TOP;

function BackIcon() {
  return <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true"><path d="M15 5 8 12l7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function MenuIcon({ open }) {
  return <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /> : <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}</svg>;
}

export default function GlobalModeBar() {
  const { isAuthed, availableModes, mode, setMode, user, myBusinesses, activeBusinessId, setActiveBusinessId, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const phoneMode=useCustomerPhoneMode();
  const displayedMode=contextualRouteMode(location.pathname,location.search,mode,availableModes);
  const routeOwner=explicitRouteOwner(location.pathname);
  useEffect(()=>{
    if(!isAuthed)return;
    if(routeOwner==="CUSTOMER"&&mode!=="CUSTOMER")setMode("CUSTOMER");
    else if(routeOwner==="SBO"&&mode!=="SBO"&&hasActiveBusinessMembership(activeBusinessId,myBusinesses,availableModes))setMode("SBO");
  },[isAuthed,routeOwner,mode,setMode,activeBusinessId,myBusinesses,availableModes]);
  const simpleModule=phoneMode&&simpleCustomerModule(location.pathname,displayedMode||"CUSTOMER");
  const [open, setOpen] = useState(false);
  const [signingOut,setSigningOut]=useState(false);
  const logoutPending=useRef(false);
  async function signOutFromMenu(){
    if(logoutPending.current)return;
    logoutPending.current=true;setSigningOut(true);
    try{await logout();}finally{setOpen(false);navigate("/login",{replace:true});logoutPending.current=false;setSigningOut(false);}
  }
  const [installState,setInstallState]=useState(()=>webAppInstall.state());
  const [installNotice,setInstallNotice]=useState("");
  useEffect(()=>webAppInstall.subscribe(setInstallState),[]);
  async function requestInstallFromMenu(){
    setInstallNotice("");
    const result=await webAppInstall.promptFromUserClick();
    if(result==="accepted")setInstallNotice("Follow browser instructions");
    else if(result==="dismissed")setInstallNotice("Install dismissed · open guide");
    else setInstallNotice("No prompt · open guide");
  }
  const [menuSection, setMenuSection] = useState("dashboards");
  const [businessExpanded, setBusinessExpanded] = useState(false);
  const [menuTheme, setMenuTheme] = useState("legacy");
  const [menuMotion, setMenuMotion] = useState(true);
  useEffect(() => {
    const sync = () => { try { const prefs = JSON.parse(localStorage.getItem("sw_workspace_appearance_v1") || "{}"); setMenuMotion(prefs?.motion !== false); setMenuTheme(["legacy","future","classic","modern","light"].includes(prefs?.theme) ? prefs.theme : "legacy"); } catch { setMenuMotion(true); setMenuTheme("legacy"); } };
    sync();
    window.addEventListener("sw:workspace-appearance", sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener("sw:workspace-appearance", sync); window.removeEventListener("storage", sync); };
  }, []);
  const [pmProof, setPmProof] = useState(null);
  const menuOwner=String(user?.id||"");
  const pmWorkspace=pmProof?.owner===menuOwner&&pmProof?.token===getToken()&&isAuthed?pmProof.workspace:null;
  const [roleProof,setRoleProof]=useState(null);
  const visibleRoleLinks=open&&roleProof?.owner===menuOwner&&roleProof?.token===getToken()&&isAuthed?roleProof.links:{tenant:false,employees:[]};
  const portalStatus=open&&roleProof?.owner===menuOwner&&roleProof?.token===getToken()&&isAuthed?roleProof.portals:{tenant:"unavailable",owner:"unavailable"};
  const ownedWorkspaceIds=new Set((myBusinesses||[]).filter(row=>String(row.business?.owner)===menuOwner||row.workspace_hidden===true).map(row=>String(row.business_id||row.business?.id)));
  useEffect(()=>{if(!phoneMode||!open||!isAuthed||!menuOwner)return;const token=getToken();if(!token)return;let active=true;setRoleProof(null);Promise.allSettled([api.get("/pm-hub/billing/my-account/",{timeout:5000,expectedAuthToken:token}),api.get("/business-members/me/",{timeout:5000,expectedAuthToken:token}),api.get("/pm-hub/access/investors/portfolio/",{timeout:5000,expectedAuthToken:token})]).then(([tenant,employee,investor])=>{if(active&&getToken()===token)setRoleProof({owner:menuOwner,token,links:verifiedMobileRoleLinks(tenant.status==="fulfilled"?tenant.value?.data:null,employee.status==="fulfilled"?employee.value?.data:null),portals:portalWorkspaceStatus(tenant,investor)});});return()=>{active=false;setRoleProof(null);};},[phoneMode,open,isAuthed,menuOwner,activeBusinessId]);
  const rootRef = useRef(null);
  const menuRef = useRef(null);
  useAnchoredPhoneDrawer(menuRef,open&&phoneMode,"nav.sw-role-mobile-nav,nav[data-simple-customer-nav=true]");
  usePhoneDrawerFocus(menuRef,open&&phoneMode,".sw-global-menu-drawer");
  const businessWorkspaces = useMemo(() => {
    const seen = new Set();
    return (Array.isArray(myBusinesses) ? myBusinesses : []).filter(member=>member?.workspace_hidden!==true).map(member => {
      const business = member?.business && typeof member.business === "object" ? member.business : member;
      const id = business?.id ?? member?.business_id;
      const name = business?.name || business?.business_name || member?.business_name;
      if (!id || !name || seen.has(String(id))) return null;
      seen.add(String(id));
      return { id, name: String(name) };
    }).filter(Boolean);
  }, [myBusinesses]);
  useEffect(() => {
    if (!isAuthed||!menuOwner) return;
    const token=getToken();if(!token)return;
    let live = true;setPmProof(null);
    api.get("/pm-hub/workspaces/current/",{expectedAuthToken:token}).then(response => {
      const workspace = response?.data;
      if (live && getToken()===token&&workspace?.id && workspace?.name) setPmProof({owner:menuOwner,token,workspace:{id:workspace.id,name:workspace.name}});
    }).catch(() => { if (live) setPmProof(null); });
    return () => { live = false; };
  }, [isAuthed, menuOwner, location.pathname]);
  const selectBusiness = (id) => {
    setActiveBusinessId?.(id);
    setMode("SBO");
    setOpen(false);
    navigate("/sbo");
  };
  const isGodMode = String(user?.email || "").trim().toLowerCase() === GOD_MODE_EMAIL;
  const [privateProof,setPrivateProof]=useState(null),[privateRetry,setPrivateRetry]=useState(0);
  const menuToken=getToken();
  const privateCurrent=privateProof?.owner===menuOwner&&privateProof?.token===menuToken&&isAuthed?privateProof:null;
  const privateLabAllowed=Boolean(open&&menuSection==="private"&&privateCurrent?.enabled===true);
  const privateState=privateCurrent?.state||"pending";
  // Begin the account-bound read when the drawer opens, not after tapping Private.
  // Labels remain visible while pending; only verified links are navigable.
  useEffect(()=>{
    setPrivateProof(null);
    if(!open||!isGodMode||!isAuthed||!menuOwner||!menuToken)return;
    const token=menuToken,controller=new AbortController();let active=true;
    setPrivateProof({owner:menuOwner,token,state:"pending",enabled:false});
    api.get("/sync-ai/freelance/pilot/access/",{expectedAuthToken:token,signal:controller.signal,timeout:8000}).then(({data})=>{
      if(!active||token!==getToken())return;
      const enabled=data?.enabled===true&&String(data.account_id)===menuOwner;
      setPrivateProof({owner:menuOwner,token,enabled,state:enabled?"verified":"denied"});
    }).catch(error=>{
      if(!active||token!==getToken())return;
      const denied=[401,403].includes(Number(error?.response?.status));
      setPrivateProof({owner:menuOwner,token,enabled:false,state:denied?"denied":"unavailable"});
    });
    return()=>{active=false;controller.abort();};
  },[open,isGodMode,isAuthed,menuOwner,menuToken,privateRetry]);
  // Protected Social and Sports pages use this ONE header for navigation and notifications.
  const showHomeAttentionSlot=phoneMode&&/^\/customer\/?$/.test(location.pathname);
  const desktopOffice=isDesktopOfficeView(location.pathname,location.search);
  const showDesktopSyncAlertSlot=!phoneMode&&!desktopOffice&&/^\/(?:customer|private)\/?$/.test(location.pathname);
  const showConnectNotifications = location.pathname === "/connect" || location.pathname.startsWith("/connect/");
  const showBusinessPhoneNotifications=phoneMode&&/^\/sbo(?:\/|$)/.test(location.pathname);
  const showPersonalSettingsNotifications=phoneMode&&/^\/(?:customer\/settings|profile)\/?$/.test(location.pathname);
  const safePhoneAlerts=phoneMode?phoneAlertSurface(location.pathname):{header:false,sync:false};
  const hidden = /^\/customer\/health\/?$/.test(location.pathname) || ["/login", "/register", "/employee/invite", "/accept-invite"].some((path) => location.pathname.startsWith(path));
  const modes = useMemo(() => Object.entries(MODE_ROUTES).filter(([key]) => availableModes?.[key] && (key !== "PLATFORM" || isGodMode)), [availableModes, isGodMode]);
  const topLevelRoutes = new Set(["/customer", "/sbo", "/employee", "/pm", "/tenant", "/investor", "/connect", "/calendar", "/inbox", "/settings", "/profile"]);
  const showBack = !topLevelRoutes.has(location.pathname.replace(/\/+$/, "") || "/") && !location.pathname.startsWith("/platform");
  const goBack = () => {
    setOpen(false);
    const target=parentRouteFor(location.pathname,location.search,mode,availableModes);
    const owner=explicitRouteOwner(target.split("?")[0]);if(owner==="CUSTOMER")setMode("CUSTOMER");
    navigate(target);
  };

  useEffect(() => setOpen(false), [location.pathname, location.search]);
  useEffect(() => { if (open) { setMenuSection("dashboards"); setBusinessExpanded(mode === "SBO"); } }, [open, mode]);
  useEffect(()=>{const show=()=>{setMenuSection("dashboards");setOpen(true);};window.addEventListener("sw:dashboards-open",show);return()=>window.removeEventListener("sw:dashboards-open",show);},[]);
  useEffect(() => {
    if (!open) return undefined;
    if(phoneMode)requestAnimationFrame(()=>menuRef.current?.querySelector(".sw-global-menu-close")?.focus());
    const onKey = event => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => {document.removeEventListener("keydown", onKey);if(phoneMode)requestAnimationFrame(()=>rootRef.current?.querySelector("[aria-label=\"Open SyncWorks app navigation\"]")?.focus());};
  }, [open]);
  useEffect(() => {
    function close(event) { if (!rootRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setOpen(false); }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  useEffect(() => {
    if (!isAuthed || hidden) return undefined;
    const previous = document.body.style.paddingTop;
    const media = window.matchMedia("(max-width: 639px)");
    const apply = () => { document.body.style.paddingTop = `${media.matches ? MOBILE_SHELL_TOP : BAR_HEIGHT}px`; };
    apply();
    media.addEventListener?.("change", apply);
    return () => {
      media.removeEventListener?.("change", apply);
      document.body.style.paddingTop = previous;
    };
  }, [isAuthed, hidden]);

  if (!isAuthed || hidden || typeof document === "undefined") return null;
  const chooseMode = (key) => { setMode(key); setOpen(false); };
  const linkClass = (active = false) => `sw-global-menu-item${active ? " is-active" : ""}`;

  return createPortal(<>
    <style>{`[data-pm-command-shell] > header{top:${BAR_HEIGHT}px!important}[data-pm-command-shell] > aside{top:${BAR_HEIGHT}px!important}@media(max-width:639px){[data-pm-command-shell] > header{top:${MOBILE_SHELL_TOP}px!important}[data-pm-command-shell] > aside{top:${MOBILE_SHELL_TOP}px!important}}`}</style>
    <div ref={rootRef} data-syncworks-global-header="true" data-personal-home-safe-chrome={showHomeAttentionSlot?"true":undefined} data-desktop-header-reference={!phoneMode&&!desktopOffice&&location.pathname==="/customer"?"true":undefined} data-platform-mobile-chrome={/^\/platform(?:\/|$)/.test(location.pathname)?"true":undefined} data-business-mobile-chrome={/^\/(?:sbo(?:\/|$)|team\/invites(?:\/|$))/.test(location.pathname)?"true":undefined} data-phone-menu={phoneMode?"true":undefined} data-header-motion={menuMotion ? "on" : "off"} data-menu-theme={menuTheme} data-forge-route={location.pathname === "/customer/forge" ? "true" : undefined} className="fixed inset-x-0 top-[58px] sm:top-0 z-[320] h-[57px] border-b border-cyan-400/15 bg-[#020617]/98 px-3 py-2 shadow-[0_10px_30px_rgba(0,0,0,0.38)] backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1900px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {showBack ? <button type="button" onClick={goBack} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[.035] text-slate-300 transition hover:border-cyan-400/30 hover:text-cyan-100" aria-label="Back to previous SyncWorks section"><BackIcon /></button> : null}
          <Link to="/customer" onClick={()=>setMode("CUSTOMER")} className="flex min-w-0 items-center gap-3" aria-label="Open SyncWorks home"><img data-metallic-brand="true" src="/brands/syncworks-metallic-s-desktop.webp" alt="SyncWorks" className="h-10 w-10 rounded-xl object-contain" /></Link>
        </div>
        {!phoneMode&&!desktopOffice&&location.pathname==="/customer"&&<DesktopToolSearch navigate={navigate}/>}
        <div className="flex shrink-0 items-center gap-2">{!phoneMode&&!desktopOffice&&<div className="sw-desktop-header-actions">{location.pathname==="/customer"&&<><Link to="/calendar" aria-label="Calendar" title="Calendar"><CalendarDays size={22}/></Link><Link to="/settings" aria-label="Settings" title="Settings"><Settings size={22}/></Link><Link to="/profile" aria-label="Profile" title="Profile"><UserRound size={22}/></Link></>}<DesktopPublicShare/><Link to="/support" state={{returnTo:location.pathname+location.search}} aria-label="SyncWorks support" title="Support"><Headset size={22}/></Link></div>}{showHomeAttentionSlot&&<Link className="sw-home-top-action" to="/customer/inbox" aria-label="Inbox" title="Inbox"><Inbox size={20}/></Link>}{showHomeAttentionSlot&&<span data-home-attention-slot="true" className="sw-home-attention-slot"/>}{showHomeAttentionSlot&&<Link className="sw-home-top-action" to="/support?view=quick&return=%2Fcustomer" state={{returnTo:"/customer"}} aria-label="Support" title="Support"><Headset size={20}/></Link>}{showDesktopSyncAlertSlot&&<span data-desktop-sync-alert-slot="true" className="sw-desktop-sync-alert-slot"/>}{showConnectNotifications || safePhoneAlerts.header ? <NotificationsBell inline mobileBusiness={safePhoneAlerts.header} showSyncAlerts={safePhoneAlerts.sync&&!showBusinessPhoneNotifications} showBusinessAlerts={showBusinessPhoneNotifications} /> : null}<button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 text-sm font-black text-cyan-100" aria-label="Open SyncWorks app navigation" aria-expanded={open}><MenuIcon open={open} /></button></div>
      </div>
    </div>
    {open ? <div ref={menuRef} className="sw-global-menu-layer" data-phone-menu={phoneMode?"true":undefined} data-forge-route={location.pathname === "/customer/forge" ? "true" : undefined} data-menu-theme={menuTheme} data-header-motion={menuMotion ? "on" : "off"}>
        <button type="button" className="sw-global-menu-shade fixed inset-x-0 bottom-0 top-[115px] sm:top-[57px] z-[321] bg-black/70" aria-label="Close app navigation" onClick={() => setOpen(false)} />
        <section role="dialog" aria-modal="true" aria-label="SyncWorks dashboards and navigation" className="sw-global-menu-drawer fixed left-3 right-3 top-[123px] sm:top-[65px] z-[322]">
          <header className="sw-global-menu-head">
            <div><div className="sw-global-menu-eyebrow">SYNCWORKS · COMMAND NAVIGATION</div><h2>My workspaces</h2><p>{phoneMode||desktopOffice?"Switch dashboards without leaving your office.":"Switch between connected workspaces."}</p></div>
            <button type="button" className="sw-global-menu-close" onClick={() => setOpen(false)} aria-label="Close workspace navigation">✕</button>
          </header>
          <div className="sw-global-menu-tabs" role="tablist" aria-label="Navigation groups">
            <button type="button" role="tab" aria-selected={menuSection === "dashboards"} className={menuSection === "dashboards" ? "is-active" : ""} onClick={() => setMenuSection("dashboards")}>Dashboards</button>
            <button type="button" role="tab" aria-selected={menuSection === "shortcuts"} className={menuSection === "shortcuts" ? "is-active" : ""} onClick={() => setMenuSection("shortcuts")}>Quick links</button>
            {isGodMode ? <button type="button" role="tab" aria-selected={menuSection === "private"} className={menuSection === "private" ? "is-active" : ""} onClick={() => setMenuSection("private")}>Private</button> : null}
          </div>
          {menuSection!=="private"&&<div className="sw-global-menu-install">
            {installState.canPrompt?<button type="button" className={linkClass(false)} onClick={requestInstallFromMenu}><MenuGlyph phone={phoneMode} icon={Download} glyph="↓" tone="amber"/><span className="sw-global-menu-text"><strong>Install SyncWorks</strong><small>Open browser install prompt</small></span></button>:<a href="/install.html" target="_blank" rel="noopener noreferrer" className={linkClass(false)}><MenuGlyph phone={phoneMode} icon={Download} glyph="↓" tone="amber"/><span className="sw-global-menu-text"><strong>{installState.installed?"Install help":"Install SyncWorks"}</strong><small aria-live="polite" role={installNotice?"status":undefined}>{installNotice||(installState.installed?"Web app detected · guide":"Add to Home Screen guide")}</small></span><span className="sw-global-menu-chevron">›</span></a>}
          </div>}
          <div className="sw-global-menu-panel" role="tabpanel">
          {menuSection === "private" && isGodMode ? <>
            <div className="sw-global-private-grid">
              <Link to="/private" onClick={() => setOpen(false)} className={linkClass(location.pathname==="/private"&&!new URLSearchParams(location.search).get("tab"))}><MenuGlyph phone={phoneMode} icon={FlaskConical} glyph="◈" tone="violet"/><span className="sw-global-menu-text"><strong>Sterling Showcase</strong><small>Sample business &amp; reports</small></span><span className="sw-global-menu-chevron">›</span></Link>
              <Link to="/private?tab=customer-lab" onClick={() => setOpen(false)} className={linkClass(location.pathname==="/private"&&new URLSearchParams(location.search).get("tab")==="customer-lab")}><MenuGlyph phone={phoneMode} icon={FlaskConical} glyph="⌂" tone="violet"/><span className="sw-global-menu-text"><strong>Customer Lab</strong><small>Interactive office previews</small></span><span className="sw-global-menu-chevron">›</span></Link>
              {[["onboarding-lab","Onboarding Lab","Simulated signup"],["concierge-demo","Concierge Demo","Fictional service conversation"],["blank-personal","Blank Personal","New customer preview"],["blank-business","Blank Business","New business preview"],["blank-tenant","Blank Tenant","New resident preview"],["signup-alerts","Signup Alerts","Founder email settings"]].map(([tab,label,description])=>{
                const content=<><MenuGlyph phone={phoneMode} icon={FlaskConical} glyph="◇" tone="amber"/><span className="sw-global-menu-text"><strong>{label}</strong><small>{description}</small></span><span className="sw-global-menu-chevron">{privateLabAllowed?"›":"—"}</span></>;
                return privateLabAllowed?<Link key={tab} to={"/private?tab="+tab} onClick={()=>setOpen(false)} className={linkClass(location.pathname==="/private"&&new URLSearchParams(location.search).get("tab")===tab)}>{content}</Link>:<button key={tab} type="button" disabled className={linkClass(false)} aria-label={label+" — founder access not yet verified"}>{content}</button>;
              })}
            </div>
            {privateState==="pending"?<p role="status" className="sw-global-private-note">Verifying founder access…</p>:privateState==="unavailable"?<div role="status" className="sw-global-private-note">Founder access could not be checked. <button type="button" onClick={()=>setPrivateRetry(value=>value+1)}>Retry</button></div>:privateState==="denied"?<p role="status" className="sw-global-private-note">Founder access not verified. Private previews remain locked.</p>:null}
            <p className="sw-global-private-note">Lab previews use simulated records only. Signup Alerts is a real setting; opening it sends nothing.</p>
          </> : menuSection === "dashboards" ? <>
            <Link to="/customer" onClick={() => chooseMode("CUSTOMER")} className={linkClass(displayedMode === "CUSTOMER")}><MenuGlyph phone={phoneMode} icon={Home} glyph="⌂" tone="sky"/><span className="sw-global-menu-text"><strong>Personal</strong><small>Home and daily life</small></span>{displayedMode === "CUSTOMER" ? <em>Current</em> : <span className="sw-global-menu-chevron">›</span>}</Link>
            {<Link to="/leads" onClick={() => setOpen(false)} className={linkClass(location.pathname === "/leads")}><MenuGlyph phone={phoneMode} icon={Target} glyph="◎" tone="mint"/><span className="sw-global-menu-text"><strong>Leads Only</strong><small>Lead Command Center</small></span><span className="sw-global-menu-chevron">›</span></Link>}
            {businessWorkspaces.length > 0 && <div className="sw-global-menu-group">
              <button type="button" className="sw-global-menu-group-toggle" onClick={() => setBusinessExpanded(value => !value)} aria-expanded={businessExpanded}><MenuGlyph phone={phoneMode} icon={Building2} glyph="▦" tone="amber"/><span className="sw-global-menu-text"><strong>Businesses</strong><small>{businessWorkspaces.length} connected workspace{businessWorkspaces.length === 1 ? "" : "s"}</small></span><span className="sw-global-menu-chevron">{businessExpanded ? "⌃" : "⌄"}</span></button>
              {businessExpanded && <div className="sw-global-menu-businesses">{businessWorkspaces.map(item => <button type="button" key={`business-${item.id}`} onClick={() => selectBusiness(item.id)} className={linkClass(displayedMode === "SBO" && String(activeBusinessId) === String(item.id))}><MenuGlyph phone={phoneMode} icon={BriefcaseBusiness} glyph="▣" tone="amber"/><span className="sw-global-menu-text"><strong>{item.name}</strong><small>Business workspace</small></span><span className="sw-global-menu-chevron">›</span></button>)}</div>}
            </div>}
            {pmWorkspace ? <Link to="/pm" onClick={() => chooseMode("PM")} className={linkClass(displayedMode === "PM")}><MenuGlyph phone={phoneMode} icon={House} glyph="⌂" tone="mint"/><span className="sw-global-menu-text"><strong>{pmWorkspace.name}</strong><small>Property Management</small></span><span className="sw-global-menu-chevron">›</span></Link> : null}
            {phoneMode&&<><Link to="/investor/properties" state={{returnTo:location.pathname+location.search}} onClick={()=>setOpen(false)} className={linkClass(location.pathname.startsWith("/investor"))}><MenuGlyph phone={phoneMode} icon={House} glyph="◇" tone="mint"/><span className="sw-global-menu-text"><strong>Property Owner / Partner</strong><small>{portalStatus.owner==="connected"?"Connected owner portfolio":portalStatus.owner==="unlinked"?"Connect by invite":"Open portal · verify access"}</small></span><span className="sw-global-menu-chevron">›</span></Link><Link to="/tenant" state={{returnTo:location.pathname+location.search}} onClick={()=>setOpen(false)} className={linkClass(location.pathname.startsWith("/tenant"))}><MenuGlyph phone={phoneMode} icon={UserRound} glyph="◇" tone="mint"/><span className="sw-global-menu-text"><strong>Tenant</strong><small>{portalStatus.tenant==="connected"?"Connected resident workspace":portalStatus.tenant==="unlinked"?"Connect by invite":"Open portal · verify access"}</small></span><span className="sw-global-menu-chevron">›</span></Link></>}
            {phoneMode&&visibleRoleLinks.employees.filter(id=>!ownedWorkspaceIds.has(id)).map(id=><button type="button" key={"employee-"+id} onClick={()=>{setActiveBusinessId?.(id);setMode("EMPLOYEE");setOpen(false);navigate("/employee")}} className={linkClass(location.pathname==="/employee"&&String(activeBusinessId)===id)}><MenuGlyph phone={phoneMode} icon={Users} glyph="◇" tone="amber"/><span className="sw-global-menu-text"><strong>Employee</strong><small>{businessWorkspaces.find(row=>String(row.id)===id)?.name||"Authorized work workspace"}</small></span><span className="sw-global-menu-chevron">›</span></button>)}
            {modes.filter(([key]) => !["CUSTOMER","SBO","PM"].includes(key)&&(!phoneMode||!["SALES","EMPLOYEE"].includes(key))).map(([key,item]) => <Link key={key} to={item.to} onClick={() => chooseMode(key)} className={linkClass(displayedMode === key)}><MenuGlyph phone={phoneMode} icon={MENU_ICONS[key]} glyph="◈" tone="violet"/><span className="sw-global-menu-text"><strong>{item.label}</strong><small>Open dashboard</small></span><span className="sw-global-menu-chevron">›</span></Link>)}
          </> : <>
            {simpleModule&&<>
              <Link to="/customer" onClick={()=>setOpen(false)} className={linkClass(false)}><MenuGlyph phone={phoneMode} icon={Sparkles} glyph="✦" tone="violet"/><span className="sw-global-menu-text"><strong>Sydney</strong><small>Open Home to verify assistant access</small></span><span className="sw-global-menu-chevron">›</span></Link>
              <Link to="/sync/assist/employees" onClick={()=>setOpen(false)} className={linkClass(false)}><MenuGlyph phone={phoneMode} icon={Users} glyph="◇" tone="violet"/><span className="sw-global-menu-text"><strong>AI workforce</strong><small>View existing employee plans and access</small></span><span className="sw-global-menu-chevron">›</span></Link>
              {[[phoneMode?"Office":"Office view",phoneMode?"/customer?workspace=office":"/customer?view=immersive"],["Apps","/customer?workspace=apps"],["To-do list","/customer/tasks"],["Requests","/customer/tickets"],["New request","/customer?concierge=1"],["Health","/customer/health"],["Sports","/connect/sports"]].map(([label,to])=><Link key={to} to={to} onClick={()=>setOpen(false)} className={linkClass(location.pathname===to)}><MenuGlyph phone={phoneMode} icon={MENU_ICONS[label]} glyph="◇"/><span className="sw-global-menu-text"><strong>{label}</strong><small>Open workspace</small></span><span className="sw-global-menu-chevron">›</span></Link>)}
            </>}
            {EXTRA_ROUTES.filter(item=>!phoneMode||!["/tenant","/investor/properties"].includes(item.to)).map(item => {const active = location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);return <Link key={item.label} to={phoneMode&&item.to==="/settings"?"/customer/settings":item.to} onClick={() => setOpen(false)} className={linkClass(active)}><MenuGlyph phone={phoneMode} icon={MENU_ICONS[item.label]} glyph="◇"/><span className="sw-global-menu-text"><strong>{item.label}</strong><small>Open workspace</small></span><span className="sw-global-menu-chevron">›</span></Link>;})}
            <Link to="/onboarding/business" onClick={() => setOpen(false)} className={linkClass(false)}><MenuGlyph phone={phoneMode} icon={Plus} glyph="＋" tone="mint"/><span className="sw-global-menu-text"><strong>Add a Business</strong><small>Connect another workspace</small></span></Link>
            <Link to="/onboarding/property-management" onClick={() => setOpen(false)} className={linkClass(false)}><MenuGlyph phone={phoneMode} icon={Plus} glyph="＋" tone="mint"/><span className="sw-global-menu-text"><strong>Add a PM Company</strong><small>Set up property management</small></span></Link>
          </>}
          </div>
          <div className="sw-global-menu-help"><Link to="/learn" state={{returnTo:location.pathname+location.search}} onClick={()=>setOpen(false)} className={linkClass(location.pathname==="/learn")}><MenuGlyph phone={phoneMode} icon={BookOpen} glyph="?" tone="amber"/><span className="sw-global-menu-text"><strong>Help</strong><small>Quick guides</small></span></Link><Link to={phoneMode?"/support?view=quick&return="+encodeURIComponent(location.pathname+location.search):"/support"} state={{returnTo:location.pathname+location.search}} onClick={()=>setOpen(false)} className={linkClass(location.pathname==="/support")}><MenuGlyph phone={phoneMode} icon={Headset} glyph="◎" tone="amber"/><span className="sw-global-menu-text"><strong>Support</strong><small>Quick answers & tickets</small></span></Link></div><div className="sw-global-menu-settings"><Link to={phoneMode?"/customer/settings":"/settings"} onClick={()=>setOpen(false)} className={linkClass(false)}>Settings</Link><button type="button" className={linkClass(false)} disabled={signingOut} onClick={signOutFromMenu}>{signingOut?"Signing out…":"Sign Out"}</button>{phoneMode&&/^\/sbo(?:\/|$)/.test(location.pathname)&&<Link to="/sbo/settings" onClick={()=>setOpen(false)} className={linkClass(false)+" sw-global-menu-secondary"}>Business Settings</Link>}{!phoneMode&&<button type="button" className={linkClass(false)+" sw-global-menu-secondary"} onClick={()=>{setOpen(false);rootRef.current?.querySelector('[aria-label="Open SyncWorks app navigation"]')?.focus();requestWorkspaceAppearance();}}>Appearance</button>}</div>
          {!phoneMode&&<footer className="sw-global-menu-foot"><span className="sw-global-menu-live-dot" />{!desktopOffice&&menuTheme!=="light"?"Black glass":menuTheme === "classic" ? "Classic Office" : menuTheme === "future" ? "SyncWorks Future" : menuTheme === "modern" ? "Modern Dark" : menuTheme === "light" ? "Clean Light" : "SyncWorks Original"} <span>·</span> Theme synced</footer>}
        </section>
    </div> : null}
  </>, document.body);
}

