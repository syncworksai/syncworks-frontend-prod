import {PortalInlinePanel} from "../components/pm/PortalPhoneFlow";
import WorkspaceDrawer from "../components/shell/WorkspaceDrawer";
import ResponsiveWorkspaceDrawer from "../components/shell/ResponsiveWorkspaceDrawer";
import "../components/pm/PortalPhoneFlow.css";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  getTenantPortalAccount,
  getTenantPortalCommunications,
  getTenantDocumentRequests,
  sendTenantMaintenanceRequest,
  sendTenantPortalMessage,
} from "../api/pmTenantPortal";
import ModeBar from "../components/ModeBar";
import Button from "../components/ui/Button";
import "./PropertyPortalPhone.css";
import {useAuth} from "../auth/AuthContext";
import {getToken} from "../api/client";
import {residentWeek} from "./residentWeek.mjs";
import {tenantSettingsAccountId} from "./tenantSettingsStorage.mjs";
import {propertyPortalReturn} from "./propertyPortalReturn.mjs";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import {useAnchoredPhoneDrawer} from "../components/shell/useAnchoredPhoneDrawer";

const emptyPortal = { conversations: [], maintenance: [], occupancy: null };
const emptyMessage = { subject: "", body: "" };
const emptyMaintenance = {
  subject: "",
  category: "GENERAL",
  priority: "ROUTINE",
  description: "",
  permission_to_enter: false,
  access_notes: "",
};

const READ_PANEL_TITLES={home:"Home & Lease",messages:"Messages",maintenance:"Maintenance requests",ledger:"Payment history",documents:"Documents",actions:"Documents & actions"};
function TenantReadingPanel({phone,view,onDismiss,children}){
 if(!phone)return <>{children}</>;
 if(!READ_PANEL_TITLES[view])return null;
 return <WorkspaceDrawer label={READ_PANEL_TITLES[view]} variant="side" onDismiss={onDismiss} data-tenant-reading-panel={view} data-pm-portal-flow="tenant">
  <section data-flow-content className="tenant-reading-panel"><header><strong>{READ_PANEL_TITLES[view]}</strong><button type="button" onClick={onDismiss} aria-label="Close tenant detail">×</button></header><div className="tenant-reading-body">{children}</div><footer><button type="button" onClick={onDismiss}>Done</button></footer></section>
 </WorkspaceDrawer>;
}
function Card({ title, subtitle, right, children }) {
  return (
    <section className="portal-card min-w-0 overflow-hidden rounded-[28px] border border-blue-500/20 bg-[#07111f]/90 p-4 shadow-[0_18px_70px_rgba(0,89,255,0.09)] backdrop-blur-xl sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          {subtitle ? <div className="mt-1 text-sm text-slate-400">{subtitle}</div> : null}
        </div>
        {right ? <div>{right}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Pill({ children, tone = "blue" }) {
  const classes = tone === "green"
    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-200"
    : "border-blue-500/25 bg-blue-500/10 text-blue-200";
  return <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs ${classes}`}>{children}</span>;
}

function money(value) {
  const amount = Number(value || 0);
  return Number.isNaN(amount)
    ? "$0.00"
    : amount.toLocaleString(undefined, { style: "currency", currency: "USD" });
}

function fmtDate(value) {
  if (!value) return "—";
  const normalized = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T12:00:00`
    : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}

function label(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function apiMessage(error, fallback) {
  if (error?.code === "ECONNABORTED" || error?.code === "ETIMEDOUT") return "The connection took too long. Retry to reconnect.";
  return error?.response?.data?.detail || error?.message || fallback;
}

function requestTenantPortalData() {
  return Promise.allSettled([
    getTenantPortalAccount(),
    getTenantPortalCommunications(),
  ]);
}

export default function TenantDashboard() {
  const {user,isAuthed}=useAuth();
  const [sessionChanged,setSessionChanged]=useState(false);
  useEffect(()=>{const invalidate=event=>{if(event.key==="sw_token"||event.key===null)setSessionChanged(true)};window.addEventListener("storage",invalidate);return()=>window.removeEventListener("storage",invalidate)},[]);
  const accountId=!sessionChanged&&isAuthed?tenantSettingsAccountId(user?.id):null;
  if(!accountId)return <main className="p-6 text-slate-200" role="status">{sessionChanged?"Account changed. Reload to open your own tenant records.":"Reconnect to your account to open your tenant dashboard."}{sessionChanged?<Button onClick={()=>window.location.reload()}>Reload</Button>:null}</main>;
  return <TenantDashboardBody key={accountId}/>;
}
function TenantDashboardBody() {
  const nav = useNavigate();
  const mountedToken=useRef(getToken()),sessionMatches=()=>Boolean(mountedToken.current&&mountedToken.current===getToken());
  const location=useLocation();const {availableModes,isAuthed}=useAuth();
  const goBack=()=>nav(propertyPortalReturn(location.state?.returnTo,isAuthed?availableModes:{CUSTOMER:true}));
  const phone=useCustomerPhoneMode(),screen=useRef(null);
  useAnchoredPhoneDrawer(screen,phone);
  const [loading, setLoading] = useState(true);
  const [view,setView]=useState("rent");
  const [page,setPage]=useState(0);
  const changeView=value=>{setView(value);setPage(0)};
  const pager=(count)=><nav className="portal-pager" aria-label="Record pages"><button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><span>{Math.min(page+1,Math.max(1,count))} / {Math.max(1,count)}</span><button disabled={page+1>=count} onClick={()=>setPage(p=>p+1)}>Next</button></nav>;
  const [accountData, setAccountData] = useState(null);
  const [portal, setPortal] = useState(emptyPortal);
  const [communicationReady,setCommunicationReady]=useState(false);
  const [documentReady,setDocumentReady]=useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [messageOpen, setMessageOpen] = useState(false);
  const [maintenanceOpen, setMaintenanceOpen] = useState(false);
  const [messageForm, setMessageForm] = useState(emptyMessage);
  const [maintenanceForm, setMaintenanceForm] = useState(emptyMaintenance);
  const [documentActions, setDocumentActions] = useState([]);

  const applyPortalResults = useCallback(([accountResult, portalResult]) => {
    if (accountResult.status === "fulfilled") {
      setAccountData(accountResult.value);
    } else if (accountResult.reason?.response?.status === 404 && accountResult.reason?.response?.data?.detail === "No connected tenant account was found.") {
      // This is the explicit backend no-link response, not a generic 404.
      setAccountData({});
      setError("");
    } else {
      setAccountData(null);
      setError(apiMessage(accountResult.reason, "Unable to load your tenant account."));
    }

    if (portalResult.status === "fulfilled") {
      setPortal(portalResult.value || emptyPortal);
      setCommunicationReady(true);
    } else {
      setPortal(emptyPortal);
      setCommunicationReady(false);
      if (accountResult.status === "fulfilled") {
        setError(apiMessage(portalResult.reason, "Unable to load tenant communications."));
      }
    }
    setLoading(false);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    applyPortalResults(await requestTenantPortalData());
    try { const d=await getTenantDocumentRequests(); setDocumentActions(d.requests || []); setDocumentReady(Array.isArray(d.requests)); } catch { setDocumentActions([]);setDocumentReady(false); }
  }, [applyPortalResults]);

  useEffect(() => {
    let active = true;
    requestTenantPortalData().then((results) => {
      if (active) applyPortalResults(results);
    });
    return () => {
      active = false;
    };
  }, [applyPortalResults]);

  useEffect(() => { let mounted=true; getTenantDocumentRequests().then(d=>{if(mounted){setDocumentActions(d.requests||[]);setDocumentReady(Array.isArray(d.requests));}}).catch(()=>{if(mounted){setDocumentActions([]);setDocumentReady(false);}}); return ()=>{mounted=false;}; }, []);

  async function sendMessage(event) {
    event.preventDefault();
    if(!sessionMatches()||!communicationMatches){setNotice("Your linked tenant changed. Reload before submitting.");return;}
    setNotice("");
    try {
      await sendTenantPortalMessage({...messageForm,tenant_id:tenantId});
      setNotice("Message sent to property management.");
      setMessageOpen(false);
      setMessageForm(emptyMessage);
      await loadAll();
    } catch (requestError) {
      setNotice(apiMessage(requestError, "Message could not be sent."));
    }
  }

  async function sendMaintenance(event) {
    event.preventDefault();
    setNotice("");
    try {
      if(!scopedPortal.occupancy?.id){setNotice("Your linked occupancy is unavailable. Refresh before submitting.");return;}
      await sendTenantMaintenanceRequest({...maintenanceForm,tenant_id:tenantId,occupancy_id:scopedPortal.occupancy.id});
      setNotice("Maintenance request submitted.");
      setMaintenanceOpen(false);
      setMaintenanceForm(emptyMaintenance);
      await loadAll();
    } catch (requestError) {
      setNotice(apiMessage(requestError, "Maintenance request could not be submitted."));
    }
  }

  const portalMoney=value=>phone&&(value===null||value===undefined||value===""||!Number.isFinite(Number(value)))?"—":money(value);
  const tenantId=accountData?.tenant?.id||accountData?.account?.tenant_id;
  const linked=Boolean(tenantId);
  const communicationMatches=Boolean(linked&&communicationReady&&portal.tenant?.id&&String(portal.tenant.id)===String(tenantId));
  const scopedPortal=communicationMatches?portal:emptyPortal;

  const account = accountData?.account || {};
  const tenantBalanceVerified=account.balance_scope==="TENANT_ONLY";
  const verifiedCurrent=tenantBalanceVerified?account.current_balance:null;
  const week=residentWeek(account,scopedPortal,communicationMatches);
  const openRequest=()=>{if(sessionMatches()&&communicationMatches&&scopedPortal.occupancy?.id){setNotice("");if(phone)changeView("rent");setMaintenanceOpen(true)}};
  const lease = accountData?.lease || {};
  const ledger = accountData?.ledger || [];
  const documents = accountData?.documents || [];
  const unsignedPackets = documents.filter(item => item.signature_pending);
  const management = accountData?.management || {};

  return (
    <div data-property-portal="tenant" data-portal-phone={phone?"true":undefined} className="sw-property-portal text-slate-100" style={{background:"var(--sw-unified-panel, #111820)"}}>
      <ModeBar /><style>{`.sw-property-portal{min-height:0;color:var(--sw-unified-ink,#edf3f6)}.sw-property-portal main{padding:10px 12px 16px!important}.sw-property-portal [hidden]{display:none!important}.sw-property-portal .portal-tabs,.sw-property-portal .portal-pager{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-block:8px}.sw-property-portal .portal-pager{justify-content:space-between}.sw-property-portal .portal-tabs button,.sw-property-portal .portal-pager button{min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid var(--sw-unified-border,#45525c);background:var(--sw-unified-panel,#151d25);font-size:13px}.sw-property-portal button[aria-pressed=true]{border-color:var(--sw-unified-accent,#aac5ce)}.sw-property-portal button:disabled{opacity:.45}.sw-property-portal .portal-card{background:var(--sw-unified-panel,#151d25)!important;border:1px solid var(--sw-unified-border,#45525c)!important;box-shadow:none!important;padding:12px!important;border-radius:14px!important}.sw-property-portal h1{font-size:22px!important}.sw-property-portal .portal-card h2{font-size:16px}.sw-property-portal .portal-card article{padding:8px!important}.sw-property-portal .portal-card>div:last-child{margin-top:8px}.sw-property-portal .portal-view{margin-top:8px!important}`}</style>
      <main ref={screen} className="property-portal-screen mx-auto max-w-6xl overflow-x-hidden px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4">
        <div className="portal-page-heading flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-blue-400">{phone?"Tenant dashboard":"SYNCWORKS PROPERTY MANAGEMENT"}</div>
            <h1 className="mt-2 text-3xl font-bold text-white">{phone&&linked?(accountData.property_name||"Your home"):"Welcome Home"}</h1>
            <p className="mt-1 text-slate-400">{phone&&linked?[accountData.unit_label,management.name].filter(Boolean).join(" · "):"Review rent and lease records, request maintenance, and message property management."}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={loadAll} tone="slate" disabled={loading}>Refresh</Button>
            <Button onClick={() => nav(phone?"/customer/settings":"/tenant/settings")} tone="slate">Settings</Button>
            <Button onClick={phone?goBack:()=>nav("/customer")} tone="slate">{phone?"Back":"Personal"}</Button>
          </div>
        </div>

        {error ? <div className="mt-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100">{error}</div> : null}
        {notice ? <div className="mt-5 rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-4 text-sm text-cyan-100">{notice}</div> : null}

        {loading ? <section role="status" aria-live="polite" className="mt-4 rounded-xl border p-4" style={{background:"var(--sw-unified-panel, #151d25)",borderColor:"var(--sw-unified-border, #45525c)"}}>Connecting to your tenant account…</section> : null}
        {!loading && !accountData && error ? <Button onClick={loadAll} tone="slate">Retry connection</Button> : null}
        {!loading && !linked && accountData ? (
          <PortalInlinePanel title="Connect tenant account"><div className="portal-invite mt-6 rounded-[28px] border border-cyan-400/25 bg-[#07111f] p-6">
            <Pill>Secure connection required</Pill>
            <h2 className="mt-4 text-2xl font-black text-white">Connect your tenant account</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">Use the invitation sent by your property management company. Sign in with the same email address that received it.</p>
            <Button onClick={() => nav("/tenant/accept")} tone="cyan" className="mt-5">Accept Invitation</Button>
          </div></PortalInlinePanel>
        ) : null}

        {linked ? (
          <>
          {phone?<section className="tenant-home-summary" aria-label="Tenant rent overview">
            <div className="tenant-home-due"><div><small>Current balance</small><strong>{loading?"Checking…":portalMoney(verifiedCurrent)}</strong>{!loading&&tenantBalanceVerified?<small>As of {fmtDate(account.as_of)} · your portion only</small>:null}</div><div><small>Next rent due</small><strong>{loading?"—":tenantBalanceVerified?fmtDate(account.verified_next_rent_date):"—"}</strong></div></div>
            {!loading&&!tenantBalanceVerified?<p role="status">Your tenant balance is unavailable. Open your statement or refresh.</p>:null}
            {!loading&&tenantBalanceVerified&&verifiedCurrent!==null&&Number(verifiedCurrent)<0?<p>Account credit · no rent currently due.</p>:null}
            <div className="tenant-home-actions"><button type="button" disabled aria-describedby="tenant-payment-help">Pay Rent</button><button type="button" onClick={openRequest} disabled={loading||!communicationMatches||!scopedPortal.occupancy?.id}>Create Request</button></div>
            <p id="tenant-payment-help" className="tenant-home-help">Online payments are not enabled. Contact management to confirm how to pay.</p>
            {!loading&&(!communicationMatches||!scopedPortal.occupancy)?<p className="tenant-home-help">Maintenance requests need a connected occupancy. Refresh or contact management.</p>:null}
          </section>:null}
          {phone?<section className="tenant-home-week" aria-label="This Week"><h2>This Week</h2>
            <button type="button" data-week-tone={!loading&&week.rent==="due"?"rent":undefined} onClick={()=>nav(`/tenant/statement/${tenantId}`)}><span>Rent</span><strong>{loading?"Checking…":week.rent==="due"?`Due ${fmtDate(week.due)}`:week.rent==="none"?"No rent due this week":"Due date unavailable"}</strong></button>
            <button type="button" data-week-tone={!loading&&(week.upcoming||week.active)?"maintenance":undefined} onClick={()=>changeView("maintenance")}><span>Maintenance</span><strong>{loading?"Checking…":week.upcoming?`${week.upcoming.item.title} · ${fmtDate(week.upcoming.when)}`:week.active?`${week.active.title} · ${label(week.active.status)}`:week.maintenanceVerified?"No maintenance scheduled":"Schedule unavailable"}</strong></button>
          </section>:null}
          {phone?<div className="tenant-home-grid" aria-label="Tenant quick links">
            <button type="button" onClick={()=>nav(`/tenant/statement/${tenantId}`)}>Statement<span>Rent & receipts</span></button>
            <button type="button" onClick={()=>changeView("documents")}>Documents<span>Shared lease files</span></button>
            <button type="button" onClick={()=>changeView("messages")}>Messages<span>Property management</span></button>
            <button type="button" onClick={()=>changeView("home")}>Lease<span>Terms & contact</span></button>
            <button type="button" onClick={()=>changeView("maintenance")}>Requests<span>Maintenance history</span></button>
            <button type="button" onClick={()=>changeView("ledger")}>History<span>Posted transactions</span></button>
          </div>:null}
          <nav hidden={phone} className="portal-tabs" aria-label="Tenant workspace">{[["rent","Rent"],["home","Lease"],["messages","Messages"],["maintenance","Maintenance"],["ledger","History"],["documents","Documents"],["actions","Actions"]].map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>changeView(id)}>{label}</button>)}</nav>
            <TenantReadingPanel phone={phone} view={view} onDismiss={()=>changeView("rent")}>
            <div className="portal-view" hidden={!["rent","home","messages","maintenance"].includes(view)}>
              <div hidden={view!=="rent"||phone}>{linked?<button type="button" className="min-h-11 w-full rounded-xl border border-white/15 text-sm font-bold" onClick={()=>nav(`/tenant/statement/${accountData?.tenant?.id||account?.tenant_id}`)}>View statement</button>:null}<Card title="Rent & Balance" subtitle="Your live Property Management ledger" right={<Pill tone={Number(account.amount_due || 0) > 0 ? "blue" : "green"}>{phone&&(account.amount_due==null||account.amount_due===""||!Number.isFinite(Number(account.amount_due)))?"Unavailable":Number(account.amount_due || 0) > 0 ? "Balance open" : "Current"}</Pill>}>
                <div className="portal-metrics grid grid-cols-1 gap-3 min-[390px]:grid-cols-2">
                  <div className="rounded-2xl border border-slate-800 bg-black/25 p-4">
                    <div className="text-xs text-slate-500">Amount due</div>
                    <div className="mt-1 text-2xl font-black text-white">{portalMoney(account.amount_due)}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-black/25 p-4">
                    <div className="text-xs text-slate-500">Next due date</div>
                    <div className="mt-1 text-lg font-black text-white">{fmtDate(account.next_due_date)}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-black/25 p-4">
                    <div className="text-xs text-slate-500">Past due</div>
                    <div className="mt-1 font-black text-amber-200">{portalMoney(account.past_due)}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-black/25 p-4">
                    <div className="text-xs text-slate-500">Last payment</div>
                    <div className="mt-1 font-black text-emerald-200">{portalMoney(account.last_payment_amount)}</div>
                    <div className="mt-1 text-[11px] text-slate-500">{fmtDate(account.last_payment_date)}</div>
                  </div>
                </div>
              </Card></div>

              <div hidden={view!=="home"}>{phone?<button type="button" className="tenant-home-back" onClick={()=>nav("/tenant/settings")}>Tenant preferences</button>:null}<Card title="Home & Lease" subtitle={management.name || "Property management"} right={<Pill>{label(lease.status || "Connected")}</Pill>}>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3"><span className="text-slate-500">Property</span><span className="text-right font-bold text-white">{accountData.property_name || "—"}</span></div>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3"><span className="text-slate-500">Unit</span><span className="text-right font-bold text-white">{accountData.unit_label || "—"}</span></div>
                  <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3"><span className="text-slate-500">Lease term</span><span className="text-right font-bold text-white">{fmtDate(lease.start_date)} – {fmtDate(lease.end_date)}</span></div>
                  <div className="flex items-start justify-between gap-4"><span className="text-slate-500">Monthly rent</span><span className="text-right font-bold text-white">{portalMoney(lease.monthly_rent)}</span></div>
                  {management.email || management.phone ? <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-cyan-100">Management contact: {management.email || management.phone}</div> : null}
                </div>
              </Card></div>

              <div hidden={view!=="messages"}><Card title="Messages" subtitle="Private conversations with your PM company" right={<Pill>{phone&&!communicationMatches?"—":scopedPortal.conversations?.length || 0}</Pill>}>
                <div className="space-y-3">
                  <Button tone="cyan" onClick={() => {setNotice("");if(phone)changeView("rent");setMessageOpen(true)}} disabled={!communicationMatches}>New Message</Button>
                  {scopedPortal.conversations?.slice(0, 3).map((thread) => (
                    <article key={thread.id} className="rounded-2xl border border-slate-800 bg-black/25 p-3">
                      <div className="font-bold text-white">{thread.subject}</div>
                      <div className="mt-1 text-xs text-slate-500">{label(thread.status)} · {thread.property_name || "Tenant record"}</div>
                    </article>
                  ))}
                  {!scopedPortal.conversations?.length ? <div className="text-sm text-slate-500">{phone&&!communicationMatches?"Messages unavailable. Refresh to retry.":"No conversations yet."}</div> : null}
                </div>
              </Card></div>

              <div hidden={view!=="maintenance"}><Card title="Maintenance Requests" subtitle={scopedPortal.occupancy ? `${scopedPortal.occupancy.property_name}${scopedPortal.occupancy.unit_label ? ` · ${scopedPortal.occupancy.unit_label}` : ""}` : "No active occupancy connected"} right={<Pill>{phone&&!communicationMatches?"—":scopedPortal.maintenance?.length || 0}</Pill>}>
                <div className="space-y-3">
                  <Button tone="cyan" onClick={() => {setNotice("");if(phone)changeView("rent");setMaintenanceOpen(true)}} disabled={!communicationMatches||!scopedPortal.occupancy?.id}>New Request</Button>
                  {scopedPortal.maintenance?.slice(0, 3).map((item) => (
                    <article key={item.id} className="rounded-2xl border border-slate-800 bg-black/25 p-3">
                      <div className="font-bold text-white">{item.title}</div>
                      <div className="mt-1 text-xs text-slate-500">{label(item.status)} · {label(item.priority)}</div>
                    </article>
                  ))}
                  {!scopedPortal.maintenance?.length ? <div className="text-sm text-slate-500">{phone&&!communicationMatches?"Maintenance history unavailable. Refresh to retry.":"No maintenance requests."}</div> : null}
                </div>
              </Card></div>
            </div>
            <div hidden={view!=="actions"}>
            {unsignedPackets.length ? <section role="status" className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4">
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">Action required · Unsigned paperwork</div>
              <h2 className="mt-1 text-base font-black text-white">{unsignedPackets.length} document{unsignedPackets.length === 1 ? "" : "s"} awaiting signature</h2>
              <div className="mt-2 space-y-1">{unsignedPackets.map(item=><div key={item.id} className="text-xs text-slate-200">• {item.template_name || "Lease document"} · Pending approved signing method</div>)}</div>
              <p className="mt-2 text-[11px] text-amber-100">This is a draft/signature request, not a signed lease. Ask management for its secure signing link or approved paper process.</p>
              <button type="button" onClick={() => {setMessageForm({subject:"Unsigned lease / onboarding documents",body:"Please send the approved signing link or tell me how to sign my pending documents."});if(phone)changeView("rent");setMessageOpen(true);}}
                className="mt-3 min-h-10 rounded-lg border border-amber-400/40 px-3 text-xs font-bold text-amber-100">Request signing link</button>
            </section> : null}
            {phone&&!documentReady?<p role="status" className="text-sm text-slate-400">Document requests not available yet. Refresh to retry.</p>:null}{documentActions.length ? <Card title="Required Documents & Actions" subtitle="What your property manager needs from you">
              <div className="grid gap-2 sm:grid-cols-2">{documentActions.filter(x=>!["VERIFIED","CANCELED"].includes(x.status)).map(action=><article key={action.id} className="rounded-xl border border-cyan-400/20 bg-black/25 p-3">
                <div className="flex flex-wrap items-center justify-between gap-1"><div className="text-xs font-black text-white">{action.title}</div><Pill tone="blue">{label(action.status)}</Pill></div>
                <p className="mt-1 text-[11px] text-slate-300">{action.instructions || "Contact management for instructions."}</p>
                <p className="mt-2 text-[10px] text-slate-400">{action.due_date ? `Requested by ${fmtDate(action.due_date)} · ` : ""}{label(action.action)}</p>
                <button type="button" onClick={()=>{setMessageForm({subject:`Document request: ${action.title}`,body:`Regarding your document request #${action.id}: `});if(phone)changeView("rent");setMessageOpen(true);}} className="mt-2 min-h-9 rounded-lg border border-cyan-400/35 px-3 text-[11px] font-bold text-cyan-100">Message management</button>
              </article>)}</div>
              {!documentActions.some(x=>!["VERIFIED","CANCELED"].includes(x.status))?<p className="text-xs text-emerald-200">No open document requests.</p>:null}
              <p className="mt-3 text-[10px] text-slate-500">For an official signature, request the approved secure signing method from property management. The portal does not yet capture electronic signatures.</p>
            </Card> : null}
            </div><div className="portal-view" hidden={!["ledger","documents"].includes(view)}><div hidden={view!=="ledger"}>
              {linked?<button type="button" className="min-h-11 w-full rounded-xl border border-white/15 text-sm font-bold" onClick={()=>nav(`/tenant/statement/${accountData?.tenant?.id||account?.tenant_id}`)}>View full tenant statement</button>:null}
              <Card title="Tenant Ledger" subtitle="Charges, payments, credits, and adjustments recorded by management" right={<Pill>{ledger.length} entries</Pill>}>
                {ledger.length ? <div className="space-y-3">{ledger.slice(Math.min(page,Math.max(0,ledger.length-1)),Math.min(page,Math.max(0,ledger.length-1))+1).map((entry) => {
                  const reducesBalance = ["PAYMENT", "CREDIT"].includes(String(entry.entry_type).toUpperCase());
                  return (
                    <article key={entry.id} className="grid gap-3 rounded-2xl border border-slate-800 bg-black/25 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                      <div className="text-xs text-slate-500">{fmtDate(entry.entry_date)}</div>
                      <div>
                        <div className="font-bold text-white">{label(entry.category || entry.entry_type)}</div>
                        <div className="mt-1 text-xs text-slate-500">{entry.memo || label(entry.entry_type)}{entry.reference ? ` · ${entry.reference}` : ""}</div>
                      </div>
                      <div className={`font-black ${reducesBalance ? "text-emerald-200" : "text-white"}`}>{reducesBalance ? "−" : ""}{money(entry.amount)}</div>
                    </article>
                  );
                })}</div> : <div className="text-sm text-slate-500">No ledger entries yet.</div>}
              {pager(ledger.length)}</Card></div>

              <div hidden={view!=="documents"}>{phone?<button className="tenant-home-back" type="button" onClick={()=>changeView("actions")}>Required documents & actions</button>:null}<Card title="Documents" subtitle="Lease and onboarding records shared by management" right={<Pill>{documents.length}</Pill>}>
                {documents.length ? <div className="space-y-3">{documents.slice(Math.min(page,Math.max(0,documents.length-1)),Math.min(page,Math.max(0,documents.length-1))+1).map((document) => (
                  <article key={document.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4">
                    <div className="font-bold text-white">{document.template_name || label(document.packet_type)}</div>
                    <div className="mt-2 flex items-center justify-between gap-3 text-xs"><span className="text-slate-500">Updated {fmtDate(document.updated_at)}</span><Pill tone={document.status === "COMPLETED" ? "green" : "blue"}>{label(document.status)}</Pill></div>
                  </article>
                ))}</div> : <div className="text-sm text-slate-500">No documents have been shared.</div>}
              {pager(documents.length)}</Card></div>
            </div>
            </TenantReadingPanel>
          </>
        ) : null}
      </main>

      {messageOpen ? (
        <ResponsiveWorkspaceDrawer label="Message Property Management" onDismiss={()=>setMessageOpen(false)} variant="side" desktopProps={{className:"fixed inset-0 z-[100] flex items-end justify-center overflow-x-hidden bg-black/75 p-3 pb-[calc(.75rem+var(--sw-ios-safe-bottom))] sm:items-center"}} drawerProps={{"data-pm-portal-flow":"tenant"}}>{phone=><form data-flow-content={phone?true:undefined} onSubmit={sendMessage} className="max-h-[calc(100dvh-var(--sw-ios-safe-top)-var(--sw-ios-safe-bottom)-1.5rem)] w-full max-w-lg overflow-y-auto rounded-[28px] border border-cyan-400/25 bg-[#07111f] p-5">
            <div className="flex items-center justify-between gap-4"><h3 className="text-xl font-black text-white">Message Property Management</h3><button type="button" onClick={() => setMessageOpen(false)} className="min-h-11 px-2 text-slate-400">Close</button></div>
            <input required value={messageForm.subject} onChange={(event) => setMessageForm({ ...messageForm, subject: event.target.value })} placeholder="Subject" className="mt-4 min-h-11 w-full rounded-2xl border border-slate-700 bg-black/30 px-4 text-white" />
            <textarea required value={messageForm.body} onChange={(event) => setMessageForm({ ...messageForm, body: event.target.value })} placeholder="How can the PM company help?" className="mt-3 min-h-36 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-white" />
            <button className="mt-4 min-h-11 w-full rounded-2xl bg-cyan-400 font-black text-slate-950">Send Message</button>
          {phone&&notice?<p role="alert" className="mt-3 text-amber-100">{notice}</p>:null}</form>}</ResponsiveWorkspaceDrawer>
      ) : null}

      {maintenanceOpen ? (
        <ResponsiveWorkspaceDrawer label="New Maintenance Request" onDismiss={()=>setMaintenanceOpen(false)} variant="side" desktopProps={{className:"fixed inset-0 z-[100] flex items-end justify-center overflow-x-hidden bg-black/75 p-3 pb-[calc(.75rem+var(--sw-ios-safe-bottom))] sm:items-center"}} drawerProps={{"data-pm-portal-flow":"tenant"}}>{phone=><form data-flow-content={phone?true:undefined} onSubmit={sendMaintenance} className="max-h-[calc(100dvh-var(--sw-ios-safe-top)-var(--sw-ios-safe-bottom)-1.5rem)] w-full max-w-xl overflow-x-hidden overflow-y-auto rounded-[28px] border border-cyan-400/25 bg-[#07111f] p-5">
            <div className="flex items-center justify-between gap-4"><h3 className="text-xl font-black text-white">New Maintenance Request</h3><button type="button" onClick={() => setMaintenanceOpen(false)} className="min-h-11 px-2 text-slate-400">Close</button></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input required value={maintenanceForm.subject} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, subject: event.target.value })} placeholder="Short title" className="min-h-11 rounded-2xl border border-slate-700 bg-black/30 px-4 text-white" />
              <select value={maintenanceForm.priority} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, priority: event.target.value })} className="min-h-11 rounded-2xl border border-slate-700 bg-black/30 px-3 text-white"><option value="ROUTINE">Routine</option><option value="HIGH">High</option><option value="URGENT">Urgent</option><option value="EMERGENCY">Emergency</option></select>
              <input value={maintenanceForm.category} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, category: event.target.value })} placeholder="Category" className="min-h-11 rounded-2xl border border-slate-700 bg-black/30 px-4 text-white" />
              <input value={maintenanceForm.access_notes} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, access_notes: event.target.value })} placeholder="Pets or access notes" className="min-h-11 rounded-2xl border border-slate-700 bg-black/30 px-4 text-white" />
            </div>
            <textarea required value={maintenanceForm.description} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, description: event.target.value })} placeholder="Describe the issue in detail" className="mt-3 min-h-36 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-white" />
            <label className="mt-3 flex min-h-11 items-center gap-3 text-sm text-slate-300"><input type="checkbox" checked={maintenanceForm.permission_to_enter} onChange={(event) => setMaintenanceForm({ ...maintenanceForm, permission_to_enter: event.target.checked })} /> Permission to enter when I am away</label>
            <button className="mt-4 min-h-11 w-full rounded-2xl bg-cyan-400 font-black text-slate-950">Submit Request</button>
          {phone&&notice?<p role="alert" className="mt-3 text-amber-100">{notice}</p>:null}</form>}</ResponsiveWorkspaceDrawer>
      ) : null}
    </div>
  );
}
