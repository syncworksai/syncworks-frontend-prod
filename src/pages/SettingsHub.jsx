import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  BadgeDollarSign,
  Banknote,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  HeartPulse,
  KeyRound,
  Mail,
  MapPin,
  Network,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  WalletCards,
} from "lucide-react";

import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import "./IdentitySettingsMobile.css";
import ModeBar from "../components/ModeBar";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { MobileNavSettings } from "../components/navigation/RoleAwareMobileNav";
import { loadConnectedLifeRegistry } from "../api/connectedLife";
import { modulePrice } from "../components/upgrade/approvedModuleCatalog.mjs";
import { registryPhonePanel } from "./settingsRegistryNavigation.mjs";

export function AIUsagePanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true); setError(""); setData(null);
    try {
      const response = await api.get("/sync-ai/assist/pilot/budget/");
      const value = response.data;
      if (!value || !/^\d{4}-\d{2}$/.test(value.period || "") ||
          [value.limit_usd, value.reserved_usd, value.remaining_usd].some(v => typeof v !== "string" || !/^\d+\.\d{2}$/.test(v)) ||
          Number(value.limit_usd) <= 0 || !Number.isFinite(Number(value.usage_percent))) throw new Error("Invalid allowance response");
      setData(value);
    } catch (e) { setError(e?.response?.status === 403 ? "AI allowance reporting is not available for this account yet." : "Usage could not be verified. Try refreshing."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const pct = data ? Number(data.usage_percent) : 0;
  const reset = data ? new Date(Date.UTC(Number(data.period.slice(0,4)), Number(data.period.slice(5,7)), 1)) : null;
  return <Card title="AI Usage & Allowance" subtitle="Track your monthly AI allowance and when it renews." right={<button type="button" disabled={loading} onClick={refresh} className="rounded-xl border border-white/20 px-3 py-2 text-sm">Refresh usage</button>}>
    {loading && <p role="status" className="text-sm text-slate-300">Checking allowance…</p>}
    {error && <p role="alert" className="text-sm text-amber-200">{error}</p>}
    {data && <div className="space-y-3">
      <p role="status" className={pct >= 75 ? "text-amber-200 font-semibold" : "text-slate-200 font-semibold"}>{pct >= 100 ? "Registered paid-tool allowance exhausted" : pct >= 90 ? "Critical: registered allowance nearly exhausted" : pct >= 75 ? "Registered allowance running low" : pct >= 50 ? "Half or more of registered allowance reserved" : "Registered allowance available"}</p>
      <div role="progressbar" aria-label="Registered allowance reserved" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.max(0, Math.min(100,pct))} className="h-2 rounded-full bg-white/10 overflow-hidden"><div className={pct >= 75 ? "h-full bg-amber-400" : "h-full bg-cyan-400"} style={{width: Math.max(0,Math.min(100,pct))+"%"}} /></div>
      <div className="flex items-center justify-between text-sm"><strong className="text-2xl">{Math.max(0,Math.min(100,pct))}%</strong><span>{Math.max(0,100-pct)}% remaining of tracked allowance</span></div>
      <div className="flex justify-between text-xs text-slate-400"><span>0%</span><span>100%</span></div>
      <div className="rounded-xl border border-white/10 p-3 text-sm">Next reset <strong className="block">{reset.toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}</strong></div>
      <p className="text-xs text-amber-200">Usage reporting is incomplete during the pilot. Some AI and voice operations are not yet included.</p>
      <details className="rounded-xl border border-white/10 p-3"><summary className="cursor-pointer font-semibold">Employee allowance breakdown</summary><div className="mt-2 space-y-2 text-sm">{Object.entries(data.employee_budgets || {}).map(([role,v]) => {const limit=Number(v.limit_usd),used=Number(v.reserved_usd);return <div key={role} className="flex justify-between gap-2"><span>{role.toLowerCase().replaceAll("_"," ")}</span><span>{limit>0&&Number.isFinite(used)?Math.min(100,Math.round(used/limit*100))+"%":limit===0?"Disabled":"Unavailable"}</span></div>})}</div></details>
    </div>}
    <details className="mt-4 rounded-xl border border-white/10 p-3" open><summary className="font-semibold cursor-pointer">What happens when allowance runs low?</summary><p className="mt-2 text-sm text-slate-300">Registered paid tools may refuse new requests when their allowance is exhausted. Once full economy-mode integration is enabled, expect shorter responses, less premium audio and fewer optional AI summaries near the limit. Ordinary calendar, task, database and authorized rule-based monitoring can continue without model inference when their connections and workers are healthy. Saved records remain accessible. Premium voice and other paid routes are not yet universally guarded; automatic economy mode and proactive alerts are still pending.</p></details>
  </Card>;
}

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function hasProfile(profiles, key) {
  if (!profiles || typeof profiles !== "object") return false;
  return Object.keys(profiles).some((name) => String(name).toLowerCase() === String(key).toLowerCase());
}

function Card({ title, subtitle, right, children }) {
  return (
    <section className="rounded-[1.75rem] border border-white/10 bg-slate-950/55 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">{title}</h2>
          {subtitle ? <p className="mt-1 text-sm leading-6 text-slate-400">{subtitle}</p> : null}
        </div>
        {right ? <div>{right}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Status({ active, label, warning = false }) {
  return (
    <span className={cx(
      "rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-widest",
      warning
        ? "border-amber-400/25 bg-amber-500/10 text-amber-200"
        : active
        ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-200"
        : "border-slate-700 bg-slate-900/60 text-slate-400"
    )}>
      {label || (active ? "Connected" : "Available")}
    </span>
  );
}

function ConnectionCard({ icon: Icon, title, description, active, status, price, button, onClick, muted = false, detail, warning = false, compact = false }) {
  if(compact)return <section className="sw-registry-item"><button type="button" onClick={onClick} className="sw-registry-action"><Icon size={21}/><span><strong>{title}</strong><small>{button}</small></span><Status active={active} label={status} warning={warning}/></button><details><summary>Details{price?` · ${price}`:""}</summary><p>{description}</p>{detail&&<p>{detail}</p>}</details></section>;
  return (
    <div className={cx(
      "rounded-3xl border p-4 transition",
      active ? "border-emerald-400/20 bg-emerald-500/[.05]" : "border-white/10 bg-white/[.02]",
      muted ? "opacity-65" : ""
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/10 bg-black/20">
          <Icon className="h-5 w-5 text-cyan-200" />
        </div>
        <Status active={active} label={status} warning={warning} />
      </div>
      <div className="mt-4 font-black text-white">{title}</div>
      <p className="mt-1 min-h-10 text-xs leading-5 text-slate-400">{description}</p>
      {detail ? <div className="mt-2 text-[11px] font-bold leading-5 text-slate-300">{detail}</div> : null}
      {price ? <div className="mt-3 text-xs font-black text-slate-300">{price}</div> : null}
      <button type="button" onClick={onClick} className="mt-4 min-h-10 rounded-xl border border-cyan-400/20 bg-cyan-500/[.08] px-3 text-xs font-black text-cyan-100 hover:bg-cyan-500/[.14]">
        {button}
      </button>
    </div>
  );
}

function FeeRow({ name, price, note, tone = "cyan" }) {
  const cls = tone === "emerald" ? "text-emerald-200" : tone === "amber" ? "text-amber-200" : tone === "violet" ? "text-violet-200" : "text-cyan-200";
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[.025] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="font-black text-white">{name}</div>
        <div className="mt-1 text-xs leading-5 text-slate-400">{note}</div>
      </div>
      <div className={cx("shrink-0 text-sm font-black", cls)}>{price}</div>
    </div>
  );
}

function formatSync(value) {
  if (!value) return "Not synced yet";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString() : "Not synced yet";
}

export default function SettingsHub({embeddedSection,onNavigate}={}) {
  const phone=useCustomerPhoneMode();
  const location=useLocation();
  const auth=useAuth();
  if(phone&&!embeddedSection)return <Navigate replace to={"/customer/settings?registryPanel="+registryPhonePanel(location.search)}/>;
  return <SettingsRegistry key={String(auth.user?.id||"unverified")+":"+(embeddedSection||"desktop")} embeddedSection={embeddedSection} onNavigate={onNavigate}/>;
}

function SettingsRegistry({embeddedSection,onNavigate}) {
  const navigate = useNavigate();
  const nav=onNavigate||navigate;
  const location = useLocation();
  const { user, profiles, myBusinesses, moduleAccess, isGod } = useAuth();
  const queryTab = useMemo(() => String(new URLSearchParams(location.search || "").get("tab") || "").toUpperCase(), [location.search]);
  const validTabs = ["ACCOUNT", "CONNECTIONS", "FEES", "NAVIGATION", "ACCESS", "AI_USAGE"];
  const phone=useCustomerPhoneMode();
  const [opened,setOpened]=useState(validTabs.includes(queryTab));
  const [tab, setTab] = useState(({account:"ACCOUNT",fees:"FEES",access:"ACCESS"})[embeddedSection]|| (validTabs.includes(queryTab) ? queryTab : "CONNECTIONS"));
  const [registry, setRegistry] = useState(null);
  const [billingMessage, setBillingMessage] = useState("");
  const [registryLoading, setRegistryLoading] = useState(false);
  const [locationPermission, setLocationPermission] = useState("unknown");

  const businessConnected = (Array.isArray(myBusinesses) && myBusinesses.length > 0) || !!moduleAccess?.sbo;
  const pmConnected = hasProfile(profiles, "pm") || !!moduleAccess?.pm;
  const tenantConnected = hasProfile(profiles, "tenant");
  const employeeConnected = hasProfile(profiles, "employee");
  const investorConnected = hasProfile(profiles, "investor");
  const healthConnected = !!moduleAccess?.fitness || hasProfile(profiles, "health");
  const financeConnected = !!moduleAccess?.finance || user?.is_platform_admin===true || user?.is_superuser===true;
  const growthConnected = !!moduleAccess?.growth_os || !!moduleAccess?.growth;

  const refreshGeneration=useRef(0);
  const refreshRegistry = useCallback(async () => {
    const generation=++refreshGeneration.current;
    setRegistryLoading(true);
    try {
      const data=await loadConnectedLifeRegistry({ financeEnabled: financeConnected, growthEnabled: growthConnected });
      if(generation===refreshGeneration.current)setRegistry(data);
    } catch {
      if(generation===refreshGeneration.current)setRegistry(null);
    } finally {
      if(generation===refreshGeneration.current)setRegistryLoading(false);
    }
  }, [financeConnected, growthConnected]);

  useEffect(() => { if(!embeddedSection||["services","all"].includes(embeddedSection))refreshRegistry(); return()=>{refreshGeneration.current++}; }, [refreshRegistry,embeddedSection]);
  useEffect(() => {
    if (tab !== "ACCOUNT") return;
    let active = true;
    api.get("/billing/status/").then(() => { if (active) setBillingMessage("Billing endpoint reached. Review checkout for exact prices and trial terms."); }).catch(() => { if (active) setBillingMessage("Subscription status unavailable here. Review Plans & Billing for confirmed prices."); });
    return () => { active = false; };
  }, [tab]);

  useEffect(() => {
    let permissionStatus;
    async function readPermission() {
      try {
        if (!navigator?.permissions?.query) return setLocationPermission("unknown");
        permissionStatus = await navigator.permissions.query({ name: "geolocation" });
        setLocationPermission(permissionStatus.state || "unknown");
        permissionStatus.onchange = () => setLocationPermission(permissionStatus.state || "unknown");
      } catch {
        setLocationPermission("unknown");
      }
    }
    readPermission();
    return () => { if (permissionStatus) permissionStatus.onchange = null; };
  }, []);

  const calendarConnected = !!registry?.calendar?.connected;
  const bankConnected = !!registry?.banks?.connected;
  const socialPublishingConnected = !!registry?.socialPublishing?.connected;
  const connectedServiceCount = [calendarConnected, bankConnected, socialPublishingConnected, locationPermission === "granted", true].filter(Boolean).length;
  const workspaceCount = [businessConnected, pmConnected, tenantConnected, employeeConnected, investorConnected, healthConnected, financeConnected].filter(Boolean).length;

  const tabs = [
    ["CONNECTIONS", "Connections"],
    ["ACCOUNT", "Account"],
    ["AI_USAGE", "AI Usage"],
    ["ACCESS", "Access"],
    ["FEES", "Fee schedule"],
    ["NAVIGATION", "Navigation"],
  ];

  const detail=(<>
        {tab === "CONNECTIONS" ? (
          <>
            {embeddedSection!=="services"&&<Card title="Connected workspaces" subtitle="Access is not billing. Prices are approved display offers, not your actual charge.">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <ConnectionCard compact={!!embeddedSection} icon={BriefcaseBusiness} title="Business" description="Customers, requests, invoices, team and operations." active={businessConnected} status={businessConnected ? "Connected" : "Available"} price={modulePrice("SBO")} button={businessConnected ? "Open Business" : "View Business"} onClick={() => nav(businessConnected ? "/sbo" : "/customer/plans")} muted={!businessConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={Building2} title="Property Management" description="Properties, units, tenants, work orders and portfolio operations." active={pmConnected} status={pmConnected ? "Connected" : "Paid option"} price={modulePrice("PM")} button={pmConnected ? "Open PM" : "View PM"} onClick={() => nav(pmConnected ? "/pm" : "/customer/plans")} muted={!pmConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={UserRound} title="Tenant" description="Connect to a PM company using its secure invite code." active={tenantConnected} status={tenantConnected ? "Connected" : "Invite"} price="Free by invite" button={tenantConnected ? "Open tenant portal" : "Connect to PM group"} onClick={() => nav(tenantConnected ? "/tenant" : "/tenant/accept")} muted={!tenantConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={Users} title="Employee" description="Join a business or team with invite-based access." active={employeeConnected} status={employeeConnected ? "Connected" : "Invite"} price="Free by invite" button={employeeConnected ? "Open employee" : "Open invite access"} onClick={() => nav(employeeConnected ? "/employee" : "/connect")} muted={!employeeConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={ShieldCheck} title="Investor" description="Investor portal access for connected property groups." active={investorConnected} status={investorConnected ? "Connected" : "Invite"} price="Free by invite" button={investorConnected ? "Open investor" : "Open invite access"} onClick={() => nav(investorConnected ? "/investor" : "/connect")} muted={!investorConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={Dumbbell} title="SyncFit" description="Workout, nutrition, readiness and recovery." active={healthConnected} status={healthConnected ? "Active" : "Optional"} price={`Premium ${modulePrice("FITNESS")}`} button="Open SyncFit" onClick={() => nav("/customer/health")} muted={!healthConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={WalletCards} title="Finance" description="Personal finance workspace, budgets, accounts and planning." active={financeConnected} status={financeConnected ? "Active" : "Optional"} price={modulePrice("FINANCE")} button="Open Finance" onClick={() => nav("/customer/finance")} muted={!financeConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={Network} title="SyncWorks Social" description="Friends, groups, events, shared costs and invitations inside SyncWorks." active status="Included" price="Included with Personal" button="Open Social" onClick={() => nav("/connect")} />
              </div>
            </Card>}

            {embeddedSection!=="workspaces"&&<Card title="External services & permissions" subtitle="Status is checked through the owning module.">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {embeddedSection!=="services"&&                <ConnectionCard compact={!!embeddedSection} icon={CalendarDays} title="External calendars" description="Google and Outlook connections feeding the master calendar." active={calendarConnected} status={!registry ? "Not verified" : registry?.calendar?.error ? "Needs attention" : calendarConnected ? `${registry.calendar.count} connected` : "Not connected"} detail={calendarConnected ? `${registry.calendar.providers.join(", ") || "Calendar"} · last sync ${formatSync(registry.calendar.lastSyncedAt)}` : "Open Calendar to connect Google or Outlook."} button="Manage calendars" onClick={() => nav("/calendar")} muted={!calendarConnected} warning={!!registry?.calendar?.error} />}
                {embeddedSection!=="services"&&                <ConnectionCard compact={!!embeddedSection} icon={Banknote} title="Financial institutions" description="Read-only financial institution access; provider availability is checked inside Finance." active={bankConnected} status={!financeConnected ? "Requires Finance" : !registry ? "Not verified" : registry?.banks?.error ? "Needs attention" : bankConnected ? `${registry.banks.count} connected` : "Not connected"} detail={bankConnected ? `Last sync ${formatSync(registry.banks.lastSyncedAt)}` : "Connect or manage institutions inside Finance."} price={modulePrice("FINANCE")} button="Manage banks" onClick={() => nav("/customer/finance")} muted={!financeConnected || !bankConnected} warning={!!registry?.banks?.error} />}
                <ConnectionCard compact={!!embeddedSection} icon={Network} title="Social publishing" description="Facebook / Instagram publishing connections used by Business Social Media." active={socialPublishingConnected} status={!growthConnected ? "Requires Social Media" : !registry ? "Not verified" : registry?.socialPublishing?.error ? "Needs attention" : socialPublishingConnected ? `${registry.socialPublishing.count} connected` : "Not connected"} detail={socialPublishingConnected ? registry.socialPublishing.providers.join(", ") : "Business social publishing is managed in Social Media."} button="Manage social" onClick={() => nav(growthConnected ? "/sbo/growth" : "/customer/plans")} muted={!growthConnected || !socialPublishingConnected} warning={!!registry?.socialPublishing?.error} />
                <ConnectionCard compact={!!embeddedSection} icon={HeartPulse} title="Health devices" description="Wearables and device selections are owned by Health." active={healthConnected} status={healthConnected ? "Manage in Health" : "Requires Health"} detail="Device-level sync remains managed inside the Health module." price={`Premium ${modulePrice("FITNESS")}`} button="Manage devices" onClick={() => nav("/customer/health")} muted={!healthConnected} />
                <ConnectionCard compact={!!embeddedSection} icon={Mail} title="Messages" description="Personal inbox is already part of the SyncWorks context layer." active status={!registry?"Not verified":registry?.messages?.error?"Needs attention":"Inbox available"} detail={registry&&!registry.messages?.error?`${registry.messages.unread} unread right now`:"Unread count not verified"} button="Open Messages" onClick={() => nav("/customer/inbox")} warning={!!registry?.messages?.error} />
                <ConnectionCard compact={!!embeddedSection} icon={MapPin} title="Location permission" description="Allows travel, arrival-time and location-aware assistance when a module requests it." active={locationPermission === "granted"} status={locationPermission === "granted" ? "Granted" : locationPermission === "denied" ? "Blocked" : locationPermission === "prompt" ? "Not granted yet" : "Browser managed"} detail="Location permission is controlled by your browser/device, not stored as a SyncWorks password or token." button="Open SYNC" onClick={() => nav("/sync")} muted={locationPermission !== "granted"} warning={locationPermission === "denied"} />
              </div>
            </Card>}
          </>
        ) : null}

        {tab === "AI_USAGE" ? <AIUsagePanel /> : null}

        {tab === "ACCOUNT" ? (
          <Card title="Account" subtitle="Identity, subscriptions, optional tools and account controls.">
            <section className="mb-5 rounded-2xl border border-cyan-400/25 bg-cyan-500/[.05] p-4">
              <h3 className="text-lg font-bold text-white">My plans & subscriptions</h3>
              <p className="mt-2 text-sm text-slate-200">View and manage the workspaces and optional capabilities connected to your account. A connected workspace does not necessarily mean a paid subscription is active.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-cyan-200">Personal</div><strong>Free core account</strong></div>
                <div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-cyan-200">Business</div><strong>{businessConnected ? "Workspace connected" : "Available to add"}</strong></div>
                <div className="rounded-xl border border-white/10 p-3"><div className="text-xs text-cyan-200">Property Management</div><strong>{pmConnected ? "Workspace connected" : "Available to add"}</strong></div>
              </div>
              <p className="mt-3 text-xs text-slate-300">{billingMessage || "Checking billing connection..."}</p>
              <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/5 p-3 text-sm text-slate-200">
                <strong className="text-white">Optional feature trial policy (planned):</strong> 30 days of access, reminder emails and business-inbox notices before expiration, features disabled at expiry unless upgraded, and a proposed 10% early-upgrade discount. No trial or discount is activated on this page until supported by billing and entitlements.
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => nav("/customer/plans")} className="rounded-xl bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950">View plans & billing</button>
                {businessConnected ? <button type="button" onClick={() => nav("/sbo/settings/general?setup=1")} className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold text-white">Customize business</button> : null}
                {pmConnected ? <button type="button" onClick={() => nav("/pm/settings")} className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-semibold text-white">Property settings</button> : null}
              </div>
            </section>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="text-xs font-black uppercase tracking-widest text-slate-500">Signed in as</div><div className="mt-2 font-black text-white">{`${user?.first_name || ""} ${user?.last_name || ""}`.trim() || user?.username || "SyncWorks user"}</div><div className="mt-1 text-sm text-slate-400">{user?.email || "No email available"}</div></div>
              <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="text-xs font-black uppercase tracking-widest text-slate-500">Profile & security</div><div className="mt-2 text-sm leading-6 text-slate-400">Update your identity and account security from Profile.</div><button type="button" onClick={() => nav("/profile")} className="mt-3 rounded-xl border border-cyan-400/20 bg-cyan-500/[.08] px-3 py-2 text-xs font-black text-cyan-100">Open Profile</button></div>
              <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="text-xs font-black uppercase tracking-widest text-slate-500">Connection registry</div><div className="mt-2 text-sm leading-6 text-slate-400">External service status is refreshed from the owning SyncWorks modules instead of being guessed from UI state.</div></div>
              <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="text-xs font-black uppercase tracking-widest text-slate-500">God Mode</div><div className="mt-2 text-sm leading-6 text-slate-400">{isGod ? "Internal platform controls are available to this account." : "No internal platform access is attached to this account."}</div></div>
            </div>
          </Card>
        ) : null}

        {tab === "ACCESS" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Are you a tenant?" subtitle="Connect this Personal account to the correct property manager, property, unit and lease."><div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/[.05] p-4"><KeyRound className="h-6 w-6 text-cyan-200" /><div className="mt-3 font-black text-white">Tenant invite code</div><p className="mt-1 text-sm leading-6 text-slate-400">Enter the secure code provided by the PM company. The tenant invite flow validates and links your account.</p><button type="button" onClick={() => nav("/tenant/accept")} className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-500/[.08] px-4 py-2 text-sm font-black text-cyan-100">Connect to PM group</button></div></Card>
            <Card title="Other invite-based access" subtitle="Employee and investor access use scoped invitations rather than paid Personal upgrades."><div className="space-y-3"><button type="button" onClick={() => nav("/connect")} className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[.025] p-4 text-left"><div><div className="font-black text-white">Enter access code</div><div className="mt-1 text-xs text-slate-400">Employee, investor and other approved invite flows.</div></div><KeyRound className="h-5 w-5 text-violet-200" /></button><button type="button" onClick={() => nav("/upgrade")} className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[.025] p-4 text-left"><div><div className="font-black text-white">Paid workspaces</div><div className="mt-1 text-xs text-slate-400">Business, Property Management and other upgrades.</div></div><BadgeDollarSign className="h-5 w-5 text-amber-200" /></button></div></Card>
          </div>
        ) : null}

        {tab === "FEES" ? (
          <Card title="SyncWorks fee schedule" subtitle="Approved display prices only; not a statement of your actual subscription or payment.">
            <div className="space-y-3">
              <FeeRow name="Personal" price="Free" note="Personal dashboard, requests, messaging and core account access." tone="emerald" />
              <FeeRow name="Sydney Premium" price={modulePrice("SYDNEY")} note="Optional personal AI assistance." />
              <FeeRow name="Leads Only" price={modulePrice("LEADS")} note="Marketplace lead access." />
              <FeeRow name="Full Business · Metered" price={modulePrice("SBO")} note="CRM and Leads; business-paid 1% of eligible collected pre-tax service subtotal, capped at $50." tone="violet" />
              <FeeRow name="Full Business · Flat" price={modulePrice("SBO_FLAT")} note="CRM and Leads; no additional 1% platform fee." tone="violet" />
              <FeeRow name="Property Management" price={modulePrice("PM")} note="Property, unit, tenant and portfolio operations workspace." tone="violet" />
              <FeeRow name="Sales OS" price={modulePrice("SALESOS")} note="Pipeline and sales workflow workspace currently published in Upgrade." tone="emerald" />
              <FeeRow name="Finance" price={modulePrice("FINANCE")} note="Optional personal finance workspace." />
              <FeeRow name="SyncFit Premium" price={modulePrice("FITNESS")} note="Optional workout, nutrition and recovery workspace." tone="emerald" />
              <FeeRow name="Growth OS" price={modulePrice("GROWTH")} note="Standalone; $29.95/month with SBO, subject to eligibility." tone="violet" />
              <FeeRow name="Invite-based portals" price="Free" note="Tenant, employee and investor access is connected through scoped invites." tone="emerald" />
              <FeeRow name="SyncWorks platform transaction fee" price="1% capped at $50 · metered only" note="Business-paid on eligible actually collected pre-tax service subtotal, excluding taxes and platform fee itself, including cash/check/external POS/Venmo/Cash App. Minimum unconfirmed. Optional customer pass-through itemized only if lawful and verified; tax details pending verification. Processor and external POS fees separate; no checkout or billing changes. One plan per business; proration, downgrade and eligibility pending verification." tone="amber" />
            </div>
          </Card>
        ) : null}

        {tab === "NAVIGATION" ? (
          <Card title="Mobile navigation" subtitle="The center SYNC button stays fixed. Choose the four shortcuts around it."><MobileNavSettings /></Card>
        ) : null}


  </>);
  if(embeddedSection)return <div data-embedded-registry="true">{["services","all"].includes(embeddedSection)&&<div className="sw-registry-refresh"><span role="status">{registryLoading?"Checking connections…":registry?.loadedAt?"Connection status checked":"Connection status unavailable"}</span><button type="button" onClick={refreshRegistry} disabled={registryLoading}><RefreshCw size={16}/>Refresh</button></div>}{detail}</div>;
  return (
    <div data-simple-settings-hub="true" data-mobile-settings-overview={phone&&!opened?"true":undefined} className="min-h-dvh bg-[#020617] text-slate-100">
      <ModeBar title="SyncWorks" subtitle="Settings & connections" />
      <main className="mx-auto max-w-7xl space-y-4 px-3 pb-28 pt-5 sm:px-5 lg:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-200">Connected life registry</div>
            <h1 className="mt-1 text-2xl font-black text-white sm:text-3xl">Settings & Connections</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">One source of truth for workspaces, subscriptions, external services, permissions and the data SYNC can use.</p>
          </div>
          <div className="flex gap-2">
            <Link to="/customer" className="rounded-2xl border border-white/10 bg-white/[.04] px-4 py-2 text-sm font-black text-slate-200">Back home</Link>
            <button type="button" onClick={refreshRegistry} disabled={registryLoading} className="inline-flex items-center gap-2 rounded-2xl border border-cyan-400/20 bg-cyan-500/[.08] px-4 py-2 text-sm font-black text-cyan-100 disabled:opacity-50">
              <RefreshCw className={cx("h-4 w-4", registryLoading ? "animate-spin" : "")} /> Refresh
            </button>
          </div>
        </div>

        <section className="sw-settings-registry-summary grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-cyan-400/15 bg-cyan-500/[.05] p-4"><div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Workspaces</div><div className="mt-2 text-2xl font-black text-white">{workspaceCount}</div><div className="mt-1 text-xs text-slate-400">Active on this account</div></div>
          <div className="rounded-2xl border border-emerald-400/15 bg-emerald-500/[.05] p-4"><div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Services</div><div className="mt-2 text-2xl font-black text-white">{connectedServiceCount}</div><div className="mt-1 text-xs text-slate-400">Ready for SYNC context</div></div>
          <div className="rounded-2xl border border-violet-400/15 bg-violet-500/[.05] p-4"><div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Unread</div><div className="mt-2 text-2xl font-black text-white">{registry?.messages?.unread ?? "—"}</div><div className="mt-1 text-xs text-slate-400">Personal messages</div></div>
          <div className="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div className="text-[10px] font-black uppercase tracking-wider text-slate-500">Registry refresh</div><div className="mt-2 text-sm font-black text-white">{registry?.loadedAt ? new Date(registry.loadedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : registryLoading ? "Loading…" : "Unavailable"}</div><div className="mt-1 text-xs text-slate-400">Live connection check</div></div>
        </section>

        {phone&&opened&&<button type="button" className="sw-identity-return" onClick={()=>setOpened(false)}>← All settings</button>}
        <div className="sw-settings-hub-tabs overflow-x-auto rounded-3xl border border-white/10 bg-slate-950/55 p-2">
          <div className="flex min-w-max gap-2">
            {tabs.map(([key, label]) => <button key={key} type="button" onClick={() => {setTab(key);setOpened(true)}} className={cx("rounded-2xl border px-4 py-2 text-xs font-black transition", tab === key ? "border-cyan-400/25 bg-cyan-500/10 text-cyan-100" : "border-transparent text-slate-400 hover:border-white/10 hover:text-white")}>{label}</button>)}
          </div>
        </div>

        <div className="sw-settings-hub-detail space-y-4">
        {detail}
        <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[.025] px-4 py-3 text-xs text-slate-500"><span>SYNC now has one connection-status surface to build on.</span><button type="button" onClick={() => nav("/upgrade")} className="font-black text-cyan-200">View upgrades</button></div>
      </div>
      </main>
    </div>
  );
}
