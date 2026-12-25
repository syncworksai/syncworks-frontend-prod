import "./PersonalSocialMobile.css";
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bell, CalendarDays, Check, ChevronRight, Copy, CreditCard, ImageUp, Link2, Loader2, Pencil, Plus, RefreshCw, Search, Send, Settings, Share2, Trophy, UserPlus, Users, WalletCards, X } from "lucide-react";

import { useAuth } from "../auth/AuthContext";
import {
  acceptConnection, acceptEventInvitation, acceptMembership, cancelEvent, createCollection,
  createEvent, createEventInvitation, createEventResponse, createGroup, createGroupInviteLink, declineConnection,
  declineEventInvitation, declineMembership, getCollectionShares, getCollections, getConnections,
  getEventInvitations, getEventResponses, getEvents, getGroupPaymentSettings, getGroups, getMemberships, inviteMember,
  recordCollectionPayment, searchPeople, sendConnection, updateEvent, updateEventResponse, updateGroup, updateGroupPaymentSettings, uploadEventFlyer,
} from "../api/social";

const TABS = ["Home", "People", "Groups", "Events", "Invites"];
const blankEvent = { title:"", organizer_group:"", date:"", time:"09:00", venue_name:"", address_line1:"", city:"", state:"", entryAmount:"", description:"", prizes:"", rules:"", flyer_url:"", recurrence:"NONE", weather_dependent:false, weather_note:"" };
const cx = (...v) => v.filter(Boolean).join(" ");
const arr = (v) => Array.isArray(v) ? v : [];
const money = (c) => (Number(c || 0) / 100).toLocaleString("en-US", { style:"currency", currency:"USD" });
const nameOf = (p) => p?.display_name || [p?.first_name,p?.last_name].filter(Boolean).join(" ") || p?.email || "SyncWorks user";
const errorText = (e) => e?.response?.data?.detail || e?.response?.data?.non_field_errors?.[0] || e?.message || "Something went wrong.";
const recurrenceRule = (v) => v==="DAILY"?"RRULE:FREQ=DAILY;INTERVAL=1":v==="WEEKLY"?"RRULE:FREQ=WEEKLY;INTERVAL=1":v==="MONTHLY"?"RRULE:FREQ=MONTHLY;INTERVAL=1":"";
const recurrenceValue = (rule) => { const v=String(rule||"").toUpperCase(); return v.includes("FREQ=DAILY")?"DAILY":v.includes("FREQ=WEEKLY")?"WEEKLY":v.includes("FREQ=MONTHLY")?"MONTHLY":"NONE"; };

function Btn({ children, onClick, primary, danger, disabled, className="" }) {
  return <button type="button" disabled={disabled} onClick={onClick} className={cx("min-h-11 rounded-2xl px-4 text-sm font-black disabled:opacity-50", primary ? "bg-cyan-300 text-slate-950" : danger ? "border border-rose-400/25 bg-rose-400/10 text-rose-100" : "border border-white/10 bg-white/[.04] text-slate-200", className)}>{children}</button>;
}
function Card({ title, body, children, action }) {
  return <section className="sw-connect-card rounded-[1.6rem] border border-white/10 bg-[#07111f]/90 p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-black text-white">{title}</h2>{body && <p className="mt-1 text-sm leading-6 text-slate-400">{body}</p>}</div>{action}</div><div className="mt-4">{children}</div></section>;
}
function Sheet({ title, onClose, children }) {
  return <div className="fixed inset-0 z-[100] flex items-end bg-black/70 backdrop-blur-sm sm:items-center sm:justify-center" onMouseDown={onClose}><section onMouseDown={(e)=>e.stopPropagation()} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-[2rem] border border-white/10 bg-[#06101d] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:max-w-xl sm:rounded-[2rem] sm:p-5"><div className="sticky top-0 z-10 mb-4 flex items-center justify-between bg-[#06101d]/95 pb-2"><div><div className="text-[10px] font-black uppercase tracking-[.18em] text-cyan-300">SyncWorks Social</div><h2 className="mt-1 text-xl font-black text-white">{title}</h2></div><button onClick={onClose} className="grid h-11 w-11 place-items-center rounded-full border border-white/10"><X className="h-5 w-5"/></button></div>{children}</section></div>;
}
function Input({ label, value, onChange, type="text", placeholder="" }) {
  return <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">{label}</span><input type={type} value={value} onChange={(e)=>onChange(e.target.value)} placeholder={placeholder} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none focus:border-cyan-400/40"/></label>;
}
function Area({ label, value, onChange }) {
  return <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">{label}</span><textarea rows={3} value={value} onChange={(e)=>onChange(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/40"/></label>;
}
function Status({ children, tone="slate" }) {
  const t={slate:"text-slate-300 bg-white/[.04]",cyan:"text-cyan-100 bg-cyan-400/10",green:"text-emerald-100 bg-emerald-400/10",amber:"text-amber-100 bg-amber-400/10",rose:"text-rose-100 bg-rose-400/10"};
  return <span className={cx("rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-black uppercase",t[tone])}>{children}</span>;
}

export default function Connect() {
  const nav=useNavigate(); const [searchParams]=useSearchParams(); const { user }=useAuth(); const userId=Number(user?.id||0);
  const [tab,setTab]=useState("Home"), [loading,setLoading]=useState(true), [busy,setBusy]=useState(false), [drawer,setDrawer]=useState(null), [error,setError]=useState(""), [notice,setNotice]=useState("");
  const [people,setPeople]=useState([]), [connections,setConnections]=useState([]), [groups,setGroups]=useState([]), [memberships,setMemberships]=useState([]), [events,setEvents]=useState([]), [invites,setInvites]=useState([]), [responses,setResponses]=useState([]), [collections,setCollections]=useState([]), [shares,setShares]=useState([]);
  const [search,setSearch]=useState(""), [inviteSearch,setInviteSearch]=useState(""), [inviteResults,setInviteResults]=useState([]), [inviteRole,setInviteRole]=useState("MEMBER"), [targetGroup,setTargetGroup]=useState("");
  const [groupForm,setGroupForm]=useState({name:"",category:"COMMUNITY",kind:"COMMUNITY",visibility:"PRIVATE",city:"",state:""}), [eventForm,setEventForm]=useState(blankEvent), [collectionForm,setCollectionForm]=useState({title:"",group:"",event:"",total:""});
  const [eventFlyerFile,setEventFlyerFile]=useState(null);
  const [groupInviteLink,setGroupInviteLink]=useState(null);
  const [paymentSettings,setPaymentSettings]=useState({cash_app_url:"",cash_app_label:"",venmo_url:"",venmo_label:"",zelle_instructions:"",stripe_payment_link:""});
  const [paymentForm,setPaymentForm]=useState({amount:"",method:"VENMO",external_reference:""});
  const [groupSettingsEdit,setGroupSettingsEdit]=useState(null);

  const managed=useMemo(()=>new Set(memberships.filter(m=>m.status==="ACTIVE"&&Number(m.user)===userId&&["OWNER","DIRECTOR","MANAGER"].includes(m.role)).map(m=>Number(m.group))),[memberships,userId]);
  const active=useMemo(()=>new Set(memberships.filter(m=>m.status==="ACTIVE"&&Number(m.user)===userId).map(m=>Number(m.group))),[memberships,userId]);
  const friendIds=useMemo(()=>new Set(connections.filter(c=>c.status==="ACCEPTED").map(c=>Number(c.sender)===userId?Number(c.recipient):Number(c.sender))),[connections,userId]);
  const incoming=connections.filter(c=>c.status==="PENDING"&&Number(c.recipient)===userId);
  const membershipInvites=memberships.filter(m=>m.status==="INVITED"&&Number(m.user)===userId);
  const joinRequests=memberships.filter(m=>m.status==="REQUESTED"&&managed.has(Number(m.group)));
  const managerInvites=invites.filter(i=>i.status==="PENDING"&&managed.has(Number(i.target_group)));
  const myResponses=responses.filter(r=>Number(r.user)===userId);
  const pendingRsvp=myResponses.filter(r=>r.response==="PENDING");
  const inviteActions=incoming.length+membershipInvites.length+joinRequests.length+managerInvites.length;
  const actions=inviteActions+pendingRsvp.length;

  async function load(){ setLoading(true); setError(""); const calls=await Promise.allSettled([getConnections(),getGroups(),getMemberships(),getEvents(),getEventInvitations(),getEventResponses(),getCollections(),getCollectionShares()]); const setters=[setConnections,setGroups,setMemberships,setEvents,setInvites,setResponses,setCollections,setShares]; calls.forEach((r,i)=>r.status==="fulfilled"&&setters[i](arr(r.value))); const bad=calls.find(r=>r.status==="rejected"); if(bad)setError(`Some Social data could not load: ${errorText(bad.reason)}`); setLoading(false); }
  useEffect(()=>{load();},[]);
  async function run(fn,msg,close=true){ setBusy(true);setError("");setNotice("");try{await fn();setNotice(msg);if(close)setDrawer(null);await load();}catch(e){setError(errorText(e));}finally{setBusy(false);} }
  const group=(id)=>groups.find(g=>Number(g.id)===Number(id)); const event=(id)=>events.find(e=>Number(e.id)===Number(id));
  const roster=(id)=>memberships.filter(m=>Number(m.group)===Number(id)&&["ACTIVE","INVITED"].includes(m.status));
  const response=(eventId,groupId,uid=userId)=>responses.find(r=>Number(r.event)===Number(eventId)&&Number(r.group)===Number(groupId)&&Number(r.user)===Number(uid));
  const acceptedGroups=(ev)=>{const ids=new Set();if(ev?.organizer_group)ids.add(Number(ev.organizer_group));invites.filter(i=>Number(i.event)===Number(ev?.id)&&i.status==="ACCEPTED").forEach(i=>ids.add(Number(i.target_group)));return [...ids];};
  const canManageEvent=(ev)=>Number(ev?.created_by)===userId||(ev?.organizer_group&&managed.has(Number(ev.organizer_group)));
  const counts=(eventId,groupId)=>{const r=responses.filter(x=>Number(x.event)===Number(eventId)&&Number(x.group)===Number(groupId));return ["YES","MAYBE","NO","PENDING"].reduce((o,k)=>({...o,[k]:r.filter(x=>x.response===k).length}),{});};
  const groupIsTeam=(row)=>["TEAM","CLUB"].includes(String(row?.kind||"").toUpperCase());
  async function acceptGroupInvitation(row) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await acceptMembership(row.id);
      // Newly invited private groups may not have been returned in the
      // initial groups list. Fetch again before choosing the right dashboard.
      const refreshedGroups = arr(await getGroups());
      const joined = refreshedGroups.find((g) => Number(g.id) === Number(row.group));
      nav(groupIsTeam(joined) ? `/connect/groups/${row.group}/sports` : `/connect/groups/${row.group}`);
    } catch (e) {
      setError(errorText(e));
      await load();
    } finally {
      setBusy(false);
    }
  }

  const groupEvents=(id)=>events.filter(ev=>Number(ev.organizer_group)===Number(id)||invites.some(i=>Number(i.event)===Number(ev.id)&&Number(i.target_group)===Number(id)&&i.status==="ACCEPTED"));
  const groupCollections=(id)=>collections.filter(c=>Number(c.group)===Number(id));
  const groupUpcoming=(id)=>groupEvents(id).filter(ev=>ev.status!=="CANCELLED"&&new Date(ev.start_at).getTime()>=Date.now()-21600000).sort((a,b)=>new Date(a.start_at)-new Date(b.start_at));
  const payload=(f)=>({title:f.title.trim(),description:f.description||"",start_at:new Date(`${f.date}T${f.time||"09:00"}:00`).toISOString(),venue_name:f.venue_name||"",address_line1:f.address_line1||"",city:f.city||"",state:f.state||"",entry_amount_cents:Math.round(Number(f.entryAmount||0)*100),prizes:f.prizes||"",rules:f.rules||"",flyer_url:f.flyer_url||"",recurrence_rule:recurrenceRule(f.recurrence),weather_dependent:!!f.weather_dependent,weather_note:f.weather_note||""});
  function editForm(ev){const d=new Date(ev.start_at),pad=n=>String(n).padStart(2,"0");return {title:ev.title||"",organizer_group:ev.organizer_group||"",date:`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,time:`${pad(d.getHours())}:${pad(d.getMinutes())}`,venue_name:ev.venue_name||"",address_line1:ev.address_line1||"",city:ev.city||"",state:ev.state||"",entryAmount:String(Number(ev.entry_amount_cents||0)/100),description:ev.description||"",prizes:ev.prizes||"",rules:ev.rules||"",flyer_url:ev.flyer_url||"",recurrence:recurrenceValue(ev.recurrence_rule),weather_dependent:!!ev.weather_dependent,weather_note:ev.weather_note||""};}
  async function searchPeopleNow(q,setter){if(q.trim().length<2)return setter([]);setBusy(true);try{setter(await searchPeople(q.trim()));}catch(e){setError(errorText(e));}finally{setBusy(false);}}

  async function openGroupSettings(row){
    setDrawer({type:"groupSettings",row});
    setGroupSettingsEdit({
      name:row.name||"",
      description:row.description||"",
      category:row.category||"COMMUNITY",
      kind:row.kind||"COMMUNITY",
      visibility:row.visibility||"PRIVATE",
      allow_followers:row.allow_followers!==false,
      city:row.city||"",
      state:row.state||"",
      logo_url:row.logo_url||"",
    });
    setError("");
    try{
      const data=await getGroupPaymentSettings(row.id);
      setPaymentSettings({
        cash_app_url:data?.cash_app_url||"",
        cash_app_label:data?.cash_app_label||"",
        venmo_url:data?.venmo_url||"",
        venmo_label:data?.venmo_label||"",
        zelle_instructions:data?.zelle_instructions||"",
        stripe_payment_link:data?.stripe_payment_link||"",
      });
    }catch(e){setError(errorText(e));}
  }

  async function saveGroupPaymentSettings(row){
    setBusy(true);setError("");setNotice("");
    try{
      await updateGroupPaymentSettings(row.id,paymentSettings);
      setNotice("Collect payment settings saved.");
      await load();
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }

  async function saveGroupIdentity(row){
    if(!groupSettingsEdit?.name?.trim())return;
    setBusy(true);setError("");setNotice("");
    try{
      await updateGroup(row.id,{...groupSettingsEdit,name:groupSettingsEdit.name.trim(),description:groupSettingsEdit.description.trim()});
      setNotice("Group settings saved.");
      await load();
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }

  async function shareMyConnectionLink(){
    const url=`${window.location.origin}/connect?connect=${userId}`;
    if(navigator.share){
      try{await navigator.share({title:"Connect with me on SyncWorks",text:"Connect with me on SyncWorks Social.",url});return;}catch{}
    }
    await navigator.clipboard?.writeText(url);
    setNotice("Your connection link was copied.");
  }

  async function acceptSharedConnection(){
    const recipient=Number(searchParams.get("connect")||0);
    if(!recipient||recipient===userId)return;
    await run(()=>sendConnection(recipient),"Connection request sent.",false);
  }

  async function ensureGroupShareLink(row){
    setBusy(true);setError("");
    try{
      const data=await createGroupInviteLink(row.id,inviteRole);
      setGroupInviteLink(data);
      return data;
    }catch(e){setError(errorText(e));return null;}finally{setBusy(false);}
  }

  function groupShareUrl(link){
    return link?.token ? `${window.location.origin}/social/invite/${link.token}` : "";
  }

  async function shareGroupLink(row){
    const link=groupInviteLink||await ensureGroupShareLink(row);
    const url=groupShareUrl(link);
    if(!url)return;
    if(navigator.share){
      try{await navigator.share({title:`Join ${row.name} on SyncWorks`,text:`Join ${row.name} on SyncWorks Social.`,url});return;}catch{}
    }
    await navigator.clipboard?.writeText(url);
    setNotice("Group invite link copied.");
  }

  async function copyGroupLink(row){
    const link=groupInviteLink||await ensureGroupShareLink(row);
    const url=groupShareUrl(link);
    if(!url)return;
    await navigator.clipboard?.writeText(url);
    setNotice("Group invite link copied.");
  }

  function EventFields({ form, setForm }) { return <div className="space-y-3"><Input label="Event name" value={form.title} onChange={v=>setForm(f=>({...f,title:v}))}/><div className="grid grid-cols-2 gap-3"><Input label="Date" type="date" value={form.date} onChange={v=>setForm(f=>({...f,date:v}))}/><Input label="Time" type="time" value={form.time} onChange={v=>setForm(f=>({...f,time:v}))}/></div><label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">Repeats</span><select value={form.recurrence||"NONE"} onChange={e=>setForm(f=>({...f,recurrence:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 text-sm text-white"><option value="NONE">Does not repeat</option><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option></select></label><label className={cx("flex items-center justify-between rounded-2xl border p-3",form.weather_dependent?"border-amber-300/25 bg-amber-300/[.06]":"border-white/10")}><span><b className="text-sm">Weather permitting</b><span className="block text-xs text-slate-500">SYNC can flag this event when weather affects the plan.</span></span><input type="checkbox" checked={!!form.weather_dependent} onChange={e=>setForm(f=>({...f,weather_dependent:e.target.checked}))} className="h-5 w-5"/></label>{form.weather_dependent?<Input label="Weather note" value={form.weather_note||""} onChange={v=>setForm(f=>({...f,weather_note:v}))} placeholder="Rain date / field conditions / outdoor only"/>:null}<Input label="Venue" value={form.venue_name} onChange={v=>setForm(f=>({...f,venue_name:v}))}/><Input label="Address" value={form.address_line1} onChange={v=>setForm(f=>({...f,address_line1:v}))}/><div className="grid grid-cols-2 gap-3"><Input label="City" value={form.city} onChange={v=>setForm(f=>({...f,city:v}))}/><Input label="State" value={form.state} onChange={v=>setForm(f=>({...f,state:v}))}/></div><Input label="Entry / cost" value={form.entryAmount} onChange={v=>setForm(f=>({...f,entryAmount:v}))} placeholder="400.00"/><Area label="Description" value={form.description} onChange={v=>setForm(f=>({...f,description:v}))}/><Area label="Prizes / benefits" value={form.prizes} onChange={v=>setForm(f=>({...f,prizes:v}))}/><Area label="Rules / notes" value={form.rules} onChange={v=>setForm(f=>({...f,rules:v}))}/><label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-300/20 bg-cyan-300/[.035] px-3 text-xs font-black text-cyan-100"><ImageUp className="h-4 w-4"/>{eventFlyerFile?eventFlyerFile.name:"Upload flyer image"}<input type="file" accept="image/*" className="hidden" onChange={e=>setEventFlyerFile(e.target.files?.[0]||null)}/></label><Input label="Or flyer image URL" value={form.flyer_url} onChange={v=>setForm(f=>({...f,flyer_url:v}))}/></div>; }

  return <div data-simple-connect="true" className="min-h-screen bg-[#02060c] pb-28 text-slate-100"><main className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:px-5">
    <div className="sw-social-phone-heading"><h1>Social & Groups</h1><button type="button" aria-label="Refresh Social" onClick={load}><RefreshCw className={cx("h-4 w-4",loading&&"animate-spin")}/></button></div>
    <div className="sw-social-tab-grid flex gap-2 overflow-x-auto pb-1">{TABS.map(t=><button key={t} aria-current={tab===t?"page":undefined} onClick={()=>setTab(t)} className={cx("min-h-10 shrink-0 rounded-full px-4 text-xs font-black",tab===t?"bg-white text-slate-950":"border border-white/10 text-slate-400")}>{t}</button>)}<button type="button" className="sw-social-sports-link" onClick={()=>nav("/connect/sports")}><Trophy className="h-4 w-4 text-amber-300"/>Teams & Clubs</button><button onClick={load} className="sw-social-desktop-refresh grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10"><RefreshCw className={cx("h-4 w-4",loading&&"animate-spin")}/></button></div>
    {error&&<div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</div>}{notice&&<div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/10 p-3 text-sm text-cyan-100">{notice}</div>}
    {loading?<div className="grid min-h-64 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-cyan-300"/></div>:<>
      {tab==="Home"&&<div className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-1">
          <div><h1 className="text-lg font-black text-white">Upcoming by group</h1><p className="text-xs text-slate-500">What’s next without the dashboard clutter.</p></div>
          <button type="button" onClick={()=>setTab("Invites")} className={cx("relative grid h-11 w-11 place-items-center rounded-full border",inviteActions?"border-amber-300/25 bg-amber-300/10 text-amber-200":"border-white/10 text-slate-500")}><Bell className="h-4 w-4"/>{inviteActions?<span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[9px] font-black text-white">{inviteActions}</span>:null}</button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {groups.filter(g=>active.has(Number(g.id))).map(g=>{const upcoming=groupUpcoming(g.id).slice(0,2);return <section key={g.id} className="rounded-2xl border border-white/10 bg-[#07111f] p-3"><button type="button" onClick={()=>setDrawer({type:"group",row:g})} className="flex w-full items-center justify-between gap-2 text-left"><div className="min-w-0"><b className="block truncate text-sm text-white">{g.name}</b><span className="text-[9px] font-black uppercase text-slate-500">{g.kind}</span></div><ChevronRight className="h-4 w-4 text-slate-600"/></button>{groupIsTeam(g) ? <button type="button" onClick={()=>nav(`/connect/groups/${g.id}/sports`)} className="mt-3 flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-cyan-300/35 bg-gradient-to-r from-cyan-300/15 to-violet-400/10 px-3 text-left"><span className="flex items-center gap-2 text-xs font-black text-cyan-100"><Trophy className="h-4 w-4 text-amber-300"/>Open Team Dashboard</span><ChevronRight className="h-4 w-4 text-cyan-200"/></button> : null}<div className="mt-2 space-y-1.5">{upcoming.map(ev=><button key={ev.id} type="button" onClick={()=>setDrawer({type:"event",row:ev})} className="flex w-full items-center gap-2 rounded-xl border border-white/8 bg-black/15 p-2 text-left"><CalendarDays className="h-3.5 w-3.5 shrink-0 text-cyan-300"/><span className="min-w-0 flex-1"><b className="block truncate text-[10px] text-slate-100">{ev.title}</b><span className="block text-[9px] text-slate-500">{new Date(ev.start_at).toLocaleString()}</span></span></button>)}{!upcoming.length?<div className="rounded-xl border border-dashed border-white/10 p-3 text-center text-[10px] text-slate-600">No upcoming events.</div>:null}</div></section>})}
          {!groups.filter(g=>active.has(Number(g.id))).length?<Card title="No groups yet" body="Create or join a group and its upcoming events will live here."><Btn primary onClick={()=>setTab("Groups")}>Open groups</Btn></Card>:null}
        </div>
      </div>}
      {tab==="People"&&<>
        <Card title="Connect with people" body="Share your profile link or review connection status.">
          <div className="grid gap-2 sm:grid-cols-3">
            <Btn primary onClick={shareMyConnectionLink}><Share2 className="mr-1 inline h-4 w-4"/>Share my connect link</Btn>
            <div className="rounded-xl border border-emerald-300/15 bg-emerald-300/[.04] p-2 text-center"><b className="block text-lg text-white">{connections.filter(c=>c.status==="ACCEPTED").length}</b><span className="text-[8px] uppercase text-slate-500">Connected</span></div>
            <div className="rounded-xl border border-amber-300/15 bg-amber-300/[.04] p-2 text-center"><b className="block text-lg text-white">{connections.filter(c=>c.status==="PENDING").length}</b><span className="text-[8px] uppercase text-slate-500">Pending</span></div>
          </div>
          {Number(searchParams.get("connect")||0)&&Number(searchParams.get("connect"))!==userId?<div className="mt-3 flex items-center justify-between rounded-xl border border-violet-300/20 bg-violet-300/[.05] p-3"><div><b className="text-xs text-white">Shared SyncWorks connection</b><div className="text-[9px] text-slate-500">Send a connection request to the person who shared this link.</div></div><Btn primary onClick={acceptSharedConnection}>Connect</Btn></div>:null}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {connections.filter(c=>c.status==="PENDING").map(c=>{const incomingRow=Number(c.recipient)===userId;const person=incomingRow?c.sender_detail:c.recipient_detail;return <div key={c.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-black/15 p-2.5"><div><b className="text-[10px] text-white">{nameOf(person)}</b><div className="text-[8px] text-slate-500">{incomingRow?"Incoming request":"Request sent"}</div></div>{incomingRow?<Btn primary onClick={()=>run(()=>acceptConnection(c.id),"Friend request accepted.",false)}>Accept</Btn>:<Status tone="amber">Pending</Status>}</div>})}
          </div>
        </Card><Card title="Find people" body="Connect with registered SyncWorks users."><div className="flex gap-2"><div className="relative flex-1"><Search className="absolute left-4 top-4 h-4 w-4 text-slate-500"/><input value={search} onChange={e=>setSearch(e.target.value)} onKeyDown={e=>e.key==="Enter"&&searchPeopleNow(search,setPeople)} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 pl-11 pr-4" placeholder="Name or email"/></div><Btn primary onClick={()=>searchPeopleNow(search,setPeople)}>Search</Btn></div></Card><div className="grid gap-3 md:grid-cols-2">{people.map(p=>{const c=connections.find(x=>(Number(x.sender)===userId&&Number(x.recipient)===Number(p.id))||(Number(x.recipient)===userId&&Number(x.sender)===Number(p.id)));return <div key={p.id} className="rounded-2xl border border-white/10 bg-[#07111f] p-4"><b>{nameOf(p)}</b><div className="text-xs text-slate-500">{p.email}</div><div className="mt-3">{friendIds.has(Number(p.id))?<Status tone="green">Connected</Status>:c?.status==="PENDING"?<Status tone="amber">Pending</Status>:<Btn primary onClick={()=>run(()=>sendConnection(p.id),"Friend request sent.")}><UserPlus className="mr-2 inline h-4 w-4"/>Add friend</Btn>}</div></div>})}</div></>}
      {tab==="Groups"&&<Card title="Groups" body="Organized by category. Every group keeps its own dashboard, calendar, settings and sharing." action={<div className="flex items-center gap-2"><button type="button" onClick={()=>nav("/customer/games/clubs")} className="min-h-10 rounded-xl border border-violet-400/30 px-3 text-[10px] font-black text-violet-200">Card Club</button><Btn primary onClick={()=>setDrawer({type:"createGroup"})}><Plus className="mr-1 inline h-4 w-4"/>Create</Btn></div>}><div className="space-y-4">{["SPORTS","FAMILY","WORK","HOBBIES","CHURCH","FRIENDS","COMMUNITY","OTHER"].map(category=>{const rows=groups.filter(g=>(g.category||"COMMUNITY")===category);if(!rows.length)return null;return <section key={category}><div className="mb-2 text-[10px] font-black uppercase tracking-[.16em] text-slate-500">{category}</div><div className="grid gap-3 md:grid-cols-3">{rows.map(g=>{const upcoming=groupUpcoming(g.id);const ge=groupEvents(g.id);const gc=groupCollections(g.id);return <button key={g.id} onClick={()=>setDrawer({type:"group",row:g})} className={cx("rounded-2xl border p-4 text-left transition hover:-translate-y-px",groupIsTeam(g)?"border-cyan-400/20 bg-cyan-400/[.045]":"border-white/10 bg-white/[.03]")}><div className="flex justify-between gap-2"><b>{g.name}</b><Status tone={groupIsTeam(g)?"cyan":"slate"}>{g.kind}</Status></div><div className="mt-2 text-xs text-slate-500">{g.member_count||roster(g.id).filter(m=>m.status==="ACTIVE").length} members · {Number(g.follower_count||0)} followers · {ge.length} events</div>{upcoming[0]?<div className="mt-3 rounded-xl border border-white/10 bg-black/15 p-2 text-[11px] text-slate-300"><CalendarDays className="mr-1 inline h-3.5 w-3.5 text-cyan-300"/>{new Date(upcoming[0].start_at).toLocaleDateString()} · {upcoming[0].title}</div>:null}<div className="mt-4 flex justify-between text-xs font-black text-cyan-100">{groupIsTeam(g)?"Open team workspace":"Open group workspace"} <ChevronRight className="h-4 w-4"/></div></button>})}</div></section>})}</div></Card>}
      {tab==="Invites"&&<div className="space-y-3">
        <div className="flex items-center justify-between px-1"><div><h1 className="text-lg font-black text-white">Invites & requests</h1><p className="text-xs text-slate-500">Friend requests, group invitations and join approvals.</p></div><Status tone={inviteActions?"amber":"green"}>{inviteActions}</Status></div>
        {incoming.map(row=><section key={"c"+row.id} className="rounded-2xl border border-white/10 bg-[#07111f] p-3"><div className="flex items-center justify-between gap-3"><div><b className="text-sm text-white">{nameOf(row.sender_detail)}</b><div className="text-[10px] text-slate-500">Sent you a friend request</div></div><div className="flex gap-1.5"><Btn primary onClick={()=>run(()=>acceptConnection(row.id),"Friend request accepted.",false)}>Accept</Btn><Btn danger onClick={()=>run(()=>declineConnection(row.id),"Friend request declined.",false)}>X</Btn></div></div></section>)}
        {membershipInvites.map(row=><section key={"m"+row.id} className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[.035] p-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><b className="block truncate text-sm text-white">{nameOf(row.invited_by_detail)} invited you</b><div className="truncate text-[10px] text-slate-500">Join {row.group_name||group(row.group)?.name} · {row.role}</div></div><div className="flex gap-1.5"><Btn primary onClick={()=>acceptGroupInvitation(row)} disabled={busy}>{groupIsTeam(group(row.group))?"Join & open team":"Join & open group"}</Btn><Btn danger onClick={()=>run(()=>declineMembership(row.id),"Invitation declined.",false)}>X</Btn></div></div></section>)}
        {joinRequests.map(row=><section key={"j"+row.id} className="rounded-2xl border border-violet-300/15 bg-violet-300/[.035] p-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><b className="block truncate text-sm text-white">{nameOf(row.user_detail)} wants to join</b><div className="truncate text-[10px] text-slate-500">{row.group_name||group(row.group)?.name} · {row.role}</div></div><div className="flex gap-1.5"><Btn primary onClick={()=>run(()=>acceptMembership(row.id),"Join request approved.",false)}><Check className="h-4 w-4"/></Btn><Btn danger onClick={()=>run(()=>declineMembership(row.id),"Join request declined.",false)}>X</Btn></div></div></section>)}
        {managerInvites.map(row=><section key={"e"+row.id} className="rounded-2xl border border-amber-300/15 bg-amber-300/[.035] p-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><b className="block truncate text-sm text-white">{event(row.event)?.title}</b><div className="truncate text-[10px] text-slate-500">Event invitation for {group(row.target_group)?.name}</div></div><Btn onClick={()=>setDrawer({type:"eventInvite",row})}>Review</Btn></div></section>)}
        {!inviteActions?<div className="rounded-2xl border border-dashed border-white/10 p-6 text-center"><Bell className="mx-auto h-5 w-5 text-slate-600"/><div className="mt-2 text-sm font-black text-slate-400">No pending invites</div><div className="mt-1 text-xs text-slate-600">New friend and group requests will show up here.</div></div>:null}
      </div>}
      {tab==="Events"&&<Card title="Events" body="Accepted events sync to members’ SyncWorks calendars; organizer edits update the same entry." action={<Btn primary onClick={()=>{setEventFlyerFile(null);setEventForm(blankEvent);setDrawer({type:"createEvent"});}}><Plus className="mr-1 inline h-4 w-4"/>Create</Btn>}><div className="space-y-3">{events.map(ev=><button key={ev.id} onClick={()=>setDrawer({type:"event",row:ev})} className="w-full rounded-2xl border border-white/10 bg-white/[.03] p-4 text-left"><div className="flex justify-between gap-3"><div><b>{ev.title}</b><div className="mt-1 text-xs text-slate-400">{new Date(ev.start_at).toLocaleString()} · {ev.venue_name||"Location TBD"}</div><div className="text-xs text-slate-500">{money(ev.entry_amount_cents)} · version {ev.version}{ev.recurrence_rule?` · ${recurrenceValue(ev.recurrence_rule).toLowerCase()}`:""}{ev.weather_dependent?" · weather permitting":""}</div></div><Status tone={ev.status==="CANCELLED"?"rose":"cyan"}>{ev.status}</Status></div></button>)}</div></Card>}
    </>}
    <button onClick={()=>nav("/calendar")} className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/[.05] px-4 text-sm font-black text-emerald-100"><span><CalendarDays className="mr-2 inline h-4 w-4"/>Open SyncWorks Calendar</span><ChevronRight className="h-4 w-4"/></button>
  </main>

  {drawer?.type==="connection"&&<Sheet title="Friend request" onClose={()=>setDrawer(null)}><div className="grid grid-cols-2 gap-2"><Btn primary onClick={()=>run(()=>acceptConnection(drawer.row.id),"Friend request accepted.")}>Accept</Btn><Btn danger onClick={()=>run(()=>declineConnection(drawer.row.id),"Friend request declined.")}>Decline</Btn></div></Sheet>}
  {drawer?.type==="membership"&&<Sheet title="Group invitation" onClose={()=>setDrawer(null)}><p className="mb-4 text-sm text-slate-400">Join {group(drawer.row.group)?.name} as {drawer.row.role}?</p><div className="grid grid-cols-2 gap-2"><Btn primary onClick={()=>run(()=>acceptMembership(drawer.row.id),"Group joined.")}>Join</Btn><Btn danger onClick={()=>run(()=>declineMembership(drawer.row.id),"Invitation declined.")}>Decline</Btn></div></Sheet>}
  {drawer?.type==="createGroup"&&<Sheet title="Create group" onClose={()=>setDrawer(null)}><div className="space-y-3"><Input label="Name" value={groupForm.name} onChange={v=>setGroupForm(f=>({...f,name:v}))}/><label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">Category</span><select value={groupForm.category} onChange={e=>setGroupForm(f=>({...f,category:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="SPORTS">Sports</option><option value="FAMILY">Family</option><option value="WORK">Work</option><option value="HOBBIES">Hobbies</option><option value="CHURCH">Church / Faith</option><option value="FRIENDS">Friends</option><option value="COMMUNITY">Community</option><option value="OTHER">Other</option></select></label><select value={groupForm.kind} onChange={e=>setGroupForm(f=>({...f,kind:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="ORGANIZATION">Organization</option><option value="DIVISION">Division / chapter</option><option value="TEAM">Team</option><option value="CLUB">Club</option><option value="COMMUNITY">Community</option><option value="OTHER">Other</option></select><div className="grid grid-cols-2 gap-2"><Input label="City" value={groupForm.city} onChange={v=>setGroupForm(f=>({...f,city:v}))}/><Input label="State" value={groupForm.state} onChange={v=>setGroupForm(f=>({...f,state:v}))}/></div><Btn primary className="w-full" disabled={!groupForm.name.trim()} onClick={()=>run(()=>createGroup(groupForm),"Group created.")}>Create group</Btn></div></Sheet>}
  {drawer?.type==="group"&&<Sheet title={drawer.row.name} onClose={()=>setDrawer(null)}>{(()=>{const row=drawer.row;const members=roster(row.id);const activeMembers=members.filter(m=>m.status==="ACTIVE");const ge=groupEvents(row.id);const upcoming=groupUpcoming(row.id);const gc=groupCollections(row.id);const isTeam=groupIsTeam(row);const canManage=managed.has(Number(row.id));return <div className="space-y-4"><section className={cx("rounded-2xl border p-4",isTeam?"border-cyan-400/20 bg-cyan-400/[.05]":"border-white/10 bg-white/[.03]")}><div className="flex items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><Status tone={isTeam?"cyan":"slate"}>{row.kind}</Status>{canManage?<Status tone="green">Manager</Status>:<Status>Member</Status>}</div><p className="mt-3 text-sm text-slate-400">{[row.city,row.state].filter(Boolean).join(", ")||"SyncWorks Social group"}</p></div>{isTeam?<Trophy className="h-6 w-6 text-amber-300"/>:<Users className="h-6 w-6 text-cyan-300"/>}</div><div className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-black/20 p-2"><b className="block text-lg text-white">{activeMembers.length}</b><span className="text-[9px] uppercase text-slate-500">Members</span></div><div className="rounded-xl bg-black/20 p-2"><b className="block text-lg text-white">{ge.length}</b><span className="text-[9px] uppercase text-slate-500">Events</span></div><div className="rounded-xl bg-black/20 p-2"><b className="block text-lg text-white">{gc.length}</b><span className="text-[9px] uppercase text-slate-500">Collections</span></div></div></section>{isTeam ? <button type="button" onClick={()=>nav(`/connect/groups/${row.id}/sports`)} className="flex min-h-[5rem] w-full items-center justify-between gap-3 rounded-2xl border border-cyan-300/45 bg-gradient-to-r from-cyan-300/20 to-violet-400/10 px-4 text-left shadow-[0_0_22px_rgba(34,211,238,.12)]"><span className="min-w-0"><span className="block text-base font-black text-white"><Trophy className="mr-2 inline h-5 w-5 text-amber-300"/>Open Team Dashboard</span><span className="mt-1 block text-[11px] leading-5 text-cyan-100/80">Your player card, schedule, stats, lineup, chat and Game Book.</span></span><ChevronRight className="h-5 w-5 shrink-0 text-cyan-200"/></button> : null}
<button type="button" onClick={()=>nav(`/connect/groups/${row.id}`)} className="flex min-h-12 w-full items-center justify-between rounded-2xl border border-violet-300/20 bg-violet-300/[.04] px-4 text-left"><span><span className="block text-sm font-black text-white"><Users className="mr-2 inline h-4 w-4 text-violet-300"/>Open group dashboard</span><span className="mt-1 block text-[11px] text-slate-400">Members, events, chat, collections and group activity.</span></span><ChevronRight className="h-5 w-5 text-violet-200"/></button>{canManage?<div className="grid grid-cols-2 gap-2"><Btn onClick={()=>{setEventFlyerFile(null);setEventForm({...blankEvent,organizer_group:String(row.id)});setDrawer({type:"createEvent"});}}><CalendarDays className="mr-1 inline h-4 w-4"/>Create event</Btn><Btn onClick={()=>openGroupSettings(row)}><Settings className="mr-1 inline h-4 w-4"/>Settings</Btn></div>:null}<section className="rounded-2xl border border-white/10 p-4"><div className="flex items-center justify-between"><div><b className="text-sm text-white">Upcoming</b><div className="text-[11px] text-slate-500">This group’s shared schedule</div></div><button type="button" onClick={()=>{setDrawer(null);setTab("Events");}} className="text-xs font-black text-cyan-300">All events</button></div><div className="mt-3 space-y-2">{upcoming.slice(0,3).map(ev=><button key={ev.id} type="button" onClick={()=>setDrawer({type:"event",row:ev})} className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[.025] p-3 text-left"><CalendarDays className="h-4 w-4 shrink-0 text-cyan-300"/><span className="min-w-0 flex-1"><b className="block truncate text-xs text-white">{ev.title}</b><span className="block text-[10px] text-slate-500">{new Date(ev.start_at).toLocaleString()}</span></span><ChevronRight className="h-4 w-4 text-slate-600"/></button>)}{!upcoming.length?<div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">No upcoming group events.</div>:null}</div></section><section className="rounded-2xl border border-white/10 p-4"><div className="flex items-center justify-between"><div><b className="text-sm text-white">Members</b><div className="text-[11px] text-slate-500">Active and invited people stay attached to this group.</div></div><Status>{members.length}</Status></div><div className="mt-3 space-y-2">{members.map(m=><div key={m.id} className="flex justify-between rounded-xl border border-white/10 bg-white/[.02] p-3"><div><b className="text-sm">{nameOf(m.user_detail)}</b><div className="text-xs text-slate-500">{m.role}</div></div><Status tone={m.status==="ACTIVE"?"green":"amber"}>{m.status}</Status></div>)}{!members.length?<div className="text-xs text-slate-500">No members yet.</div>:null}</div>{canManage?<Btn primary className="mt-3 w-full" onClick={()=>{setInviteSearch("");setInviteResults([]);setDrawer({type:"inviteMember",row});}}><UserPlus className="mr-2 inline h-4 w-4"/>Invite member</Btn>:null}</section><div className="grid grid-cols-2 gap-2"><Btn primary onClick={()=>nav(`/connect/events/${drawer.row.id}`)}>Open full event</Btn><Btn onClick={()=>nav("/calendar")}><CalendarDays className="mr-1 inline h-4 w-4"/>Calendar</Btn></div></div>;})()}</Sheet>}
  {drawer?.type==="inviteMember"&&<Sheet title={`Invite to ${drawer.row.name}`} onClose={()=>{setDrawer(null);setGroupInviteLink(null);}}><div className="space-y-4">
    <section className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[.04] p-3">
      <div className="flex items-start justify-between gap-3"><div><b className="text-sm text-white">Share invite link</b><div className="mt-1 text-[10px] leading-4 text-slate-500">Send it in Messenger, text, email or anywhere else. The person signs in and requests to join.</div></div><Link2 className="h-4 w-4 text-cyan-300"/></div>
      <select value={inviteRole} onChange={e=>{setInviteRole(e.target.value);setGroupInviteLink(null);}} className="mt-3 h-11 w-full rounded-xl border border-white/10 bg-black/20 px-3 text-xs"><option value="MEMBER">Member</option><option value="MANAGER">Manager / Coach</option><option value="DIRECTOR">Director</option></select>
      <div className="mt-2 grid grid-cols-2 gap-2"><Btn primary onClick={()=>shareGroupLink(drawer.row)}><Share2 className="mr-1 inline h-4 w-4"/>Share</Btn><Btn onClick={()=>copyGroupLink(drawer.row)}><Copy className="mr-1 inline h-4 w-4"/>Copy link</Btn></div>
      {groupInviteLink?<div className="mt-2 break-all rounded-xl bg-black/20 p-2 text-[9px] text-slate-500">{groupShareUrl(groupInviteLink)}</div>:null}
    </section>
    <section className="rounded-2xl border border-white/10 p-3">
      <b className="text-sm text-white">Invite existing SyncWorks user</b>
      <div className="mt-3 flex gap-2"><input value={inviteSearch} onChange={e=>setInviteSearch(e.target.value)} className="h-12 flex-1 rounded-2xl border border-white/10 bg-black/20 px-4" placeholder="Name or email"/><Btn primary onClick={()=>searchPeopleNow(inviteSearch,setInviteResults)}>Search</Btn></div>
      <div className="mt-3 space-y-2">{inviteResults.map(p=><div key={p.id} className="flex items-center justify-between rounded-2xl border border-white/10 p-3"><div><b>{nameOf(p)}</b><div className="text-xs text-slate-500">{p.email}</div></div><Btn primary onClick={()=>run(()=>inviteMember({group:Number(drawer.row.id),user:Number(p.id),role:inviteRole}),"Member invited.",false)}>Invite</Btn></div>)}</div>
    </section>
  </div></Sheet>}

  {drawer?.type==="groupSettings"&&<Sheet title={`${drawer.row.name} settings`} onClose={()=>setDrawer(null)}><div className="space-y-4">
    {groupSettingsEdit?<section className="rounded-2xl border border-violet-300/15 bg-violet-300/[.035] p-3">
      <div className="flex items-start justify-between gap-3"><div><b className="text-sm text-white">Group identity</b><div className="mt-1 text-[10px] text-slate-500">Name, category, type, visibility and follower settings.</div></div><Settings className="h-4 w-4 text-violet-300"/></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Input label="Name" value={groupSettingsEdit.name} onChange={v=>setGroupSettingsEdit(s=>({...s,name:v}))}/>
        <Input label="Logo URL" value={groupSettingsEdit.logo_url} onChange={v=>setGroupSettingsEdit(s=>({...s,logo_url:v}))}/>
        <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">Category</span><select value={groupSettingsEdit.category} onChange={e=>setGroupSettingsEdit(s=>({...s,category:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="SPORTS">Sports</option><option value="FAMILY">Family</option><option value="WORK">Work</option><option value="HOBBIES">Hobbies</option><option value="CHURCH">Church / Faith</option><option value="FRIENDS">Friends</option><option value="COMMUNITY">Community</option><option value="OTHER">Other</option></select></label>
        <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">Type</span><select value={groupSettingsEdit.kind} onChange={e=>setGroupSettingsEdit(s=>({...s,kind:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="ORGANIZATION">Organization</option><option value="DIVISION">Division / Chapter</option><option value="TEAM">Team</option><option value="CLUB">Club</option><option value="COMMUNITY">Community</option><option value="HOUSEHOLD">Household</option><option value="OTHER">Other</option></select></label>
        <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">Visibility</span><select value={groupSettingsEdit.visibility} onChange={e=>setGroupSettingsEdit(s=>({...s,visibility:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="PUBLIC">Public</option><option value="PRIVATE">Private</option><option value="INVITE_ONLY">Invite only</option></select></label>
        <div className="grid grid-cols-2 gap-2"><Input label="City" value={groupSettingsEdit.city} onChange={v=>setGroupSettingsEdit(s=>({...s,city:v}))}/><Input label="State" value={groupSettingsEdit.state} onChange={v=>setGroupSettingsEdit(s=>({...s,state:v}))}/></div>
      </div>
      <Area label="Description" value={groupSettingsEdit.description} onChange={v=>setGroupSettingsEdit(s=>({...s,description:v}))}/>
      <label className="mt-2 flex items-center justify-between rounded-xl border border-white/10 p-3 text-xs"><span><b className="text-white">Allow followers</b><span className="block text-[10px] text-slate-500">Followers can track public group activity without joining.</span></span><input type="checkbox" checked={!!groupSettingsEdit.allow_followers} onChange={e=>setGroupSettingsEdit(s=>({...s,allow_followers:e.target.checked}))} className="h-5 w-5"/></label>
      <Btn primary className="mt-3 w-full" disabled={busy||!groupSettingsEdit.name.trim()} onClick={()=>saveGroupIdentity(drawer.row)}>Save group</Btn>
    </section>:null}
    <section className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[.035] p-3">
      <div className="flex items-start justify-between gap-3"><div><b className="text-sm text-white">Collect payment methods</b><div className="mt-1 text-[10px] leading-4 text-slate-500">Save once and reuse for this group’s collections.</div></div><CreditCard className="h-4 w-4 text-cyan-300"/></div>
      <div className="mt-3 space-y-2">
        <Input label="Cash App link" value={paymentSettings.cash_app_url} onChange={v=>setPaymentSettings(s=>({...s,cash_app_url:v}))} placeholder="https://cash.app/$yourname"/>
        <Input label="Cash App label" value={paymentSettings.cash_app_label} onChange={v=>setPaymentSettings(s=>({...s,cash_app_label:v}))} placeholder="$yourname"/>
        <Input label="Venmo link" value={paymentSettings.venmo_url} onChange={v=>setPaymentSettings(s=>({...s,venmo_url:v}))} placeholder="https://venmo.com/u/yourname"/>
        <Input label="Venmo label" value={paymentSettings.venmo_label} onChange={v=>setPaymentSettings(s=>({...s,venmo_label:v}))} placeholder="@yourname"/>
        <Input label="Zelle instructions" value={paymentSettings.zelle_instructions} onChange={v=>setPaymentSettings(s=>({...s,zelle_instructions:v}))} placeholder="Send to email or phone"/>
        <Input label="Stripe payment link" value={paymentSettings.stripe_payment_link} onChange={v=>setPaymentSettings(s=>({...s,stripe_payment_link:v}))} placeholder="https://buy.stripe.com/..."/>
      </div>
      <div className="mt-3 rounded-xl border border-amber-300/15 bg-amber-300/[.05] p-2 text-[9px] leading-4 text-amber-100">SyncWorks Collect uses a fixed 1% platform fee. Stripe can collect it automatically once checkout is fully connected; external Cash App/Venmo/Zelle payments create the same 1% fee obligation when marked received.</div>
      <Btn primary className="mt-3 w-full" disabled={busy} onClick={()=>saveGroupPaymentSettings(drawer.row)}>Save payment settings</Btn>
    </section>

    <section className="rounded-2xl border border-white/10 p-3">
      <div className="flex items-center justify-between gap-3"><div><b className="text-sm text-white">Collections</b><div className="text-[10px] text-slate-500">League fees, jerseys, trips, events and more.</div></div><Btn primary onClick={()=>{setCollectionForm({title:"",group:String(drawer.row.id),event:"",total:""});setDrawer({type:"createCollection"});}}><Plus className="h-4 w-4"/></Btn></div>
      <div className="mt-3 space-y-2">{groupCollections(drawer.row.id).map(row=><button key={row.id} type="button" onClick={()=>setDrawer({type:"collection",row})} className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[.02] p-3 text-left"><span><b className="block text-xs text-white">{row.title}</b><span className="text-[10px] text-slate-500">{money(row.collected_amount_cents)} / {money(row.total_amount_cents)}</span></span><Status tone={row.status==="FUNDED"?"green":"amber"}>{row.status}</Status></button>)}{!groupCollections(drawer.row.id).length?<div className="rounded-xl border border-dashed border-white/10 p-3 text-center text-[10px] text-slate-600">No collections yet.</div>:null}</div>
    </section>

    <button type="button" onClick={()=>nav("/settings")} className="flex min-h-11 w-full items-center justify-between rounded-xl border border-white/10 px-3 text-xs font-black text-slate-300"><span>Stripe Connect / account settings</span><ChevronRight className="h-4 w-4"/></button>
  </div></Sheet>}

  {drawer?.type==="createEvent"&&<Sheet title="Create event" onClose={()=>setDrawer(null)}><div className="space-y-3"><select value={eventForm.organizer_group} onChange={e=>setEventForm(f=>({...f,organizer_group:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="">Personal event</option>{groups.filter(g=>managed.has(Number(g.id))).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select><EventFields form={eventForm} setForm={setEventForm}/><Btn primary className="w-full" disabled={!eventForm.title.trim()||!eventForm.date} onClick={()=>{const p={...payload(eventForm),status:"PUBLISHED"};if(eventForm.organizer_group)p.organizer_group=Number(eventForm.organizer_group);return run(async()=>{const created=await createEvent(p);if(eventFlyerFile)await uploadEventFlyer(created.id,eventFlyerFile);setEventFlyerFile(null);},"Event created and added to member calendars.");}}>Create event</Btn></div></Sheet>}
  {drawer?.type==="event"&&<Sheet title={drawer.row.title} onClose={()=>setDrawer(null)}><div className="space-y-4">{(drawer.row.flyer_image_url||drawer.row.flyer_url)?<img src={drawer.row.flyer_image_url||drawer.row.flyer_url} alt="" className="max-h-72 w-full rounded-2xl border border-white/10 object-cover"/>:null}<div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/[.05] p-4"><div className="flex justify-between gap-3"><div><b>{new Date(drawer.row.start_at).toLocaleString()}</b><div className="mt-1 text-xs text-slate-400">{drawer.row.venue_name||"Venue TBD"}</div><div className="text-xs text-slate-500">{[drawer.row.address_line1,drawer.row.city,drawer.row.state].filter(Boolean).join(", ")}</div></div><Status tone={drawer.row.status==="CANCELLED"?"rose":"cyan"}>v{drawer.row.version}</Status></div><div className="mt-3 flex flex-wrap gap-2">{drawer.row.recurrence_rule?<Status tone="cyan">Repeats {recurrenceValue(drawer.row.recurrence_rule)}</Status>:null}{drawer.row.weather_dependent?<Status tone="amber">Weather permitting</Status>:null}</div><div className="mt-3 text-sm">{money(drawer.row.entry_amount_cents)}</div>{drawer.row.description&&<p className="mt-2 text-sm text-slate-300">{drawer.row.description}</p>}{drawer.row.weather_note&&<p className="mt-2 text-xs text-amber-200"><b>Weather:</b> {drawer.row.weather_note}</p>}{drawer.row.prizes&&<p className="mt-2 text-xs text-slate-400"><b>Prizes:</b> {drawer.row.prizes}</p>}{drawer.row.rules&&<p className="mt-2 text-xs text-slate-400"><b>Rules:</b> {drawer.row.rules}</p>}</div>{canManageEvent(drawer.row)&&drawer.row.status!=="CANCELLED"&&<div className="grid grid-cols-2 gap-2"><Btn primary onClick={()=>{setEventFlyerFile(null);setEventForm(editForm(drawer.row));setDrawer({type:"editEvent",row:drawer.row});}}><Pencil className="mr-1 inline h-4 w-4"/>Edit</Btn><Btn onClick={()=>{setTargetGroup("");setDrawer({type:"inviteGroup",row:drawer.row});}}><Send className="mr-1 inline h-4 w-4"/>Invite group</Btn></div>}{acceptedGroups(drawer.row).map(gid=>{const c=counts(drawer.row.id,gid),mine=active.has(gid)?response(drawer.row.id,gid):null;return <div key={gid} className="rounded-2xl border border-white/10 p-4"><div className="flex justify-between"><b>{group(gid)?.name}</b><Status tone="green">Accepted</Status></div><div className="mt-3 grid grid-cols-4 gap-1 text-center text-xs"><div>Yes<br/><b>{c.YES}</b></div><div>Maybe<br/><b>{c.MAYBE}</b></div><div>No<br/><b>{c.NO}</b></div><div>Pending<br/><b>{c.PENDING}</b></div></div>{mine&&<Btn primary className="mt-3 w-full" onClick={()=>setDrawer({type:"rsvp",row:mine})}>My RSVP: {mine.response}</Btn>}{managed.has(gid)&&<Btn className="mt-2 w-full" onClick={()=>setDrawer({type:"attendance",event:drawer.row,group:group(gid)})}>View attendance</Btn>}</div>})}<div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/[.05] p-3 text-xs text-emerald-100">Calendar sync: accepted group members receive one linked SyncWorks Calendar event. Organizer edits, recurrence and cancellations update that same entry.</div><Btn className="w-full" onClick={()=>nav("/calendar")}><CalendarDays className="mr-2 inline h-4 w-4"/>Open calendar</Btn>{canManageEvent(drawer.row)&&drawer.row.status!=="CANCELLED"&&<Btn danger className="w-full" onClick={()=>run(()=>cancelEvent(drawer.row.id),"Event cancelled; linked calendars will update.")}>Cancel event</Btn>}</div></Sheet>}
  {drawer?.type==="editEvent"&&<Sheet title="Edit event" onClose={()=>setDrawer(null)}><div className="space-y-3"><div className="rounded-2xl border border-amber-400/20 bg-amber-400/[.05] p-3 text-xs text-amber-100">Saving increments the Social event version and updates linked calendars.</div><EventFields form={eventForm} setForm={setEventForm}/><Btn primary className="w-full" disabled={!eventForm.title.trim()||!eventForm.date} onClick={()=>run(async()=>{await updateEvent(drawer.row.id,payload(eventForm));if(eventFlyerFile)await uploadEventFlyer(drawer.row.id,eventFlyerFile);setEventFlyerFile(null);},"Event updated and calendars synchronized.")}>Save changes</Btn></div></Sheet>}
  {drawer?.type==="inviteGroup"&&<Sheet title="Invite group" onClose={()=>setDrawer(null)}><div className="space-y-3"><p className="text-sm text-slate-400">The group’s owner/director/manager accepts or declines. Acceptance creates member RSVP actions and one linked calendar entry per active member.</p><select value={targetGroup} onChange={e=>setTargetGroup(e.target.value)} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="">Choose group / team</option>{groups.filter(g=>Number(g.id)!==Number(drawer.row.organizer_group)&&!invites.some(i=>Number(i.event)===Number(drawer.row.id)&&Number(i.target_group)===Number(g.id))).map(g=><option key={g.id} value={g.id}>{g.name} · {g.kind}</option>)}</select><Btn primary className="w-full" disabled={!targetGroup} onClick={()=>run(()=>createEventInvitation({event:Number(drawer.row.id),target_group:Number(targetGroup)}),"Group invitation sent.")}>Send invitation</Btn></div></Sheet>}
  {drawer?.type==="eventInvite"&&<Sheet title="Event invitation" onClose={()=>setDrawer(null)}><p className="mb-4"><b>{event(drawer.row.event)?.title}</b><br/><span className="text-sm text-slate-500">For {group(drawer.row.target_group)?.name}</span></p><div className="grid grid-cols-2 gap-2"><Btn primary onClick={()=>run(()=>acceptEventInvitation(drawer.row.id),"Group accepted; member RSVPs and calendars created.")}>Accept</Btn><Btn danger onClick={()=>run(()=>declineEventInvitation(drawer.row.id),"Event declined.")}>Decline</Btn></div></Sheet>}
  {drawer?.type==="rsvp"&&<Sheet title="Your availability" onClose={()=>setDrawer(null)}><p className="mb-4 text-sm text-slate-400">{event(drawer.row.event)?.title} · {group(drawer.row.group)?.name}</p><div className="space-y-2">{["YES","MAYBE","NO"].map(v=><Btn key={v} className="w-full" primary={v==="YES"} danger={v==="NO"} onClick={()=>run(()=>updateEventResponse(drawer.row.id,v),`RSVP saved: ${v}.`)}>{v==="YES"?"Yes — I can attend":v==="MAYBE"?"Maybe":"No — unavailable"}</Btn>)}</div></Sheet>}
  {drawer?.type==="attendance"&&<Sheet title={`${drawer.group?.name} attendance`} onClose={()=>setDrawer(null)}><div className="space-y-2">{roster(drawer.group.id).filter(m=>m.status==="ACTIVE").map(m=>{const r=response(drawer.event.id,drawer.group.id,m.user);return <div key={m.id} className="flex justify-between rounded-2xl border border-white/10 p-3"><div><b>{nameOf(m.user_detail)}</b><div className="text-xs text-slate-500">{m.role}</div></div><Status tone={r?.response==="YES"?"green":r?.response==="NO"?"rose":r?.response==="MAYBE"?"amber":"slate"}>{r?.response||"PENDING"}</Status></div>})}</div></Sheet>}

  {drawer?.type==="createCollection"&&<Sheet title="Create collection" onClose={()=>setDrawer(null)}><div className="space-y-3"><Input label="Name" value={collectionForm.title} onChange={v=>setCollectionForm(f=>({...f,title:v}))}/><select value={collectionForm.group} onChange={e=>setCollectionForm(f=>({...f,group:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="">Managed group</option>{groups.filter(g=>managed.has(Number(g.id))).map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select><select value={collectionForm.event} onChange={e=>setCollectionForm(f=>({...f,event:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4"><option value="">Optional event</option>{events.map(e=><option key={e.id} value={e.id}>{e.title}</option>)}</select><Input label="Total" value={collectionForm.total} onChange={v=>setCollectionForm(f=>({...f,total:v}))}/><Btn primary className="w-full" disabled={!collectionForm.title||!collectionForm.group} onClick={()=>{const p={title:collectionForm.title,group:Number(collectionForm.group),total_amount_cents:Math.round(Number(collectionForm.total||0)*100),split_method:"EQUAL",status:"OPEN"};if(collectionForm.event)p.event=Number(collectionForm.event);return run(()=>createCollection(p),"Collection created.");}}>Create</Btn></div></Sheet>}
  {drawer?.type==="collection"&&<Sheet title={drawer.row.title} onClose={()=>setDrawer(null)}><div className="space-y-4">
    <section className="rounded-2xl border border-white/10 bg-white/[.02] p-3">
      <div className="flex items-center justify-between gap-3"><div><div className="text-[10px] text-slate-500">Collected</div><b className="text-lg text-white">{money(drawer.row.collected_amount_cents)} / {money(drawer.row.total_amount_cents)}</b></div><Status tone={drawer.row.status==="FUNDED"?"green":"amber"}>{drawer.row.status}</Status></div>
      <div className="mt-2 text-[9px] text-slate-500">SyncWorks platform fee: 1% · {money(drawer.row.platform_fee_amount_cents||Math.round(Number(drawer.row.total_amount_cents||0)*.01))} if fully collected.</div>
    </section>

    {(drawer.row.payment_options?.cash_app_url||drawer.row.payment_options?.venmo_url||drawer.row.payment_options?.stripe_payment_link||drawer.row.payment_options?.zelle_instructions)?<section className="rounded-2xl border border-cyan-300/15 bg-cyan-300/[.035] p-3"><b className="text-sm text-white">Pay this collection</b><div className="mt-3 grid grid-cols-2 gap-2">{drawer.row.payment_options?.stripe_payment_link?<Btn primary onClick={()=>window.open(drawer.row.payment_options.stripe_payment_link,"_blank","noopener,noreferrer")}><CreditCard className="mr-1 inline h-4 w-4"/>Stripe</Btn>:null}{drawer.row.payment_options?.cash_app_url?<Btn onClick={()=>window.open(drawer.row.payment_options.cash_app_url,"_blank","noopener,noreferrer")}><WalletCards className="mr-1 inline h-4 w-4"/>Cash App</Btn>:null}{drawer.row.payment_options?.venmo_url?<Btn onClick={()=>window.open(drawer.row.payment_options.venmo_url,"_blank","noopener,noreferrer")}><WalletCards className="mr-1 inline h-4 w-4"/>Venmo</Btn>:null}</div>{drawer.row.payment_options?.zelle_instructions?<div className="mt-2 rounded-xl border border-white/10 bg-black/15 p-2 text-[10px] text-slate-300"><b>Zelle:</b> {drawer.row.payment_options.zelle_instructions}</div>:null}</section>:null}

    <section className="rounded-2xl border border-white/10 p-3"><b className="text-sm text-white">Who owes what</b><div className="mt-3 space-y-2">{arr(drawer.row.shares).map(s=>{const canRecord=managed.has(Number(drawer.row.group))&&s.status!=="PAID";return <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 p-3"><div className="min-w-0"><b className="block truncate text-xs text-white">{nameOf(s.user_detail)}</b><div className="text-[10px] text-slate-500">{money(s.amount_paid_cents)} paid · {money(s.amount_due_cents)} due</div></div><div className="flex items-center gap-2">{canRecord?<button type="button" onClick={()=>{setPaymentForm({amount:String(Math.max(0,Number(s.amount_due_cents||0)-Number(s.amount_paid_cents||0))/100),method:"VENMO",external_reference:""});setDrawer({type:"recordPayment",collection:drawer.row,share:s});}} className="rounded-lg border border-cyan-300/20 px-2 py-1 text-[9px] font-black text-cyan-200">Record</button>:null}<Status tone={s.status==="PAID"?"green":"amber"}>{s.status}</Status></div></div>})}</div></section>
  </div></Sheet>}

  {drawer?.type==="recordPayment"&&<Sheet title="Record payment" onClose={()=>setDrawer({type:"collection",row:drawer.collection})}><div className="space-y-3">
    <div className="rounded-2xl border border-white/10 bg-white/[.02] p-3"><b className="text-sm text-white">{nameOf(drawer.share.user_detail)}</b><div className="mt-1 text-xs text-slate-500">{drawer.collection.title}</div></div>
    <Input label="Amount received" value={paymentForm.amount} onChange={v=>setPaymentForm(f=>({...f,amount:v}))} placeholder="50.00"/>
    <label className="block"><span className="mb-1 block text-[10px] font-black uppercase tracking-[.14em] text-slate-500">Method</span><select value={paymentForm.method} onChange={e=>setPaymentForm(f=>({...f,method:e.target.value}))} className="h-12 w-full rounded-2xl border border-white/10 bg-black/20 px-4 text-sm text-white"><option value="STRIPE">Stripe</option><option value="CASH_APP">Cash App</option><option value="VENMO">Venmo</option><option value="ZELLE">Zelle</option><option value="OTHER">Other</option></select></label>
    <Input label="Reference / note" value={paymentForm.external_reference} onChange={v=>setPaymentForm(f=>({...f,external_reference:v}))} placeholder="Optional confirmation"/>
    <div className="rounded-xl border border-amber-300/15 bg-amber-300/[.05] p-2 text-[9px] text-amber-100">A fixed 1% SyncWorks platform-fee obligation is recorded with this payment.</div>
    <Btn primary className="w-full" disabled={busy||!Number(paymentForm.amount)} onClick={()=>run(()=>recordCollectionPayment(drawer.share.id,{amount_cents:Math.round(Number(paymentForm.amount||0)*100),method:paymentForm.method,external_reference:paymentForm.external_reference}),"Payment recorded; 1% platform fee tracked.")}>Save payment</Btn>
  </div></Sheet>}
  </div>;
}
