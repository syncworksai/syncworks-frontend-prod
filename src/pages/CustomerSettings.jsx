// src/pages/CustomerSettings.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../api/client";
import {useAuth} from "../auth/AuthContext";
import ConnectionInfo,{INTEGRATION_REQUEST} from "../components/ConnectionInfo";
import FinancialConnectionsPanel from "../components/finance/FinancialConnectionsPanel";
import SubscriptionManagementPanel from "../components/finance/SubscriptionManagementPanel";
import SydneySchedulingSettings from "../components/customer/SydneySchedulingSettings";
import ModeBar from "../components/ModeBar";
import { WorkspaceAppearancePanel, useWorkspaceAppearance } from "../components/customer/CustomerWorkspace";
import Button from "../components/ui/Button";
import "./IdentitySettingsMobile.css";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import "./PersonalSettingsGroups.css";
import {leaveSettingsDialog} from "./settingsNavigationFlow.mjs";
import SettingsHub,{ AIUsagePanel } from "./SettingsHub.jsx";
import WorkspaceVisibilityPanel from "../components/help/WorkspaceVisibilityPanel";
import { REGISTRY_SECTIONS,registryPanelFromSearch } from "./settingsRegistryNavigation.mjs";

import { MobileNavSettings } from "../components/navigation/RoleAwareMobileNav";
import { getCalendarConnections } from "../api/calendarConnections";
import { Palette, UserRound, Bell, CalendarDays, WalletCards, MapPin, Network, Gauge, ChevronRight, Users, CreditCard, Building2, LayoutDashboard } from "lucide-react";

const EMPLOYEE_DETAILS = {
  CHIEF_OF_STAFF:["Coordinate your team, organize priorities and deliver executive updates.","Saved tasks, calendar and employee reports; broader delegation and evening briefing still developing."],
  SALES_MANAGER:["Organize leads, prepare outreach and track sales follow-ups.","Internal sales assignments; external sending requires connected tools and authorization."],
  MARKETING_MANAGER:["Plan campaigns, draft content and help grow your business.","Internal campaign work; automatic publishing is not yet verified."],
  RESEARCH_ANALYST:["Research opportunities and organize evidence for decisions.","Internal research reports; live external research depends on connected sources."],
  EXECUTIVE_ASSISTANT:["Organize administrative work, schedules and briefing material.","Internal assignments and summaries."],
  FINANCE_MANAGER:["Review finances, consolidation correspondence and property accounting alongside Sarah.","Finance follow-up evidence and read-only Roxana accounting review are supported; no automatic money movement."],
  BUSINESS_MANAGER:["Help organize service requests, operational priorities and business workflows.","Full autonomous operations worker is still developing."],
  PROPERTY_MANAGER:["Track inspections, rent, maintenance and property correspondence.","Property review and saved follow-up tools are supported; fresh email depends on mailbox access."],
  CUSTOMER_SERVICE:["Help review customer issues and prepare responses.","Full autonomous customer support is still developing."],
  PERSONAL_TRAINER:["Help track workouts, nutrition and fitness goals in SYNCFIT.","Fitness module available separately; autonomous worker status not yet verified."],
  TECHNOLOGY_RESEARCH:["Research integrations, technology options and ways to reduce operating costs.","Full autonomous research worker is still developing."],
  QUALITY_ASSURANCE:["Audit calendar and task records, flag problems and save findings.","Existing Kylee audit and findings commands; broader automated testing is still developing."]
};
function employeePresentation(row) {
  const fitness=row.role==="PERSONAL_TRAINER";
  const limited=["FINANCE_MANAGER","PROPERTY_MANAGER","QUALITY_ASSURANCE"].includes(row.role);
  const active=row.execution_status==="internal_pilot";
  return {name:fitness?"SYNCFIT":row.name,photo:fitness?"/jarvis-avatars/sarahgym1.png":row.photo,
    label:active||limited?"Active":row.execution_status==="not_implemented"?"Inactive":"Unavailable",
    scope:limited?"Specialized tools available":active?"Internal worker available":"Full worker not yet available",
    details:EMPLOYEE_DETAILS[row.role]||["Specialized employee.","Capabilities not yet documented."]};
}

function AccountStatusDrawer({kind}) {
  const nav=useNavigate();
  const [data,setData]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  const endpoint={employees:"/sync-ai/assist/pilot/team/",businesspayments:"/connect/express/status/"}[kind];
  const [attempt,setAttempt]=useState(0),[verifiedAt,setVerifiedAt]=useState(null);
  useEffect(()=>{let alive=true;const controller=new AbortController();setError("");setLoading(true);api.get(endpoint,{timeout:25000,signal:controller.signal}).then(r=>{if(alive){setData(r.data);setVerifiedAt(new Date());}}).catch(e=>{if(alive){if([401,403].includes(e?.response?.status)){setData(null);setVerifiedAt(null);setError("This account does not have access to this status.");}else setError("The connection is temporarily unavailable. Try again.");}}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;controller.abort();};},[endpoint,attempt]);
  const status=(value)=>value===true?"Active":value===false?"Inactive":"Unavailable";
  const card="rounded-xl border border-white/15 p-3 space-y-2";
  const [selected,setSelected]=useState(null);
  return <div className="space-y-3">
    {loading&&<p role="status">Checking account status…</p>}
    {error&&<div role="alert" className="rounded-xl border border-white/15 p-3 space-y-2"><p className="text-amber-200">{error}</p>{data&&verifiedAt&&<p className="text-xs">Showing earlier results from {verifiedAt.toLocaleString()}. Current status is not verified.</p>}<Button tone="slate" onClick={()=>setAttempt(v=>v+1)} disabled={loading}>Retry connection</Button></div>}
    {!error&&verifiedAt&&<div className="flex items-center justify-between gap-2 text-xs text-slate-400"><span>Last checked {verifiedAt.toLocaleTimeString()}</span><Button tone="slate" disabled={loading} onClick={()=>setAttempt(v=>v+1)}>Refresh</Button></div>}
    {kind==="employees"&&<>
      <p className="text-sm text-slate-300">Your configured employees and available internal capabilities.</p>
      {Array.isArray(data?.employees)&&data.employees.map(row=>{const employee=employeePresentation(row);return <div key={row.id} className={card}><button type="button" className="flex w-full items-center gap-3 text-left" onClick={()=>setSelected(v=>v===row.id?null:row.id)} aria-expanded={selected===row.id}>{employee.photo&&<img src={employee.photo} alt="" className="h-10 w-10 rounded-full object-cover object-top" onError={e=>{e.currentTarget.style.display="none";}}/>}<span className="flex-1"><strong className="block">{employee.name}</strong><small>{String(row.role||"").replaceAll("_"," ")}</small></span><span className={employee.label==="Active"?"text-emerald-200":"text-slate-400"}>{employee.label}</span><ChevronRight size={15} className={selected===row.id?"rotate-90":""}/></button>{selected===row.id&&<div className="space-y-2 border-t border-white/10 pt-3 text-sm text-slate-300"><strong className="block text-white">How I help</strong><p>{employee.details[0]}</p><strong className="block text-white">{employee.scope}</strong><p>{employee.details[1]}</p></div>}</div>})}
      <p className="text-xs text-slate-400">Active means a supported internal worker or specialized tool is available, not a paid subscription or unrestricted autonomy.</p>
      <Button tone="cyan" onClick={()=>nav("/sync/assist/employees")}>Manage names, portraits and explore employees</Button><p className="text-xs text-slate-400">Employee purchases and individual subscription activation are not enabled in this pilot.</p>
    </>}
    {kind==="businesspayments"&&<>
      {data&&<div className={card}><div className="flex justify-between"><strong>Stripe Connect</strong><span>{data.onboarding_completed===true&&data.charges_enabled===true&&data.payouts_enabled===true?"Active":data.connected===false?"Not connected":data.connected===true?"Setup required":"Unavailable"}</span></div><p className="text-sm">Customer payments: {status(data.charges_enabled)}</p><p className="text-sm">Payouts: {status(data.payouts_enabled)}</p><p className="text-sm">Linked account: {typeof data.stripe_connect_account_id==="string"&&data.stripe_connect_account_id.startsWith("acct_")?"•••• "+data.stripe_connect_account_id.slice(-4):"Account identifier not returned"}</p></div>}
      <div className={card}><strong>Set up or manage Stripe</strong><p className="text-sm">Open Business Finance, select Plans & payouts, then Connect Stripe. Complete identity and bank verification on Stripe's secure hosted page. Return to review payment and payout readiness.</p><Button tone="cyan" onClick={()=>nav("/sbo/finance?section=payments")}>Open business payment setup</Button></div>
      <p className="text-xs text-slate-400">Status applies to the current authorized business context. Alternative payment methods are not yet configurable here.</p>
    </>}
  </div>;
}

function resolveProfilePhoto(value) {
  if(typeof value!=="string"||!value.trim())return null;
  try {
    const base=new URL(api.defaults.baseURL,window.location.origin);
    const url=new URL(value,base.origin);
    return ["https:","http:"].includes(url.protocol)&&url.origin===base.origin?url.href:null;
  }catch{return null;}
}

function Field({ label, children, hint }) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-slate-400">{label}</div>
      {children}
      {hint ? <div className="text-[11px] text-slate-500">{hint}</div> : null}
    </div>
  );
}

function safeBool(v, fallback = false) {
  if (typeof v === "boolean") return v;
  return fallback;
}

function coercePrefix(v) {
  const allowed = new Set(["NONE", "MR", "MS", "MRS", "MX", "DR"]);
  return allowed.has(v) ? v : "NONE";
}

export default function CustomerSettings() {
  const nav = useNavigate();
  const auth=useAuth();
  const financialAccount=auth.isAuthed&&Number.isSafeInteger(Number(auth.user?.id))&&Number(auth.user?.id)>0?String(auth.user.id):null;
  const canManagePM=Boolean(auth.moduleAccess?.pm||Object.keys(auth.profiles||{}).some(k=>k.toLowerCase()==="pm")||auth.user?.is_platform_admin===true||auth.user?.is_superuser===true);
  const loc = useLocation();
  const directRegistryPanel=registryPanelFromSearch(loc.search);
  const [panel, setPanel] = useState(directRegistryPanel);
  const previousDirectPanel=useRef(directRegistryPanel);
  useEffect(()=>{if(directRegistryPanel)setPanel(directRegistryPanel);else if(previousDirectPanel.current){setPanel(null);setGroup(null)}previousDirectPanel.current=directRegistryPanel},[directRegistryPanel]);
  const phone=useCustomerPhoneMode();
  const settingsHost=useRef(null);
  useEffect(()=>{if(!phone)return;const measure=()=>{const header=document.querySelector("[data-syncworks-global-header]");const dock=document.querySelector("nav[data-simple-customer-nav]");const top=header?.getBoundingClientRect().bottom||115;const bottom=Math.min(dock?.getBoundingClientRect().top||window.innerHeight-80,window.visualViewport?window.visualViewport.offsetTop+window.visualViewport.height:window.innerHeight);settingsHost.current?.style.setProperty("--personal-settings-top",`${Math.ceil(top)}px`);settingsHost.current?.style.setProperty("--personal-settings-bottom",`${Math.max(0,window.innerHeight-bottom+6)}px`)};const ro=typeof ResizeObserver==="undefined"?null:new ResizeObserver(measure);for(const node of [document.querySelector("[data-syncworks-global-header]"),document.querySelector("nav[data-simple-customer-nav]")])if(node)ro?.observe(node);measure();window.addEventListener("resize",measure);window.visualViewport?.addEventListener("resize",measure);return()=>{ro?.disconnect();window.removeEventListener("resize",measure);window.visualViewport?.removeEventListener("resize",measure)}},[phone]);
  const [group,setGroup]=useState(null);
  const [calendarRecords,setCalendarRecords]=useState(null);
  const [calendarError,setCalendarError]=useState("");
  const [photoBroken,setPhotoBroken]=useState(false);
  useEffect(()=>{if(panel!=="calendar")return;let live=true;setCalendarRecords(null);setCalendarError("");getCalendarConnections().then(data=>{if(!live)return;if(!Array.isArray(data?.connections))throw new Error("Unexpected calendar response");setCalendarRecords(data.connections);}).catch(()=>{if(live)setCalendarError("Calendar connections could not be verified.");});return()=>{live=false;};},[panel]);
  const dialogRef = useRef(null);
  useEffect(() => { const dialog = dialogRef.current; if (panel && dialog && !dialog.open) dialog.showModal(); else if (!panel && dialog?.open) dialog.close(); }, [panel]);
  const [workspaceAppearance, updateWorkspaceAppearance] = useWorkspaceAppearance();

  const [loading, setLoading] = useState(true);
  const [preferencesVerified,setPreferencesVerified]=useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoErr, setPhotoErr] = useState("");

  // Email is login — display only
  const [email, setEmail] = useState("");

  const [profilePhotoUrl, setProfilePhotoUrl] = useState(null);

  const redirectTimerRef = useRef(null);

  const [form, setForm] = useState({
    // customer identity
    first_name: "",
    last_name: "",
    prefix: "NONE", // Mr/Ms/etc
    suffix: "", // Jr/Sr/III
    phone: "",
    preferred_contact_method: "EMAIL",

    // defaults / preferences
    default_address: "",
    default_zip: "",
    notify_email: true,
    notify_sms: false,
    notify_push: true,
    preferred_calendar_provider: "NONE",
    calendar_sync_enabled: false,
  });

  const qs = useMemo(() => new URLSearchParams(loc.search), [loc.search]);

  // If you navigate here with ?return=/customer (or any path), we’ll go back there.
  const returnTo = useMemo(() => {
    const raw = qs.get("return") || qs.get("return_to") || "";
    if (!raw) return "/customer";
    // basic safety: only allow internal paths
    if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) return raw;
    return "/customer";
  }, [qs]);

  function clearRedirectTimer() {
    if (redirectTimerRef.current) {
      clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
  }

  async function load() {
    clearRedirectTimer();
    setErr("");
    setOk("");
    setLoading(true);
    setPreferencesVerified(false);

    try {
      const r = await api.get("/customer-settings/me/");
      const data = r.data || {};

      if(!data.customer_profile || typeof data.customer_profile!=="object")throw Error("Unexpected preferences response");
      const cp = data.customer_profile;
      setEmail(cp.email || "");

      setForm((prev) => ({
        ...prev,
        first_name: cp.first_name || "",
        last_name: cp.last_name || "",
        prefix: coercePrefix(cp.prefix || "NONE"),
        suffix: cp.suffix || "",
        phone: cp.phone || "",
        preferred_contact_method: cp.preferred_contact_method || "EMAIL",

        default_address: data.default_address || "",
        default_zip: data.default_zip || "",
        notify_email: safeBool(data.notify_email, true),
        notify_sms: safeBool(data.notify_sms, false),
        notify_push: safeBool(data.notify_push, true),
        preferred_calendar_provider: data.preferred_calendar_provider || "NONE",
        calendar_sync_enabled: safeBool(data.calendar_sync_enabled, false),
      }));

      setPhotoBroken(false);
      setProfilePhotoUrl(resolveProfilePhoto(data.profile_photo_url));
      setPreferencesVerified(true);
    } catch (e) {
      setErr("Account preferences could not be loaded. Retry before editing or saving.");
    } finally {
      setLoading(false);
    }
  }

  async function save() {
    if(!preferencesVerified||loading||saving)return;
    clearRedirectTimer();
    setSaving(true);
    setErr("");
    setOk("");

    try {
      await api.patch("/customer-settings/me/", form);
      setOk("Settings saved.");
    } catch (e) {
      setErr(e?.response?.data?.detail || e?.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(file) {
    if (!file || !preferencesVerified || loading) return;
    clearRedirectTimer();
    setPhotoErr("");
    setOk("");
    setPhotoUploading(true);

    try {
      const fd = new FormData();
      fd.append("profile_photo", file);

      const r = await api.patch("/customer-settings/me/", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setPhotoBroken(false);
      setProfilePhotoUrl(resolveProfilePhoto(r.data?.profile_photo_url));
      setOk(r.data?.profile_photo_url ? "Photo upload accepted. Checking image display." : "Upload accepted, but no saved photo URL was returned.");
    } catch (e) {
      const detail=e?.response?.data?.profile_photo || e?.response?.data?.detail;
      setPhotoErr(typeof detail==="string"?detail:Array.isArray(detail)?detail.join(" "):"Photo upload failed"+(e?.response?.status?" (HTTP "+e.response.status+")":". Check connection or image format."));
    } finally {
      setPhotoUploading(false);
    }
  }

  async function removePhoto() {
    if(!preferencesVerified||loading)return;
    clearRedirectTimer();
    setPhotoErr("");
    setOk("");
    setPhotoUploading(true);

    try {
      const fd = new FormData();
      // backend expects clearing via empty string (kept consistent with your existing behavior)
      fd.append("profile_photo", "");
      const r = await api.patch("/customer-settings/me/", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setProfilePhotoUrl(resolveProfilePhoto(r.data?.profile_photo_url));
      setOk("Photo removed.");
    } catch (e) {
      setPhotoErr(e?.response?.data?.detail || "Remove failed");
    } finally {
      setPhotoUploading(false);
    }
  }

  useEffect(() => {
    load();
    return () => {
      clearRedirectTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = [
    ["appearance","Appearance","Themes and motion",Palette],
    ["usage","AI Usage","Allowance and reset",Gauge],
    ["profile","Profile","Identity and photo",UserRound],
    ["defaults","Addresses","Default location",MapPin],
    ["notifications","Notifications","Email and app alerts",Bell],
    ["calendar","Calendar","Provider and sync",CalendarDays],
    ["sydneySchedule","Sydney Scheduling","Routine and time allocation",CalendarDays],
    ["payments","Personal Payments","Invoice and payment options",WalletCards],
    ["connections","External services","Inbox, devices and social connections",Network],
    ["workspaceList","Connected workspaces","Business, property and invite access",Building2],
    ["workspaceVisibility","Manage test workspaces","Hide or restore eligible owned test entries",Building2],
    ["registryAccount","Account overview","Access and billing status",UserRound],
    ["registryFees","Fee schedule","Approved display prices",CreditCard],
    ["registryAccess","Invite access","Tenant, employee and investor",Users],
    ["registryAll","Connections","Workspaces and external services",Network],
    ["businessApps","Business Apps","Connect the tools your business already uses",Building2],
    ["teamApps","Team & Employee Apps","Team communications and collaboration",Users],
    ["automationApps","Automation & Plugins","Prebuilt workflows and future AI connectors",Network],
    ["financialConnections","Financial Connections","Read-only bank and receipt review",WalletCards],
    ["employees","AI Employees","Manage your team",Users],
    ["plans","Plans & subscriptions","View approved plan prices",CreditCard],
    ["subscriptions","Current subscription","Manage / unsubscribe",CreditCard],
    ["businesspayments","Business Payments","Stripe and payouts",Building2],
    ["navigation","Navigation","App preferences",LayoutDashboard],
  ];
  const groups=[["Account & profile",UserRound,["profile","defaults","identity","registryAccount"]],["Navigation & preferences",Palette,["navigation","appearance"]],["Sydney & AI workforce",Users,["usage","sydneySchedule","employees"]],["Connections",Network,["financialConnections","connections","calendar","businessApps","teamApps","automationApps"]],["Notifications",Bell,["notifications"]],["Billing & subscriptions",CreditCard,["plans","subscriptions","payments","businesspayments","registryFees"]],["Privacy & support",Gauge,["privacy","security","support","supportTickets"]],["Businesses",Building2,["workspaceList","workspaceVisibility","businessAdd","pmAdd","registryAccess"]]];
  const destinations={plans:["Plans & subscriptions","/customer/plans?return=%2Fcustomer%2Fsettings"],identity:["Identity & locations","/profile?return=%2Fcustomer%2Fsettings"],privacy:["Privacy & visibility","/profile?return=%2Fcustomer%2Fsettings&panel=privacy"],security:["Account security","/profile/legacy"],support:["Help center","/learn"],supportTickets:["Support tickets","/support"],businessAdd:["Add a Business","/onboarding/business"],pmAdd:["Add a PM Company","/onboarding/property-management"]};
  const chooseGroup=(entry)=>{setGroup(entry);setPanel("group")};
  const closeSettingsDrawer=(next)=>leaveSettingsDialog(dialogRef.current,()=>{setPanel(null);setGroup(null);if(directRegistryPanel&&!next)nav("/customer/settings",{replace:true});},next);
  const goFromDrawer=(route)=>closeSettingsDrawer(()=>nav(route));
  const switchWorkspace=()=>closeSettingsDrawer(()=>requestAnimationFrame(()=>window.dispatchEvent(new Event("sw:dashboards-open"))));
  const connectionPanel=group?.[0]==="Connections"||["calendar","connections","financialConnections","businessApps","teamApps","automationApps"].includes(panel);
  const catalog={businessApps:["Monday.com","ServiceChannel"],teamApps:["Slack","Microsoft Teams","GroupMe"],automationApps:["Prebuilt workflows","AI connectors"]};
  const editable = ["profile","defaults","notifications","calendar"].includes(panel);
  const settingsPalette = ({
    legacy: {panel:"#0b1223",drawer:"#080f20",border:"#64748b55"},
    classic: {panel:"#282019eb",drawer:"#241c17",border:"#ba987366"},
    future: {panel:"#081b30eb",drawer:"#081426",border:"#65bce455"},
    modern: {panel:"#1a222beb",drawer:"#182129",border:"#a3b5c455"},
    light: {panel:"#34424ded",drawer:"#303e49",border:"#d3e0e466"}
  })[workspaceAppearance.theme] || {panel:"#0b1223",drawer:"#080f20",border:"#64748b55"};
  const background = {classic:"classic-office",future:"syncworks-future",modern:"modern-dark",light:"clean-light"}[workspaceAppearance.theme];
  return (
    <div ref={settingsHost} data-phone-settings={phone?"true":undefined} className="fixed inset-0 flex flex-col overflow-hidden bg-[#020617] text-slate-100" data-simple-customer-settings="true" data-workspace-theme={workspaceAppearance.theme}>
      {!phone&&<ModeBar title="Customer Settings" subtitle="Manage your workspace" rightActions={<Button tone="slate" onClick={()=>nav(returnTo)}>Back</Button>} />}
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden px-3 pb-24 pt-3 sm:px-8" style={background?{backgroundImage:"linear-gradient(#02061788,#020617cc),url(/office-themes/"+background+"-preview.webp)",backgroundSize:"cover",backgroundPosition:"center"}:undefined}>
        <div className="w-full max-w-5xl min-h-0 flex flex-col rounded-2xl border border-white/20 bg-slate-950/75 p-3 sm:p-6 backdrop-blur-md" style={{background:settingsPalette.panel,borderColor:settingsPalette.border}}>
          <header className="shrink-0 mb-3"><h1 className="text-xl sm:text-2xl font-bold">Settings</h1><p className="text-xs text-slate-300">Choose a category to manage your workspace.</p></header>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 min-h-0">
            {phone?groups.map((entry,index)=>{const [label,Icon,items]=entry;return <button type="button" key={label} data-icon-tone={["sky","amber","violet","mint","rose","amber","sky","mint"][index]} className="sw-personal-settings-group" onClick={()=>chooseGroup(entry)}><Icon size={22}/><strong>{label}</strong><small>{items.length} options</small></button>}):categories.filter(([id])=>!["workspaceList","registryAccount","registryFees","registryAccess","registryAll"].includes(id)).map(([id,label,description,Icon])=><button key={id} type="button" onClick={()=>destinations[id]?nav(destinations[id][1]):setPanel(id)} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/15 bg-white/5 p-2 sm:p-4 text-left hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-cyan-300"><Icon size={19} className="shrink-0 text-cyan-100"/><span className="min-w-0 flex-1"><strong className="block text-xs sm:text-sm">{label}</strong><small className="hidden sm:block text-slate-300 text-xs">{description}</small></span><ChevronRight size={14} className="shrink-0"/></button>)}
          </div>
          {!loading&&!preferencesVerified&&<div className="mt-2"><Button tone="slate" onClick={load}>Retry account preferences</Button></div>}
          <p className="mt-3 text-xs text-slate-300" role="status">{loading?"Loading account preferences…":err||ok||"Your preferences stay available in each category."}</p>
        </div>
      </main>
      <dialog data-connections-panel={connectionPanel?"true":undefined} ref={dialogRef} data-personal-settings-phone={phone?"true":undefined} data-personal-settings-theme={workspaceAppearance.theme} onCancel={event=>{event.preventDefault();closeSettingsDrawer()}} onClose={()=>{if(!dialogRef.current?.open){setPanel(null);setGroup(null)}}} className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-full max-w-xl p-0 border-l border-white/20 bg-slate-950 text-slate-100 backdrop:bg-black/60" style={{background:settingsPalette.drawer,borderColor:settingsPalette.border}}>
        {panel && <div className="flex h-full min-h-0 flex-col">
          <header className="sw-settings-drawer-header flex shrink-0 items-center justify-between border-b border-white/10 p-4"><h2 className="text-lg font-bold">{phone&&group&&panel!=="group"&&<button type="button" onClick={()=>setPanel("group")} aria-label="Back to category" className="mr-2 sw-settings-drawer-control">←</button>}{panel==="group"?group?.[0]:categories.find(item=>item[0]===panel)?.[1]}</h2><button type="button" aria-label="Close settings drawer" className="sw-settings-drawer-control" onClick={()=>closeSettingsDrawer()}>✕</button></header>
          <div className="sw-settings-drawer-body min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {editable && err && <div role="alert" className={connectionPanel?"sw-connection-preference-error":"mb-3 space-y-2 text-red-300"}><p>{err}</p><Button tone="slate" onClick={load} disabled={loading||saving}>Retry preferences</Button></div>}
            {ok && <p role="status" className="mb-3 text-emerald-200">{ok}</p>}
            {panel==="group"&&group&&<div className="sw-personal-settings-options">{group[2].map(id=>{const item=categories.find(item=>item[0]===id);const target=destinations[id];return <button key={id} type="button" onClick={()=>target?goFromDrawer(target[1]):setPanel(id)}><span><strong>{item?.[1]||target?.[0]}</strong>{item&&<small>{item[2]}</small>}</span><ChevronRight size={17}/></button>})}{group[0]==="Connections"&&<button type="button" onClick={()=>goFromDrawer(INTEGRATION_REQUEST)}><strong>Request an integration</strong><ChevronRight size={17}/></button>}{group[0]==="Businesses"&&<button type="button" onClick={switchWorkspace}><strong>Switch workspace</strong><ChevronRight size={17}/></button>}</div>}
            {panel==="appearance" && (<section className="rounded-2xl border border-cyan-400/25 bg-[#101722] p-5 text-white" aria-label="Workspace appearance">
          <h2 className="text-lg font-bold">{phone?"Appearance & motion":"Workspace Appearance"}</h2>
          <WorkspaceAppearancePanel settings={workspaceAppearance} update={updateWorkspaceAppearance} />
        </section>)}
            {panel==="usage" && <AIUsagePanel />}
            {panel==="sydneySchedule" && <SydneySchedulingSettings />}
            {panel==="profile" && (<div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 mb-6">
            <div className="font-semibold">Customer Profile</div>
            <div className="text-xs text-slate-400 mt-1">This information appears on your tickets and invoices.</div>

            <div className="mt-4 grid md:grid-cols-2 gap-4">
              <Field label="Title">
                <select
                  value={form.prefix}
                  onChange={(e) => setForm((p) => ({ ...p, prefix: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                >
                  <option value="NONE">—</option>
                  <option value="MR">Mr.</option>
                  <option value="MS">Ms.</option>
                  <option value="MRS">Mrs.</option>
                  <option value="MX">Mx.</option>
                  <option value="DR">Dr.</option>
                </select>
              </Field>

              <Field label="Suffix" hint="Jr, Sr, III (optional)">
                <input
                  value={form.suffix}
                  onChange={(e) => setForm((p) => ({ ...p, suffix: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="Jr"
                />
              </Field>

              <Field label="First Name">
                <input
                  value={form.first_name}
                  onChange={(e) => setForm((p) => ({ ...p, first_name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="First"
                />
              </Field>

              <Field label="Last Name">
                <input
                  value={form.last_name}
                  onChange={(e) => setForm((p) => ({ ...p, last_name: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="Last"
                />
              </Field>

              <Field label="Email (login)" hint="Email is your login and can’t be edited here yet.">
                <input
                  value={email}
                  disabled
                  className="w-full rounded-xl bg-slate-950/40 border border-slate-800 px-3 py-2 text-sm text-slate-300 opacity-80"
                />
              </Field>

              <Field label="Phone" hint="Recommended for appointment coordination.">
                <input
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                  placeholder="(555) 555-5555"
                />
              </Field>

              <Field label="Preferred contact">
                <select
                  value={form.preferred_contact_method}
                  onChange={(e) => setForm((p) => ({ ...p, preferred_contact_method: e.target.value }))}
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                >
                  <option value="EMAIL">Email</option>
                  <option value="SMS">SMS</option>
                </select>
              </Field>
            </div>

            {/* Photo */}
            {photoErr ? (
              <div className="mt-3 text-sm text-red-300 bg-red-900/20 border border-red-800 rounded-xl p-3">
                {photoErr}
              </div>
            ) : null}

            <div className="mt-5 flex items-center gap-4 flex-wrap">
              <div className="h-16 w-16 rounded-2xl border border-slate-800 bg-slate-950/70 overflow-hidden shrink-0">
                {profilePhotoUrl && !photoBroken ? (
                  <img src={profilePhotoUrl} onError={()=>setPhotoBroken(true)} alt="Profile" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-slate-500 text-xs">
                    {photoBroken ? "Photo unavailable" : "No photo"}
                  </div>
                )}
              </div>

              <div className="flex gap-2 flex-wrap">
                <label className="inline-flex items-center justify-center h-9 text-xs rounded-xl px-4 bg-cyan-500/20 border border-cyan-500/40 hover:bg-cyan-500/30 text-cyan-200 cursor-pointer">
                  {photoUploading ? "Uploading…" : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => uploadPhoto(e.target.files?.[0])}
                    disabled={photoUploading || !preferencesVerified || loading}
                  />
                </label>

                <Button tone="slate" onClick={removePhoto} disabled={photoUploading || !profilePhotoUrl || !preferencesVerified || loading}>
                  Remove
                </Button>
              </div>
            </div>
          </div>)}
            {panel==="defaults" && (<div className="grid md:grid-cols-2 gap-4">
            <Field label="Default Address" hint="Used to prefill new service requests.">
              <input
                value={form.default_address}
                onChange={(e) => setForm((p) => ({ ...p, default_address: e.target.value }))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                placeholder="123 Main St"
              />
            </Field>

            <Field label="Default ZIP" hint="Helps marketplace routing and provider matching.">
              <input
                value={form.default_zip}
                onChange={(e) => setForm((p) => ({ ...p, default_zip: e.target.value }))}
                className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-sm"
                placeholder="30318"
              />
            </Field>
          </div>)}
            {panel==="notifications" && (<div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
              <div className="font-semibold">Notifications</div>
              <div className="mt-3 space-y-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.notify_email}
                    onChange={(e) => setForm((p) => ({ ...p, notify_email: e.target.checked }))}
                  />
                  <span>Email alerts</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.notify_sms}
                    onChange={(e) => setForm((p) => ({ ...p, notify_sms: e.target.checked }))}
                  />
                  <span>SMS alerts</span>
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.notify_push}
                    onChange={(e) => setForm((p) => ({ ...p, notify_push: e.target.checked }))}
                  />
                  <span>In-app alerts</span>
                </label>
              </div>
            </div>)}
            {catalog[panel]&&<section className="sw-connection-stack"><p>Discover planned integrations. These providers are not connected or available to authorize yet.</p>{catalog[panel].map(name=><div key={name} className="sw-connection-card"><div><strong>{name}</strong><small>Coming later</small></div><ConnectionInfo title={name}><p>Not available yet. You can request this integration and tell us what workflow would help you.</p></ConnectionInfo></div>)}{panel==="automationApps"&&<p>Future workflow ideas: email drafts, daily brief and service ticket intake.</p>}<button className="sw-connection-cta" type="button" onClick={()=>goFromDrawer(INTEGRATION_REQUEST)}>Request an integration</button></section>}
            {panel==="calendar" && <section className="sw-connection-stack"><div className="sw-connection-card"><strong>Connected calendars</strong><ConnectionInfo title="Connected calendars"><p>Only recorded connections are shown. Google currently requests full calendar access. Microsoft requests calendar read/write plus email read/send permissions. These are broader than read-only; review the provider consent screen before connecting.</p>{calendarRecords?.map((row,i)=><p key={row.id??i}>{row.provider||"Calendar"} · {row.enabled===false?"Disabled":row.connected===false?"Disconnected":"Connection recorded"} · {row.last_synced_at?"Last sync "+new Date(row.last_synced_at).toLocaleString():"No successful sync timestamp returned."}</p>)}</ConnectionInfo></div>
              {calendarError?<p role="alert">{calendarError}</p>:calendarRecords===null?<p role="status">Checking connected calendars…</p>:calendarRecords.length===0?<p>No calendar connections returned.</p>:<p role="status">{calendarRecords.length} connection record{calendarRecords.length!==1?"s":""} returned · open Manage to review status</p>}
              <p>Google: full Calendar access. Outlook: calendar read/write and mail read/send. Review provider permissions before authorizing.</p><button className="sw-connection-cta" type="button" onClick={()=>goFromDrawer("/calendar")}>Manage calendars</button>
              <div className="sw-connection-card"><strong>Calendar Preference</strong><ConnectionInfo title="Calendar Preference"><p>Used for scheduling defaults. Selecting a preferred provider does not connect an external account.</p></ConnectionInfo></div>
              <select aria-label="Preferred calendar provider" value={form.preferred_calendar_provider} onChange={e=>setForm(p=>({...p,preferred_calendar_provider:e.target.value}))}><option value="NONE">None</option><option value="GOOGLE">Google</option><option value="OUTLOOK">Outlook</option><option value="APPLE">Apple / iOS</option></select>
              <label className="sw-connection-toggle"><input type="checkbox" checked={form.calendar_sync_enabled} onChange={e=>setForm(p=>({...p,calendar_sync_enabled:e.target.checked}))}/>Enable calendar sync</label>
            </section>}
            {panel==="payments" && (<div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 mb-6">
            <div className="font-semibold">Payments</div>
            <div className="text-xs text-slate-400 mt-1">
              SyncWorks uses <span className="text-slate-200">invoice-based payments</span>. You’ll pay each invoice
              securely through Stripe Checkout when a provider sends it — no card is stored on file.
            </div>

            <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
              <div className="text-sm text-slate-200">What you’ll see</div>
              <ul className="mt-2 text-xs text-slate-400 list-disc pl-5 space-y-1">
                <li>
                  On an invoice: a <span className="text-slate-200">Pay</span> button opens Stripe Checkout.
                </li>
                <li>
                  If a business hasn’t finished payout setup yet, you’ll see{" "}
                  <span className="text-slate-200">“Business payout setup pending”</span> (payments may be temporarily
                  unavailable).
                </li>
                <li>
                  Invoice statuses: <span className="text-slate-200">DRAFT → SENT → PAID</span>
                </li>
              </ul>
            </div>
          </div>)}
            {panel==="financialConnections" && <FinancialConnectionsPanel key={financialAccount||"unverified"} accountId={financialAccount} canManagePM={canManagePM} onNavigate={goFromDrawer}/>}
            {panel==="workspaceVisibility"&&<WorkspaceVisibilityPanel key={financialAccount||"unverified"}/>}
            {REGISTRY_SECTIONS[panel] && <SettingsHub embeddedSection={REGISTRY_SECTIONS[panel]} onNavigate={goFromDrawer}/>}
            {panel==="navigation" && <><MobileNavSettings initialScope={phone?"CUSTOMER":undefined} />{phone&&<p>Home quick actions are fixed for a consistent experience.</p>}</>}
            {panel==="employees" && <AccountStatusDrawer key="employees" kind="employees" />}
            {panel==="subscriptions" && <SubscriptionManagementPanel key={financialAccount||"unverified"} onNavigate={goFromDrawer}/> }
            {panel==="businesspayments" && <AccountStatusDrawer key="businesspayments" kind="businesspayments" />}
          </div>
          {editable && <footer className="flex shrink-0 gap-2 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"><Button tone="cyan" onClick={save} disabled={saving||loading||!preferencesVerified}>{saving?"Saving…":"Save Settings"}</Button><Button tone="slate" onClick={load} disabled={loading||saving}>Reset</Button></footer>}
        </div>}
      </dialog>
    </div>
  );
}
