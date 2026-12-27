import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, CheckCircle2, CreditCard, ExternalLink, FileText, Landmark, LockKeyhole, RefreshCw, ShieldAlert } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import PMShell from "../components/pm/PMShell";
import PaymentMigrationChecklist from "../components/payments/PaymentMigrationChecklist";
import "./PMCollectionPhone.css";

const OPTIONS = [
  { value: "STRIPE_CONNECT", label: "Connect my bank for SyncWorks payments", sub: "Stripe handles secure verification and direct deposits; no bank details are stored by SyncWorks.", icon: Landmark },
  { value: "EXTERNAL", label: "Keep my current payment processor", sub: "Continue using your processor while you organize records in SyncWorks. Automatic fee splitting and syncing are not enabled.", icon: CreditCard },
  { value: "MANUAL", label: "Cash, checks and manual payments", sub: "Record verified receipts through the PM ledger; no automatic processor fees or rent transfers.", icon: FileText },
];
const input = "mt-1 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 text-sm text-white outline-none focus:border-cyan-300";
const errorText = (e) => e?.response?.data?.detail || Object.values(e?.response?.data || {}).flat().join(" · ") || e.message || "Request unsuccessful.";

export default function PMCollectionSetup() {
  const nav = useNavigate();
  const { activeBusinessId } = useAuth();
  const businessId = activeBusinessId ? String(activeBusinessId) : "";
  const headers = businessId ? { "X-Business-Id": businessId } : {};
  const [setup, setSetup] = useState(null);
  const [stripe, setStripe] = useState(null);
  const [method, setMethod] = useState("UNCONFIGURED");
  const [externalName, setExternalName] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [trustReviewed, setTrustReviewed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [step,setStep]=useState("method");
  const [payer,setPayer]=useState("BUSINESS");
  const [policyAvailable,setPolicyAvailable]=useState(false);

  const refresh = useCallback(async () => {
    if (!businessId) return;
    setLoading(true); setError(""); setPolicyAvailable(false);
    try {
      const [status, connect] = await Promise.all([
        api.get("/pm-collection/setup/", { headers }),
        api.get("/connect/express/status/", { headers }).catch(e => ({ data: { error: errorText(e), connected: false } })),
      ]);
      const data = status.data || {};
      setSetup(data);
      setPolicyAvailable(["BUSINESS","TENANT"].includes(data.processing_fee_payer));
      setPayer(data.processing_fee_payer==="TENANT"?"TENANT":"BUSINESS");
      setMethod(data.method || "UNCONFIGURED");
      setExternalName(data.external_provider_name || "");
      setExternalUrl(data.external_provider_url || "");
      setTrustReviewed(Boolean(data.trust_account_reviewed));
      setStripe(connect.data || null);
    } catch(e) { setError(errorText(e)); }
    finally { setLoading(false); }
  }, [businessId]);

  useEffect(() => { refresh(); }, [refresh]);

  async function save() {
    if (!businessId || saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const r = await api.patch("/pm-collection/setup/", {
        method,
        external_provider_name: method === "EXTERNAL" ? externalName.trim() : "",
        external_provider_url: method === "EXTERNAL" ? externalUrl.trim() : "",
        trust_account_reviewed: trustReviewed,
        ...(policyAvailable?{processing_fee_payer:payer}:{}),
      }, { headers });
      setSetup(r.data);
      setTrustReviewed(Boolean(r.data.trust_account_reviewed));
      setNotice("Payment preferences saved. Rent collection is NOT yet enabled.");
    } catch(e) { setError(errorText(e)); }
    finally { setSaving(false); }
  }

  async function connectStripe() {
    if (!businessId || connecting) return;
    setConnecting(true); setError(""); setNotice("");
    try {
      if (method !== "STRIPE_CONNECT") {
        await api.patch("/pm-collection/setup/", { method: "STRIPE_CONNECT" }, { headers });
      }
      const r = await api.post("/connect/express/start/", {return_to:"/pm/payment-setup"}, { headers });
      const url = String(r.data?.url || "");
      if (!url.startsWith("https://connect.stripe.com/")) throw new Error("Unexpected payment onboarding address.");
      window.location.assign(url);
    } catch(e) { setError(errorText(e)); setConnecting(false); }
  }

  const connectedReady = Boolean(stripe?.charges_enabled && stripe?.payouts_enabled);
  return <PMShell>
    <div data-pm-owner-specialty="payment" className="pm-payment-steps"><style>{`.pm-payment-steps{display:flex;flex-direction:column;gap:8px;padding:12px;min-height:0;color:var(--pm-ui-ink,inherit)}.pm-payment-steps [hidden]{display:none!important}.pm-payment-steps>div{padding:10px 14px!important}.pm-payment-steps h1{font-size:20px!important}.pm-payment-steps h2{font-size:16px!important}.pm-payment-steps p{line-height:1.4!important}.pm-payment-steps .pm-setup-tabs{display:flex;flex-wrap:wrap;gap:6px;padding:0!important}.pm-setup-tabs button{border:1px solid var(--sw-unified-border,#45524c);border-radius:10px;padding:8px 14px;background:var(--sw-unified-panel,#151d19);font-size:13px}.pm-setup-tabs button[aria-pressed=true]{border-color:var(--sw-unified-accent,#a8c5b5)}.pm-payment-steps .pm-method-options{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.pm-method-options label{padding:10px!important}.pm-payment-steps .pm-setup-summary{display:flex;justify-content:space-between;gap:8px;align-items:center}.pm-payment-steps .pm-setup-summary p{font-size:12px}.pm-payment-steps .pm-setup-summary button{flex:none;margin:0!important}@media(max-width:700px){.pm-payment-steps .pm-method-options{grid-template-columns:1fr}.pm-payment-steps .pm-setup-summary{display:block}}`}</style><style>{`.pm-payment-steps .pm-setup-summary,.pm-payment-steps>div[hidden],.pm-payment-steps>div[hidden="false"]{background:var(--sw-unified-panel,var(--pm-ui-surface))!important;border-color:var(--sw-unified-border,var(--pm-ui-border))!important;background-image:none!important}.pm-payment-steps>.pm-method-panel,.pm-payment-steps>.pm-bank-panel,.pm-payment-steps>.pm-review-panel{background:var(--sw-unified-panel,var(--pm-ui-surface))!important;background-image:none!important;border:1px solid var(--sw-unified-border,var(--pm-ui-border))!important;border-radius:12px!important}.pm-payment-steps .pm-setup-tabs button,.pm-payment-steps .pm-compact-action{min-height:34px!important;width:auto!important;padding:6px 12px!important;font-size:12px!important;border-radius:8px!important;background:var(--sw-unified-panel,var(--pm-ui-surface))!important;color:var(--pm-ui-ink,inherit)!important;border:1px solid var(--sw-unified-border,var(--pm-ui-border))!important}.pm-payment-steps .pm-setup-tabs button[aria-pressed=true],.pm-payment-steps .pm-compact-action:not(:disabled):hover{border-color:var(--sw-unified-accent,var(--pm-ui-accent))!important}.pm-payment-steps .pm-method-options label{padding:9px!important;border-radius:10px!important;gap:8px!important}.pm-payment-steps .pm-method-options label span span:first-child{font-size:13px!important}.pm-payment-steps .pm-method-options label span span:last-child{font-size:11px!important;opacity:.8}.pm-payment-steps .pm-action-footer{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}.pm-payment-steps .pm-setup-summary div.text-xs{color:var(--pm-ui-accent,inherit)!important}.pm-payment-steps .pm-fee-panel>button{justify-self:end;width:auto!important}.pm-payment-steps .pm-review-panel .rounded-xl{background:transparent!important;border:1px solid var(--sw-unified-border,var(--pm-ui-border))}.pm-payment-steps .pm-review-panel .rounded-xl span{color:var(--pm-ui-accent,inherit)!important}`}</style><style>{`.pm-payment-steps{gap:6px!important;padding:8px 12px!important}.pm-payment-steps .pm-setup-summary{border-radius:12px!important}.pm-payment-steps .pm-setup-summary h1{margin:0!important}.pm-payment-steps .pm-method-options label,.pm-fee-choice{background:var(--sw-unified-panel,var(--pm-ui-surface))!important;border:1px solid var(--sw-unified-border,var(--pm-ui-border))!important;color:var(--pm-ui-ink,inherit)!important}.pm-payment-steps .pm-method-options label:has(input:checked),.pm-fee-choice[data-selected=true]{border-color:var(--sw-unified-accent,var(--pm-ui-accent))!important}.pm-payment-steps input[type=radio]{accent-color:var(--pm-ui-accent)}.pm-payment-steps .pm-method-options svg,.pm-payment-steps .pm-method-options label span{color:inherit!important}.pm-fee-panel{border:1px solid var(--sw-unified-border,var(--pm-ui-border));border-radius:12px;padding:12px;background:var(--sw-unified-panel,var(--pm-ui-surface));display:grid;gap:8px}.pm-fee-panel p{font-size:12px}.pm-fee-panel legend{font-size:13px;font-weight:700;margin-bottom:6px}.pm-fee-choice{display:flex;gap:8px;align-items:center;padding:8px;border-radius:8px;margin-bottom:4px}.pm-fee-panel button{border:1px solid var(--pm-ui-accent);border-radius:8px;padding:8px}.pm-fee-panel button:disabled{opacity:.5}[data-pm-command-shell][data-pm-route="/pm/payment-setup"] .pm-theme-portfolio-header{display:none!important}`}</style>
      <div className="pm-setup-summary rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/10 via-slate-950 to-indigo-500/10 p-5">
        <div><div className="text-xs font-black uppercase tracking-[.15em] text-cyan-200">Property Management / Payments</div>
        <h1 className="mt-2 text-2xl font-black">How should rent payments reach you?</h1>
        <p className="mt-2 text-sm leading-6 text-slate-300">Configure collection for the authorized receiving business. Bank details stay with the payment provider.</p>
        </div><button type="button" onClick={()=>nav("/pm/payments")} className="pm-compact-action mt-3 min-h-10 rounded-xl border border-slate-700 px-3 text-xs font-black text-cyan-200">Back to rent ledger</button>
      </div>
      {!businessId ? <div role="alert" className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
        Choose a linked Business profile before connecting payment processing. PM workspaces and business accounts aren't automatically interchangeable; we must confirm which legal entity owns the receiving account. <button type="button" className="underline" onClick={()=>nav("/sbo")}>Open Business</button>.
      </div> : null}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm leading-6 text-amber-100">
        <ShieldAlert className="mr-2 inline h-4 w-4"/>
        Online tenant rent collection is currently <strong>disabled</strong> pending processor, ledger and legal verification. No fees or payments are collected here.
      </div>
      {error ? <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{error}</p> : null}
      {notice ? <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">{notice}</p> : null}
      <div className="pm-setup-tabs" role="group" aria-label="Payment setup sections">{[["method","Payment method"],["verify","Bank verification"],["fees","Fee rules"],["migration","Migration"],["review","Requirements"]].map(([id,label])=><button key={id} type="button" aria-pressed={step===id} onClick={()=>setStep(id)}>{label}</button>)}</div>
      <div hidden={step!=="method"} className="pm-method-panel rounded-2xl border border-slate-800 bg-slate-950/80 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-black">1. Choose your payment method</h2><button type="button" onClick={refresh} disabled={!businessId||loading} className="pm-compact-action inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-700 px-3 text-xs font-bold"><RefreshCw size={15}/> Refresh</button></div>
        <div className="pm-method-options mt-3 grid gap-3">
          {OPTIONS.map(({value,label,sub,icon:Icon})=><label key={value} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${method===value?"border-cyan-400 bg-cyan-500/10":"border-slate-700 bg-slate-900/50"}`}>
            <input type="radio" className="mt-1 h-4 w-4 accent-cyan-400" name="payment-setup" checked={method===value} disabled={!businessId||loading} onChange={()=>setMethod(value)}/>
            <Icon size={19} className="mt-0.5 shrink-0 text-cyan-200"/>
            <span className="min-w-0"><span className="block text-sm font-black text-white">{label}</span><span className="mt-1 block text-xs leading-5 text-slate-400">{sub}</span></span>
          </label>)}
        </div>
        {method==="EXTERNAL" ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-bold text-slate-300">Existing provider (required)<input className={input} value={externalName} maxLength={100} onChange={e=>setExternalName(e.target.value)} placeholder="Square / PayPal / merchant bank"/></label>
          <label className="text-xs font-bold text-slate-300">Official provider website (optional)<input className={input} value={externalUrl} maxLength={500} onChange={e=>setExternalUrl(e.target.value)} placeholder="https://your-processor.com"/></label>
          <p className="sm:col-span-2 text-xs text-slate-400">This is internal setup information only; we do not automatically collect, link tenant accounts, send money, or import transactions from this provider yet.</p>
        </div> : null}
        <div className="pm-action-footer"><button type="button" onClick={save} disabled={!businessId||saving||loading||method==="UNCONFIGURED"} className="pm-compact-action disabled:opacity-40">{saving?"Saving…":"Save payment preference"}</button></div>
      </div>
      {method==="STRIPE_CONNECT" ? <div hidden={step!=="verify"} className="pm-bank-panel rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-4 sm:p-5">
        <h2 className="text-lg font-black">2. Verify the bank receiving rent</h2>
        <p className="mt-2 text-sm leading-6 text-slate-300">Stripe handles identity verification and securely links the bank account. SyncWorks only receives account status; it does not store your routing or account number.</p>
        <p className="mt-2 text-xs leading-5 text-amber-200">This currently creates or continues a SyncWorks-linked Stripe Express account. If you already use a separate Stripe or Square merchant account, keep your existing provider selected until a supported account-linking migration is available.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {connectedReady ? <CheckCircle2 size={19} className="text-emerald-300"/> : <LockKeyhole size={19} className="text-amber-200"/>}
          <span>{connectedReady?"Stripe reports charges and payouts enabled":"Stripe account is not yet fully verified for charges and payouts"}</span>
        </div>
        {stripe?.error ? <p className="mt-2 text-xs text-amber-200">Status check: {stripe.error}</p> : null}
        <button type="button" disabled={!businessId||connecting} onClick={connectStripe} className="pm-compact-action mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-400 px-4 text-sm font-black text-slate-950 disabled:opacity-40"><Building2 size={17}/>{connecting?"Opening Stripe…":connectedReady?"Review connected Stripe account":"Connect bank securely with Stripe"}<ExternalLink size={14}/></button>
        <label className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-300">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-cyan-400" checked={trustReviewed} onChange={e=>setTrustReviewed(e.target.checked)}/>
          I have reviewed the required rent-collection or trust account arrangements for this legal entity. This acknowledgement does not replace broker, legal or processor verification.
        </label>
        <p className="mt-2 text-xs text-slate-400">Bank-connection completion alone does not unlock tenant checkout.</p><div className="pm-action-footer"><button type="button" className="pm-compact-action" disabled={!businessId||saving||loading} onClick={save}>Save verification preference</button></div>
      </div> : null}
      {step==="verify"&&method!=="STRIPE_CONNECT"?<p>Choose Stripe Connect in Payment method to configure bank verification.</p>:null}
      <section hidden={step!=="fees"} className="pm-fee-panel"><h2>Transaction fee policy</h2><p>Fixed $1 SyncWorks fee per eligible successful online PM transaction, including rent, applications and deposits. Manual recording remains free. Live collection is disabled.</p><fieldset disabled={!policyAvailable||loading||saving}><legend>Processing fee responsibility</legend>{[["BUSINESS","Business pays processing costs"],["TENANT","Tenant pays eligible processing costs"]].map(([value,label])=><label key={value} className="pm-fee-choice" data-selected={payer===value}><input type="radio" name="pm-fee-payer" checked={payer===value} onChange={()=>setPayer(value)}/>{label}</label>)}</fieldset><p>Tenant-paid fees require method-specific and housing-assistance eligibility verification.</p>{!policyAvailable?<p role="status">Fee preferences are not yet available from the server.</p>:null}<button type="button" onClick={save} disabled={!businessId||!policyAvailable||saving||loading}>Save preferences</button></section><div hidden={step!=="migration"}><PaymentMigrationChecklist businessId={businessId} isPM /></div>
      <div hidden={step!=="review"} className="pm-review-panel rounded-2xl border border-slate-800 bg-slate-950/70 p-4 sm:p-5">
        <h2 className="text-lg font-black">What happens next?</h2>
        <div className="mt-3 space-y-2 text-sm text-slate-300">
          {[
            "Verify the legal PM/landlord entity, bank ownership and any required trust account.",
            "Choose ACH/card economics so neither SyncWorks nor the PM unexpectedly subsidizes processing.",
            "Reconcile tenant rent, separately earned $1 fees, failed/returned payments and connected-account transfers.",
            "Only then activate tenant payment links, automatic reminders, receipts and payouts."
          ].map((item,i)=><div key={item} className="flex gap-3 rounded-xl bg-slate-900/60 p-3"><span className="font-black text-cyan-200">{i+1}.</span>{item}</div>)}
        </div>
        <p className="mt-3 text-xs text-slate-500">Proposed rent collection fee: $1 per eligible successful online payment, subject to compliance and fee-payer verification. No $1 charge is being collected by this setup screen.</p>
      </div>
    </div>
  </PMShell>;
}
