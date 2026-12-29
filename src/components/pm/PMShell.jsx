import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../../api/client";
import {pmMobileInsets,pmSimplePhoneRoute} from "./pmViewportMath.mjs";
import "./PMMobileWorkspace.css";
import "./PMCustomerParityV3.css";
import "./PMTenantHubV4.css";
import "./PMThemeRefinements.css";
import "./PMSimpleMobile.css";
import "./PMDetailSimpleMobile.css";
import "./PMDesktopWorkspace.css";

const navItems = [
  ["PORTFOLIO", "", "", "section"],
  ["Owner Dashboard", "/pm", "home"],
  ["Properties", "/pm/properties", "building"],
  ["Investors & Payouts", "/pm/investors", "money"],
  ["Payments", "/pm/payments", "money"],
  ["Payment & Bank Setup", "/pm/payment-setup", "money"],
  ["Lease Builder", "/pm/lease-builder", "folder"],
  ["Rent Corrections", "/pm/rent-correction", "money"],
  ["WORKFLOWS", "", "", "section"],
  ["Leads", "/pm/leads", "users"],
  ["Add-ons & Billing", "/pm/add-ons", "finance"],
  ["Tenant Onboarding", "/pm/onboarding", "leasing"],
  ["Takeovers", "/pm/handoff", "folder"],
  ["Documents & Signatures", "/pm/document-requests", "folder"],
  ["Rent Increases", "/pm/rent-increases", "calendar"],
  ["Tenants", "/pm/tenants", "users"],
  ["Schedule", "/pm/calendar", "calendar"],
  ["PEOPLE & TEAM", "", "", "section"],
  ["Team & Assignments", "/pm/team", "team"],
  ["Messages", "/pm/settings?view=messages", "messages"],
  ["Settings", "/pm/settings", "settings"],
];

const pageMeta = {
  "/pm": ["Portfolio Command Center", "Real-time oversight of properties, projects, maintenance, tenants, and operational health."],
  "/pm/projects": ["Project Center", "Track progress, deadlines, budgets, vendors, blockers, and approvals."],
  "/pm/properties": ["Property Portfolio", "Manage properties, units, occupancy, leases, and records."],
  "/pm/properties/new": ["Add Property", "Create a property record inside the active portfolio."],
  "/pm/handoff": ["Property Setup & Handoff", "Guided transfer for existing tenancies, documents, assistance administrators and opening balances."],
  "/pm/document-requests": ["Document Requests", "Route tenant, owner, management and external agency paperwork and reminders."],
  "/pm/rent-increases": ["Rent Increase Planner", "Prepare notice, approvals, signature requirements and future rent changes."],
  "/pm/leasing": ["Leasing Pipeline", "Manage prospects, applications, showings, Section 8 needs, available units, and onboarding."],
  "/pm/leads": ["PM Leads Command Center", "Track inquiries, next actions, applications, approvals, and lease readiness."],
  "/pm/add-ons": ["PM Add-ons & Billing", "Connect mailboxes, apply volume discounts, and manage Stripe subscriptions."],
  "/pm/onboarding": ["Tenant & Partner Onboarding", "Carry applicant details from lead to lease, signing and move-in."],
  "/pm/tenants": ["Tenant Center", "Manage tenant records, lease terms, onboarding, and communication."],
  "/pm/payments": ["Payments & Ledger", "Record charges, payments, credits, adjustments, balances, and tenant ledgers."],
  "/pm/rent-correction": ["Rent Correction", "Preview monthly tenant and assistance allocations, preserve receipts and late fees."],
  "/pm/lease-builder": ["Lease Builder & Billing", "Recurring monthly rent, tenant and housing splits, and reviewed late fees."],
  "/pm/work-orders": ["Work Orders", "Prioritize maintenance requests and operational follow-through."],
  "/pm/calendar": ["Property Schedule", "Coordinate projects, inspections, maintenance, showings, and events."],
  "/pm/employees": ["PM Team", "Manage employees, assignments, access, and responsibility."],
  "/pm/team": ["Team & Assignments", "Roles, property access, invitations and delegated workflows."],
  "/pm/investors": ["Investors & Payouts", "Owner portal invitations, property statements and investor documents."],
  "/pm/settings": ["Portfolio Settings", "Control portfolio identity, communication, and operating preferences."],
};

function Icon({ name }) {
  const paths = {
    home: <path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z" />,
    messages: <><path d="M4 5h16v12H8l-4 3V5Z" /><path d="M8 9h8M8 13h5" /></>,
    folder: <path d="M3 7h7l2 2h9v10H3V7Zm0 0V5h7l2 2" />,
    building: <path d="M5 21V4h10v17M9 8h2m-2 4h2m-2 4h2m6-7h3v12M3 21h19" />,
    users: <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m6.5-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7.5 4a4 4 0 0 1 4 4v2m-4-18a4 4 0 0 1 0 8" />,
    leasing: <><path d="M4 21V7l8-4 8 4v14M8 11h8M8 15h8" /><path d="M10 21v-3h4v3" /></>,
    money: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 9h.01M17 15h.01M12 9v6m2-4.5c0-.8-.9-1.5-2-1.5s-2 .7-2 1.5.9 1.5 2 1.5 2 .7 2 1.5-.9 1.5-2 1.5-2-.7-2-1.5" /></>,
    wrench: <path d="M14.5 6.5a4 4 0 0 0-5-5L12 4l-3 3-2.5-2.5a4 4 0 0 0 5 5L20 18l-2 2-8.5-8.5" />,
    calendar: <path d="M4 5h16v16H4V5Zm0 5h16M8 3v4m8-4v4" />,
    team: <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9v-2a7 7 0 0 1 14 0v2M4 10H2m20 0h-2" />,
    settings: <><path d="M12 15.25a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z" /><path d="m19 13 2 1-2 4-2-1.1A8 8 0 0 1 15 18l-.4 3h-5.2L9 18a8 8 0 0 1-2-1.1L5 18l-2-4 2-1a8 8 0 0 1 0-2L3 10l2-4 2 1.1A8 8 0 0 1 9 6l.4-3h5.2L15 6a8 8 0 0 1 2 1.1L19 6l2 4-2 1a8 8 0 0 1 0 2Z" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">{paths[name]}</svg>;
}

function activeFor(pathname, search, path) {
  const view = new URLSearchParams(search).get("view");
  if (path === "/pm") return pathname === "/pm";
  if (path.includes("view=messages")) return pathname === "/pm/settings" && view === "messages";
  if (path.includes("view=leads")) return pathname === "/pm/settings" && view === "leads";
  if (path.includes("view=make-ready")) return pathname === "/pm/settings" && view === "make-ready";
  if (path === "/pm/settings") return pathname === "/pm/settings" && !["messages", "leads", "make-ready"].includes(view);
  if (path === "/pm/properties") return pathname.startsWith("/pm/properties");
  return pathname === path || pathname.startsWith(`${path}/`);
}

const PMInsideShell=createContext(false);
export default function PMShell({children}){const nested=useContext(PMInsideShell);return nested?<>{children}</>:<PMInsideShell.Provider value={true}><PMRootShell>{children}</PMRootShell></PMInsideShell.Provider>}
function PMRootShell({ children }) {
  const nav = useNavigate();
  const location = useLocation();
  const pathname = location.pathname.replace(/\/+$/, "") || "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [navGroup,setNavGroup]=useState("");
  const navDialog=useRef(null);
  useEffect(()=>{const d=navDialog.current;if(navGroup&&d&&!d.open)d.showModal();else if(!navGroup&&d?.open)d.close()},[navGroup]);
  const groups=[["Portfolio","building",["/pm/properties","/pm/investors","/pm/handoff","/pm/projects"]],["Residents & leasing","users",["/pm/tenants","/pm/leads","/pm/onboarding","/pm/lease-builder","/pm/rent-increases"]],["Finance","money",["/pm/payments","/pm/rent-correction"]],["Operations","wrench",["/pm/work-orders","/pm/calendar","/pm/document-requests","/pm/team"]],["Settings & inbox","settings",["/pm/settings?view=messages","/pm/settings","/pm/payment-setup","/pm/add-ons"]]];
  const groupLinks=groups.find(g=>g[0]===navGroup)?.[2]||[];
  const [workspaceName, setWorkspaceName] = useState("Property Management");
  const shellRef=useRef(null);
  const anchored=["/pm","/pm/tenants","/pm/properties","/pm/investors","/pm/work-orders","/pm/add-ons","/pm/payments"].includes(pathname);
  const [viewport,setViewport]=useState(()=>({phone:window.innerWidth<768,desktop:window.innerWidth>=1280}));
  useEffect(()=>{
    const update=()=>setViewport(old=>{
      const next={phone:window.innerWidth<768,desktop:window.innerWidth>=1280};
      return old.phone===next.phone&&old.desktop===next.desktop?old:next;
    });
    window.addEventListener("resize",update);update();
    return()=>window.removeEventListener("resize",update);
  },[]);
  useEffect(()=>{
    const el=shellRef.current;if(!el)return;
    let frame=0;
    const visibleRect=selector=>{
      const target=document.querySelector(selector);
      if(!target)return null;
      const rect=target.getBoundingClientRect(),style=window.getComputedStyle(target);
      return rect.width>0&&rect.height>0&&style.display!=="none"&&style.visibility!=="hidden"?rect:null;
    };
    const setPx=(name,value)=>{const px=`${Math.max(0,Math.round(value))}px`;if(el.style.getPropertyValue(name)!==px)el.style.setProperty(name,px);};
    const measure=()=>{
      frame=0;
      const top=Math.max(0,el.getBoundingClientRect().top);
      const header=visibleRect("[data-syncworks-global-header]")||visibleRect(".sw-modebar");
      const bottom=header?Math.max(0,header.bottom):top;
      const dockRects=[visibleRect("nav.sw-role-mobile-nav"),visibleRect(".sw-pm-assist-dock"),visibleRect(".sw-mobile-bots-dock")].filter(Boolean);
      const insets=pmMobileInsets(window.innerHeight,bottom,dockRects.map(r=>r.top));
      setPx("--pm-shell-top",top);
      setPx("--pm-header-overlap",Math.max(0,bottom-top));
      setPx("--pm-mobile-top",insets.top);
      if(pathname==="/pm"&&viewport.phone)document.body.style.setProperty("--pm-home-launcher-top",`${insets.top}px`);
      setPx("--pm-mobile-bottom",insets.bottom);
    };
    const schedule=()=>{if(!frame)frame=window.requestAnimationFrame(measure)};
    measure();window.addEventListener("resize",schedule);
    window.visualViewport?.addEventListener("resize",schedule);
    const observer=new ResizeObserver(schedule);observer.observe(el);
    const mutations=new MutationObserver(schedule);
    mutations.observe(document.body,{childList:true,subtree:true});
    return()=>{window.removeEventListener("resize",schedule);window.visualViewport?.removeEventListener("resize",schedule);observer.disconnect();mutations.disconnect();if(frame)window.cancelAnimationFrame(frame);if(pathname==="/pm")document.body.style.removeProperty("--pm-home-launcher-top")};
  },[anchored,pathname,viewport.phone]);
  const propertyProfile = /^\/pm\/properties\/\d+$/.test(pathname);
  const view = new URLSearchParams(location.search).get("view");
  const specialView = pathname === "/pm/settings" && ["messages", "leads", "make-ready"].includes(view);
  const isMessagesView = pathname === "/pm/settings" && view === "messages";

  useEffect(() => {
    let alive = true;
    api.get("/pm-hub/workspaces/current/").then((response) => { if (alive && response.data?.name) setWorkspaceName(response.data.name); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  useEffect(() => setMenuOpen(false), [pathname, location.search]);
  useEffect(()=>{const open=()=>setMenuOpen(true);window.addEventListener("sw:pm-menu-open",open);return()=>window.removeEventListener("sw:pm-menu-open",open)},[]);

  const [title, subtitle] = useMemo(() => {
    if (view === "messages") return ["PM Messages", "Tenant, investor, maintenance, internal, collections, and lifecycle records."];
    if (view === "leads") return ["PM Leads", "Rental inquiries, email leads, corporate housing, insurance housing, and leasing follow-up."];
    if (view === "make-ready") return ["Make-Ready Command Center", "Assign vacant-property work, track blockers, approvals, inspection, and listing readiness."];
    if (propertyProfile) return ["Property Command Center", "Property health, occupants, maintenance, projects, messages, documents, and reporting."];
    return pageMeta[pathname] || ["Property Management", "Portfolio operations and command-center tools."];
  }, [pathname, propertyProfile, view]);

  const Sidebar = () => <div className="flex h-full flex-col">
    <button type="button" onClick={() => nav("/pm")} className="flex items-center gap-3 border-b border-cyan-500/15 px-5 py-5 text-left">
      <img src={viewport.phone?"/brands/syncworks new logo.jpg":"/brands/syncworks-metallic-s-desktop.webp"} alt="SyncWorks" className="pm-desktop-brand-mark h-11 w-11 rounded-2xl border border-cyan-400/20 object-cover shadow-[0_0_28px_rgba(34,211,238,0.16)]" />
      <div><div className="font-black tracking-wide text-white">SyncWorks</div><div className="mt-1 text-[9px] font-black uppercase tracking-[0.22em] text-cyan-300">Property Manager</div></div>
    </button>
    <nav className="pm-category-nav" aria-label="Property management navigation"><button type="button" onClick={()=>{setMenuOpen(false);nav("/pm")}} className="pm-category-button" aria-current={!viewport.phone&&pathname==="/pm"?"page":undefined}><Icon name="home"/>Owner Dashboard</button>{groups.map(([label,icon,links])=><button key={label} type="button" className="pm-category-button" aria-haspopup="dialog" aria-current={links.some(path=>activeFor(pathname,location.search,path))?"true":undefined} onClick={()=>{setMenuOpen(false);setNavGroup(label)}}><Icon name={icon}/><span>{label}</span><span aria-hidden="true">›</span></button>)}</nav>
    <div className="pm-theme-workspace-card m-3 rounded-2xl border p-4"><div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Current Portfolio</div><div className="mt-2 truncate text-sm font-bold text-white">{workspaceName}</div></div>
  </div>;

  return <div ref={shellRef} data-pm-command-shell data-pm-route={pathname} data-pm-anchored={anchored?"true":undefined} data-pm-phone={viewport.phone?"true":undefined} data-pm-simple-surface={viewport.phone&&pmSimplePhoneRoute(pathname)?"true":undefined} className="min-h-screen bg-[#020611] text-slate-100">
    <style>{`.pm-command-content > div > header{display:none!important}.pm-command-content>div{min-height:auto!important;background:transparent!important}.pm-command-content main{max-width:none!important}`}</style>
    <dialog ref={navDialog} className="pm-category-drawer" aria-label={navGroup||"Property navigation"} onClose={()=>setNavGroup("")} onCancel={()=>setNavGroup("")}><header><strong>{navGroup}</strong><button type="button" onClick={()=>setNavGroup("")} aria-label="Close navigation">×</button></header><div className="pm-category-links">{groupLinks.map(path=>{const item=navItems.find(row=>row[1]===path);return <button key={path} type="button" onClick={()=>{setNavGroup("");nav(path)}}><span>{item?.[0]||pageMeta[path]?.[0]||"Work Orders"}</span><span>›</span></button>})}</div></dialog>
    {viewport.desktop && <aside className="pm-theme-sidebar fixed inset-y-0 left-0 z-50 hidden w-[220px] border-r xl:block"><Sidebar /></aside>}
    {viewport.desktop && <header className="pm-theme-topbar sticky top-0 z-40 hidden border-b backdrop-blur-xl xl:ml-[220px] xl:block"><div className="flex min-h-[76px] items-center gap-3 px-4 sm:px-6">
      <button type="button" onClick={() => setMenuOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/25 bg-[#07111f] text-cyan-100 xl:hidden" aria-label="Open Property Management navigation"><svg viewBox="0 0 24 24" fill="none" className="h-5 w-5"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
      <div className="min-w-0 flex-1 xl:hidden"><div className="truncate text-sm font-black text-white">{title}</div><div className="mt-0.5 truncate text-[10px] text-cyan-300">{workspaceName}</div></div>
      <div className="hidden min-w-56 rounded-2xl border border-cyan-500/15 bg-[#07111f] px-4 py-3 xl:block"><div className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500">Current Portfolio</div><div className="mt-1 truncate text-sm font-bold text-white">{workspaceName}</div></div>
      <div className="pm-desktop-section-label hidden min-w-0 flex-1 items-start flex-col justify-center gap-1 md:flex"><strong className="text-sm font-bold">{title}</strong><small className="text-xs text-slate-400">{subtitle}</small></div>
      {!propertyProfile && !specialView ? <><button type="button" onClick={() => nav("/pm/properties/new")} className="pm-theme-top-action hidden min-h-11 rounded-xl border px-4 text-xs font-black sm:inline-flex sm:items-center">+ Add Property</button><button type="button" onClick={() => { if(window.location.pathname==="/pm/tenants")window.dispatchEvent(new Event("sw:pm-add-tenant"));else nav("/pm/tenants?create=1"); }} className="pm-theme-top-action hidden min-h-11 rounded-xl border px-4 text-xs font-black sm:inline-flex sm:items-center">+ Add Tenant</button></> : propertyProfile ? <button type="button" onClick={() => nav("/pm/properties")} className="hidden min-h-11 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-5 text-sm font-black text-cyan-100 sm:inline-flex sm:items-center">← All Properties</button> : <button type="button" onClick={() => nav("/pm")} className="hidden min-h-11 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-5 text-sm font-black text-cyan-100 sm:inline-flex sm:items-center">← Dashboard</button>}
    </div></header>}
    {menuOpen ? <><button type="button" aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-[70] bg-black/75 xl:hidden" /><aside className="fixed inset-y-0 left-0 z-[80] w-[min(88vw,320px)] overflow-y-auto border-r border-cyan-400/25 bg-[#040a15] pt-[env(safe-area-inset-top)] xl:hidden"><Sidebar /></aside></> : null}
    <div className="pm-shell-workspace xl:ml-[220px]">{!viewport.phone && !isMessagesView && pathname!=="/pm" && pathname!=="/pm/payments" ? <section className="pm-theme-portfolio-header border-b px-3 py-2.5 sm:px-5 sm:py-4"><div className="mx-auto flex max-w-[1500px] items-center gap-2.5 xl:block"><button type="button" onClick={() => setMenuOpen(true)} aria-label="Open Property Management navigation" className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-200 xl:hidden"><Icon name="home" /></button><div className="min-w-0"><div className="hidden text-[10px] font-black uppercase tracking-[0.22em] text-cyan-300 sm:block">Portfolio Operations</div><h1 className="truncate text-sm font-black text-white sm:mt-1 sm:text-xl xl:text-2xl">{title}</h1><p className="mt-1 hidden max-w-3xl text-xs text-slate-400 sm:block">{subtitle}</p></div></div></section> : null}<div className="pm-command-content mx-auto max-w-[1500px] pb-[calc(8rem+env(safe-area-inset-bottom))]">{children}</div></div>
  </div>;
}
