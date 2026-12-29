import WorkspaceDrawer from "../components/shell/WorkspaceDrawer";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./PMMessagesMobile.css";
import MessageSourceTabs from "../components/messages/MessageSourceTabs";
import api,{getToken} from "../api/client";
import {useAuth} from "../auth/AuthContext";
import {boundedHomeRead,validHomeList} from "../components/customer/mobileHomeReads.mjs";
import {inboxViewportBounds} from "./inboxViewport.mjs";

const categories = ["ALL", "TENANT", "INVESTOR", "MAINTENANCE", "INTERNAL", "COLLECTIONS"];
const list = (data) => Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
const inputClass = "min-h-11 w-full rounded-2xl border border-slate-700 bg-black/30 px-4 text-sm text-white";

function Modal({ title, onClose, children }) {
  return <WorkspaceDrawer variant="sheet" label={title} onDismiss={onClose} data-flow-size="wide"><div data-flow-content className="sw-pm-message-dialog w-full max-w-2xl overflow-y-auto rounded-[28px] border border-cyan-400/25 bg-[#07111f] p-5"><div className="mb-5 flex items-center justify-between"><h3 className="text-xl font-black text-white">{title}</h3><button type="button" autoFocus onClick={onClose} className="text-slate-400">Close</button></div>{children}</div></WorkspaceDrawer>;
}
function Submit({ children }) { return <button data-flow-primary type="submit" className="mt-4 min-h-11 w-full rounded-2xl bg-cyan-400 font-black text-slate-950">{children}</button>; }

export default function PMMessages(){
  const {user,isAuthed,activeBusinessId}=useAuth();
  return <PMMessagesScope key={JSON.stringify([user?.id,isAuthed,activeBusinessId])}/>;
}
function PMMessagesScope() {
  const {user,isAuthed}=useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const query = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const [workspace, setWorkspace] = useState(null);
  const [threads, setThreads] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [properties, setProperties] = useState([]);
  const [occupancies, setOccupancies] = useState([]);
  const [cases, setCases] = useState([]);
  const [view, setView] = useState(() => new URLSearchParams(location.search).get("tab") === "occupancy" ? "records" : "messages");
  const [category, setCategory] = useState("ALL");
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const [reply, setReply] = useState("");
  const [compose, setCompose] = useState(() => new URLSearchParams(location.search).get("compose") === "1");
  const [occupancyOpen, setOccupancyOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [form, setForm] = useState({ category: "INTERNAL", subject: "", body: "", tenant_id: "", property_id: "" });
  const [occupancyForm, setOccupancyForm] = useState({ tenant_id: "", property_id: "", move_in_date: "", unit_label: "", notes: "" });
  const [caseForm, setCaseForm] = useState({ tenant_id: "", case_type: "COLLECTIONS", status: "OPEN", opened_date: new Date().toISOString().slice(0, 10), agency_name: "", agency_email: "", notes: "" });
  const [emailForm, setEmailForm] = useState({ to: "", subject: "", body: "" });
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingStage,setLoadingStage]=useState("Checking workspace…");
  const [messagesVerified,setMessagesVerified]=useState(false);
  const [recordsState,setRecordsState]=useState("loading");
  const host=useRef(null);
  useEffect(()=>{
    const root=host.current;if(!root)return;
    let frame=0;
    const measure=()=>{const header=document.querySelector("[data-syncworks-global-header]");const docks=[...document.querySelectorAll("nav[data-simple-customer-nav],nav.sw-role-mobile-nav")];const b=inboxViewportBounds(window.innerHeight,header?.getBoundingClientRect(),docks.map(d=>d.getBoundingClientRect()),window.visualViewport);root.style.setProperty("--pm-inbox-top",b.top+"px");root.style.setProperty("--pm-inbox-bottom",b.bottom+"px")};
    const queue=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure)};
    const mo=new MutationObserver(queue);mo.observe(document.body,{childList:true,subtree:true});queue();window.addEventListener("resize",queue);window.visualViewport?.addEventListener("resize",queue);window.visualViewport?.addEventListener("scroll",queue);
    return()=>{cancelAnimationFrame(frame);mo.disconnect();window.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("resize",queue);window.visualViewport?.removeEventListener("scroll",queue)};
  },[]);
  const generation=useRef(0),controller=useRef(null);

  async function load() {
    const seq=++generation.current,token=getToken();
    controller.current?.abort();const stop=new AbortController();controller.current=stop;
    const current=()=>seq===generation.current&&!stop.signal.aborted&&getToken()===token;
    const read=(url,config,attemptMs)=>boundedHomeRead(options=>api.get(url,{...config,...options,expectedAuthToken:token}),{signal:stop.signal,attemptMs,retry:false});
    setLoadingStage("Checking workspace…");setLoading(true);setMessagesVerified(false);setRecordsState("loading");setLoadError("");
    setWorkspace(null);setThreads([]);setTenants([]);setProperties([]);setOccupancies([]);setCases([]);
    if(!user?.id||!isAuthed||!token){setSelected(null);setMobileThreadOpen(false);setLoadError("Property inbox access could not be verified.");setRecordsState("unavailable");setLoading(false);return;}
    try {
      const ws = (await read("/pm-hub/workspaces/current/",{},7000)).data;
      if(!current())return;
      if(!ws?.id)throw new Error("Workspace could not be verified");
      setLoadingStage("Loading messages…");
      const headers = { "X-PM-Workspace-ID": String(ws.id) };
      const params = {};
      if (category !== "ALL") params.category = category;
      if (search.trim()) params.search = search.trim();
      // Message retrieval is critical; optional records must not block inbox.
      const messageRes = await read("/pm-hub/messages/", { headers, params, timeout: 15000 },8000);
      if(!current())return;
      const rows = validHomeList(messageRes.data);
      setWorkspace(ws);setThreads(rows);setMessagesVerified(true);
      setSelected((previous) => rows.find((item) => item.id === previous?.id) || null);
      setLoading(false); // message list is ready; related records may still load
      const extras = await Promise.allSettled([
        read("/pm-hub/tenants/", { headers, timeout: 12000 },12000),
        read("/pm-hub/properties/", { headers, timeout: 12000 },12000),
        read("/pm-hub/occupancies/", { headers, timeout: 12000 },12000),
        read("/pm-hub/tenant-cases/", { headers, timeout: 12000 },12000),
      ]);
      if(!current())return;
      setRecordsState(extras.every(result=>result.status==="fulfilled"&&(Array.isArray(result.value?.data)||Array.isArray(result.value?.data?.results)))?"ready":"unavailable");
      if (extras[0].status === "fulfilled") setTenants(list(extras[0].value.data));
      if (extras[1].status === "fulfilled") setProperties(list(extras[1].value.data));
      if (extras[2].status === "fulfilled") setOccupancies(list(extras[2].value.data));
      if (extras[3].status === "fulfilled") setCases(list(extras[3].value.data));
    } catch (error) {
      if(current()){setWorkspace(null);setSelected(null);setMobileThreadOpen(false);setRecordsState("unavailable");setLoadError(error?.name==="HomeReadTimeout"||error?.code === "ECONNABORTED" ? "Message loading timed out. Retry to reconnect." : "Could not verify property messages. Retry to reconnect.");}
    } finally { if(current())setLoading(false); }
  }

  useEffect(() => { load();return()=>{generation.current++;controller.current?.abort()}; }, [category]);
  useEffect(() => {
    if (query.get("tab") === "occupancy") setView("records");
    if (query.get("compose") === "1") setCompose(true);
  }, [query]);

  const counts = useMemo(() => categories.reduce((acc, item) => { acc[item] = item === "ALL" ? threads.length : threads.filter((thread) => thread.category === item).length; return acc; }, {}), [threads]);
  const activeOccupancies = occupancies.filter((item) => ["ACTIVE", "NOTICE_GIVEN"].includes(item.status));
  const requestedCase = String(query.get("case") || "").toUpperCase();
  const visibleCases = requestedCase === "EVICTIONS" ? cases.filter((item) => item.case_type === "EVICTION") : requestedCase === "COLLECTIONS" ? cases.filter((item) => item.case_type === "COLLECTIONS") : cases;

  async function sendReply() {
    if (!messagesVerified||!workspace||!selected || !reply.trim()) return;
    const headers = { "X-PM-Workspace-ID": String(workspace.id) };
    await api.post(`/pm-hub/messages/${selected.id}/reply/`, { body: reply.trim() }, { headers });
    setReply(""); setNotice("Internal app reply saved."); await load();
  }

  function openEmail() {
    if (!messagesVerified||!workspace||!selected || selected.internal_only) return;
    setEmailForm({ to: selected.requester_email || "", subject: selected.subject || "", body: reply || "" });
    setEmailOpen(true);
  }

  async function sendEmail(event) {
    event.preventDefault();
    if(!workspace||!messagesVerified||!selected)return;
    const headers = { "X-PM-Workspace-ID": String(workspace.id) };
    const response = await api.post(`/pm-hub/messages/${selected.id}/email/`, emailForm, { headers });
    setEmailOpen(false); setReply(""); setNotice(`${response.data?.detail || "Email sent."} Reference: ${response.data?.reference || "created"}`); await load();
  }

  async function createThread(event) {
    event.preventDefault(); if(!workspace||!messagesVerified)return; const headers = { "X-PM-Workspace-ID": String(workspace.id) };
    await api.post("/pm-hub/messages/", { ...form, tenant_id: form.tenant_id || null, property_id: form.property_id || null }, { headers });
    setCompose(false); setForm({ category: "INTERNAL", subject: "", body: "", tenant_id: "", property_id: "" }); setNotice("Conversation created."); await load();
  }

  async function createOccupancy(event) {
    event.preventDefault(); if(!workspace||!messagesVerified||recordsState!=="ready")return; const headers = { "X-PM-Workspace-ID": String(workspace.id) };
    await api.post("/pm-hub/occupancies/", { ...occupancyForm, tenant_id: Number(occupancyForm.tenant_id), property_id: Number(occupancyForm.property_id) }, { headers });
    setOccupancyOpen(false); setOccupancyForm({ tenant_id: "", property_id: "", move_in_date: "", unit_label: "", notes: "" }); setNotice("Tenant occupancy connected."); await load();
  }

  async function closeOccupancy(item, evicted = false) {
    if(!workspace||!messagesVerified||recordsState!=="ready")return;
    const reason = window.prompt(evicted ? "Eviction or move-out note" : "Move-out reason", evicted ? "Eviction" : "Tenant moved out");
    if (reason === null) return;
    const headers = { "X-PM-Workspace-ID": String(workspace.id) };
    const response = await api.post(`/pm-hub/occupancies/${item.id}/move-out/`, { evicted, move_out_reason: reason }, { headers });
    setNotice(response.data?.detail || "Occupancy closed. Tenant history remains available."); await load();
  }

  async function createCase(event) {
    event.preventDefault(); const headers = { "X-PM-Workspace-ID": String(workspace.id) };
    await api.post("/pm-hub/tenant-cases/", { ...caseForm, tenant_id: Number(caseForm.tenant_id) }, { headers });
    setCaseOpen(false); setCaseForm({ tenant_id: "", case_type: "COLLECTIONS", status: "OPEN", opened_date: new Date().toISOString().slice(0, 10), agency_name: "", agency_email: "", notes: "" }); setNotice("Tenant case opened."); await load();
  }

  return <main ref={host} data-sw-pm-messages="true" data-sw-pm-chat={mobileThreadOpen ? "open" : "list"} data-sw-pm-view={view} className="sw-pm-messages-root space-y-5 px-4 py-6 sm:px-6">
    <div className="sw-pm-messages-mobile-header">
      <div><span>PROPERTY MANAGEMENT / MESSAGES</span><h1>{mobileThreadOpen ? selected?.subject || "Conversation" : "Messages"}</h1><small>{workspace?.name||"Property inbox"} · {messagesVerified?`${threads.length} conversations`:loading?loadingStage:"Not verified"}</small></div>
      <div className="sw-pm-messages-mobile-actions">
        {mobileThreadOpen ? <button type="button" onClick={()=>setMobileThreadOpen(false)}>Back</button> : null}
        <button type="button" disabled={!messagesVerified} onClick={()=>setActionsOpen(true)}>Actions</button>
      </div>
    </div>
    {loadError ? <div role="alert" className="sw-pm-messages-error">{loadError}<button type="button" onClick={load}>Retry</button></div> : null}
    <MessageSourceTabs active="property" onProperty={() => {setView("messages");setMobileThreadOpen(false);}} />
    <div className="sw-pm-views" role="group" aria-label="Property message views"><button type="button" aria-pressed={view==="messages"} onClick={()=>{setView("messages");setMobileThreadOpen(false);}}>Conversations</button><button type="button" aria-pressed={view==="records"} onClick={()=>{setView("records");setMobileThreadOpen(false);}}>Occupancy & Cases</button></div>
    {actionsOpen ? <WorkspaceDrawer variant="sheet" label="Property message actions" onDismiss={()=>setActionsOpen(false)}><section data-flow-content className="sw-pm-action-drawer">
      <div className="sw-pm-action-drawer-heading"><strong>Communications</strong><button type="button" autoFocus onClick={()=>setActionsOpen(false)}>Close</button></div>
      <button type="button" onClick={()=>{setCompose(true);setActionsOpen(false);}}>New Message</button>
      <button type="button" onClick={()=>{setOccupancyOpen(true);setActionsOpen(false);}}>Connect Occupancy</button>
      <button type="button" onClick={()=>{setCaseOpen(true);setActionsOpen(false);}}>Open Case</button>
      <button type="button" onClick={()=>{navigate("/settings?tab=CONNECTIONS");setActionsOpen(false);}}>Connect Gmail / Outlook</button>
      <button type="button" onClick={()=>{navigate("/sbo/inbox");setActionsOpen(false);}}>Business Messages</button>
    </section></WorkspaceDrawer> : null}
    {notice ? <div className="sw-pm-messages-notice rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-4 text-sm text-cyan-100">{notice}</div> : null}
    <section className="sw-pm-message-legacy-intro rounded-[28px] border border-cyan-500/15 bg-[#07111f]/92 p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black text-white">PM Communications & Tenant Records</h2><p className="mt-1 text-xs text-slate-500">App messages, external email, occupancy history, move-outs, eviction, and collections without overwriting history.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setCompose(true)} className="min-h-11 rounded-2xl bg-cyan-400 px-5 text-sm font-black text-slate-950">+ New Message</button><button type="button" onClick={() => setOccupancyOpen(true)} className="min-h-11 rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-5 text-sm font-black text-fuchsia-100">Connect Occupancy</button><button type="button" onClick={() => setCaseOpen(true)} className="min-h-11 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-5 text-sm font-black text-amber-100">Open Case</button></div></div><div className="mt-4 flex gap-2"><button type="button" onClick={() => setView("messages")} className={`rounded-xl px-4 py-2 text-xs font-black ${view === "messages" ? "bg-cyan-400 text-slate-950" : "border border-slate-700 text-slate-400"}`}>Messages</button><button type="button" onClick={() => setView("records")} className={`rounded-xl px-4 py-2 text-xs font-black ${view === "records" ? "bg-cyan-400 text-slate-950" : "border border-slate-700 text-slate-400"}`}>Occupancy & Cases</button></div></section>

    {view === "messages" ? <><section className="sw-pm-message-filters rounded-[28px] border border-cyan-500/15 bg-[#07111f]/92 p-4"><div className="sw-pm-category-desktop flex gap-2 overflow-x-auto pb-1">{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-black ${category === item ? "border-cyan-300 bg-cyan-400 text-slate-950" : "border-slate-700 bg-black/25 text-slate-400"}`}>{item.replace("_", " ")}{counts[item] ? ` ${counts[item]}` : ""}</button>)}</div><label className="sw-pm-category-mobile"><span>Category</span><select aria-label="Filter property conversations" value={category} onChange={event=>setCategory(event.target.value)}>{categories.map(item=><option value={item} key={item}>{item==="ALL"?"All conversations":item.charAt(0)+item.slice(1).toLowerCase()}</option>)}</select></label><div className="sw-pm-message-search mt-4 flex gap-2"><input aria-label="Search tenant, property, subject" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tenant, property, subject..." className={`${inputClass} flex-1`} /><button type="button" onClick={load} className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 px-4 text-sm font-black text-cyan-100">Search</button></div></section>
      <div className="sw-pm-message-columns grid gap-5 lg:grid-cols-[360px_1fr]"><section className="sw-pm-thread-list max-h-[720px] overflow-y-auto rounded-[28px] border border-cyan-500/15 bg-[#07111f]/92 p-3">{loading ? <div role="status" className="sw-pm-message-state p-6 text-sm text-slate-500">{loadingStage}</div> : !messagesVerified ? <div role="status" className="sw-pm-message-state p-6 text-sm text-slate-400">Property conversations not verified.</div> : threads.length ? threads.map((thread) => <button key={thread.id} type="button" onClick={() => {if(selected?.id!==thread.id)setReply("");setSelected(thread);setMobileThreadOpen(true);}} aria-pressed={selected?.id===thread.id} className={`sw-pm-thread-row mb-2 w-full rounded-2xl border p-4 text-left ${selected?.id === thread.id ? "border-cyan-400/45 bg-cyan-500/10" : "border-slate-800 bg-black/20"}`}><div className="flex items-center justify-between gap-3"><span className="text-[10px] font-black uppercase tracking-[0.15em] text-cyan-300">{thread.category}</span><span className="text-[10px] text-slate-500">{thread.status.replaceAll("_", " ")}</span></div><div className="mt-2 font-black text-white">{thread.subject}</div><div className="mt-1 text-xs text-slate-500">{thread.tenant_name || thread.property_owner_name || "Internal team"}{thread.property_name ? ` · ${thread.property_name}` : ""}</div></button>) : <div className="p-6 text-center text-sm text-slate-500">No conversations in this category.</div>}</section>
      <section className="sw-pm-conversation rounded-[28px] border border-cyan-500/15 bg-[#07111f]/92 p-5">{messagesVerified&&selected ? <><div className="border-b border-slate-800 pb-4"><div className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-300">{selected.category}</div><h3 className="mt-2 text-2xl font-black text-white">{selected.subject}</h3><div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">{selected.requester_email ? <span>Email: {selected.requester_email}</span> : null}{selected.tenant_name ? <span>Tenant: {selected.tenant_name}</span> : null}{selected.property_name ? <span>Property: {selected.property_name}</span> : null}{selected.work_order ? <span>Work order #{selected.work_order}</span> : null}{selected.tenant_case ? <span>Case #{selected.tenant_case}</span> : null}</div></div><div className="sw-pm-conversation-messages my-5 space-y-3">{selected.messages?.map((message) => <div key={message.id} className={`rounded-2xl border p-4 ${["PM", "INTERNAL"].includes(message.sender_role) ? "ml-4 border-cyan-500/20 bg-cyan-500/10" : "mr-4 border-slate-700 bg-black/25"}`}><div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">{message.sender_name} · {message.sender_role}</div><div className="mt-2 whitespace-pre-wrap text-sm text-slate-200">{message.body}</div></div>)}</div><textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply or email..." className="min-h-24 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-sm text-white" /><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={sendReply} className="min-h-11 rounded-2xl bg-cyan-400 px-5 text-sm font-black text-slate-950">Save App Reply</button><button type="button" disabled={selected.internal_only} onClick={openEmail} className="min-h-11 rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/15 px-5 text-sm font-black text-fuchsia-100 disabled:opacity-40">Send Email</button><span className="self-center text-xs text-slate-500">Internal conversations cannot be emailed.</span></div></> : <div className="py-16 text-center text-sm text-slate-500">Select a conversation.</div>}</section></div></> : recordsState!=="ready" ? <div role="status" className="p-4 text-sm text-slate-300">{recordsState==="loading"?"Loading property records…":"Property records could not be verified. Retry before making changes."}<button type="button" className="ml-2 underline" onClick={load}>Retry</button></div> :
      <div className="sw-pm-records grid gap-5 xl:grid-cols-2"><section className="rounded-[28px] border border-cyan-500/15 bg-[#07111f]/92 p-5"><div className="flex items-center justify-between"><div><h3 className="text-lg font-black text-white">Current Occupancies</h3><p className="mt-1 text-xs text-slate-500">Evicted automatically opens a case, collections thread, and make-ready work order.</p></div><span className="rounded-full border border-cyan-400/25 px-3 py-1 text-xs text-cyan-200">{activeOccupancies.length} active</span></div><div className="mt-4 space-y-3">{activeOccupancies.length ? activeOccupancies.map((item) => <div key={item.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="font-black text-white">{item.tenant_name}</div><div className="mt-1 text-xs text-slate-500">{item.property_name}{item.unit_label ? ` · ${item.unit_label}` : ""} · Since {item.move_in_date || "unknown"}</div></div><div className="flex gap-2"><button type="button" onClick={() => closeOccupancy(item, false)} className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-black text-slate-200">Move Out</button><button type="button" onClick={() => closeOccupancy(item, true)} className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-100">Evicted</button></div></div></div>) : <div className="rounded-2xl border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">No active occupancies.</div>}</div></section>
      <section className="rounded-[28px] border border-cyan-500/15 bg-[#07111f]/92 p-5"><div className="flex items-center justify-between"><div><h3 className="text-lg font-black text-white">{requestedCase === "EVICTIONS" ? "Eviction Cases" : requestedCase === "COLLECTIONS" ? "Collection Cases" : "Tenant Cases"}</h3><p className="mt-1 text-xs text-slate-500">Eviction, collections, legal, and payment-plan records remain attached to the former tenant.</p></div><span className="rounded-full border border-amber-400/25 px-3 py-1 text-xs text-amber-200">{visibleCases.filter((item) => item.status !== "CLOSED").length} open</span></div><div className="mt-4 space-y-3">{visibleCases.length ? visibleCases.map((item) => <div key={item.id} className="rounded-2xl border border-slate-800 bg-black/25 p-4"><div className="flex items-start justify-between gap-3"><div><div className="font-black text-white">{item.tenant_name}</div><div className="mt-1 text-xs text-slate-500">{item.case_type.replaceAll("_", " ")} · {item.property_name || "Tenant record"}</div></div><span className="rounded-full border border-amber-400/25 px-2 py-1 text-[10px] font-black text-amber-200">{item.status.replaceAll("_", " ")}</span></div><div className="mt-3 grid grid-cols-2 gap-3 text-xs"><div><span className="text-slate-500">Current balance</span><div className="mt-1 font-black text-white">${Number(item.current_balance || 0).toFixed(2)}</div></div><div><span className="text-slate-500">Agency</span><div className="mt-1 font-bold text-white">{item.agency_name || "Not assigned"}</div></div></div></div>) : <div className="rounded-2xl border border-dashed border-slate-700 p-7 text-center text-sm text-slate-500">No matching tenant cases.</div>}</div></section></div>}

    {compose ? <Modal title="New PM Conversation" onClose={() => setCompose(false)}><form onSubmit={createThread}><div className="grid gap-3 sm:grid-cols-2"><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass}>{categories.filter((item) => item !== "ALL").map((item) => <option key={item}>{item}</option>)}</select><input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Subject" className={inputClass} /><select value={form.tenant_id} onChange={(e) => setForm({ ...form, tenant_id: e.target.value })} className={inputClass}><option value="">No tenant</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.full_name || `${tenant.first_name} ${tenant.last_name}`}</option>)}</select><select value={form.property_id} onChange={(e) => setForm({ ...form, property_id: e.target.value })} className={inputClass}><option value="">No property</option>{properties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}</select></div><textarea required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Message or internal note" className="mt-3 min-h-36 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-white" /><Submit>Create Conversation</Submit></form></Modal> : null}
    {occupancyOpen ? <Modal title="Connect Tenant Occupancy" onClose={() => setOccupancyOpen(false)}><form onSubmit={createOccupancy}><div className="grid gap-3 sm:grid-cols-2"><select required value={occupancyForm.tenant_id} onChange={(e) => setOccupancyForm({ ...occupancyForm, tenant_id: e.target.value })} className={inputClass}><option value="">Choose tenant</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.full_name || `${tenant.first_name} ${tenant.last_name}`}</option>)}</select><select required value={occupancyForm.property_id} onChange={(e) => setOccupancyForm({ ...occupancyForm, property_id: e.target.value })} className={inputClass}><option value="">Choose property</option>{properties.map((property) => <option key={property.id} value={property.id}>{property.name}</option>)}</select><input type="date" value={occupancyForm.move_in_date} onChange={(e) => setOccupancyForm({ ...occupancyForm, move_in_date: e.target.value })} className={inputClass} /><input value={occupancyForm.unit_label} onChange={(e) => setOccupancyForm({ ...occupancyForm, unit_label: e.target.value })} placeholder="Unit label, optional" className={inputClass} /></div><textarea value={occupancyForm.notes} onChange={(e) => setOccupancyForm({ ...occupancyForm, notes: e.target.value })} placeholder="Occupancy notes" className="mt-3 min-h-24 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-white" /><Submit>Connect Occupancy</Submit></form></Modal> : null}
    {caseOpen ? <Modal title="Open Tenant Case" onClose={() => setCaseOpen(false)}><form onSubmit={createCase}><div className="grid gap-3 sm:grid-cols-2"><select required value={caseForm.tenant_id} onChange={(e) => setCaseForm({ ...caseForm, tenant_id: e.target.value })} className={inputClass}><option value="">Choose tenant</option>{tenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.full_name || `${tenant.first_name} ${tenant.last_name}`}</option>)}</select><select value={caseForm.case_type} onChange={(e) => setCaseForm({ ...caseForm, case_type: e.target.value })} className={inputClass}><option>COLLECTIONS</option><option>EVICTION</option><option>LEGAL</option><option>PAYMENT_PLAN</option></select><input type="date" value={caseForm.opened_date} onChange={(e) => setCaseForm({ ...caseForm, opened_date: e.target.value })} className={inputClass} /><select value={caseForm.status} onChange={(e) => setCaseForm({ ...caseForm, status: e.target.value })} className={inputClass}><option>OPEN</option><option>NOTICE_SENT</option><option>FILED</option><option>SENT_TO_COLLECTIONS</option><option>PAYMENT_PLAN</option></select><input value={caseForm.agency_name} onChange={(e) => setCaseForm({ ...caseForm, agency_name: e.target.value })} placeholder="Agency or attorney" className={inputClass} /><input type="email" value={caseForm.agency_email} onChange={(e) => setCaseForm({ ...caseForm, agency_email: e.target.value })} placeholder="Agency email" className={inputClass} /></div><textarea value={caseForm.notes} onChange={(e) => setCaseForm({ ...caseForm, notes: e.target.value })} placeholder="Case notes" className="mt-3 min-h-24 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-white" /><Submit>Open Case</Submit></form></Modal> : null}
    {emailOpen ? <Modal title="Send External Email" onClose={() => setEmailOpen(false)}><form onSubmit={sendEmail}><div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-3 text-xs leading-5 text-amber-100">This sends outside SyncWorks and saves a copy in this conversation. The subject receives an SW-PM reference so future replies can be matched. Internal notes are never included.</div><div className="mt-4 grid gap-3"><input required type="email" value={emailForm.to} onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })} placeholder="Recipient email" className={inputClass} /><input required value={emailForm.subject} onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })} placeholder="Subject" className={inputClass} /><textarea required value={emailForm.body} onChange={(e) => setEmailForm({ ...emailForm, body: e.target.value })} placeholder="Email message" className="min-h-40 w-full rounded-2xl border border-slate-700 bg-black/30 p-4 text-white" /></div><Submit>Send Email and Save Copy</Submit></form></Modal> : null}
  </main>;
}
