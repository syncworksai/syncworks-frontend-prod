// src/pages/InvestorDashboard.jsx
import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api/client";
import ModeBar from "../components/ModeBar";
import Button from "../components/ui/Button";

import "./PropertyPortalPhone.css";
import {useAuth} from "../auth/AuthContext";
import {propertyPortalReturn} from "./propertyPortalReturn.mjs";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import {useAnchoredPhoneDrawer} from "../components/shell/useAnchoredPhoneDrawer";
import InvestorInbox from "../components/investor/InvestorInbox";

function Pill({ children, tone = "slate" }) {
  const cls =
    tone === "purple"
      ? "border-fuchsia-500/40 text-fuchsia-200 bg-fuchsia-500/10"
      : tone === "cyan"
      ? "border-cyan-500/40 text-cyan-200 bg-cyan-500/10"
      : tone === "emerald"
      ? "border-emerald-500/40 text-emerald-200 bg-emerald-500/10"
      : tone === "amber"
      ? "border-amber-500/40 text-amber-200 bg-amber-500/10"
      : tone === "rose"
      ? "border-rose-500/40 text-rose-200 bg-rose-500/10"
      : "border-slate-700 text-slate-300 bg-slate-950/40";

  return (
    <span className={`inline-flex items-center px-2 py-1 rounded-full border text-[11px] ${cls}`}>
      {children}
    </span>
  );
}

function Card({ title, subtitle, right, children }) {
  return (
    <div className="investor-portal-card rounded-xl border p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-slate-100">{title}</div>
          {subtitle ? <div className="text-xs text-slate-400 mt-1">{subtitle}</div> : null}
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
      <div className="mt-4">{children}</div>
    </div>
  );
}

export default function InvestorDashboard() {
  const nav = useNavigate();
  const location=useLocation();const {availableModes,isAuthed}=useAuth();
  const goBack=()=>nav(propertyPortalReturn(location.state?.returnTo,isAuthed?availableModes:{CUSTOMER:true}));
  const phone=useCustomerPhoneMode(),screen=useRef(null);
  useAnchoredPhoneDrawer(screen,phone);

  const [view,setView]=useState("overview");
  const [page,setPage]=useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [data, setData] = useState(null);

  async function loadDashboard() {
    setLoading(true);
    setErr("");
    try {
      const r = await api.get("/investor/dashboard/", phone?{timeout:15000}:undefined);
      setData(r.data);
    } catch (e) {
      setData(null);
      setErr(e?.response?.data?.detail || e?.message || "Failed to load property-owner dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div data-property-portal="investor" data-portal-phone={phone?"true":undefined} className="sw-investor-workspace text-slate-100" style={{background:"var(--sw-unified-panel, #111820)"}}>
      <ModeBar
        title="Property Owner / Partner"
        subtitle="Your portfolio view • Updates • PM Inbox"
        rightActions={
          <div className="flex gap-2 flex-wrap">
            <Button tone="cyan" onClick={() => nav("/investor/properties")}>Managed Properties & Payouts</Button>
            <Button tone="slate" onClick={loadDashboard} disabled={loading}>
              Refresh
            </Button>
            <Button tone="slate" onClick={() => nav("/customer")}>
              Home
            </Button>
          </div>
        }
      />

      <main ref={screen} className="property-portal-screen max-w-6xl mx-auto px-3 py-2 space-y-2"><style>{`.sw-investor-workspace{min-height:0;color:var(--sw-unified-ink,#edf3f6)}.sw-investor-workspace [hidden]{display:none!important}.sw-investor-workspace .investor-portal-card{background:var(--sw-unified-panel,#151d25);border-color:var(--sw-unified-border,#45525c);padding:12px}.investor-tabs,.investor-pager{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.investor-pager{justify-content:space-between}.investor-tabs button,.investor-pager button{min-height:44px;border:1px solid var(--sw-unified-border,#45525c);border-radius:9px;padding:6px 10px;background:var(--sw-unified-panel,#151d25);font-size:13px}.investor-tabs button[aria-pressed=true]{border-color:var(--sw-unified-accent,#aac5ce)}.investor-pager button:disabled{opacity:.45}`}</style><div className="portal-page-heading flex items-center justify-between gap-2"><h1 className="text-xl font-bold">Owner portfolio</h1><Button tone="slate" onClick={loadDashboard} disabled={loading}>Refresh</Button></div><nav className="investor-tabs" aria-label="Investor workspace">{[["overview","Overview"],["properties","Properties"],["inbox","Messages"]].map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>{setView(id);setPage(0)}}>{label}</button>)}{!(phone&&view==="overview")?<button type="button" onClick={()=>nav("/investor/properties")}>Payouts &amp; statements</button>:null}<button type="button" onClick={phone?goBack:()=>nav("/customer")}>{phone?"Back":"Personal"}</button></nav>
        {err ? (
          <div className="text-sm text-red-300 bg-red-900/20 border border-red-800 rounded-2xl p-3">
            {err}
            <div className="mt-2 text-xs text-slate-300">
              If your property records are not linked, use the invitation code sent by your management company.
            </div>
          </div>
        ) : null}

        {phone&&view==="overview"?<section className="portal-compact-summary" role="status"><strong>{loading?"Loading ownership records…":err?"Ownership records unavailable":Array.isArray(data?.properties)?`${data.properties.length} linked ${data.properties.length===1?"property":"properties"}`:"Ownership records unavailable"}</strong><p>{!loading&&!err&&Array.isArray(data?.properties)&&data.properties.length===0?"Link your portfolio using the invitation from management.":"Explore your authorized properties, statements and messages."}</p><button type="button" onClick={()=>nav("/investor/properties")}>Managed portfolio & statements</button></section>:null}
        {/* quick stats */}
        <div hidden={phone||view!=="overview"} className="grid grid-cols-2 md:grid-cols-3 gap-2">
          <Card title="Properties Linked" subtitle="Properties assigned to you by a PM" right={<Pill tone="cyan">Live</Pill>}>
            <div className="text-3xl font-semibold">
              {data?.properties ? String(data.properties.length) : loading ? "…" : "—"}
            </div>
            <div className="text-xs text-slate-500 mt-1">This comes from /investor/dashboard/</div>
          </Card>

          <Card title="Open Items" subtitle="Work orders / notices (future rollup)" right={<Pill tone="cyan">Queued</Pill>}>
            <div className="text-3xl font-semibold">—</div>
            <div className="text-xs text-slate-500 mt-1">Future: owner-level summaries for repairs, expenses and approvals.</div>
          </Card>

          <Card title="Statements" subtitle="Monthly statements (future)" right={<Pill tone="cyan">Queued</Pill>}>
            <div className="text-3xl font-semibold">—</div>
            <div className="text-xs text-slate-500 mt-1">Next: statement list + PDF export.</div>
          </Card>
        </div>

        {/* inbox (core build) */}
        <div hidden={view!=="inbox"}><InvestorInbox /></div>

        {/* properties list (light + clean) */}
        <div hidden={view!=="properties"}><Card title="Your Properties" subtitle="Read-only portfolio list from your property management records">
          {loading ? (
            <div className="text-sm text-slate-400">Loading…</div>
          ) : err ? <p>Property records unavailable. Refresh to retry.</p> : (data?.properties || []).length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-300">
              No properties linked yet. Once the PM links you to a property, it shows here and a thread appears in the Inbox.
            </div>
          ) : (
            <div className="space-y-2">
              {data.properties.slice(Math.min(page,Math.max(0,data.properties.length-1)),Math.min(page,Math.max(0,data.properties.length-1))+1).map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100 truncate">{p.name || `Property #${p.id}`}</div>
                    <div className="text-xs text-slate-400 mt-1">
                      {p.city ? `${p.city}, ` : ""}{p.state || ""} {p.zip || ""}
                    </div>
                  </div>
                  <div className="shrink-0 flex gap-2 items-center">
                    <Pill tone="emerald">Linked</Pill>
                  </div>
                </div>
              ))}
            </div>
          )}
        <nav className="investor-pager" aria-label="Property pages"><button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><span>{Math.min(page+1,Math.max(1,data?.properties?.length||0))} / {Math.max(1,data?.properties?.length||0)}</span><button disabled={page+1>=(data?.properties?.length||0)} onClick={()=>setPage(p=>p+1)}>Next</button></nav></Card></div>

        <div className="text-[11px] text-slate-500">
          Property Owner / Partner access is separate from PM company administration. Only authorized records are available here.
        </div>
      </main>
    </div>
  );
}
