import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import PMPropertyPaperworkDock from "../components/pm/PMPropertyPaperworkDock";
import PMPropertyDetailsDrawer from "../components/pm/PMPropertyDetailsDrawer";
import PMProperty360Snapshot from "../components/pm/PMProperty360Snapshot";
import SarahPropertyActionDesk from "../components/pm/SarahPropertyActionDesk";
import "../components/pm/SarahPropertyActionDesk.css";
import PMTenantPilotPreview from "../components/pm/PMTenantPilotPreview";
import { authorizedResidentPreviewTenants } from "../components/pm/pmResidentPreviewScope.mjs";

const list = (data) => Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
const money = (value) => Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });
const tabs = ["overview", "review", "tenantpreview", "units", "tenants", "ledger", "maintenance", "projects", "messages", "correspondence", "documents", "reports"];
const tabLabels = {overview:"Overview",review:"Monthly Rent & Ledger",tenantpreview:"Resident Preview",units:"Units",tenants:"Tenants",ledger:"Advanced Ledger",maintenance:"Work",projects:"Projects",messages:"Inbox",correspondence:"Briefings",documents:"Files",reports:"Owners"};

function ResidentPreviewSelection({property,workspace,summary,tenants,navigate}) {
  const [selected,setSelected]=useState(()=>tenants.length===1?String(tenants[0].id):"");
  const tenant=tenants.find(item=>String(item.id)===selected);
  return <section className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="text-xs text-slate-300">Resident to preview
        <select className="ml-2 min-h-11 rounded-xl border border-slate-600 bg-black px-2 text-white" value={selected} onChange={e=>setSelected(e.target.value)}>
          <option value="">Choose a verified resident</option>
          {tenants.map(item=><option key={item.id} value={String(item.id)}>{[item.first_name,item.last_name].filter(Boolean).join(" ")||item.full_name||"Resident "+item.id}</option>)}
        </select>
      </label>
      <Button onClick={()=>navigate("/pm/tenants?property="+encodeURIComponent(String(property.id)))}>Manage tenant links</Button>
    </div>
    {tenant?<PMTenantPilotPreview key={String(tenant.id)} property={property} tenant={tenant} workspace={workspace} summary={summary} navigate={navigate}/>:<p className="text-xs text-slate-400">Choose a resident to open their read-only owner preview. No invitation is sent.</p>}
  </section>;
}

function SharedMonthlyLedger({propertyId,tenants,navigate}) {
  const single=tenants.length===1?String(tenants[0].id):"";
  const target=id=>"/pm/payments?tenant="+encodeURIComponent(String(id))+"&returnProperty="+encodeURIComponent(String(propertyId));
  useEffect(()=>{if(single)navigate(target(single),{replace:true});},[single,propertyId,navigate]);
  return <Panel title="Monthly rent and ledger" subtitle="One shared view for payment history, assistance, late fees and corrections.">
    {single?<p className="text-xs text-slate-300">Opening complete monthly ledger…</p>:tenants.length?<div className="grid gap-2 sm:grid-cols-2">{tenants.map(t=><Button tone="cyan" key={t.id} onClick={()=>navigate(target(t.id))}>{t.full_name||[t.first_name,t.last_name].filter(Boolean).join(" ")}</Button>)}</div>:<p className="text-xs text-slate-400">No resident records are linked to this property.</p>}
  </Panel>;
}

function Panel({ title, subtitle, action, children }) {
  return <section className="rounded-xl border border-cyan-500/15 bg-[#07111f]"><div className="flex flex-wrap items-start justify-between gap-2 border-b border-cyan-500/10 px-3 py-3"><div><h2 className="text-sm font-black text-white">{title}</h2>{subtitle ? <p className="mt-1 text-[11px] text-slate-500">{subtitle}</p> : null}</div>{action}</div><div className="p-3">{children}</div></section>;
}

function Button({ children, onClick, tone = "dark" }) {
  const style = tone === "cyan" ? "bg-cyan-400 text-slate-950" : tone === "purple" ? "border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-100" : tone === "amber" ? "border-amber-400/30 bg-amber-500/10 text-amber-100" : "border-slate-700 bg-black/25 text-slate-200";
  return <button type="button" onClick={onClick} className={`min-h-9 rounded-lg border border-transparent px-3 text-[11px] font-black ${style}`}>{children}</button>;
}

function Badge({ children, tone = "cyan" }) {
  const style = tone === "green" ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200" : tone === "amber" ? "border-amber-400/30 bg-amber-500/10 text-amber-200" : tone === "rose" ? "border-rose-400/30 bg-rose-500/10 text-rose-200" : "border-cyan-400/25 bg-cyan-500/10 text-cyan-200";
  return <span className={`rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${style}`}>{children}</span>;
}

function Empty({ text }) { return <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">{text}</div>; }

function Checklist({ title, subtitle, items, action }) {
  const complete = items.filter((item) => item.done).length;
  return <Panel title={title} subtitle={subtitle} action={<div className="text-right"><div className="text-xl font-black text-cyan-200">{complete}/{items.length}</div>{action}</div>}>
    <div className="grid gap-2 sm:grid-cols-2">{items.map((item) => <button key={item.label} type="button" onClick={item.onClick} className={`flex min-h-12 items-center gap-3 rounded-2xl border p-3 text-left text-sm ${item.done ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-100" : "border-slate-700 bg-black/20 text-slate-300 hover:border-cyan-400/30"}`}><span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${item.done ? "border-emerald-300 bg-emerald-400 text-slate-950" : "border-slate-600"}`}>{item.done ? "✓" : ""}</span><span>{item.label}</span></button>)}</div>
  </Panel>;
}

export default function PMPropertyDetail() {
  const nav = useNavigate();
  const location = useLocation();
  const { propertyId } = useParams();
  const [workspace, setWorkspace] = useState(null);
  const [property, setProperty] = useState(null);
  const [units, setUnits] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [projects, setProjects] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [occupancies, setOccupancies] = useState([]);
  const [cases, setCases] = useState([]);
  const [tab, setTab] = useState(() => {
    const requested = new URLSearchParams(location.search).get("tab");
    return tabs.includes(requested) ? requested : "overview";
  });
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [inquiryCount, setInquiryCount] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [correspondenceReports,setCorrespondenceReports]=useState([]);
  const [reportsError,setReportsError]=useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if(!workspace?.id || !propertyId)return undefined;
    let live=true;
    api.get("/pm-hub/onboarding/overview/",{headers:{"X-PM-Workspace-ID":String(workspace.id)}})
      .then(r => {if(live)setInquiryCount(r.data?.properties?.find(p=>String(p.id)===String(propertyId))?.inquiries ?? null);})
      .catch(()=>{if(live)setInquiryCount(null)});
    return()=>{live=false};
  },[workspace?.id,propertyId]);

  useEffect(()=>{
    if(!propertyId||!["messages","correspondence","reports"].includes(tab))return;
    let active=true;
    api.get("/sync-ai/assist/pilot/pm-properties/"+propertyId+"/correspondence-reports/")
      .then(r=>{if(active){setCorrespondenceReports(r.data.reports||[]);setReportsError("")}})
      .catch(e=>{if(active){setReportsError(e?.response?.status===403?"Correspondence reports not available for this account.":"Unable to load correspondence reports.");}})
    return()=>{active=false};
  },[propertyId,tab]);
  async function load() {
    setLoading(true);
    let failedStage="workspace";
    setError("");
    setSummaryLoading(true);
    setSummaryError("");
    setSummary(null);
    try {
      const ws = (await api.get("/pm-hub/workspaces/current/")).data;
      if (!ws?.id) throw new Error("The server did not return an active property-management workspace.");
      setWorkspace(ws);
      const headers = { "X-PM-Workspace-ID": String(ws.id) };
      failedStage="property";
      let selectedProperty;
      try {
        selectedProperty=(await api.get(`/pm-hub/properties/${propertyId}/`, { headers })).data;
      } catch (detailError) {
        // Some installations authorize portfolio listings before individual detail routes.
        // Recover only a missing detail route; do not hide authorization or server errors.
        if(Number(detailError?.response?.status)!==404)throw detailError;
        const portfolio=await api.get("/pm-hub/properties/",{headers});
        selectedProperty=list(portfolio.data).find(item=>String(item.id)===String(propertyId));
        if(!selectedProperty)throw detailError;
      }
      setProperty(selectedProperty);
      failedStage="related records";
      const requests = await Promise.allSettled([
        api.get("/pm-hub/units/", { headers, params: { property_id: propertyId } }),
        api.get("/pm-hub/tenants/", { headers }),
        api.get("/pm-hub/ledger/", { headers }),
        api.get("/pm-hub/projects/", { headers, params: { property_id: propertyId } }),
        api.get("/pm-hub/work-orders/", { headers, params: { property_id: propertyId } }),
        api.get("/pm-hub/occupancies/", { headers }),
        api.get("/pm-hub/tenant-cases/", { headers }),
        api.get(`/pm-hub/properties/${propertyId}/360/`, { headers }),
      ]);
      const values = requests.slice(0,7).map((result) => result.status === "fulfilled" ? list(result.value.data) : []);
      if (requests[7].status === "fulfilled") setSummary(requests[7].value.data);
      else setSummaryError(requests[7].reason?.response?.data?.detail || "Summary is unavailable");
      setUnits(values[0].filter((item) => Number(item.property) === Number(propertyId)));
      const safeSummaryIds = new Set(requests[7].status === "fulfilled" ? (requests[7].value.data.tenants || []).map(x=>Number(x.id)) : []);
      const propertyTenants = values[1].filter(item => Number(item.property)===Number(propertyId) || safeSummaryIds.has(Number(item.id)));
      setTenants(propertyTenants);
      setLedger(values[2]);
      setProjects(values[3].filter((item) => Number(item.property) === Number(propertyId)));
      setWorkOrders(values[4].filter((item) => Number(item.property) === Number(propertyId)));
      setOccupancies(values[5].filter((item) => Number(item.property) === Number(propertyId)));
      const tenantIds = new Set(propertyTenants.map((item) => Number(item.id)));
      setCases(values[6].filter((item) => Number(item.property) === Number(propertyId) || tenantIds.has(Number(item.tenant))));
    } catch (caught) {
      const status=Number(caught?.response?.status||0);
      const detail=typeof caught?.response?.data?.detail==="string"?caught.response.data.detail:"";
      const reason=status===401?"Your session is not authorized. Sign in again and retry.":status===403?"Access to this property or workspace was denied.":status===404?"The selected property is missing from the current workspace. Open All Properties and reselect it.":status>=500?"The property server returned an error. Your saved property records have not been changed.":!status?"The property server could not be reached. Please retry after checking your connection.":"The property request did not succeed.";
      setError(`${reason} (during ${failedStage}${status?`, HTTP ${status}`:""})${detail?`: ${detail}`:""}`);
      setProperty(null);
    } finally {
      setLoading(false);
      setSummaryLoading(false);
    }
  }

  useEffect(() => { load(); }, [propertyId]);
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("tab");
    if (tabs.includes(requested)) setTab(requested);
  }, [location.search]);

  const tenantIds = useMemo(() => new Set(tenants.map((item) => Number(item.id))), [tenants]);
  const propertyLedger = useMemo(() => ledger.filter((item) => tenantIds.has(Number(item.tenant))), [ledger, tenantIds]);
  const balance = useMemo(() => propertyLedger.reduce((sum, item) => ["PAYMENT", "CREDIT"].includes(String(item.entry_type).toUpperCase()) ? sum - Number(item.amount || 0) : sum + Number(item.amount || 0), 0), [propertyLedger]);
  const occupiedUnits = units.filter((item) => String(item.availability).toUpperCase() === "OCCUPIED").length;
  const occupancy = units.length ? Math.round(occupiedUnits / units.length * 100) : Number(property?.occupancy_rate || 0) * 100;
  const makeReadyOrder = workOrders.find((item) => String(item.category).toUpperCase() === "MAKE_READY" && String(item.status).toUpperCase() !== "COMPLETED");
  const latestOccupancy = [...occupancies].sort((a, b) => Number(b.id) - Number(a.id))[0];
  const evictionCase = cases.find((item) => String(item.case_type || item.type).toUpperCase() === "EVICTION");
  const collectionsCase = cases.find((item) => String(item.case_type || item.type).toUpperCase() === "COLLECTIONS");
  const occupancyState = occupancy > 0 ? "Occupied" : makeReadyOrder ? "Make Ready" : latestOccupancy?.status === "EVICTED" ? "Evicted / Make Ready" : "Vacant";
  const openOrders = workOrders.filter((item) => String(item.status).toUpperCase() !== "COMPLETED");
  const activeProjects = projects.filter((item) => !["COMPLETED", "ARCHIVED"].includes(String(item.status).toUpperCase()));
  const healthScore = Math.max(0, Math.min(100, 100 - (property?.status === "WATCH" ? 15 : property?.status === "AT_RISK" ? 35 : 0) - openOrders.filter((item) => item.priority === "URGENT").length * 10 - activeProjects.filter((item) => item.is_overdue).length * 8));

  const moveInItems = [
    { label: "Property and unit selected", done: Boolean(property && (units.length || property.property_type === "HOME")), onClick: () => setTab("units") },
    { label: "Tenant connected", done: tenants.length > 0, onClick: () => setTab("tenants") },
    { label: "Lease terms entered", done: tenants.some((item) => item.lease_start || item.active_lease), onClick: () => setTab("tenants") },
    { label: "Lease document uploaded", done: false, onClick: () => setTab("documents") },
    { label: "Security deposit recorded", done: propertyLedger.some((item) => String(item.category).includes("DEPOSIT")), onClick: () => setTab("ledger") },
    { label: "Move-in inspection completed", done: false, onClick: () => setTab("documents") },
    { label: "Keys and access documented", done: Boolean(property?.notes), onClick: () => setDetailsOpen(true) },
    { label: "Welcome / move-in message sent", done: false, onClick: () => setTab("messages") },
  ];

  const moveOutItems = [
    { label: "Notice or eviction recorded", done: Boolean(latestOccupancy && ["NOTICE_GIVEN", "MOVED_OUT", "EVICTED"].includes(String(latestOccupancy.status).toUpperCase())), onClick: () => nav(`/pm/settings?view=messages&tab=occupancy`) },
    { label: "Occupancy closed", done: Boolean(latestOccupancy && ["MOVED_OUT", "EVICTED"].includes(String(latestOccupancy.status).toUpperCase())), onClick: () => nav(`/pm/settings?view=messages&tab=occupancy`) },
    { label: "Final ledger reviewed", done: propertyLedger.length > 0, onClick: () => setTab("ledger") },
    { label: "Collections / eviction case opened if needed", done: Boolean(evictionCase || collectionsCase || balance <= 0), onClick: () => nav(`/pm/settings?view=messages&tab=occupancy`) },
    { label: "Move-out inspection completed", done: false, onClick: () => setTab("documents") },
    { label: "Deposit disposition completed", done: propertyLedger.some((item) => String(item.category).includes("DEPOSIT_APPLIED")), onClick: () => setTab("ledger") },
    { label: "Make-ready work order created", done: Boolean(makeReadyOrder), onClick: () => nav(`/pm/settings?view=make-ready&property=${propertyId}`) },
    { label: "Property ready to list / move in", done: occupancyState === "Vacant" && !makeReadyOrder, onClick: () => nav(`/pm/settings?view=make-ready&property=${propertyId}`) },
  ];

  async function confirmTenantLink(tenantId) {
    if (!window.confirm("Link this EXISTING tenant to this property? Check the resident and original lease first. This will not change rent, payments, or deposit records.")) return;
    setNotice("");
    try {
      await api.post(`/pm-hub/properties/${propertyId}/link-tenant/${tenantId}/`,{confirmed:true},
        {headers:{"X-PM-Workspace-ID":String(workspace.id)}});
      setNotice("Existing tenant linked. No financial history was changed.");
      await load();
    } catch(e) {setNotice(e?.response?.data?.detail || "Could not verify this tenant/property link.");}
  }

  async function changeStatus(status) {
    if (!workspace || !property || status === property.status) return;
    setSavingStatus(true);
    setNotice("");
    try {
      const headers = { "X-PM-Workspace-ID": String(workspace.id) };
      const response = await api.patch(`/pm-hub/properties/${property.id}/`, { status }, { headers });
      setProperty((current) => ({ ...current, ...response.data }));
      setNotice("Property health status updated.");
    } catch (caught) {
      setNotice(caught?.response?.data?.detail || "Could not update property status.");
    } finally {
      setSavingStatus(false);
    }
  }

  const previewTenants=String(propertyId)===String(property?.id)?authorizedResidentPreviewTenants(summary, property, workspace, tenants):[];
  if (loading) return <main className="pm-property-loading" role="status" aria-live="polite"><div className="pm-property-loading-indicator" aria-hidden="true"><span/></div><strong>Opening property</strong><p>Retrieving property records and linked activity…</p></main>;
  if (error || !property) return <main className="space-y-4 px-4 py-6 sm:px-6"><div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-rose-100">{error || "Property not found."}</div><div className="flex flex-wrap gap-2"><Button onClick={load}>Retry loading</Button><Button onClick={() => nav("/pm/properties")}>Back to Properties</Button></div></main>;

  return <main className={`min-w-0 space-y-3 overflow-x-hidden px-3 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-3 sm:px-6 pm-property-theme ${["correspondence","overview"].includes(tab) ? `sarah-property-main ${tab === "overview"?"pm-overview-main":""}` : ""}`}>
    {notice ? <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-4 text-sm text-cyan-100">{notice}</div> : null}
    {tab === "overview" && <PMProperty360Snapshot data={summary} loading={summaryLoading} error={summaryError} property={property} compact={tab === "overview"}
      reload={load} navigate={nav} openTab={(next) => { setTab(next); nav(`/pm/properties/${propertyId}?tab=${next}`); window.requestAnimationFrame(() => document.getElementById("pm-property-sections")?.scrollIntoView({ behavior: "smooth", block: "start" })); }}
      onDetails={() => setDetailsOpen(true)} />}
    {tab === "overview" && <section className="pm-property-status flex items-center justify-between gap-2 rounded-xl border px-3 py-2">
      <label htmlFor="pm-property-operational-status" className="text-[11px] text-slate-400">Operational status</label>
      <select id="pm-property-operational-status" value={property.status || "HEALTHY"} disabled={savingStatus}
        onChange={event => changeStatus(event.target.value)}
        className="min-h-9 rounded-lg border border-slate-600 bg-slate-950 px-2 text-[11px] font-bold text-white">
        <option value="HEALTHY">Healthy</option><option value="WATCH">Watch</option><option value="AT_RISK">At risk</option>
      </select>
    </section>}

    <div className="pm-property-primary-actions"><button type="button" onClick={()=>nav(`/pm/properties/${propertyId}?tab=review`)}>Rent & Ledger</button><button type="button" onClick={()=>nav(`/pm/properties/${propertyId}?tab=overview`)}>Property overview</button></div>
    <nav id="pm-property-sections" aria-label="Property 360 sections" className={`pm-property-tabs sticky top-[max(4rem,env(safe-area-inset-top))] z-20 flex flex-wrap scroll-mt-24 gap-1.5 rounded-xl p-1.5 backdrop-blur ${tab === "correspondence" ? "sarah-property-tabs" : ""}`}><label className="pm-property-mobile-section-picker">Property section<select aria-label="Choose property section" value={tab==="ledger"?"review":tab} onChange={event=>{const next=event.target.value;setTab(next);nav(`/pm/properties/${propertyId}?tab=${next}`);}}>{tabs.filter(item=>item!=="ledger").filter(item => item !== "tenantpreview" || previewTenants.length > 0).map(item=><option key={item} value={item}>{tabLabels[item]}</option>)}</select></label>{tabs.filter(item=>item!=="ledger").filter(item => item !== "tenantpreview" || previewTenants.length > 0).map((item) => <button key={item} type="button" onClick={() => { setTab(item); nav(`/pm/properties/${propertyId}?tab=${item}`); }} className={`pm-property-tab min-h-9 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-black ${item === tab ? "sarah-tab-selected" : ""}`}>{tabLabels[item]}</button>)}</nav>

    {tab === "overview" ? <div className="pm-overview-actions">
      <div><strong>Property operations</strong><span>Manage details in their dedicated tabs; this overview shows only the key snapshot.</span></div>
      <div className="pm-overview-action-buttons">
       <button type="button" onClick={()=>setDetailsOpen(true)}>Edit property</button>
       <button type="button" onClick={()=>nav("/pm/onboarding?property="+propertyId)}>Leasing setup</button>
       <button type="button" onClick={()=>nav("/pm/rent-increases?property="+propertyId)}>Rent planning</button>
       <button type="button" onClick={()=>{setTab("correspondence");nav(`/pm/properties/${propertyId}?tab=correspondence`)}}>Briefings</button>
      </div>
    </div> : null}

    {(tab === "review" || tab === "ledger") ? <SharedMonthlyLedger propertyId={propertyId} tenants={tenants} navigate={nav}/> : null}
    {tab === "tenantpreview" ? (previewTenants.length ? <ResidentPreviewSelection key={String(workspace.id)+":"+String(property.id)} property={property} workspace={workspace} summary={summary} tenants={previewTenants} navigate={nav}/> :
      <p role="status" className="rounded-xl border border-amber-500/30 p-4 text-xs text-amber-200">Resident preview is available only for a tenant whose relationship to this property has been verified by the server. Review tenant links and retry if necessary.</p>) : null}
    {tab === "units" ? <Panel title="Units & Availability" action={<div className="flex flex-wrap gap-2"><Button tone="cyan" onClick={() => nav(`/pm/leasing?property=${propertyId}&tab=units`)}>Add Unit</Button><Button onClick={() => setDetailsOpen(true)}>Inventory</Button></div>}>{units.length ? <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{units.map((unit) => <article key={unit.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4"><div className="flex items-start justify-between"><div><div className="font-black text-white">{unit.label}</div><div className="mt-1 text-xs text-slate-500">{unit.bedrooms || 0} bed · {unit.bathrooms || 0} bath</div></div><Badge>{String(unit.availability || "AVAILABLE").replaceAll("_", " ")}</Badge></div><div className="mt-4 text-sm text-slate-400">Market rent: <strong className="text-white">{money(unit.market_rent)}</strong></div></article>)}</div> : <Empty text="No units have been added." />}</Panel> : null}
    {tab === "tenants" ? <Panel title="Current & Former Tenant Records" action={<Button tone="cyan" onClick={() => nav(`/pm/tenants?property=${propertyId}`)}>Add Tenant</Button>}>{tenants.length ? <div className="space-y-3">{tenants.map((tenant) => <article key={tenant.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4"><div className="flex items-start justify-between gap-3"><div><div className="font-black text-white">{tenant.full_name || `${tenant.first_name} ${tenant.last_name}`}</div><div className="mt-1 text-xs text-slate-500">{tenant.email} · {tenant.unit_label || "Unit not assigned"}</div>
      {summary?.tenants?.find(x=>Number(x.id)===Number(tenant.id))?.link_status==="REVIEW_NAME_MATCH" ?
        <button type="button" onClick={()=>confirmTenantLink(tenant.id)} className="mt-2 min-h-9 rounded-lg border border-amber-400/40 bg-amber-500/5 px-2.5 text-[11px] font-black text-amber-100">Verify & link existing tenant</button> : null}
      </div><Badge tone={tenant.status === "INACTIVE" ? "amber" : "green"}>{tenant.status || "ACTIVE"}</Badge></div></article>)}</div> : <Empty text="No tenant record is connected to this property." />}</Panel> : null}

    {tab === "maintenance" ? <Panel title="Maintenance & Work Orders" subtitle="Property-scoped work remains here even when the property is vacant." action={<Button tone="cyan" onClick={() => nav(`/pm/work-orders?property=${propertyId}&create=1`)}>Create Work Order</Button>}>{workOrders.length ? <div className="grid gap-3 md:grid-cols-2">{workOrders.map((item) => <article key={item.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4"><div className="flex items-start justify-between gap-3"><div className="font-black text-white">{item.title}</div><Badge tone={item.priority === "URGENT" ? "rose" : "amber"}>{item.status}</Badge></div><p className="mt-2 text-sm text-slate-400">{item.description || "No description."}</p></article>)}</div> : <Empty text="No maintenance or work orders for this property." />}</Panel> : null}
    {tab === "projects" ? <Panel title="Property Projects" action={<Button tone="purple" onClick={() => nav(`/pm/projects?property=${propertyId}&create=1`)}>Create Project</Button>}>{projects.length ? <div className="space-y-3">{projects.map((item) => <article key={item.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4"><div className="flex items-center justify-between"><div className="font-black text-white">{item.title}</div><Badge>{String(item.status).replaceAll("_", " ")}</Badge></div><div className="mt-2 text-xs text-slate-500">Progress {item.progress_percent || 0}% · Target {item.target_date || "not set"}</div></article>)}</div> : <Empty text="No projects are connected to this property." />}</Panel> : null}
    {tab === "messages" ? <div className="space-y-3">
      <Panel title="Property Messages" subtitle="Correspondence and reviewed evidence for this property.">
        <div className="flex flex-wrap gap-2">
          <Button tone="cyan" onClick={() => nav(`/pm/settings?view=messages&property=${propertyId}`)}>Open Property Messages</Button>
          <Button onClick={() => nav("/sync/assist/email")}>Search Outlook with Sarah</Button>
        </div>
      </Panel>
      <Panel title="Sarah · Reviewed Correspondence" subtitle="Only emails manually attached to this property; no ledger or payment changes.">
        {reportsError&&<p className="text-xs text-amber-200">{reportsError}</p>}
        {!correspondenceReports.length?<p className="text-xs text-slate-400">No reviewed correspondence reports attached yet.</p>:<div className="space-y-2">{correspondenceReports.map(r=><article key={r.report_id} className="rounded-lg border border-white/15 p-3">
          <strong className="text-xs">{r.email_count} reviewed email references · {r.created_at?.slice(0,10)}</strong>
          <p className="mt-1 text-xs text-amber-200">Not verified payment or inspection proof; reconcile before action.</p>
          <div className="mt-2 space-y-1">{(r.references||[]).map(m=><div key={m.message_id} className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 py-1 text-xs"><span>{m.subject} · {m.category}</span>{m.outlook_url&&<a href={m.outlook_url} target="_blank" rel="noopener noreferrer" className="underline">Open source</a>}</div>)}</div>
        </article>)}</div>}
      </Panel>
    </div> : null}
    {tab === "correspondence" ? <div className="sarah-property-screen">
      <SarahPropertyActionDesk property={property} reports={correspondenceReports} workOrders={workOrders} reportsError={reportsError} onOpenTab={next=>{setTab(next);nav(`/pm/properties/${propertyId}?tab=${next}`)}} onFindMail={()=>nav("/sync/assist/email")} onVictoria={()=>nav("/sync/assist/daily")}/>
    </div> : null}
        {tab === "documents" ? <PMPropertyPaperworkDock embeddedPropertyId={propertyId} /> : null}
    {tab === "reports" ? <Panel title="Owner & Investor Reporting" subtitle="Property health, lifecycle, work history, projects, costs, and supporting documents."><div className="grid gap-3 sm:grid-cols-2"><Button onClick={() => nav(`/pm/settings?view=messages&property=${propertyId}`)}>Owner Communications</Button><Button onClick={() => setTab("documents")}>Operating Statements & Documents</Button><Button onClick={() => nav(`/pm/settings?view=make-ready&property=${propertyId}`)}>Make-Ready Report</Button><Button onClick={() => setTab("overview")}>Lifecycle & Checklists</Button></div></Panel> : null}

    <PMPropertyDetailsDrawer open={detailsOpen} onClose={() => setDetailsOpen(false)} workspace={workspace} property={property} units={units} onChanged={() => setNotice("Property profile updated.")} />
  </main>;
}
