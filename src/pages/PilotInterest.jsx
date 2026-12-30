import React, { useState } from "react";

import { pilotInterestBody } from "./pilotInterestContract.mjs";
const apiBase = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000/api/v1";
export default function PilotInterest() {
  const [intent, setIntent] = useState("HOUSEHOLD");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const body = pilotInterestBody(form,intent,window.location.search);
    if (!body) return;
    setBusy(true); setError("");
    try {
      // Deliberately anonymous; no app auth token, cookies or workspace header.
      const response = await fetch(apiBase.replace(/\/$/, "") + "/public/pilot-interest/", {
        method:"POST", credentials:"omit", cache:"no-store", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
      });
      if (response.status === 202 && (await response.json()).received === true) setReceipt(true);
      else if (response.status === 503) setError("Pilot interest is not accepting submissions yet. Please check back later.");
      else if (response.status === 429) setError("Too many requests. Please try again later.");
      else setError("Unable to record your interest. Check the form and try again.");
    } catch { setError("Receipt was not confirmed. Please try again later; duplicate submissions will not create duplicate records."); }
    finally { setBusy(false); }
  }
  const field = "w-full min-h-10 rounded-xl border border-[#38332c] bg-[#141414] px-3 text-white placeholder:text-neutral-500";
  return <main className="min-h-screen bg-black px-4 py-5 text-[#f3e3ca]"><div className="mx-auto max-w-xl">
    <header className="flex items-center justify-between gap-3"><a href="/discover" className="flex items-center gap-2 font-semibold"><img className="h-9 w-9" src="/brands/syncworks-metallic-s-desktop.webp" alt="" />SyncWorks</a><a href="/discover" className="text-sm underline">Learn more</a></header>
    <section className="mt-5 rounded-2xl border border-[#39332b] bg-[#141414] p-5">
      <h1 className="text-2xl font-bold">Founding pilot interest</h1>
      <p className="mt-2 text-sm text-neutral-300">Tell us which experience you'd like to explore. There's no charge, commitment, account creation, or guarantee of a pilot place.</p>
      {receipt ? <div className="mt-5" role="status"><h2 className="text-lg font-semibold">Interest received</h2><p className="mt-2 text-sm text-neutral-300">Thank you. If contact is permitted, the pilot team may follow up. This receipt does not create an account, guarantee selection, or reactivate a withdrawn preference.</p><a href="/pilot-interest/privacy" className="mt-4 inline-block underline">Secure pilot privacy request</a><a href="/discover" className="ml-3 inline-block underline">Return to SyncWorks</a></div> :
      <form className="mt-5 grid gap-3" onSubmit={submit}>
        <label className="grid gap-1 text-sm">I'm interested as<select className={field} value={intent} onChange={e=>setIntent(e.target.value)}><option value="HOUSEHOLD">Individual / household</option><option value="BUSINESS">Business / service provider</option></select></label>
        <label className="grid gap-1 text-sm">Email (required)<input type="email" className={field} name="email" required maxLength={254} autoComplete="email" /></label>
        <label className="grid gap-1 text-sm">Name (optional)<input className={field} name="name" maxLength={100} autoComplete="name" /></label>
        {intent === "BUSINESS" && <label className="grid gap-1 text-sm">Company (optional)<input className={field} name="company" maxLength={120} autoComplete="organization" /></label>}
        <label className="grid gap-1 text-sm">City / area (optional)<input className={field} name="locality" maxLength={100} autoComplete="address-level2" /></label>
        <fieldset className="grid gap-3 text-sm text-neutral-300"><legend className="mb-2 text-[#f3e3ca] font-semibold">Your contact preferences</legend>
          <label className="flex gap-2 items-start"><input name="consent" type="checkbox" required className="mt-1" /><span>I agree SyncWorks may store these details and contact me only about this pilot request for up to 90 days. I understand no account or payment is created.</span></label>
          <label className="flex gap-2 items-start"><input name="marketing" type="checkbox" className="mt-1" /><span>Optional, separate consent: I would also like occasional SyncWorks product news or offers for up to one year. I can withdraw this preference without withdrawing pilot contact.</span></label>
          <p className="text-xs">Privacy: Do not include banking, health, identity documents or other sensitive details. The private pilot team uses your email and optional details to review interest. Pilot contact expires after 90 days; optional marketing expires after one year. Routine retention cleanup removes contacts that no longer have an active scope, and reduces pilot-only details when only marketing remains. A keyed, pseudonymous email fingerprint may be retained up to one year to honor a withdrawal or erasure; rate-limit identifiers are intended to expire after 48 hours. Minimal non-identifying privacy receipts may be retained up to one year. To request access, separately withdraw pilot or marketing contact, or request removal, use the secure link below. We verify the requester before processing.</p>
                  <a href="/pilot-interest/privacy" className="underline text-sm">Secure pilot privacy request</a>
        </fieldset>
        {error && <p role="alert" className="text-sm text-red-200">{error}</p>}
        <button className="min-h-11 rounded-xl bg-[#e0c5a0] text-black font-semibold disabled:opacity-60" type="submit" disabled={busy}>{busy ? "Submitting…" : "Request early access"}</button>
      </form>}
    </section>
  </div></main>;
}
