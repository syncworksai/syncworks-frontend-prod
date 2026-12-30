import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import SyncStartupScreen from "../components/SyncStartupScreen";
import "./AuthDesktopGlass.css";
import "./LoginBrand.css";

const ROLE_OPTIONS = [
  {
    id: "landlords",
    label: "Landlords & property managers",
    eyebrow: "Run every property from one operating system",
    items: [
      "Organize portfolios, properties, units, tenants, prospects, leases, and document packets.",
      "Receive maintenance requests, create work orders, dispatch internal teams or vendors, and publish jobs to the marketplace.",
      "Track rent charges, payments, balances, Section 8 details, projects, deadlines, budgets, and status updates.",
      "Invite tenants and property owners/partners into secure role-based portals without sharing logins.",
    ],
  },
  {
    id: "businesses",
    label: "Service businesses",
    eyebrow: "Turn incoming work into completed, paid jobs",
    items: [
      "Capture marketplace and direct requests, qualify leads, quote work, and keep every conversation tied to the ticket.",
      "Schedule jobs, assign employees, dispatch technicians, manage customers, invoices, payments, and receipts.",
      "Use reports, finance tools, service settings, team permissions, and automation to operate from one dashboard.",
      "Build social content, manage leads, and connect growth activity back to real business opportunities.",
    ],
  },
  {
    id: "personal",
    label: "People & families",
    eyebrow: "One personal command center for everyday life",
    items: [
      "Request trusted local services, compare responses, schedule work, message providers, pay, and retain records.",
      "See appointments, requests, money, health, fitness, reminders, and household activity in connected views.",
      "Use SYNC as an assistant that can surface what needs attention instead of making you search every app.",
      "Move between Personal, Business, Property Management, Employee, Tenant, and other approved roles with one login.",
    ],
  },
  {
    id: "teams",
    label: "Teams & operators",
    eyebrow: "Give each person the right view and the right work",
    items: [
      "Create owner, manager, dispatch, technician, accounting and tenant access without exposing unrelated data.",
      "Keep assignments, messages, files, schedules, approvals, and payment status attached to the same workflow.",
      "Use notifications and automation to reduce missed follow-ups and keep work moving when the owner is unavailable.",
      "Let leadership see the full operation while every team member gets a focused mobile workspace.",
    ],
  },
];

const ONBOARDING_LINKS = [
  ["Personal", "personal", "Free personal profile"],
  ["Service Business", "business", "Jobs, customers and employees"],
  ["Property Management", "pm", "PM company, Tenant and Owner / Partner"],
  ["Retail & Shops", "retail", "Business profile; retail tools to follow"],
  ["Restaurants & Food", "food", "Business profile; food tools to follow"],
];

const PLATFORM_GROUPS = [
  ["Find and request work", "Marketplace requests, service matching, ZIP-based routing, direct business requests, intake details, and agreements."],
  ["Operate the work", "Tickets, leads, quotes, jobs, scheduling, dispatch, team assignments, messaging, files, updates, and customer history."],
  ["Manage money", "Invoices, payments, alternative payment tracking, platform fees, receipts, balances, business finance, and reporting."],
  ["Run properties", "Portfolios, properties, units, prospects, tenants, leases, ledgers, documents, work orders, vendors, and projects."],
  ["Grow the business", "Social content drafts, channel connections, lead capture, conversations, campaign queues, and safe automation."],
  ["Coordinate personal life", "Personal schedule, service requests, health and fitness tools, money views, reminders, and SYNC assistance."],
];

function safeReturnPath(value, fallback = "/customer") {
  const path = String(value || "").trim();
  return path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function LoginPanel({ emailOrUser, setEmailOrUser, password, setPassword, err, loading, onSubmit, onClose, signupPath = "/get-started", showClose = true }) {
  return (
    <div className="sw-auth-desktop-form sw-login-form w-full rounded-[24px] border p-4 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#dfc18d]">One secure login</p>
          <h2 className="mt-2 text-2xl font-black text-white">Welcome back</h2>
          <p className="mt-1 text-sm text-[#bcb8b1]">Sign in to open your SyncWorks command center.</p>
        </div>
        {showClose && <button type="button" onClick={onClose} className="rounded-xl border border-[#514636] px-3 py-2 text-sm text-[#d0cdc6] hover:bg-[#211b12]" aria-label="Close sign in">
          Close
        </button>}
      </div>

      <form className="mt-4 space-y-3" onSubmit={onSubmit}>
        <label className="block text-sm text-[#d0cdc6]">
          Email or username
          <input
            className="mt-1 w-full rounded-xl border border-[#514636] bg-[#0b0b0b] px-4 py-3 text-base text-white outline-none transition focus:border-[#dfc18d]"
            value={emailOrUser}
            onChange={(event) => setEmailOrUser(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label className="block text-sm text-[#d0cdc6]">
          Password
          <input
            type="password"
            className="mt-1 w-full rounded-xl border border-[#514636] bg-[#0b0b0b] px-4 py-3 text-base text-white outline-none transition focus:border-[#dfc18d]"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        {err ? <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3 text-sm text-rose-200">{err}</div> : null}

        <button
          disabled={loading}
          className="w-full rounded-2xl sw-login-primary px-4 py-3 font-bold text-[#171309] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
        >
          {loading ? "Signing in…" : "Sign in to SyncWorks"}
        </button>
      </form>

      <div className="mt-4 flex flex-col gap-2 text-sm text-[#bcb8b1] sm:flex-row sm:items-center sm:justify-between">
        <span>New to SyncWorks? <Link className="font-semibold text-[#dfc18d]" to={signupPath}>{signupPath.includes("role=") ? "Create account for invitation" : "Choose an account"}</Link></span>
        <Link className="font-semibold text-[#dfc18d]" to="/forgot-password">Forgot password?</Link>
        <span className="text-xs sm:hidden">Invited users can sign in with the email used for their invitation.</span>
      </div>
    </div>
  );
}

export default function Login({ backgroundOnly = false }) {
  const nav = useNavigate();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const explicitReturn = searchParams.get("next") || location.state?.from;
  const returnTo = safeReturnPath(explicitReturn, "/");
  const inviteRole = returnTo.startsWith("/tenant/accept") ? "tenant" : returnTo.startsWith("/investor/accept") ? "owner" : null;
  const applicantInvite = returnTo.startsWith("/pm/apply?token=");
  const employeeInvite = returnTo.startsWith("/employee/invite?code=");
  const partnerInvite = returnTo.startsWith("/partner/join?token=");
  const invitedCode = inviteRole ? (new URLSearchParams(returnTo.split("?")[1] || "")).get("code") || "" : "";

  const invitedEmail = String(searchParams.get("email") || "").trim().toLowerCase();
  const { login, user, booting, hasStoredToken } = useAuth();
  const [emailOrUser, setEmailOrUser] = useState(invitedEmail);
  const signupParams = new URLSearchParams();
  if (inviteRole && invitedCode) {
    signupParams.set("role", inviteRole);
    signupParams.set("code", invitedCode);
    const signUpEmail = String(emailOrUser || invitedEmail).trim();
    if (signUpEmail.includes("@")) signupParams.set("email",signUpEmail);
  }
  if (applicantInvite || employeeInvite || partnerInvite) {
    signupParams.set("role", "personal");
    signupParams.set("next", returnTo);
    if (emailOrUser.trim().includes("@")) signupParams.set("email", emailOrUser.trim());
  }
  const signupPath = (inviteRole && invitedCode) || applicantInvite || employeeInvite || partnerInvite ? `/register?${signupParams.toString()}` : "/get-started";
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [signInOpen, setSignInOpen] = useState(() => employeeInvite);
  const [activeRole, setActiveRole] = useState(ROLE_OPTIONS[0].id);
  const [mobileExploreOpen, setMobileExploreOpen] = useState(false);
  const mobileExploreTrigger = useRef(null), mobileExploreClose = useRef(null);
  const closeMobileExplore = () => {setMobileExploreOpen(false);requestAnimationFrame(()=>mobileExploreTrigger.current?.focus());};
  useEffect(()=>{if(mobileExploreOpen)mobileExploreClose.current?.focus()},[mobileExploreOpen]);
  useEffect(() => { if (partnerInvite) setSignInOpen(true); }, [partnerInvite]);

  useEffect(() => {
    if (!backgroundOnly && user) nav(returnTo, { replace: true });
  }, [user, nav, returnTo, backgroundOnly]);

  useEffect(() => {
    if (!signInOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [signInOpen]);

  async function onSubmit(event) {
    event.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const value = emailOrUser.trim();
      const isEmail = value.includes("@");
      await login({ email: isEmail ? value : "", username: isEmail ? "" : value, password });
      nav(returnTo, { replace: true });
    } catch (ex) {
      const rawMessage = ex?.response?.data?.detail || ex?.response?.data?.non_field_errors?.[0] || ex?.message || "Login failed";
      const networkMessage = /network error|failed to fetch|err_failed/i.test(String(rawMessage));
      setErr(networkMessage ? "SyncWorks could not reach the secure login service. Please try again in a moment." : rawMessage);
    } finally {
      setLoading(false);
    }
  }

  const selectedRole = ROLE_OPTIONS.find((role) => role.id === activeRole) || ROLE_OPTIONS[0];
  if (!backgroundOnly && booting && hasStoredToken) return <SyncStartupScreen message="Restoring your SyncWorks session…" />;

  return (
    <div data-login-standalone={backgroundOnly ? undefined : "true"} className="sw-auth-desktop-login min-h-screen bg-black text-[#f4f0e8]">
      {!backgroundOnly&&<section className="sw-login-mobile-entry" aria-label="Welcome to SyncWorks" inert={signInOpen||undefined}>
        {mobileExploreOpen?<div className="sw-login-mobile-explore">
          <header><h1>Explore SyncWorks</h1><button ref={mobileExploreClose} type="button" onClick={closeMobileExplore} aria-label="Close Explore">Close</button></header>
          <div className="sw-login-mobile-explore-body">
            <p>One secure login for personal life, businesses, properties, and teams.</p>
            <div className="sw-login-mobile-roles" aria-label="Explore roles">{ROLE_OPTIONS.map(role=><button key={role.id} type="button" aria-pressed={activeRole===role.id} onClick={()=>setActiveRole(role.id)}>{role.label}</button>)}</div>
            <article><p>{selectedRole.eyebrow}</p><h2>{selectedRole.label}</h2><ul>{selectedRole.items.map(item=><li key={item}>{item}</li>)}</ul></article>
            <Link to={signupPath}>Choose an account</Link>
            <a href="/discover">About SyncWorks</a>
            <Link to="/tenant/accept">Accept tenant invitation</Link>
            <Link to="/investor/accept">Claim owner / partner access</Link>
          </div>
        </div>:<div className="sw-login-mobile-welcome">
          <div className="sw-login-mobile-brand"><img src="/brands/syncworks-metallic-s-desktop.webp" alt="" /><p>SYNCWORKS</p></div>
          <h1>Everything connected.<br/><span>One SyncWorks.</span></h1>
          <p>Connect your personal life, business and properties in one secure workspace.</p>
          {inviteRole&&invitedCode?<div className="sw-login-mobile-invite">Pending {inviteRole==="tenant"?"tenant":"owner / partner"} invitation. Use the invited email, or create your account.</div>:null}
          <div className="sw-login-mobile-actions">
            <button type="button" className="sw-login-primary" onClick={()=>setSignInOpen(true)}>Sign in</button>
            <Link to={signupPath}>{signupPath.includes("role=")?"Create account for invitation":"Create account"}</Link>
            <button ref={mobileExploreTrigger} type="button" onClick={()=>setMobileExploreOpen(true)} aria-expanded={mobileExploreOpen}>Explore SyncWorks</button>
          </div>
          <small>One account. Every workspace.</small>
        </div>}
      </section>}
      <header className="sticky top-0 z-40 border-b border-[#383127] bg-black backdrop-blur-xl" style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <a href="#top" className="inline-flex items-center gap-3 text-lg font-black tracking-tight sm:text-xl" aria-label="SyncWorks — back to top">
            <img src="/brands/syncworks-metallic-s-desktop.webp" alt="" className="h-10 w-10 object-contain" />
            <span className="text-[#dfc18d]">SyncWorks</span>
          </a>
          <nav aria-label="Learn about SyncWorks" className="hidden items-center gap-5 text-sm text-[#d0cdc6] md:flex">
            <a href="#roles" className="hover:text-white">Who it helps</a>
            <a href="#platform" className="hover:text-white">What it does</a>
            <a href="#story" className="hover:text-white">About SyncWorks</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/register?role=business" className="hidden rounded-xl border border-[#58472f] bg-[#211b12] px-3 py-2 text-sm font-semibold text-[#f1dbb2] transition hover:border-[#b49764] lg:inline-flex">Service business onboarding</Link>
            <Link to={signupPath === "/get-started" ? "/register?role=personal" : signupPath} className="hidden rounded-xl border border-[#514636] bg-[#151310] px-4 py-2 text-sm font-semibold text-[#f4f0e8] transition hover:border-[#b49764] hover:bg-[#211b12] sm:inline-flex">Get started</Link>
            <button onClick={() => setSignInOpen(true)} type="button" className="rounded-xl border border-[#8e7650] bg-[#211b12] px-4 py-2 text-sm font-bold text-[#f1dbb2] transition hover:border-[#c3a26b] hover:bg-[#30271a]">Sign in</button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="pointer-events-none absolute inset-0 sw-login-hero" />
          <div className="sw-login-layout relative mx-auto grid max-w-7xl items-start gap-8 px-4 py-6 sm:px-6 sm:py-12 lg:grid-cols-[1.2fr_.8fr] lg:px-8 lg:py-16">
            <div>
              <div className="mb-6 inline-flex items-center gap-3 rounded-2xl border border-[#493e2d] bg-[#11100e] px-4 py-3 shadow-[0_12px_44px_rgba(0,0,0,.3)]"><img src="/brands/syncworks-metallic-s-desktop.webp" alt="" className="h-12 w-12 object-contain" /><div><span className="block text-base font-bold tracking-wide text-white">SyncWorks</span><span className="block text-xs tracking-[.12em] text-[#dfc18d]">CONNECT · MANAGE · GROW</span></div></div>
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full border border-[#58472f] bg-[#211b12] px-3 py-1.5 text-[#dfc18d]">One system</span>
                <span className="rounded-full border border-[#58472f] bg-[#211b12] px-3 py-1.5 text-[#dfc18d]">One login</span>
                <span className="rounded-full border border-[#58472f] bg-[#211b12] px-3 py-1.5 text-[#dfc18d]">Every role connected</span>
              </div>
              <h1 className="mt-6 max-w-4xl text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-[3.55rem]">
                Everything connected.<br /> <span className="text-[#dfc18d]">One SyncWorks.</span>
              </h1>
              <p className="mt-6 max-w-3xl text-sm leading-6 text-[#d0cdc6] sm:text-lg sm:leading-7">
                Bring your personal life, service business, properties, and teams into one connected workspace. Manage what matters, move between roles, and keep the next step in view.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link to={signupPath === "/get-started" ? "/register?role=personal" : signupPath} className="rounded-xl sw-login-primary px-5 py-3 text-center text-sm font-bold text-[#171309] hover:brightness-110">Create Personal account</Link>
                <Link to="/register?role=business" className="rounded-xl border border-[#8e7650] bg-[#17140f] px-5 py-3 text-center text-sm font-semibold text-[#f1dbb2] transition hover:border-[#c3a26b] hover:bg-[#211b12]">Onboard a business</Link>
                <button type="button" onClick={() => setSignInOpen(true)} className="rounded-2xl border border-[#8e7650] bg-[#17140f] px-6 py-3 text-center font-semibold text-[#f1dbb2] transition hover:border-[#c3a26b] hover:bg-[#211b12]">Log in</button>
              </div>
              <div className="mt-4 rounded-xl border border-[#383127] bg-[#101010] px-4 py-3 text-sm text-[#d0cdc6]"><span className="font-bold text-[#dfc18d]">New here?</span> Every account starts with a Personal profile. Add Service Business, Property Management, Retail or Food workspaces under one login. Property invitations require a code.</div>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[#dfc18d]">Choose how to join</p>
              <div className="mt-2 grid grid-cols-2 gap-2" aria-label="Choose how to join SyncWorks">
                 {ONBOARDING_LINKS.map(([name,role,detail]) => (
                   <Link key={role} to={`/register?role=${role}`} className="group rounded-xl border border-[#58472f] bg-[#12110e] px-4 py-3 transition hover:border-[#c3a26b] hover:bg-[#211b12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#dfc18d]">
                     <span className="block text-sm font-bold text-white">{name} <span className="text-[#dfc18d]">→</span></span>
                     <span className="mt-1 block text-[11px] leading-4 text-[#bcb8b1]">{detail}</span>
                   </Link>
                 ))}
               </div>
               <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#bcb8b1]">
                <Link className="hover:text-[#dfc18d]" to="/tenant/accept">Accept tenant invitation</Link>
                <Link className="hover:text-[#dfc18d]" to="/investor/accept">Claim owner / partner access</Link>
              </div>
            </div>

            <div className="sw-login-access grid content-start gap-3">
              {inviteRole && invitedCode ? <div className="rounded-xl border border-[#58472f] bg-[#211b12] p-3 text-xs leading-5 text-[#f1dbb2]">
                You have a pending {inviteRole === "tenant" ? "Tenant" : "Property Owner / Partner"} invitation. Sign in with the invited email, or create a free Personal account to connect it.
              </div> : null}
              <LoginPanel emailOrUser={emailOrUser} setEmailOrUser={setEmailOrUser} password={password} setPassword={setPassword} err={err} loading={loading} onSubmit={onSubmit} signupPath={signupPath} showClose={false} />
              <div className="rounded-2xl border border-[#383127] bg-[#101010] p-4 text-sm text-[#d0cdc6]">
                <span className="font-semibold text-[#dfc18d]">One account, every workspace.</span> Sign in to switch securely between Personal, Business, Properties and your other connected spaces.
              </div>
            </div>
          </div>
        </section>

        <section id="roles" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#dfc18d]">Choose your role</p>
            <h2 className="mt-3 text-3xl font-black text-white sm:text-4xl">See what SyncWorks does for you.</h2>
            <p className="mt-4 text-[#bcb8b1]">The platform changes around the person using it while the underlying information stays connected.</p>
          </div>
          <div className="mt-8 grid gap-5 lg:grid-cols-[.42fr_.58fr]">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {ROLE_OPTIONS.map((role) => (
                <button key={role.id} onClick={() => setActiveRole(role.id)} className={cx("rounded-2xl border p-4 text-left transition", activeRole === role.id ? "border-[#b49764] bg-[#211b12] text-white" : "border-[#383127] bg-[#101010] text-[#d0cdc6] hover:border-[#766245]") }>
                  <span className="font-bold">{role.label}</span>
                  <span className="mt-1 block text-xs text-[#bcb8b1]">Tap to expand</span>
                </button>
              ))}
            </div>
            <div className="rounded-[30px] border border-[#493e2d] bg-[#101010] p-5 sm:p-8">
              <p className="text-sm font-semibold text-[#dfc18d]">{selectedRole.eyebrow}</p>
              <h3 className="mt-2 text-2xl font-black text-white sm:text-3xl">{selectedRole.label}</h3>
              <div className="mt-6 grid gap-3">
                <Link to="/get-started" className="inline-flex min-h-11 items-center rounded-xl border border-[#58472f] bg-[#211b12] px-4 text-sm font-bold text-[#dfc18d]">Start onboarding →</Link>
                 {selectedRole.items.map((item) => <div key={item} className="flex gap-3 rounded-2xl border border-white/10 bg-[#101010] p-4 text-sm leading-6 text-[#d0cdc6]"><span className="mt-1 text-[#dfc18d]">◆</span><span>{item}</span></div>)}
              </div>
            </div>
          </div>
        </section>

        <section id="platform" className="border-y border-white/10 bg-[#080808]">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#dfc18d]">The connected platform</p>
            <h2 className="mt-3 max-w-4xl text-3xl font-black text-white sm:text-4xl">Everything stays attached to the same people, places, work, and timeline.</h2>
            <div className="mt-9 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {PLATFORM_GROUPS.map(([title, body]) => <article key={title} className="rounded-3xl border border-[#383127] bg-[#101010] p-5"><h3 className="text-lg font-bold text-white">{title}</h3><p className="mt-3 text-sm leading-6 text-[#bcb8b1]">{body}</p></article>)}
            </div>
          </div>
        </section>

        <section id="story" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="rounded-[32px] border border-white/10 bg-[#101010] p-6 sm:p-10 lg:grid lg:grid-cols-[.7fr_1.3fr] lg:gap-12">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#dfc18d]">Why SyncWorks was created</p>
              <h2 className="mt-3 text-3xl font-black text-white sm:text-4xl">Built from a simple idea.</h2>
            </div>
            <div className="mt-6 space-y-4 text-base leading-7 text-[#d0cdc6] lg:mt-0">
              <p>People should not have to search through separate apps, texts, spreadsheets, calendars, invoices, property records, and social tools just to understand what is happening.</p>
              <p>SyncWorks was created to connect those decisions. A request should become a scheduled job. A tenant issue should become a tracked work order. A lead should become a customer. A calendar event should account for the time and preparation needed to get there.</p>
              <p className="font-semibold text-white">The goal is a practical command center that saves time, reduces missed handoffs, and gives every user the right information at the right moment.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-4 py-8 text-center text-xs text-[#a8a29a]">© {new Date().getFullYear()} SyncWorks. One system for the work and life around you. <a href="#story" className="ml-2 underline underline-offset-4 hover:text-[#dfc18d]">About SyncWorks</a> <span className="ml-2">Full company story coming soon.</span> <a href="/discover" className="ml-2 underline underline-offset-4">Explore SyncWorks</a></footer>

      {signInOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-5" role="dialog" aria-modal="true" aria-label="Sign in to SyncWorks" onMouseDown={(event) => { if (event.target === event.currentTarget) setSignInOpen(false); }}>
          <div className="max-h-[92vh] w-full overflow-y-auto sm:max-w-xl">
            <LoginPanel emailOrUser={emailOrUser} setEmailOrUser={setEmailOrUser} password={password} setPassword={setPassword} err={err} loading={loading} onSubmit={onSubmit} signupPath={signupPath} onClose={() => setSignInOpen(false)} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
