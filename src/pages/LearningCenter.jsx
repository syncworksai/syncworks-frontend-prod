import React, { useMemo, useState } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import {
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  HeartPulse,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  Wrench,
} from "lucide-react";

import ModeBar from "../components/ModeBar";
import {useAuth} from "../auth/AuthContext";
import useCustomerPhoneMode from "../components/customer/useCustomerPhoneMode";
import MobileHelpCenter from "../components/help/MobileHelpCenter";
import DownloadGuideButton from "../components/help/DownloadGuideButton";
import {HELP_GUIDES,searchHelp,guideLinkAllowed,safeHelpReturn,supportWorkspace} from "../components/help/helpGuides.mjs";

const GUIDES=HELP_GUIDES;
const FAQS=[
 {question:"Where do I find an app?",answer:"Open Apps in the mobile dock, then choose a folder or search. Use the hamburger menu to switch workspaces."},
 {question:"Can I send text messages from SyncWorks?",answer:"External messages depend on supported, authorized provider connections. Do not assume a delivery occurred without confirmation."},
 {question:"What happens if an invoice still shows unpaid?",answer:"Check the invoice receipt and status. If they disagree, submit a Billing support request with the invoice reference; do not enter card details."},
 {question:"How do I unsubscribe?",answer:"Settings → Billing & subscriptions → Current subscription. Amounts and end dates require provider verification; use Billing Support if cancellation is not available. Free access and records are separate."},
 {question:"Is Quick Help an AI or a live support employee?",answer:"No. Quick Help finds built-in guides instantly. Submit a support ticket if the guides do not answer your question."},
];
const CAPABILITIES = [
  { icon: UserRound, title: "Personal", description: "Requests, providers, schedule, messages, money, health, tasks, and daily planning." },
  { icon: BriefcaseBusiness, title: "Business", description: "Tickets, dispatch, customers, team, services, leads, finance, reporting, and automation." },
  { icon: CalendarDays, title: "Connected Calendar", description: "Personal events, work schedules, appointments, travel context, conflicts, and reminders." },
  { icon: Sparkles, title: "SYNC", description: "Free Daily Brief and optional Sydney assistance; advanced voice remains subject to verification." },
  { icon: CircleDollarSign, title: "Payments", description: "Invoice records, available receipts and payment status; live checkout requires verification." },
  { icon: MessageSquareText, title: "Communication", description: "In-app messages and authorized connected communication; external delivery depends on provider readiness." },
  { icon: HeartPulse, title: "Health", description: "Workouts, coaching, timers, sleep, goals, nutrition context, and progress." },
  { icon: ShieldCheck, title: "Roles and permissions", description: "Personal, owner, manager, dispatcher, technician, accounting, PM, tenant, and admin access." },
];

function cx(...parts) { return parts.filter(Boolean).join(" "); }

function StatusBadge({ children, tone = "cyan" }) {
  const tones = {
    cyan: "border-cyan-400/30 bg-cyan-400/10 text-cyan-100",
    emerald: "border-emerald-400/30 bg-emerald-400/10 text-emerald-100",
    amber: "border-amber-400/30 bg-amber-400/10 text-amber-100",
    fuchsia: "border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-100",
  };
  return <span className={cx("inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em]", tones[tone] || tones.cyan)}>{children}</span>;
}

export default function LearningCenter() {
  const navigate = useNavigate();
  const location=useLocation();
  const phone=useCustomerPhoneMode();
  const auth=useAuth();
  const permissions={business:!!supportWorkspace(auth.myBusinesses,auth.activeBusinessId,auth.user?.id),property:auth.availableModes?.PM===true};
  const back=safeHelpReturn(location.state?.returnTo,auth.mode);
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("article") || "";
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState("All");
  const [selectedKey, setSelectedKey] = useState(GUIDES.some((guide) => guide.key === requested) ? requested : GUIDES[0].key);
  const [openFaq, setOpenFaq] = useState(0);

  const filtered = useMemo(() => searchHelp(query,audience),[audience,query]);
  const selected = GUIDES.find((guide) => guide.key === selectedKey) || filtered[0] || GUIDES[0];
  if(phone)return <MobileHelpCenter requested={requested} navigate={navigate} back={back} permissions={permissions}/>;

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100" data-personal-desktop-help="true">
      <ModeBar title="Help & Learning" subtitle="Capabilities, step-by-step guides, FAQs, and best practices" rightActions={[{ label: "Back", onClick: () => navigate(back) }]} />
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-5 pb-28 md:py-7">
        <section className="relative overflow-hidden rounded-[2rem] border border-cyan-500/20 bg-gradient-to-br from-cyan-500/12 via-indigo-500/8 to-fuchsia-500/10 p-5 md:p-8">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-fuchsia-500/10 blur-3xl" />
          <div className="relative max-w-4xl">
            <StatusBadge>SyncWorks Help Center</StatusBadge>
            <h1 className="mt-4 text-3xl font-black text-white md:text-5xl">Learn what SyncWorks can do and how to use it.</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 md:text-base">Search a task, follow a walkthrough, understand what is included today, and see which connected capabilities are being prepared for future paid plans.</p>
            <div className="mt-4"><DownloadGuideButton audience={audience} permissions={permissions}/><small className="mt-1 block text-slate-400">Printable guide for your selected topic group and available workspaces.</small></div>
            <div className="relative mt-6 max-w-2xl">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-cyan-300" aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search requests, calendar, invoices, SMS, roles, SYNC..." className="h-14 w-full rounded-2xl border border-cyan-500/25 bg-slate-950/75 pl-12 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/60" />
            </div>
          </div>
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-xl font-black text-white">What SyncWorks connects</h2><p className="mt-1 text-sm text-slate-400">One operating system for personal life, service requests, and business operations.</p></div>
            <div className="flex flex-wrap gap-2"><StatusBadge tone="emerald">Available / Building</StatusBadge><StatusBadge tone="amber">Paid features later</StatusBadge></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map(({ icon, title, description }) => (
              <article key={title} className="rounded-[1.5rem] border border-slate-800 bg-slate-950/60 p-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-500/25 bg-cyan-500/10 text-cyan-200">{React.createElement(icon, { className: "h-5 w-5", "aria-hidden": true })}</div>
                <h3 className="mt-4 font-black text-white">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[350px_minmax(0,1fr)]">
          <aside className="rounded-[2rem] border border-slate-800 bg-slate-950/55 p-4">
            <div className="flex flex-wrap gap-2">
              {["All", "Personal", "Business","Property"].map((item) => <button key={item} type="button" onClick={() => setAudience(item)} className={cx("rounded-full border px-3 py-2 text-xs font-black transition", audience === item ? "border-cyan-300/40 bg-cyan-500/15 text-cyan-100" : "border-slate-800 bg-slate-950/60 text-slate-400")}>{item}</button>)}
            </div>
            <div className="mt-4 space-y-2">
              {filtered.length ? filtered.map((guide) => (
                <button key={guide.key} type="button" onClick={() => setSelectedKey(guide.key)} className={cx("w-full rounded-2xl border p-3 text-left transition", selected?.key === guide.key ? "border-cyan-400/40 bg-cyan-500/12" : "border-slate-800 bg-slate-950/60 hover:border-slate-700")}>
                  <div className="flex items-center justify-between gap-2"><div className="text-[10px] font-black uppercase tracking-wider text-cyan-300">{guide.category}</div><div className="text-[10px] font-bold text-slate-500">{guide.audience}</div></div>
                  <div className="mt-1 text-sm font-black text-white">{guide.title}</div>
                </button>
              )) : <div className="rounded-2xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-500">No guide matched that search.</div>}
            </div>
          </aside>

          <article className="rounded-[2rem] border border-slate-800 bg-slate-950/55 p-5 md:p-7">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge tone="fuchsia">{selected.category}</StatusBadge><StatusBadge>{selected.audience}</StatusBadge></div>
            <h2 className="mt-4 text-2xl font-black text-white">{selected.title}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">{selected.summary}</p>
            <ol className="mt-6 space-y-3">{selected.steps.map((step, index) => <li key={`${selected.key}-${index}`} className="flex gap-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4"><span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-xs font-black text-slate-950">{index + 1}</span><span className="pt-1 text-sm leading-6 text-slate-200">{step}</span></li>)}</ol>
            {guideLinkAllowed(selected,permissions)?<button type="button" className="mt-4 rounded-xl border border-white/20 px-4 py-3" onClick={()=>navigate(selected.route,{state:{returnTo:"/learn"}})}>{selected.action}</button>:<p className="mt-4 text-sm text-slate-400">Switch to an authorized workspace to use this guide.</p>}
            <div className="mt-6 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4"><div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-200"><Sparkles className="h-4 w-4" aria-hidden="true" />SYNC coaching prompt</div><p className="mt-2 text-sm leading-6 text-emerald-50">Use your walkthrough first. If Sydney is available to your account, ask for help and approve any consequential action.</p></div>
          </article>
        </section>

        <section className="rounded-[2rem] border border-slate-800 bg-slate-950/55 p-5 md:p-7">
          <div className="flex items-center gap-3"><BookOpen className="h-6 w-6 text-cyan-300" aria-hidden="true" /><div><h2 className="text-xl font-black text-white">Frequently asked questions</h2><p className="mt-1 text-sm text-slate-400">Clear answers for the features users and businesses will ask about most.</p></div></div>
          <div className="mt-5 space-y-3">{FAQS.map((faq, index) => { const open = openFaq === index; return <article key={faq.question} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/65"><button type="button" onClick={() => setOpenFaq(open ? -1 : index)} className="flex w-full items-center justify-between gap-4 p-4 text-left" aria-expanded={open}><span className="font-black text-white">{faq.question}</span><ChevronDown className={cx("h-5 w-5 shrink-0 text-cyan-300 transition", open && "rotate-180")} aria-hidden="true" /></button>{open ? <div className="border-t border-slate-800 px-4 py-4 text-sm leading-6 text-slate-300">{faq.answer}</div> : null}</article>; })}</div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <article className="rounded-[2rem] border border-cyan-500/20 bg-cyan-500/8 p-5"><Wrench className="h-6 w-6 text-cyan-300" aria-hidden="true" /><h3 className="mt-3 font-black text-white">Need technical help?</h3><p className="mt-2 text-sm leading-6 text-slate-300">Report a broken link, missing route, payment mismatch, or workflow problem.</p><button type="button" onClick={() => navigate("/support")} className="mt-4 rounded-xl border border-cyan-300/30 bg-cyan-500/12 px-4 py-2 text-sm font-black text-cyan-100">Open Support</button></article>
          <article className="rounded-[2rem] border border-fuchsia-500/20 bg-fuchsia-500/8 p-5"><MessageSquareText className="h-6 w-6 text-fuchsia-300" aria-hidden="true" /><h3 className="mt-3 font-black text-white">Messaging plans</h3><p className="mt-2 text-sm leading-6 text-slate-300">In-app messaging stays central. Email and future SMS plans extend delivery outside the app.</p><div className="mt-4"><StatusBadge tone="amber">Paid SMS planned</StatusBadge></div></article>
          <article className="rounded-[2rem] border border-emerald-500/20 bg-emerald-500/8 p-5"><ShieldCheck className="h-6 w-6 text-emerald-300" aria-hidden="true" /><h3 className="mt-3 font-black text-white">Safe actions</h3><p className="mt-2 text-sm leading-6 text-slate-300">External messages, schedule changes, payments, and account changes should require confirmation.</p><div className="mt-4"><StatusBadge tone="emerald">Approval first</StatusBadge></div></article>
        </section>
      </main>
    </div>
  );
}
