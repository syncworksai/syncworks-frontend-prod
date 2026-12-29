import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, Mail, MessageSquareMore, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { getSyncAssistantInboxState } from "../../api/jarvisProduct";
import {useAuth} from "../../auth/AuthContext";
import {getToken} from "../../api/client";
import {boundedHomeRead} from "../customer/mobileHomeReads.mjs";

function when(value) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default function SyncUnifiedInboxCard(props) {
  const {user,isAuthed}=useAuth();
  return <InboxCardScope key={JSON.stringify([user?.id,isAuthed])} {...props}/>;
}
function InboxCardScope({ compact = false, inboxPanel = false }) {
  const nav = useNavigate();
  const {user,isAuthed}=useAuth();
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,setError]=useState("");
  const generation=useRef(0),controller=useRef(null);

  async function load() {
    const seq=++generation.current,token=getToken();
    controller.current?.abort();const stop=new AbortController();controller.current=stop;
    const current=()=>seq===generation.current&&!stop.signal.aborted&&getToken()===token;
    setState(null);setLoading(true);setError("");
    if(!user?.id||!isAuthed||!token){setError("Connected email is not verified. Sign in and retry.");setLoading(false);return;}
    try {
      const result=await boundedHomeRead(options=>getSyncAssistantInboxState({...options,expectedAuthToken:token}),{signal:stop.signal,attemptMs:15000,retry:false});
      if(!current())return;
      if(!result||typeof result!=="object"||!result.external_email||!result.syncworks)throw new Error("Unverified inbox response");
      setState(result);
    } catch {
      if(current())setError("Could not verify the saved email snapshot. Check your connection and retry.");
    } finally {
      if(current())setLoading(false);
    }
  }

  useEffect(() => { load();return()=>{generation.current++;controller.current?.abort()}; }, []);

  const syncworks = state?.syncworks || {};
  const external = state?.external_email || {};
  const conversations = syncworks.conversations || [];
  const messages = external.messages || [];

  if (inboxPanel) return (
    <section className="sw-email-messages-list" aria-label="Connected email">
      <div className="sw-email-list-toolbar"><div><span>EMAIL & SYNC</span><strong>Connected inbox</strong><small>{state?`${state.total_unread??0} unread · ${messages.length} recent messages`:loading?"Checking email…":"Email not verified"}</small></div><button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
      <div className="sw-email-list-entries">
        {loading ? <p role="status">Loading connected email…</p> : error ? <p role="alert">{error}</p> : messages.length ? messages.map((row) => <article key={`${row.mailbox}-${row.id}`} className="sw-email-list-entry"><div><strong>{row.subject || "Untitled"}</strong>{row.priority === "high" ? <em>Priority</em> : null}</div><small>{row.sender_name || row.sender_email || row.mailbox} · {when(row.received_at)}</small>{row.preview ? <p>{row.preview}</p> : null}</article>) : <div className="sw-email-empty"><strong>No synced email snapshot</strong><p>{external.available ? "Refresh your connected email from SYNC to see recent messages." : "Connect Gmail or Outlook to bring your email into SyncWorks."}</p></div>}
      </div>
      <button type="button" className="sw-email-connect" onClick={() => nav("/settings?tab=CONNECTIONS")}>Manage email connections</button>
    </section>
  );

  if (compact) {
    const important = messages.filter((row) => row.priority === "high").slice(0, 2);
    return (
      <section className="rounded-[1.6rem] border border-violet-400/15 bg-slate-950/55 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="text-[9px] font-black uppercase tracking-[.18em] text-violet-200">Messages & email</div><h2 className="mt-1 text-lg font-black text-white">{state?`${state.total_high_priority??0} need attention · ${state.total_unread??0} unread`:loading?"Loading inbox…":"Inbox not verified"}</h2><p className="mt-1 text-xs text-slate-500">{error||(!state?"Checking your saved snapshot…":external.available ? "SYNC is filtering connected email for what matters." : "Connect email so SYNC can separate action from noise.")}</p></div><div className="flex gap-2">{state&&!external.available ? <button type="button" onClick={() => nav("/settings?tab=CONNECTIONS")} className="rounded-xl border border-violet-300/20 bg-violet-500/[.07] px-3 py-2 text-[10px] font-black text-violet-100">Connect email</button> : null}<button type="button" onClick={() => nav("/customer/inbox")} className="rounded-xl border border-white/10 px-3 py-2 text-[10px] font-black text-slate-300">Open inbox</button></div></div>
        {(important.length || conversations.length) ? <div className="mt-3 grid gap-2 md:grid-cols-2">{important.map((row) => <button key={`${row.mailbox}-${row.id}`} type="button" onClick={() => nav("/customer/inbox?quick=email")} className="rounded-2xl border border-amber-400/15 bg-amber-500/[.04] p-3 text-left"><div className="truncate text-sm font-black text-white">{row.subject}</div><div className="mt-1 truncate text-xs text-slate-500">{row.sender_name || row.sender_email}</div></button>)}{conversations.slice(0, Math.max(0, 2 - important.length)).map((row) => <button key={row.id} type="button" onClick={() => nav(row.url || "/customer/inbox")} className="rounded-2xl border border-white/10 bg-black/20 p-3 text-left"><div className="truncate text-sm font-black text-white">{row.title}</div><div className="mt-1 truncate text-xs text-slate-500">{row.latest_message || row.status}</div></button>)}</div> : null}
      </section>
    );
  }

  return (
    <section className="rounded-[1.75rem] border border-violet-400/15 bg-slate-950/55 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-black uppercase tracking-[.18em] text-violet-200">SYNC Inbox intelligence</div>
          <h2 className="mt-1 text-xl font-black text-white">Internal conversations + connected email</h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">SyncWorks Inbox stays first. Connected external mail fills the gap until more conversations move inside SyncWorks.</p>
        </div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-xs font-black text-slate-300"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button>
      </div>

      {error&&<p role="alert" className="mt-3 text-sm text-rose-200">{error}</p>}
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="text-xs font-black uppercase text-slate-500">Total unread</div><div className="mt-1 text-2xl font-black text-white">{state?state.total_unread??0:"—"}</div></div>
        <div className="rounded-2xl border border-white/10 bg-black/20 p-4"><div className="text-xs font-black uppercase text-slate-500">Needs attention</div><div className="mt-1 text-2xl font-black text-white">{state?state.total_high_priority??0:"—"}</div></div>
        <button type="button" onClick={() => nav("/settings?tab=CONNECTIONS")} className="rounded-2xl border border-violet-400/20 bg-violet-500/[.06] p-4 text-left"><div className="text-xs font-black uppercase text-violet-200">External email</div><div className="mt-1 font-black text-white">{!state?"Not yet verified":external.available ? `${external.accounts?.length || 0} inbox connected` : "Turn email intelligence on"}</div><div className="mt-1 text-xs text-slate-500">Outlook available now · Gmail next</div></button>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[.02] p-4">
          <div className="flex items-center gap-2 text-sm font-black text-white"><MessageSquareMore className="h-4 w-4 text-cyan-200" />SyncWorks Inbox</div>
          <div className="mt-3 space-y-2">
            {conversations.length ? conversations.slice(0, 4).map((row) => (
              <button key={row.id} type="button" onClick={() => nav(row.url || "/customer/inbox")} className="flex w-full items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/20 p-3 text-left">
                <div className="min-w-0"><div className="truncate text-sm font-black text-white">{row.title}</div><div className="mt-1 text-xs text-slate-400">{row.ticket_code} · {row.status}{row.provider ? ` · ${row.provider}` : ""}</div>{row.latest_message ? <div className="mt-1 line-clamp-2 text-xs text-slate-500">{row.latest_message}</div> : null}</div>
                {(row.unread || row.needs_attention) ? <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-cyan-400" /> : <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-slate-600" />}
              </button>
            )) : <div className="rounded-2xl border border-dashed border-white/10 p-4 text-sm text-slate-500">{state?"No active Personal SyncWorks conversations.":"Conversations not verified."}</div>}
          </div>
          <button type="button" onClick={() => nav("/customer/inbox")} className="mt-3 text-xs font-black text-cyan-200">Open SyncWorks Inbox →</button>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[.02] p-4">
          <div className="flex items-center gap-2 text-sm font-black text-white"><Mail className="h-4 w-4 text-violet-200" />Connected email</div>
          <div className="mt-3 space-y-2">
            {messages.length ? messages.slice(0, 4).map((row) => (
              <div key={`${row.mailbox}-${row.id}`} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate text-sm font-black text-white">{row.subject}</div><div className="mt-1 truncate text-xs text-slate-400">{row.sender_name || row.sender_email} · {when(row.received_at)}</div></div>{row.priority === "high" ? <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-1 text-[10px] font-black text-amber-100">Important</span> : !row.is_read ? <span className="h-2.5 w-2.5 rounded-full bg-violet-400" /> : null}</div>
                {row.preview ? <div className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{row.preview}</div> : null}
              </div>
            )) : <div className="rounded-2xl border border-dashed border-white/10 p-4 text-sm text-slate-500">{state?"No external email snapshot yet. Connect Outlook and turn on Email intelligence in Settings, then Sync now.":"Email snapshot not verified."}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}
