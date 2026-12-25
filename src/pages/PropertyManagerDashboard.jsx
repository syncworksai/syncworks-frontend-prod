import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, BarChart3, Building2, ChevronRight, ClipboardList, DollarSign, FileSearch, FolderKanban, Gauge, Mail, MessageSquare, Plus, RefreshCw, Sparkles, Upload, Users, WalletCards, Wrench, X } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "../api/client";
import PMShell from "../components/pm/PMShell";

const money = (value) => Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const compactMoney = (value) => Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });
const words = (value) => String(value || "").replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
const list = (value) => Array.isArray(value?.results) ? value.results : Array.isArray(value) ? value : [];
const tones = {
  cyan: "border-cyan-400/25 bg-cyan-500/10 text-cyan-100",
  fuchsia: "border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-100",
  emerald: "border-emerald-400/25 bg-emerald-500/10 text-emerald-100",
  amber: "border-amber-400/25 bg-amber-500/10 text-amber-100",
  rose: "border-rose-400/25 bg-rose-500/10 text-rose-100",
  violet: "border-violet-400/25 bg-violet-500/10 text-violet-100",
};

async function loadLegacyCommandCenter(workspace) {
  const headers = { "X-PM-Workspace-ID": String(workspace.id) };
  const requests = await Promise.allSettled([
    api.get("/pm-hub/properties/", { headers }), api.get("/pm-hub/units/", { headers }), api.get("/pm-hub/work-orders/", { headers }),
    api.get("/pm-hub/projects/", { headers }), api.get("/pm-hub/ledger/", { headers }), api.get("/pm-hub/tenant-cases/", { headers }),
    api.get("/pm-hub/document-packets/", { headers }), api.get("/pm-hub/property-documents/", { headers }), api.get("/pm-hub/leads/", { headers }),
    api.get("/personal-calendar/connections/"),
  ]);
  if(requests.slice(0,9).some(request=>request.status!=="fulfilled"))throw new Error("Portfolio records incomplete");
  const result = (index) => requests[index].status === "fulfilled" ? requests[index].value.data : [];
  const properties = list(result(0));
  const units = list(result(1));
  const workOrders = list(result(2));
  const projects = list(result(3));
  const ledger = list(result(4));
  const tenantCases = list(result(5));
  const packets = list(result(6));
  const documents = list(result(7));
  const leads = result(8)?.leads || list(result(8));
  const connections = result(9)?.connections || [];
  const openOrders = workOrders.filter((item) => !["COMPLETED", "CANCELLED"].includes(item.status));
  const activeProjects = projects.filter((item) => !["COMPLETED", "ARCHIVED"].includes(item.status));
  const openCases = tenantCases.filter((item) => item.status !== "CLOSED");
  const occupiedUnits = units.filter((item) => item.availability === "OCCUPIED").length;
  const monthStarts = Array.from({ length: 6 }, (_, index) => { const value = new Date(); value.setDate(1); value.setMonth(value.getMonth() - (5 - index)); return value; });
  const monthly = monthStarts.map((start) => ({ month: start.toLocaleDateString(undefined, { month: "short" }), month_key: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`, charges: 0, payments: 0 }));
  ledger.forEach((entry) => {
    const bucket = monthly.find((item) => item.month_key === String(entry.entry_date || "").slice(0, 7));
    if (!bucket) return;
    if (["CHARGE", "ADJUSTMENT"].includes(entry.entry_type)) bucket.charges += Number(entry.amount || 0);
    if (entry.entry_type === "PAYMENT") bucket.payments += Number(entry.amount || 0);
  });
  const current = monthly[monthly.length - 1];
  const totalCharges = ledger.filter((item) => ["CHARGE", "ADJUSTMENT"].includes(item.entry_type)).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalPayments = ledger.filter((item) => ["PAYMENT", "CREDIT"].includes(item.entry_type)).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const weekEnd = new Date(); weekEnd.setDate(weekEnd.getDate() + 7);
  const today = new Date().toISOString().slice(0, 10);
  const schedule = [];
  openOrders.filter((item) => item.scheduled_for && new Date(item.scheduled_for) <= weekEnd).forEach((item) => schedule.push({ id: `work-order-${item.id}`, type: "WORK_ORDER", title: item.title, subtitle: `${item.property_name || "Property"} · ${words(item.status)}`, date: String(item.scheduled_for).slice(0, 10), datetime: item.scheduled_for, href: `/pm/work-orders?property=${item.property}` }));
  activeProjects.filter((item) => item.target_date && item.target_date >= today && new Date(`${item.target_date}T12:00:00`) <= weekEnd).forEach((item) => schedule.push({ id: `project-${item.id}`, type: "PROJECT", title: item.next_action || item.title, subtitle: `${item.property_name || "Portfolio"} · ${words(item.status)}`, date: item.target_date, datetime: "", href: "/pm/projects" }));
  schedule.sort((a, b) => a.date.localeCompare(b.date));
  const atRisk = properties.filter((item) => item.status === "AT_RISK").length;
  const urgent = openOrders.filter((item) => ["URGENT", "EMERGENCY"].includes(item.priority)).length;
  const blocked = activeProjects.filter((item) => item.blocker).length;
  const collections = openCases.filter((item) => item.case_type === "COLLECTIONS").length;
  const evictions = openCases.filter((item) => item.case_type === "EVICTION").length;
  const section8Packets = packets.filter((item) => String(item.packet_type).includes("SECTION8") && !["COMPLETED", "VOID"].includes(item.status)).length;
  const section8Documents = documents.filter((item) => item.category === "SECTION8" && ["DRAFT", "PENDING_SIGNATURE", "SUBMITTED"].includes(item.status)).length;
  const mailAccounts = connections.filter((item) => item.provider === "MICROSOFT" && item.connected);
  const routedAccounts = mailAccounts.filter((item) => item.mail_enabled && item.mail_destinations?.includes("PM") && (item.pm_workspace_ids || []).map(String).includes(String(workspace.id)));
  return {
    workspace: { id: workspace.id, name: workspace.name }, health: { score: Math.max(0, 100 - atRisk * 12 - urgent * 5 - blocked * 6 - openCases.length * 3) },
    kpis: { properties: properties.length, units: units.length, occupied_units: occupiedUnits, occupancy_rate: units.length ? Math.round(occupiedUnits / units.length * 100) : 0, at_risk: atRisk, open_work_orders: openOrders.length, make_ready: openOrders.filter((item) => item.category === "MAKE_READY").length, active_projects: activeProjects.length, blocked_projects: blocked, active_leads: leads.filter((item) => !["WON", "LOST"].includes(item.stage)).length },
    financials: { month_revenue: current.payments, month_charges: current.charges, collection_rate: current.charges ? Math.round(current.payments / current.charges * 1000) / 10 : 0, outstanding_balance: Math.max(0, totalCharges - totalPayments), monthly },
    cases: { open: openCases.length, collections, evictions, payment_plans: openCases.filter((item) => item.case_type === "PAYMENT_PLAN").length },
    section8: { active_leases: 0, pending_packets: section8Packets, pending_documents: section8Documents, waiting_responses: 0, attention: section8Packets + section8Documents },
    email: { microsoft_connected: mailAccounts.length > 0, pm_routing_enabled: routedAccounts.length > 0, account_count: routedAccounts.length },
    schedule: { today_count: schedule.filter((item) => item.date === today).length, week_count: schedule.length, items: schedule.slice(0, 10) },
    attention: [
      { key: "urgent-work-orders", label: "Urgent work orders", count: urgent, detail: "Emergency and urgent maintenance", tone: "rose", href: "/pm/work-orders?filter=URGENT" },
      { key: "collections", label: "Collections", count: collections, detail: "Open collection cases", tone: "amber", href: "/pm/settings?view=messages&tab=occupancy&case=collections" },
      { key: "evictions", label: "Evictions", count: evictions, detail: "Open eviction workflows", tone: "rose", href: "/pm/settings?view=messages&tab=occupancy&case=evictions" },
      { key: "section8", label: "Section 8 follow-up", count: section8Packets + section8Documents, detail: "Packets and documents waiting", tone: "violet", href: "/pm/leasing?focus=section8" },
      { key: "projects", label: "Blocked projects", count: blocked, detail: "Projects with an active blocker", tone: "amber", href: "/pm/projects" },
    ],
    active_work_orders: openOrders.slice(0, 6).map((item) => ({ ...item, href: `/pm/work-orders?property=${item.property}` })),
    properties: properties.slice(0, 6).map((item) => { const propertyUnits = units.filter((unit) => String(unit.property) === String(item.id)); const occupied = propertyUnits.filter((unit) => unit.availability === "OCCUPIED").length; return { id: item.id, name: item.name, address: [item.address, item.city, item.state].filter(Boolean).join(", "), status: item.status, occupancy_rate: propertyUnits.length ? Math.round(occupied / propertyUnits.length * 100) : 0, href: `/pm/properties/${item.id}` }; }),
    documents: { ownership_records: documents.filter((item) => item.category === "OWNERSHIP").length, pending: documents.filter((item) => ["DRAFT", "PENDING_SIGNATURE", "SUBMITTED"].includes(item.status)).length },
  };
}

function Card({ children, className = "" }) {
  return <section className={`rounded-[24px] border border-cyan-500/15 bg-[#07111f]/92 shadow-[0_18px_60px_rgba(0,0,0,.16)] ${className}`}>{children}</section>;
}
function Header({ eyebrow, title, detail, action }) {
  return <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[.06] px-4 py-3.5 sm:px-5"><div><div className="text-[9px] font-black uppercase tracking-[.2em] text-cyan-300">{eyebrow}</div><h2 className="mt-1 text-base font-black text-white sm:text-lg">{title}</h2>{detail ? <p className="mt-1 text-[11px] text-slate-500">{detail}</p> : null}</div>{action}</div>;
}
function Kpi({ label, value, hint, tone, icon: Icon, onClick }) {
  return <button type="button" onClick={onClick} className={`group relative min-h-[90px] overflow-hidden rounded-xl border p-2.5 text-left transition hover:-translate-y-0.5 hover:brightness-125 focus:outline-none focus:ring-2 focus:ring-cyan-300/60 ${tones[tone] || tones.cyan}`}><div className="absolute -right-6 -top-8 h-24 w-24 rounded-full bg-current opacity-[.05] blur-xl" /><div className="flex items-start justify-between gap-2"><span className="grid h-7 w-7 place-items-center rounded-lg border border-current/20 bg-black/20 sm:h-9 sm:w-9">{React.createElement(Icon, { className: "h-4 w-4" })}</span><ChevronRight className="h-4 w-4 opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100" /></div><div className="mt-1.5 flex items-end justify-between gap-1.5 sm:mt-3"><div><div className="text-lg font-black tracking-tight text-white sm:text-2xl">{value}</div><div className="mt-0.5 text-[9px] font-black uppercase tracking-[.14em] opacity-80">{label}</div></div><span className="hidden max-w-[88px] text-right text-[9px] leading-3 opacity-55 sm:inline">{hint}</span></div></button>;
}
function Empty({ children }) { return <div className="rounded-2xl border border-dashed border-slate-700/80 bg-black/15 px-4 py-7 text-center text-xs text-slate-500">{children}</div>; }
function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-xl border border-cyan-400/20 bg-[#020611]/95 p-3 shadow-xl"><div className="text-[10px] font-black uppercase tracking-wider text-slate-500">{label}</div>{payload.map((item) => <div key={item.dataKey} className="mt-1.5 flex min-w-32 items-center justify-between gap-5 text-xs"><span style={{ color: item.color }}>{item.name}</span><strong className="text-white">{money(item.value)}</strong></div>)}</div>;
}

function QuickOperations({ open, onClose, navigate, firstProperty }) {
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);
  if (!open) return null;
  const actions = [
    [DollarSign, "Add ledger entry", "Record a charge, payment, credit, or adjustment", "/pm/payments?add=1", "cyan"],
    [Wrench, "Create work order", "Open and dispatch maintenance", "/pm/work-orders?create=1", "amber"],
    [Users, "Add tenant", "Create or invite a resident", "/pm/tenants?create=1", "fuchsia"],
    [Users, "Add lead", "Capture a call, email, or property inquiry", "/pm/leads?create=1", "cyan"],
    [Mail, "Lead Automation", "Connected inboxes and recurring add-ons", "/pm/add-ons", "cyan"],
    [ClipboardList, "Tenant onboarding", "Lead, application, Section 8, lease and move-in", "/pm/onboarding", "cyan"],
    [Building2, "Add property", "Add a property to this portfolio", "/pm/properties/new", "emerald"],
    [ClipboardList, "Take over a property", "Guided handoff, documents, assistance programs and opening balances", "/pm/handoff", "cyan"],
    [MessageSquare, "New message", "Tenant, owner, team, or collections", "/pm/settings?view=messages&compose=1", "violet"],
    [FolderKanban, "Create project", "Start and assign project work", "/pm/projects?create=1", "cyan"],
    [Mail, "Connect email", "Route Outlook leads and PM replies", "/pm/leads?connect=email", "fuchsia"],
    [Upload, "Upload property record", "Deed, Section 8, lease, or notice", firstProperty ? `${firstProperty.href}?tab=documents` : "/pm/properties", "emerald"],
  ];
  const drawer=<div className="pm-quick-backdrop" onMouseDown={event=>event.target===event.currentTarget&&onClose()}><aside role="dialog" aria-modal="true" aria-label="Quick operations" className="pm-quick-drawer"><header className="pm-quick-header"><div><small>PROPERTY MANAGEMENT</small><h2>Quick Operations</h2></div><button type="button" onClick={onClose} aria-label="Close quick operations"><X size={20}/></button></header><div className="pm-quick-grid">{actions.map(([Icon,label,detail,href])=><button key={label} type="button" onClick={()=>{onClose();navigate(href)}}><Icon size={18}/><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={14}/></button>)}</div><footer className="pm-quick-footer"><button type="button" onClick={()=>{onClose();window.dispatchEvent(new CustomEvent("syncworks:business-agent-open",{detail:{agentId:"property-female"}}))}}><Sparkles size={17}/> Ask Sarah <ChevronRight size={15}/></button></footer></aside></div>;
  return window.matchMedia("(max-width:767px)").matches?createPortal(drawer,document.body):drawer;
}

export default function PropertyManagerDashboard() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const [summaryRequested,setSummaryRequested]=useState(false);
  const [workspaceLabel,setWorkspaceLabel]=useState("");
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [operationsOpen, setOperationsOpen] = useState(false);
  const [mobileView, setMobileView] = useState("overview");
  const [showAllMetrics,setShowAllMetrics] = useState(false);
  const [showAnalytics,setShowAnalytics] = useState(false);
  const [showDetailedWork,setShowDetailedWork] = useState(false);
  const [propertySearch,setPropertySearch] = useState("");
  const [allProperties,setAllProperties] = useState([]);
  const [propertyStatus,setPropertyStatus]=useState("loading");
  const [propertyRefresh,setPropertyRefresh]=useState(0);
  const [lastRefresh,setLastRefresh]=useState(null);
  const [ledgerAlerts, setLedgerAlerts] = useState({ missing: [], unlinkedTenants: 0 });
  async function load() {
    if(loading)return;
    setSummaryRequested(true);setLoading(true);setError("");setData(null);setLastRefresh(null);
    try {
      // Resolve the authorized PM workspace once, then scope both API paths to it.
      const workspace = (await api.get("/pm-hub/workspaces/current/")).data;
      if (!workspace?.id) throw new Error("No current portfolio could be resolved.");
      const headers = { "X-PM-Workspace-ID": String(workspace.id) };
      setWorkspaceLabel(workspace.name||"");
      try { setData((await api.get("/pm-hub/dashboard/command-center/", { headers, timeout: 30000 })).data); }
      catch (caught) {
        if (caught?.response?.status !== 404) throw caught;
        setData(await loadLegacyCommandCenter(workspace));
      }
      setLastRefresh(new Date());
    } catch (caught) {
      const timedOut = ["ECONNABORTED", "ETIMEDOUT"].includes(caught?.code);
      setError(timedOut ? "The portfolio connection timed out. Retry to reconnect." :
        caught?.response?.data?.detail || "Could not load the portfolio command center. Retry to reconnect.");
    }
    finally { setLoading(false); }
  }
  useEffect(() => {
    let active=true;
    setPropertyStatus("loading");
    setAllProperties([]);
    const timer=window.setTimeout(async()=>{
      try {
        // Resolve the authorized current workspace independently of dashboard health.
        const workspace=(await api.get("/pm-hub/workspaces/current/")).data;
        if(!active)return;
        if(!workspace?.id)throw new Error("No current workspace");
        setWorkspaceLabel(workspace.name||"");
        const r=await api.get("/pm-hub/properties/search/",{
          headers:{"X-PM-Workspace-ID":String(workspace.id)},
          params:{q:propertySearch.trim()},
        });
        if(active){setAllProperties(r.data.matches||[]);setPropertyStatus("ready");}
      }catch{if(active){setAllProperties([]);setPropertyStatus("error");}}
    },propertySearch?180:0);
    return ()=>{active=false;window.clearTimeout(timer);};
  },[propertySearch,propertyRefresh]);


  // Mobile Home shows real portfolio performance up front; no assistant or archive calls.
  useEffect(()=>{if(window.matchMedia("(max-width:767px)").matches&&!summaryRequested&&!loading)load();},[summaryRequested,loading]);

  // Property records and tenant-account names are separate entities; never invent a property record.
  useEffect(() => {
    const workspaceId = data?.workspace?.id;
    if (!workspaceId) return undefined;
    let live = true;
    const headers = { "X-PM-Workspace-ID": String(workspaceId) };
    Promise.all([
      api.get("/pm-hub/tenants/", { headers }),
      api.get("/pm-hub/ledger/", { headers }),
    ]).then(([tenantResponse, ledgerResponse]) => {
      if (!live) return;
      const tenants = list(tenantResponse.data);
      const ledger = list(ledgerResponse.data);
      const today = new Date();
      const months = [0, 1].map((back) => {
        const d = new Date(today.getFullYear(), today.getMonth() - back, 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      });
      const missing = [];
      for (const t of tenants.filter((row) => row.status !== "INACTIVE")) {
        for (const month of months) {
          const rows = ledger.filter((e) => String(e.tenant) === String(t.id) && String(e.entry_date || "").startsWith(month));
          const payments = rows.some((e) => e.entry_type === "PAYMENT");
          const rent = rows.some((e) => e.entry_type === "CHARGE" && ["RENT", "RENT_TENANT", "RENT_HOUSING"].includes(e.category));
          if (payments && !rent) missing.push({ tenant: t.id, name: t.full_name || [t.first_name, t.last_name].filter(Boolean).join(" "), month });
        }
      }
      const unlinkedTenants = Number(data?.kpis?.properties || 0) === 0
        ? tenants.filter((t) => t.property_name && t.status !== "INACTIVE").length : 0;
      setLedgerAlerts({ missing, unlinkedTenants });
    }).catch(() => { if (live) setLedgerAlerts({ missing: [], unlinkedTenants: 0 }); });
    return () => { live = false; };
  }, [data?.workspace?.id, data?.financials?.month_charges]);

  const kpis = data?.kpis || {};
  const financials = data?.financials || {};
  const schedule = data?.schedule || { items: [], today_count: 0, week_count: 0 };
  const section8 = data?.section8 || {};
  const cases = data?.cases || {};
  const email = data?.email || {};
  const firstProperty = data?.properties?.[0] || (allProperties[0]?{...allProperties[0],href:`/pm/properties/${allProperties[0].id}`} : null);
  const operationCounts = data?.operations_summary || {};
  const priorityItems = data?.priority_queue || [];
  const matchingProperties = allProperties;
  const chartData = useMemo(() => (financials.monthly || []).map((item) => ({ ...item, charges: Number(item.charges || 0), payments: Number(item.payments || 0) })), [financials.monthly]);
  const occupancyData = useMemo(() => [{ name: "Occupied", value: Number(kpis.occupied_units || 0) }, { name: "Available", value: Math.max(0, Number(kpis.units || 0) - Number(kpis.occupied_units || 0)) }], [kpis.occupied_units, kpis.units]);
  const nonZeroAttention = (data?.attention || []).filter((item) => Number(item.count) > 0);
  const dashboardKpis = [
    ["Collected", compactMoney(financials.month_revenue), `${financials.collection_rate || 0}% of posted charges`, "emerald", DollarSign, "/pm/payments"],
    ["Properties", kpis.properties || 0, `${kpis.units || 0} total units`, "cyan", Building2, "/pm/properties"],
    ["Occupancy", `${kpis.occupancy_rate || 0}%`, `${kpis.occupied_units || 0} of ${kpis.units || 0} units`, "fuchsia", Gauge, "/pm/settings?view=messages&tab=occupancy"],
    ["At risk", kpis.at_risk || 0, "Properties requiring review", "rose", AlertTriangle, "/pm/properties?focus=at-risk"],
    ["Work orders", kpis.open_work_orders || 0, "Open maintenance", "amber", Wrench, "/pm/work-orders?filter=OPEN"],
    ["Make ready", kpis.make_ready || 0, "Vacant-property work", "violet", ClipboardList, "/pm/settings?view=make-ready"],
    ["Projects", kpis.active_projects || 0, `${kpis.blocked_projects || 0} blocked`, "cyan", FolderKanban, "/pm/projects"],
    ["Evictions", cases.evictions || 0, `${cases.collections || 0} collections cases`, "rose", AlertTriangle, "/pm/settings?view=messages&tab=occupancy&case=evictions"],
  ];

  return <PMShell><main data-pm-screen="dashboard" data-pm-mobile-view={mobileView} className="pm-dashboard-main space-y-3 px-3 py-3 pb-[calc(8rem+env(safe-area-inset-bottom))] sm:px-5">
    {mobileView!=="reports" && <section className="pm-v3-cockpit" aria-label="Property Management mobile command center">
      <div className="pm-v3-intro">
        <div><h1>Property Management</h1>
          <p>{workspaceLabel || data?.workspace?.name || "Portfolio workspace"}{mobileView==="properties" ? (propertyStatus==="ready"?" · Properties loaded":propertyStatus==="loading"?" · Loading properties…":" · Property list unavailable") : ""}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1"><button type="button" className="pm-v3-refresh" aria-label="Refresh property dashboard" onClick={()=>{setPropertyRefresh(n=>n+1);if(summaryRequested)load()}} disabled={propertyStatus==="loading"||loading}><RefreshCw size={20} className={propertyStatus==="loading"||loading ? "animate-spin" : ""}/></button></div>
      </div>
      {mobileView!=="overview" && <button type="button" className="pm-simple-back" onClick={()=>setMobileView("overview")}>← Property Management</button>}
      <div className="pm-v3-pane" data-view={mobileView} key={mobileView}>
        {mobileView === "overview" ? <>
          <section className="pm-home-performance" aria-label="Portfolio performance">
            <div className="pm-home-section-head"><h2>Portfolio performance</h2><span role="status">{loading?"Loading…":error?"Unavailable":lastRefresh?"Updated":"Not loaded"}</span></div>
            <div className="pm-v3-kpis">{[
                ["Properties",kpis.properties,Building2,"/pm/properties"],
                ["Occupancy",kpis.units>0&&kpis.occupancy_rate!=null?`${kpis.occupancy_rate}%`:null,Gauge,"/pm/properties"],
                ["Outstanding",financials.outstanding_balance==null?null:compactMoney(financials.outstanding_balance),WalletCards,"/pm/payments"],
                ["Work Orders",kpis.open_work_orders,Wrench,"/pm/work-orders"],
              ].map(([label,value,Icon,href])=><button type="button" key={label} onClick={()=>nav(href)}><Icon size={16}/><strong>{!data||loading||value==null?"—":value}</strong><span>{label}</span></button>)}</div>
            {error?<div className="pm-home-error" role="status"><span>Property records and tools can still be opened independently.</span><button type="button" className="pm-home-retry" onClick={load}>Retry portfolio summary</button></div>:null}
          </section>
          <section className="pm-home-quick" aria-label="Quick updates">
            <div className="pm-home-section-head"><h2>Quick updates</h2><button type="button" onClick={()=>{setMobileView("reports");if(!summaryRequested&&!loading)load()}}>Full dashboard →</button></div>
            <button type="button" className="pm-home-priority" onClick={()=>nav(priorityItems[0]?.href||"/pm/team")}><span>{!data?"Priorities not yet available":priorityItems.length?(priorityItems[0].title||"Attention needed"):"No urgent assigned priorities"}</span><ChevronRight size={15}/></button>
            <div className="pm-home-quick-actions"><button type="button" onClick={()=>setOperationsOpen(true)}>Quick operations</button><button type="button" onClick={()=>nav("/pm/team")}>Work queue</button></div>
          </section>
          <div className="pm-simple-grid" aria-label="Property management apps">
            {[
              ["Properties", "Find a property", Building2, ()=>setMobileView("properties")],
              ["Rent & Ledger", "Monthly cards", WalletCards, ()=>nav("/pm/payments")],
              ["Residents & Leases", "Tenants and occupancy", Users, ()=>nav("/pm/tenants")],
              ["Operations", "Maintenance and more", Wrench, ()=>setMobileView("more")],
              ["Schedule", "Appointments and work", ClipboardList, ()=>nav("/pm/calendar")],
              ["Settings & Inbox", "Portfolio preferences", Mail, ()=>nav("/pm/settings")],
            ].map(([label,detail,Icon,action])=><button type="button" key={label} onClick={action}><Icon size={22}/><strong>{label}</strong><small>{detail}</small></button>)}
          </div>
        </> : mobileView === "properties" ? <>
          <div className="pm-v3-section">
            <div className="pm-v3-section-head"><div><span>YOUR PORTFOLIO</span><h2>Find a property</h2></div><button type="button" onClick={()=>nav("/pm/properties")}>All <ChevronRight size={16}/></button></div>
            <input type="search" aria-label="Search portfolio properties" value={propertySearch} onChange={event=>setPropertySearch(event.target.value)} placeholder="Property name, street, or city"/>
            {propertyStatus==="error"?<button type="button" className="pm-v3-refresh" aria-label="Retry property search" onClick={()=>setPropertyRefresh(n=>n+1)}><RefreshCw size={16}/></button>:null}<div className="pm-v3-property-list">
              {matchingProperties.slice(0,propertySearch?7:5).map(p=><article key={p.id} className="pm-simple-property"><div><strong>{p.name}</strong><small>{p.address}</small></div><div className="pm-property-primary-actions"><button type="button" onClick={()=>nav(`/pm/payments?property=${encodeURIComponent(p.id)}&returnProperty=${encodeURIComponent(p.id)}`)}>Rent & Ledger</button><button type="button" onClick={()=>nav(`/pm/properties/${p.id}`)}>Details</button></div></article>)}
              {!matchingProperties.length ? <p className="pm-v3-empty">{propertyStatus==="loading"?"Loading properties…":propertyStatus==="error"?"Property records unavailable. Use Retry to reconnect.":propertySearch?"No matching properties.":"No properties found."}</p> : null}
            </div>
          </div>
          <button type="button" className="pm-v3-primary" onClick={()=>nav("/pm/properties/new")}><Plus size={18}/> Add Property</button>
        </> : <>
          <div className="pm-v3-section">
            <div className="pm-v3-section-head"><div><span>YOUR BUSINESS</span><h2>Operations & Insights</h2></div></div>
            <div className="pm-v3-tools">
              {[
                ["Tenants", "/pm/tenants", Users],
                ["Payments", "/pm/payments", WalletCards],
                ["Work Orders", "/pm/work-orders", Wrench],
                ["Leads", "/pm/leads", Mail],
                ["Investors", "/pm/investors", Building2],
                ["Documents", "/pm/document-requests", FileSearch],
                ["Lease Builder", "/pm/lease-builder", ClipboardList],
                ["Reports & Projects", "/pm/projects", BarChart3],
                ["Payment & Bank Setup", "/pm/payment-setup", WalletCards],
                ["Rent Increases", "/pm/rent-increases", ClipboardList],
                ["Takeovers", "/pm/handoff", Building2],
                ["Add-ons & Billing", "/pm/add-ons", WalletCards],
                ["Team & Assignments", "/pm/team", Users],
                ["Inbox", "/pm/settings?view=messages", Mail],
                ["Tenant Onboarding", "/pm/onboarding", Users],
              ].map(([label,href,Icon])=><button type="button" key={href} onClick={()=>nav(href)}><Icon size={20}/><span>{label}</span><ChevronRight size={15}/></button>)}
            </div>
          </div>
          <button type="button" className="pm-v3-primary" onClick={()=>setOperationsOpen(true)}><Plus size={19}/> Open Quick Operations</button>
          <button type="button" className="pm-simple-back" aria-label="Open Property Management navigation" onClick={()=>window.dispatchEvent(new Event("sw:pm-menu-open"))}>All PM tools</button>
        </>}
      </div>
    </section>}
    {mobileView==="reports" && <button type="button" className="pm-simple-back" onClick={()=>setMobileView("overview")}>← Property Management</button>}
    {mobileView==="reports"&&!data?<div className="pm-simple-summary" role="status">{loading?"Loading portfolio reports…":error||"Portfolio summary has not loaded."}{!loading&&<button type="button" className="pm-simple-back" onClick={load}>Retry summary</button>}</div>:null}
    <div className="pm-v3-legacy" data-report-ready={data?"true":"false"}>
    <div className="pm-dashboard-tabs" role="group" aria-label="Property dashboard view"><button type="button" aria-pressed={mobileView === "overview"} onClick={() => setMobileView("overview")}>Overview</button><button type="button" aria-pressed={mobileView === "more"} onClick={() => setMobileView("more")}>Operations & Insights</button></div>
    <Card className="pm-dashboard-hero overflow-hidden bg-[radial-gradient(circle_at_12%_20%,rgba(34,211,238,.16),transparent_30%),radial-gradient(circle_at_88%_0%,rgba(217,70,239,.16),transparent_32%),#07111f] p-2.5 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4"><div className="flex items-center gap-2.5 sm:gap-4"><div className="relative grid h-10 w-10 flex-none place-items-center rounded-xl sm:h-14 sm:w-14 sm:rounded-2xl border border-cyan-300/25 bg-cyan-500/10"><BarChart3 className="h-6 w-6 text-cyan-200" /><span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#07111f] bg-emerald-400" /></div><div><div className="text-[9px] font-black uppercase tracking-[.2em] text-cyan-300">Live portfolio pulse</div><div className="mt-1 flex flex-wrap items-baseline gap-2"><h2 className="text-xl font-black text-white">{data?.workspace?.name || "Your portfolio"}</h2><span className={`rounded-full border px-2.5 py-1 text-[9px] font-black ${Number(data?.health?.score || 0) >= 85 ? tones.emerald : tones.amber}`}>{data?.health?.score ?? "—"} health</span></div><p className="mt-1 hidden text-xs text-slate-400 sm:block">Revenue, residents, work, cases, messages, and this week—one operating view.</p></div></div><div className="flex flex-wrap gap-2"><button type="button" onClick={load} disabled={loading} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-black/20 text-slate-300 disabled:opacity-40" aria-label="Refresh command center"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button><button type="button" onClick={() => nav("/pm/settings?view=leads&connect=email")} className={`hidden min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-black sm:inline-flex ${email.pm_routing_enabled ? tones.emerald : tones.fuchsia}`}><Mail className="h-4 w-4" />{email.pm_routing_enabled ? `${email.account_count} email routed` : "Connect email"}</button><button type="button" onClick={() => setOperationsOpen(true)} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-400 px-4 text-xs font-black text-slate-950"><Plus className="h-4 w-4" />Quick operations</button></div></div></Card>
    {error ? <div className="pm-dashboard-error flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-100"><span>{error}</span><button type="button" onClick={load} className="rounded-xl border border-rose-300/30 px-3 py-2 text-xs font-black">Try again</button></div> : null}

    <section className="pm-dashboard-priorities grid gap-2 lg:grid-cols-[1.2fr_.8fr]">
      <Card className="p-3">
        <div className="flex items-center justify-between gap-2"><div><div className="text-xs font-black text-cyan-100">Today's priorities</div><p className="mt-0.5 text-[10px] text-slate-400">Urgent repairs, deadlines and assigned paperwork</p></div><button onClick={()=>nav("/pm/team")} className="text-[11px] font-bold text-cyan-300">Work queue →</button></div>
        {priorityItems.length?<div className="mt-2 space-y-1.5">{priorityItems.slice(0,4).map(item=><button type="button" key={item.id} onClick={()=>nav(item.href)} className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-slate-700 bg-black/20 p-2 text-left"><span className={`h-2 w-2 shrink-0 rounded-full ${item.urgency==="URGENT"?"bg-rose-400":item.urgency==="OVERDUE"?"bg-amber-300":"bg-cyan-300"}`}/><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-bold text-white">{item.title}</span><span className="block truncate text-[10px] text-slate-400">{item.subtitle}</span></span><span className="shrink-0 text-[9px] font-bold text-slate-400">{item.urgency==="OVERDUE"?"Late":item.urgency==="URGENT"?"Urgent":item.date||"Due"}</span><ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500"/></button>)}</div>:<div className="mt-2 rounded-lg border border-dashed border-slate-700 p-3 text-[11px] text-slate-400">{loading?"Checking work queues…":"No urgent assigned work in the current records."}</div>}
        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
          <button type="button" onClick={()=>nav("/pm/team")} className="rounded-lg border border-slate-700 px-2 py-1.5 text-slate-300">{operationCounts.team_open??"—"} team tasks</button>
          <button type="button" onClick={()=>nav("/pm/document-requests")} className="rounded-lg border border-slate-700 px-2 py-1.5 text-slate-300">{operationCounts.document_requests_open??"—"} document requests</button>
          <button type="button" onClick={()=>nav("/pm/investors")} className="rounded-lg border border-slate-700 px-2 py-1.5 text-slate-300">{operationCounts.investor_statements_waiting??"—"} statements to review</button>
        </div>
      </Card>
      <Card className="p-3">
        <div className="flex items-center justify-between gap-2"><div><div className="text-xs font-black text-cyan-100">Jump to a property</div><p className="mt-0.5 text-[10px] text-slate-400">Search once, open the complete Property 360 view</p></div><button type="button" onClick={()=>nav("/pm/properties")} className="text-[11px] font-bold text-cyan-300">All →</button></div>
        <input type="search" aria-label="Search portfolio properties" value={propertySearch} onChange={event=>setPropertySearch(event.target.value)} placeholder="Property name, street, or city" className="mt-2 min-h-10 w-full rounded-lg border border-slate-600 bg-black/20 px-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"/>
        <div className="mt-2 space-y-1.5">{matchingProperties.slice(0,propertySearch?5:3).map(p=><button type="button" key={p.id} onClick={()=>nav(`/pm/properties/${p.id}`)} className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-700 bg-black/20 px-2.5 text-left"><div className="min-w-0"><div className="truncate text-[11px] font-black">{p.name}</div><div className="truncate text-[10px] text-slate-500">{p.address}</div></div><ChevronRight className="h-4 w-4 shrink-0 text-cyan-300"/></button>)}</div>
        {!matchingProperties.length?<p className="mt-3 text-[11px] text-slate-500">{propertySearch?"No matching property; check spelling or records.":"Add a property or review existing tenant linkage."}</p>:null}
      </Card>
    </section>
    <Card className="border-cyan-500/20 bg-[#07111f] p-2.5 sm:p-4">
      <div className="text-xs font-black text-cyan-100">Company operations</div>
      <p className="mt-1 text-[10px] text-slate-400">Manage staff responsibilities and investor access separately from the daily property ledger.</p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{[
        ["Team & Tasks","/pm/team",Users],
        ["Investors & Payouts","/pm/investors",WalletCards],
        ["Documents","/pm/document-requests",FileSearch],
        ["Tenant Onboarding","/pm/onboarding",ClipboardList],
        ["Property Takeovers","/pm/handoff",ClipboardList],
      ].map(([label,href,Icon])=><button type="button" key={href} onClick={()=>nav(href)} className="rounded-xl border border-slate-700 bg-black/20 p-2.5 text-left text-[11px] font-bold hover:border-cyan-400/30"><Icon className="mb-1.5 h-4 w-4 text-cyan-300"/>{label}</button>)}</div>
    </Card>
    {(ledgerAlerts.missing.length > 0 || ledgerAlerts.unlinkedTenants > 0) ? <Card className="border-amber-400/30 bg-amber-500/5 p-2.5 sm:p-4">
      <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-amber-300" />
        <div className="min-w-0 flex-1"><div className="text-xs font-black text-amber-100">Ledger needs review</div>
          {ledgerAlerts.missing.length ? <p className="mt-1 text-[11px] text-slate-300">{ledgerAlerts.missing.map((m) => `${m.name} (${m.month})`).join(", ")}: payment posted without a rent charge in the same month. This is a review flag, not a confirmed delinquency.</p> : null}
          {ledgerAlerts.unlinkedTenants ? <p className="mt-1 text-[11px] text-slate-300">{ledgerAlerts.unlinkedTenants} tenant account(s) have a property name but no registered portfolio property. Link the correct property record rather than adding a duplicate.</p> : null}
        </div>
        <button type="button" onClick={() => nav(ledgerAlerts.missing.length ? `/pm/payments?tenant=${encodeURIComponent(ledgerAlerts.missing[0].tenant)}` : "/pm/tenants")} className="shrink-0 rounded-lg border border-amber-400/40 px-2.5 py-2 text-[10px] font-black text-amber-100">Review →</button>
      </div>
    </Card> : null}
    {(data?.rent_change_deadlines || []).length ? <Card className="border-cyan-500/25 bg-cyan-500/5 p-2.5 sm:p-4">
      <div className="flex items-center justify-between gap-2"><div><div className="text-xs font-black text-cyan-100">Upcoming rent reviews</div><p className="mt-0.5 text-[10px] text-slate-400">Prepare early; do not charge proposed increases before approval.</p></div><button type="button" onClick={() => nav("/pm/rent-increases")} className="min-h-9 shrink-0 rounded-lg border border-cyan-400/35 px-2.5 text-[11px] font-black text-cyan-100">Open planner →</button></div>
      <div className="mt-2 grid gap-1.5 sm:grid-cols-2">{data.rent_change_deadlines.slice(0,4).map((d) => <button type="button" key={d.id} onClick={() => nav(d.href)} className="flex items-center justify-between gap-2 rounded-lg border border-slate-700/70 bg-black/20 p-2.5 text-left text-[11px]"><span>Tenant #{d.tenant_id} · {d.status.replaceAll("_"," ")}</span><span className={d.overdue?"font-bold text-amber-200":"font-bold text-cyan-200"}>{d.overdue?"Past due ":"Submit by "}{d.submit_by}</span></button>)}</div>
    </Card> : null}
    <section>
      <div className="mb-2 flex items-center justify-between"><h2 className="text-xs font-black text-cyan-100">Portfolio snapshot</h2><button type="button" className="text-[11px] font-bold text-cyan-300" onClick={()=>setShowAllMetrics(x=>!x)}>{showAllMetrics?"Show essentials":"All metrics"} →</button></div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-8">{dashboardKpis.slice(0,showAllMetrics?8:4).map(([label, value, hint, tone, Icon, href]) => <Kpi key={label} label={label} value={loading || error || !data ? "—" : value} hint={hint} tone={tone} icon={Icon} onClick={() => nav(href)} />)}</div>
    </section>

    <div className="lg:hidden"><button type="button" onClick={()=>setShowAnalytics(x=>!x)} className="min-h-10 w-full rounded-xl border border-slate-700 bg-[#07111f] px-3 text-left text-[11px] font-bold text-cyan-200">{showAnalytics?"Hide detailed charts":"View collection and occupancy charts"} →</button></div>
    <div className={`gap-4 xl:grid-cols-[1.55fr_.65fr] ${showAnalytics?"grid":"hidden lg:grid"}`}>
      <Card><Header eyebrow="Financial performance" title="Revenue & collections" detail="Posted charges compared with payments received." action={<button type="button" onClick={() => nav("/pm/payments")} className="text-[10px] font-black text-cyan-300">Open ledger →</button>} /><div className="grid gap-3 p-4 sm:grid-cols-3">{[["Collected", financials.month_revenue, "emerald"], ["Collection rate", `${financials.collection_rate || 0}%`, "cyan"], ["Outstanding", financials.outstanding_balance, "amber"]].map(([label, value, tone], index) => <div key={label} className={`rounded-2xl border p-3 ${tones[tone]}`}><div className="text-[9px] font-black uppercase tracking-wider opacity-75">{label}</div><div className="mt-2 text-xl font-black text-white">{index === 1 ? value : money(value)}</div></div>)}</div><div className="h-52 px-2 pb-3 sm:h-60 sm:px-4"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><defs><linearGradient id="pmPayments" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#34d399" stopOpacity={0.38} /><stop offset="100%" stopColor="#34d399" stopOpacity={0} /></linearGradient><linearGradient id="pmCharges" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#22d3ee" stopOpacity={0.24} /><stop offset="100%" stopColor="#22d3ee" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="rgba(148,163,184,.09)" vertical={false} /><XAxis dataKey="month" stroke="#64748b" tickLine={false} axisLine={false} fontSize={10} /><YAxis stroke="#64748b" tickLine={false} axisLine={false} fontSize={9} tickFormatter={(value) => `$${Math.round(value / 1000)}k`} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="charges" name="Charges" stroke="#22d3ee" strokeWidth={2} fill="url(#pmCharges)" /><Area type="monotone" dataKey="payments" name="Payments" stroke="#34d399" strokeWidth={2.5} fill="url(#pmPayments)" /></AreaChart></ResponsiveContainer></div></Card>
      <Card><Header eyebrow="Portfolio utilization" title="Occupancy" detail={`${kpis.occupied_units || 0} occupied · ${Math.max(0, Number(kpis.units || 0) - Number(kpis.occupied_units || 0))} available`} action={<button type="button" onClick={() => nav("/pm/settings?view=messages&tab=occupancy")} className="text-[10px] font-black text-fuchsia-300">Records →</button>} /><div className="relative mx-auto h-52 max-w-[270px]"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={occupancyData} dataKey="value" nameKey="name" innerRadius={66} outerRadius={88} paddingAngle={4} startAngle={90} endAngle={-270} stroke="none"><Cell fill="#d946ef" /><Cell fill="#172033" /></Pie><Tooltip formatter={(value, name) => [`${value} units`, name]} contentStyle={{ background: "#020611", border: "1px solid rgba(217,70,239,.25)", borderRadius: 12, fontSize: 11 }} /></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 grid place-items-center"><div className="text-center"><div className="text-4xl font-black text-white">{kpis.occupancy_rate || 0}%</div><div className="mt-1 text-[9px] font-black uppercase tracking-[.15em] text-fuchsia-300">Occupied</div></div></div></div><div className="grid grid-cols-2 gap-2 px-4 pb-4"><button type="button" onClick={() => nav("/pm/leasing")} className={`rounded-xl border p-3 text-left ${tones.cyan}`}><div className="text-lg font-black">{kpis.active_leads || 0}</div><div className="text-[9px] uppercase opacity-60">Active leads</div></button><button type="button" onClick={() => nav("/pm/settings?view=make-ready")} className={`rounded-xl border p-3 text-left ${tones.violet}`}><div className="text-lg font-black">{kpis.make_ready || 0}</div><div className="text-[9px] uppercase opacity-60">Make ready</div></button></div></Card>
    </div>

    <div className="lg:hidden"><button type="button" onClick={()=>setShowDetailedWork(x=>!x)} className="min-h-10 w-full rounded-xl border border-slate-700 bg-[#07111f] px-3 text-left text-[11px] font-bold text-cyan-200">{showDetailedWork?"Hide operational detail":"See schedule, work orders and detailed alerts"} →</button></div>
    <div className={`gap-4 xl:grid-cols-3 ${showDetailedWork?"grid":"hidden lg:grid"}`}>
      <Card><Header eyebrow="Today & next 7 days" title="Operations schedule" detail={`${schedule.today_count || 0} today · ${schedule.week_count || 0} this week`} action={<button type="button" onClick={() => nav("/pm/calendar")} className="text-[10px] font-black text-cyan-300">Calendar →</button>} /><div className="space-y-2 p-3">{schedule.items?.length ? schedule.items.slice(0, 6).map((item) => <button key={item.id} type="button" onClick={() => nav(item.href)} className="flex w-full items-center gap-3 rounded-2xl border border-white/[.07] bg-black/20 p-3 text-left transition hover:border-cyan-400/25"><div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${item.date === new Date().toISOString().slice(0, 10) ? tones.fuchsia : tones.cyan}`}><div className="text-center"><div className="text-[8px] font-black uppercase">{new Date(`${item.date}T12:00:00`).toLocaleDateString(undefined, { month: "short" })}</div><div className="text-base font-black leading-4">{new Date(`${item.date}T12:00:00`).getDate()}</div></div></div><div className="min-w-0 flex-1"><div className="truncate text-xs font-black text-white">{item.title}</div><div className="mt-1 truncate text-[10px] text-slate-500">{item.subtitle}</div></div><ChevronRight className="h-4 w-4 shrink-0 text-slate-600" /></button>) : <Empty>No scheduled work, project deadlines, lease expirations, or document dates in the next seven days.</Empty>}</div></Card>
      <Card><Header eyebrow="Maintenance control" title="Active work orders" detail="Priority work stays visible until completed." action={<button type="button" onClick={() => nav("/pm/work-orders")} className="text-[10px] font-black text-amber-300">View all →</button>} /><div className="space-y-2 p-3">{data?.active_work_orders?.length ? data.active_work_orders.map((item) => <button key={item.id} type="button" onClick={() => nav(item.href)} className="w-full rounded-2xl border border-white/[.07] bg-black/20 p-3 text-left hover:border-amber-400/25"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate text-xs font-black text-white">{item.title}</div><div className="mt-1 truncate text-[10px] text-slate-500">{item.property_name}{item.unit_label ? ` · ${item.unit_label}` : ""}</div></div><span className={`rounded-full border px-2 py-1 text-[8px] font-black ${["URGENT", "EMERGENCY"].includes(item.priority) ? tones.rose : item.priority === "HIGH" ? tones.amber : tones.cyan}`}>{words(item.priority)}</span></div><div className="mt-2 flex items-center justify-between text-[9px]"><span className="text-slate-500">{words(item.status)}</span><span className="font-black text-slate-300">{item.scheduled_for ? new Date(item.scheduled_for).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "Not scheduled"}</span></div></button>) : <Empty>No active work orders.</Empty>}</div></Card>
      <Card><Header eyebrow="Executive attention" title="Needs your next action" detail="Cases, replies, paperwork, and blocked work." action={<span className={`rounded-full border px-2.5 py-1 text-[9px] font-black ${nonZeroAttention.length ? tones.rose : tones.emerald}`}>{nonZeroAttention.length ? `${nonZeroAttention.length} queues` : "All clear"}</span>} /><div className="space-y-2 p-3">{nonZeroAttention.length ? nonZeroAttention.map((item) => <button key={item.key} type="button" onClick={() => nav(item.href)} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition hover:brightness-125 ${tones[item.tone] || tones.cyan}`}><div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-current/15 bg-black/20 text-base font-black">{item.count}</div><div className="min-w-0 flex-1"><div className="text-xs font-black text-white">{item.label}</div><div className="mt-0.5 truncate text-[9px] opacity-55">{item.detail}</div></div><ChevronRight className="h-4 w-4 opacity-45" /></button>) : <Empty>No urgent work, overdue projects, open cases, or waiting replies.</Empty>}</div></Card>
    </div>

    <div className="grid gap-4 lg:grid-cols-4">
      <button type="button" onClick={() => nav("/pm/leasing?focus=section8")} className={`rounded-[22px] border p-4 text-left ${tones.violet}`}><div className="flex items-center justify-between"><ClipboardList className="h-5 w-5" /><span className="text-2xl font-black text-white">{section8.attention || 0}</span></div><div className="mt-3 text-sm font-black text-white">Section 8 follow-up</div><p className="mt-1 text-[10px] leading-4 opacity-60">{section8.pending_packets || 0} packets · {section8.pending_documents || 0} documents · {section8.waiting_responses || 0} replies</p></button>
      <button type="button" onClick={() => nav("/pm/settings?view=messages&tab=occupancy&case=collections")} className={`rounded-[22px] border p-4 text-left ${tones.amber}`}><div className="flex items-center justify-between"><WalletCards className="h-5 w-5" /><span className="text-2xl font-black text-white">{cases.collections || 0}</span></div><div className="mt-3 text-sm font-black text-white">Collections & payment plans</div><p className="mt-1 text-[10px] leading-4 opacity-60">{cases.payment_plans || 0} payment plans · {money(financials.outstanding_balance)} outstanding</p></button>
      <button type="button" onClick={() => nav("/pm/settings?view=leads&connect=email")} className={`rounded-[22px] border p-4 text-left ${email.pm_routing_enabled ? tones.emerald : tones.fuchsia}`}><div className="flex items-center justify-between"><Mail className="h-5 w-5" /><span className="rounded-full border border-current/20 px-2 py-1 text-[8px] font-black">{email.pm_routing_enabled ? "CONNECTED" : "SET UP"}</span></div><div className="mt-3 text-sm font-black text-white">Email intelligence</div><p className="mt-1 text-[10px] leading-4 opacity-60">Route Outlook leads, Section 8, collections, tenant, and vendor mail into the right PM queue.</p></button>
      <button type="button" onClick={() => nav(firstProperty ? `${firstProperty.href}?tab=documents` : "/pm/properties")} className={`rounded-[22px] border p-4 text-left ${tones.cyan}`}><div className="flex items-center justify-between"><FileSearch className="h-5 w-5" /><span className="text-2xl font-black text-white">{data?.documents?.ownership_records || 0}</span></div><div className="mt-3 text-sm font-black text-white">Property records</div><p className="mt-1 text-[10px] leading-4 opacity-60">Upload deeds and ownership records now, or start a source-verified retrieval request with SYNC.</p></button>
    </div>

    <div className="grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
      <Card><Header eyebrow="Portfolio snapshot" title="Property health & occupancy" detail="Open a property for units, residents, work, projects, and records." action={<button type="button" onClick={() => nav("/pm/properties")} className="text-[10px] font-black text-cyan-300">All properties →</button>} /><div className="grid gap-2 p-3 sm:grid-cols-2 xl:grid-cols-3">{data?.properties?.length ? data.properties.map((property) => <button key={property.id} type="button" onClick={() => nav(property.href)} className="rounded-2xl border border-white/[.07] bg-black/20 p-3 text-left hover:border-cyan-400/30"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate text-xs font-black text-white">{property.name}</div><div className="mt-1 truncate text-[9px] text-slate-500">{property.address}</div></div><span className={`rounded-full border px-2 py-1 text-[8px] font-black ${property.status === "AT_RISK" ? tones.rose : property.status === "WATCH" ? tones.amber : tones.emerald}`}>{words(property.status)}</span></div><div className="mt-3 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: `${property.occupancy_rate}%` }} /></div><span className="text-[9px] font-black text-white">{property.occupancy_rate}%</span></div></button>) : <div className="sm:col-span-2 xl:col-span-3"><Empty>No properties yet. Add the first property to activate portfolio intelligence.</Empty></div>}</div></Card>
      <Card className="overflow-hidden bg-[radial-gradient(circle_at_80%_10%,rgba(139,92,246,.2),transparent_35%),#07111f]"><div className="p-5"><div className="grid h-11 w-11 place-items-center rounded-2xl border border-violet-300/25 bg-violet-500/10"><Sparkles className="h-5 w-5 text-violet-200" /></div><div className="mt-4 text-[9px] font-black uppercase tracking-[.2em] text-violet-300">SYNC document assistant</div><h2 className="mt-2 text-xl font-black text-white">Find or organize a recorded deed</h2><p className="mt-2 text-xs leading-5 text-slate-400">Upload the deed to the property record, or ask SYNC to organize a public-record request. Online retrieval depends on the county recorder’s access, fees, and verification requirements; sources should be shown before a document is saved or sent.</p><div className="mt-4 grid gap-2"><button type="button" onClick={() => nav("/sync?prompt=I%20need%20help%20finding%20or%20requesting%20a%20recorded%20deed%20for%20a%20property%20and%20organizing%20it%20for%20Section%208.")} className="min-h-10 rounded-xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 text-xs font-black text-white">Ask SYNC about a deed</button><button type="button" onClick={() => nav(firstProperty ? `${firstProperty.href}?tab=documents` : "/pm/properties")} className="min-h-10 rounded-xl border border-white/10 px-4 text-xs font-black text-slate-200">Upload to property record</button></div></div></Card>
    </div>
    </div>
    <QuickOperations open={operationsOpen} onClose={() => setOperationsOpen(false)} navigate={nav} firstProperty={firstProperty} />
  </main></PMShell>;
}
