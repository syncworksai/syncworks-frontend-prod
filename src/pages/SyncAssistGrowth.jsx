import React, { useEffect, useState } from "react";
import { ArrowLeft, Target, Copy, RefreshCcw, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";

const CAMPAIGN = [["Founder introduction","I’m building SyncWorks to help small business owners spend less time juggling work. What is the biggest administrative headache in your business?"],["Scheduling","How do you keep track of appointments when the phone keeps ringing? I’m looking for business owners willing to share their scheduling workflow."],["Customer follow-up","A missed follow-up can mean a missed opportunity. What system do you use to stay in touch with customers?"],["Behind the scenes","Building SyncWorks means listening to real businesses first. If you run a small business, I’d love to hear what you wish your software did better."],["Property operations","Property managers: what takes more time than it should — maintenance, communication, or rent tracking?"],["Founder invitation","I’m inviting a small group of business owners to explore SyncWorks and share feedback. Interested in seeing what we’re building?"],["Weekly conversation","What is one repetitive business task you would happily hand off? Tell me below."]];
const BASE = "/sync-ai/assist/pilot/growth/prospects/";
const NICHES = [["home_services", "Home services"], ["property_management", "Property management"], ["independent_services", "Independent services"]];
const STAGES = ["READY_FOR_REVIEW", "CONTACTED_MANUALLY", "RESPONDED", "DEMO_BOOKED", "TRIAL", "CLOSED_WON", "NOT_INTERESTED", "DO_NOT_CONTACT"];

export default function SyncAssistGrowth() {
  const navigate = useNavigate();
  const {user} = useAuth();
  const pilot = String(user?.email || "").trim().toLowerCase() === "jacoblord7@outlook.com";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("network");
  const [copied, setCopied] = useState("");
  const [contentDay,setContentDay] = useState(0);
  const [contentCopy,setContentCopy] = useState(false);
  const visible = (data?.prospects || []).filter(p => [p.company,p.niche,p.stage].join(" ").toLowerCase().includes(search.toLowerCase()));
  async function copyDraft(p) { try { await navigator.clipboard.writeText(p.draft); setCopied(p.prospect_id); } catch { setError("Copy unavailable. Select and copy the draft manually."); } }

  const [offer, setOffer] = useState(null);
  const [offerOpen, setOfferOpen] = useState(false);
  const [offerSaved, setOfferSaved] = useState("");
  const [form, setForm] = useState({company: "", niche: "home_services", website: "", public_contact: "", observation: "", channel: "EMAIL"});
  const field = (key, value) => setForm(v => ({...v, [key]: value}));
  async function refresh() {
    setBusy(true); setError("");
    try { const r = await api.get(BASE, {timeout: 15000}); setData(r.data); }
    catch (e) { setError(e?.response?.data?.detail || "Unable to load prospect queue."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (pilot) {
      refresh();
      api.get("/sync-ai/assist/pilot/growth/campaign/", {timeout: 15000}).then(r => setOffer(r.data.campaign)).catch(() => setError("Campaign settings unavailable; prospecting remains available."));
    }
  }, [pilot]);
  async function saveOffer(e) {
    e.preventDefault(); setBusy(true); setOfferSaved("");
    try {
      const r = await api.post("/sync-ai/assist/pilot/growth/campaign/", offer);
      setOffer(r.data.campaign);
      setOfferSaved("Saved for drafting only. Free access and checkout prices are unchanged.");
      setError("");
    } catch(err) { setError(err?.response?.data?.detail || "Unable to save campaign settings."); }
    finally { setBusy(false); }
  }
  async function add(e) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      const r = await api.post(BASE, form);
      setData(r.data); setView("network"); setForm(v => ({...v,company:"",website:"",public_contact:"",observation:""}));
    } catch(e) {setError(e?.response?.data?.detail || "Unable to create prospect.");}
    finally {setBusy(false);}
  }
  async function stage(id, value) {
    setBusy(true); setError("");
    try {const r=await api.post(BASE + encodeURIComponent(id) + "/stage/", {stage:value});setData(r.data);}
    catch(e) {setError(e?.response?.data?.detail || "Could not update prospect.");}
    finally {setBusy(false);}
  }
  return <main data-classic-specialty="assistant-growth" className="h-dvh overflow-hidden bg-[#020617] px-4 pb-24 pt-24 text-white">
    <div className="mx-auto flex h-full max-w-5xl flex-col overflow-hidden">
      <button type="button" onClick={()=>navigate("/sync/assist")} className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-700 px-4 text-sm"><ArrowLeft size={18}/> Control Center</button>
      <header className="shrink-0 rounded-2xl border border-cyan-400/30 bg-gradient-to-br from-[#082439] to-[#180d34] p-3">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[.16em] text-cyan-200"><Target size={18}/> SYNC Growth OS</div>
        <h1 className="mt-2 text-2xl font-black">My Network</h1>
        <p className="mt-1 hidden text-sm leading-6 text-slate-300 sm:block">Build a small-business outreach pipeline. Olivia prepares tailored introductions and tracks your progress, without sending unsolicited messages.</p>
        <p className="mt-1 flex items-center gap-2 text-xs font-bold text-amber-200"><ShieldCheck size={16}/> Draft-only · No automatic Messenger, email or calls</p>
      </header>
      {!pilot ? <p role="alert" className="mt-4 text-rose-200">Private pilot only.</p> : <>
        <nav aria-label="Growth workspace" className="my-2 flex shrink-0 flex-wrap gap-2">{[["network","My network"],["add","Add contact"],["offer","Campaign"],["content","Content studio"]].map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>setView(id)} className="rounded-xl border border-cyan-400/30 px-3 py-2 text-xs">{label}</button>)}<button type="button" onClick={()=>navigate("/sbo/growth")} className="rounded-xl border border-cyan-400/30 px-3 py-2 text-xs">Social connections</button><button type="button" onClick={()=>navigate("/customer/projects")} className="rounded-xl border border-cyan-400/30 px-3 py-2 text-xs">Projects</button></nav>
        {error && <p role="alert" className="mt-4 rounded-xl border border-rose-400/40 bg-rose-950/30 p-3 text-sm text-rose-200">{error}</p>}
        <div className="min-h-0 flex-1 overflow-y-auto"><section hidden={view!=="content"} className="mt-3 rounded-2xl border border-cyan-400/20 bg-slate-900/50 p-4"><h2 className="font-black">Naomi · Launch content</h2><p className="text-xs text-slate-400">Seven original starter drafts. Review before posting; no automatic publication or AI charges.</p><div className="my-3 flex flex-wrap gap-2">{CAMPAIGN.map((item,i)=><button key={i} type="button" aria-pressed={contentDay===i} onClick={()=>{setContentDay(i);setContentCopy(false);}} className="rounded-lg border border-slate-600 px-3 py-2 text-xs">Day {i+1}</button>)}</div><h3 className="font-bold">{CAMPAIGN[contentDay][0]}</h3><p className="my-3 whitespace-pre-wrap text-sm">{CAMPAIGN[contentDay][1]}{"\n\nhttps://syncworksapp.com"}</p><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(CAMPAIGN[contentDay][1]+"\n\nhttps://syncworksapp.com");setContentCopy(true);}catch{setError("Copy unavailable; select the text manually.");}}} className="rounded-xl border border-cyan-400/30 px-3 py-2 text-sm">{contentCopy?"Copied":"Copy post"}</button><button type="button" onClick={()=>navigate("/sbo/growth")} className="ml-2 rounded-xl border border-cyan-400/30 px-3 py-2 text-sm">Social publishing</button></section><section hidden={view!=="offer"} className="mt-4 rounded-2xl border border-emerald-400/20 bg-slate-900/50 p-4">
          <button type="button" aria-expanded={offerOpen} onClick={() => setOfferOpen(!offerOpen)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left font-black text-emerald-200">
            <span>Free-adoption campaign <span className="block text-xs font-normal text-slate-400">Edit the founding-business invitation · No automatic sends</span></span><span aria-hidden="true">{offerOpen ? "−" : "+"}</span>
          </button>
          {offerOpen && <form onSubmit={saveOffer} className="mt-3 space-y-3">
            {!offer && <p className="text-sm text-slate-300">Loading campaign settings…</p>}
            {offer && <>
              {[["name", "Campaign name", 100], ["offer", "Free offer wording", 700], ["call_to_action", "Invitation / call to action", 220]].map(([key,label,limit]) => <label key={key} className="block text-xs font-bold text-slate-300">{label}<textarea required rows={key==="offer"?3:2} maxLength={limit} value={offer[key]} onChange={e=>setOffer(v=>({...v,[key]:e.target.value}))} className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-950 p-3 text-sm text-white"/></label>)}
              <p className="text-xs leading-5 text-amber-200">This edits the campaign text only. It does not enable a 90-day trial, change Stripe pricing, send a message, or publish content.</p>
              <button disabled={busy} type="submit" className="min-h-11 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-5 text-sm font-black disabled:opacity-50">Save campaign wording</button>
              {offerSaved && <p role="status" className="text-xs text-emerald-200">{offerSaved}</p>}
            </>}
          </form>}
        </section>
        <section hidden={view!=="add"} className="mt-4 rounded-2xl border border-white/10 bg-slate-900/50 p-4">
          <h2 className="mb-3 font-black">Add a business contact</h2>
          <form onSubmit={add} className="space-y-3">
            <label className="block text-xs font-bold text-slate-300">Business name<input required maxLength={140} value={form.company} onChange={e=>field("company",e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950 p-3 text-white" placeholder="Business name"/></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-bold text-slate-300">Category<select value={form.niche} onChange={e=>field("niche",e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950 p-2">{NICHES.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
              <label className="block text-xs font-bold text-slate-300">Outreach channel<select value={form.channel} onChange={e=>field("channel",e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950 p-2">{["EMAIL","MESSENGER","PHONE","OTHER"].map(v=><option key={v}>{v}</option>)}</select></label>
            </div>
            <label className="block text-xs font-bold text-slate-300">Public website (optional)<input maxLength={300} value={form.website} onChange={e=>field("website",e.target.value)} type="url" placeholder="https://..." className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"/></label>
            <label className="block text-xs font-bold text-slate-300">Business email or public contact (optional)<input maxLength={220} value={form.public_contact} onChange={e=>field("public_contact",e.target.value)} placeholder="Business contact page or public company email" className="mt-1 min-h-11 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"/></label>
            <label className="block text-xs font-bold text-slate-300">Verified observation (optional)<textarea rows={2} maxLength={350} value={form.observation} onChange={e=>field("observation",e.target.value)} placeholder="Only include something you've actually observed about this business." className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"/></label>
            <button disabled={busy || !form.company.trim()} type="submit" className="min-h-12 w-full rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 px-4 font-black disabled:opacity-50">Create outreach draft</button>
          </form>
        </section>
        <section hidden={view!=="network"} className="mt-4 rounded-2xl border border-white/10 bg-slate-900/40 p-4">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-black">Prospects · {data?.prospects?.length ?? "—"}</h2><button onClick={refresh} disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-cyan-400/30 px-3 text-xs text-cyan-200"><RefreshCcw size={15}/> Refresh</button></div>
          <input aria-label="Search network" placeholder="Search businesses or stage" value={search} onChange={e=>setSearch(e.target.value)} className="mb-3 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"/><a href="https://www.facebook.com/friends/" target="_blank" rel="noreferrer" className="mb-3 block text-sm text-cyan-200 underline">Browse Facebook friends manually</a>
          {visible.length ? <div className="space-y-3">{visible.map(p=><article key={p.prospect_id} className="rounded-2xl border border-cyan-400/15 bg-slate-950/65 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black">{p.company}</h3><span className="text-xs text-slate-400">{NICHES.find(n=>n[0]===p.niche)?.[1]}</span></div>
            {p.website && <a href={p.website} target="_blank" rel="noreferrer" className="mt-1 block break-all text-xs text-cyan-300 underline">Company website</a>}
            <p className="mt-3 whitespace-pre-wrap rounded-xl border border-white/10 p-3 text-sm leading-6 text-slate-200">{p.draft}</p>
            <button type="button" disabled={p.stage==="DO_NOT_CONTACT"||p.stage==="NOT_INTERESTED"} onClick={()=>copyDraft(p)} className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-cyan-400/30 px-3 text-xs font-bold text-cyan-200"><Copy size={14}/> {copied===p.prospect_id?"Copied":"Copy draft"}</button>
            {!["DO_NOT_CONTACT","NOT_INTERESTED"].includes(p.stage)&&<div className="mt-2 flex flex-wrap gap-2"><a href="https://www.messenger.com/" target="_blank" rel="noreferrer" className="rounded-lg border border-slate-600 px-3 py-2 text-xs">Open Messenger</a><a href={"mailto:?body="+encodeURIComponent(p.draft||"")} className="rounded-lg border border-slate-600 px-3 py-2 text-xs">Open email draft</a><button type="button" disabled={busy||p.stage!=="READY_FOR_REVIEW"} onClick={()=>stage(p.prospect_id,"CONTACTED_MANUALLY")} className="rounded-lg border border-slate-600 px-3 py-2 text-xs">Mark sent manually</button></div>}
            <label className="mt-3 block text-xs font-bold text-slate-300">Pipeline stage<select aria-label={`Pipeline stage for ${p.company}`} disabled={busy} value={p.stage} onChange={e=>stage(p.prospect_id,e.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-slate-600 bg-slate-900 p-2 text-white">{STAGES.map(v=><option key={v} value={v}>{v.replaceAll("_"," ")}</option>)}</select></label>
          </article>)}</div> : <p className="text-sm text-slate-400">No matching contacts. Add a business contact or change your search.</p>}
        </section></div>
      </>}
    </div>
  </main>;
}
