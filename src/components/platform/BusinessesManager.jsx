import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import api from "../../api/client";
import { useNavigate } from "react-router-dom";
import useFounderAudience from "./useFounderAudience";
import FounderCommercialReview from "./FounderCommercialReview";
import {AudienceRow,DirectoryControls,DirectoryPages,ClassificationReview} from "./FounderAudienceDirectory";

const CHECK_LABELS = {
  email: "Business email (manual review)",
  phone: "Phone",
  identity: "Owner identity",
  business_details: "Business details",
  payment: "Payment",
  license: "License",
  insurance: "Insurance",
  background: "Background",
};
const FIELD_BY_CHECK = {
  email: "email_verified",
  phone: "phone_verified",
  identity: "identity_verified",
  business_details: "business_details_verified",
  payment: "payment_verified",
  license: "license_verified",
  insurance: "insurance_verified",
  background: "background_verified",
};

function VerificationQueue() {
  const [filter, setFilter] = useState("IN_REVIEW");
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");

  async function load(nextFilter = filter) {
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/identity/platform/verifications/?status=${encodeURIComponent(nextFilter)}`);
      setRows(Array.isArray(response?.data?.results) ? response.data.results : []);
      setCounts(response?.data?.counts || {});
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load verification queue.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(filter); }, [filter]);

  async function saveRow(row, patch) {
    const id = row?.business?.id;
    if (!id) return;
    setSaving(String(id));
    setError("");
    try {
      await api.patch(`/identity/platform/businesses/${id}/trust/`, patch);
      await load(filter);
    } catch (err) {
      setError(err?.response?.data?.detail || "Verification update failed.");
    } finally {
      setSaving("");
    }
  }

  return (
    <section className="mb-5 rounded-2xl border border-cyan-400/20 bg-gradient-to-br from-cyan-500/[.06] via-slate-950 to-violet-500/[.06] p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-cyan-100"><ShieldCheck className="h-5 w-5" /><span className="font-black">Business Verification Queue</span></div>
          <div className="mt-1 text-xs leading-5 text-slate-400">Review each check and log the evidence. Owner account email is verified separately by its account challenge. Business email checks here are manual review, not a confirmation code. A badge is never granted by self-report.</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {["IN_REVIEW", "VERIFIED", "REJECTED", "ALL"].map((value) => (
            <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-xl border px-3 py-2 text-xs font-black ${filter === value ? "border-cyan-300/40 bg-cyan-500/15 text-cyan-100" : "border-slate-800 bg-slate-950 text-slate-400"}`}>
              {value.replaceAll("_", " ")} {value !== "ALL" && counts[value] !== undefined ? `(${counts[value]})` : ""}
            </button>
          ))}
          <button type="button" onClick={() => load(filter)} className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-slate-300"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></button>
        </div>
      </div>

      {error ? <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-100">{error}</div> : null}

      <div className="mt-4 space-y-3">
        {rows.map((row) => (
          <article key={row.business.id} className="rounded-2xl border border-slate-800 bg-slate-950/80 p-4">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="text-base font-black text-white">{row.business.name}</div>
                  <span className="rounded-full border border-white/10 bg-white/[.04] px-2 py-1 text-[10px] font-black text-slate-300">{row.status?.replaceAll("_"," ")}</span>
                  <span className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-2 py-1 text-[10px] font-black text-cyan-100">{row.verified_count}/{row.total_checks} checks</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">Owner account email: {row.owner_account_email_verified?"Verified by account":"Not verified"} • {row.business.business_email || "No business email"} • {row.business.phone || "No phone"} • {[row.business.city, row.business.state].filter(Boolean).join(", ") || "No public location"}</div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {Object.entries(row.checks || {}).map(([key, value]) => (
                    <button key={key} type="button" disabled={saving === String(row.business.id)} onClick={() => saveRow(row, { [FIELD_BY_CHECK[key]]: !value })} className={`flex min-h-10 items-center gap-2 rounded-xl border px-3 text-left text-xs font-bold ${value ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-100" : "border-slate-800 bg-slate-900 text-slate-400"}`}>
                      {value ? <CheckCircle2 className="h-4 w-4" /> : <Clock3 className="h-4 w-4" />}{CHECK_LABELS[key] || key}
                    </button>
                  ))}
                </div>
                <textarea defaultValue={row.review_notes || ""} onBlur={(event) => { if (event.target.value !== (row.review_notes || "")) saveRow(row, { review_notes: event.target.value }); }} placeholder="Record evidence: how contact, owner identity and business details were reviewed (15+ characters)..." rows={2} className="mt-3 w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-100" />
                <div className="mt-2 text-[11px] leading-4 text-slate-400">{row.disclaimer} Notes save when you leave the field.</div>{!row.manual_review_ready&&<p className="mt-2 text-xs text-amber-200">A verified owner email, reviewed business email, owner identity, business details and review evidence are required before marking complete.</p>}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button type="button" disabled={saving === String(row.business.id)||!row.manual_review_ready} onClick={() => saveRow(row, { status: "VERIFIED" })} className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs font-black text-emerald-100"><CheckCircle2 className="mr-1 inline h-4 w-4" />Mark review complete</button>
                <button type="button" disabled={saving === String(row.business.id)} onClick={() => saveRow(row, { status: "REJECTED" })} className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-100"><XCircle className="mr-1 inline h-4 w-4" />Reject</button>
              </div>
            </div>
          </article>
        ))}
        {!loading && !rows.length ? <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-sm text-slate-400">No businesses in this verification view.</div> : null}
      </div>
    </section>
  );
}

export default function BusinessesManager() {
 const navigate=useNavigate();
 const directory=useFounderAudience("BUSINESSES");
 const [msg,setMsg]=useState("");
 const [err,setErr]=useState("");
 async function lock(id){
  const reason=window.prompt("Lock reason:","Past due billing");
  if(!reason)return;
  setMsg("");setErr("");
  try{await api.post(`/platform/businesses/${id}/lock/`,{reason});setMsg("Locked");directory.refresh()}catch{setErr("Lock failed.")}
 }
 async function unlock(id){
  if(!window.confirm("Unlock this business?"))return;
  setMsg("");setErr("");
  try{await api.post(`/platform/businesses/${id}/unlock/`);setMsg("Unlocked");directory.refresh()}catch{setErr("Unlock failed.")}
 }
 return <>
  <section className="sw-founder-outreach"><header><h2 className="text-lg font-black">Businesses</h2><p>Registered businesses, separate owner and business contact verification, membership and customer record counts.</p></header>
   <button type="button" onClick={()=>navigate("/platform?tab=broadcasts&audience=BUSINESSES")}>Message owners · one, multiple or all</button>
   {msg&&<p role="status">{msg}</p>}{err&&<p role="alert">{err}</p>}
   <DirectoryControls directory={directory} audience="BUSINESSES"/>
   <div className="sw-founder-audience-list">{directory.data?.results.map(row=><AudienceRow key={row.id} row={row} audience="BUSINESSES">
    <p>Billing: {row.billing_profile?row.billing_profile.is_locked?"Locked":"Not locked":"No billing profile"} · Card setup: {row.billing_profile?row.billing_profile.stripe_setup_complete?"Ready":"Not ready":"—"}</p>
    {row.billing_profile?.lock_reason&&<p>{row.billing_profile.lock_reason}</p>}
    {(row.billing_profile?.next_due_date||row.billing_profile?.grace_until)&&<p>Due: {row.billing_profile.next_due_date||"—"} · Grace: {row.billing_profile.grace_until||"—"}</p>}
    <FounderCommercialReview businessId={row.id}/>
    <ClassificationReview row={row} audience="BUSINESSES" onSaved={directory.refresh}/>
    <div className="sw-founder-outreach-options">
     <button type="button" onClick={()=>navigate(`/platform/business-assist?support_business=${row.id}`)}>Assist / Add Ticket</button>
     <button type="button" onClick={()=>navigate(`/platform/business-tech-board?support_business=${row.id}`)}>View Tech Board</button>
     <button type="button" disabled={!row.eligible} onClick={()=>navigate("/platform?tab=broadcasts&audience=BUSINESSES&target="+row.id)}>Prepare owner message</button>
     {row.billing_profile?.is_locked?<button type="button" onClick={()=>unlock(row.id)}>Unlock</button>:<button type="button" onClick={()=>lock(row.id)}>Lock</button>}
    </div>
   </AudienceRow>)}</div>
   {directory.data?.count===0&&<p>No matching businesses.</p>}<DirectoryPages directory={directory}/>
  </section>
  <VerificationQueue/>
 </>;
}
