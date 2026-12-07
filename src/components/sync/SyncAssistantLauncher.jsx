import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Check, ChevronUp, ChevronDown } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { AVATARS, getAvatarPhotoForUser, getAvatarFallbackPhotoForUser } from "./JarvisAvatar";
import api from "../../api/client";
import {getWorkspaceRecords,itemType} from "../../api/syncWorkspaceRecords";
import SyncAlertDrawer from "./SyncAlertDrawer";
import OfficeAgentDock from "../customer/OfficeAgentDockV27";
import {useWorkspaceAppearance} from "../customer/CustomerWorkspace";
import BusinessAssistantDock from "./BusinessAssistantDock";
import BusinessAgentQuickChat from "./BusinessAgentQuickChat";
import PiperTaskDock from "./PiperTaskDock";
import { PIPER_PROFILE } from "../../pages/piperProfile";
import {getPilotAgentsForUser} from "./pilotAgentRoster";

const HIDDEN_PREFIXES = [
  "/login",
  "/register",
  "/employee/invite",
  "/accept-invite",
  "/sports/invite",
  "/sports/team-invite",
  "/social/invite",
  "/customer/games/table",
  "/customer/games/clubs/room",
];

export default function SyncAssistantLauncher() {
  const { user } = useAuth();
  // Never carry private notification, task, receipt or dialog state across
  // account changes. Unmount also isolates late responses from the old owner.
  if (user?.id == null || String(user.id).trim() === "") return null;
  return <AccountScopedAssistantLauncher key={String(user.id)} />;
}

function AccountScopedAssistantLauncher() {
  const location = useLocation();
  const [appearance] = useWorkspaceAppearance();
  const navigate = useNavigate();
  const { user, mode, activeBusinessId } = useAuth();
  const [commandOpen,setCommandOpen]=useState(false);
  const [commandSignal,setCommandSignal]=useState(0);
  const [teamExpanded,setTeamExpanded]=useState(false);
  const [commandAgentId,setCommandAgentId]=useState("executive-female");
  const openAgent=(id)=>{setTeamExpanded(false);setPiperOpen(false);setBusinessAgentId(null);setCommandAgentId(id);setCommandOpen(true);setCommandSignal(v=>v+1);};
  const openChief=()=>openAgent("executive-female");
  const [businessAgentId,setBusinessAgentId]=useState(null);
  const [piperOpen,setPiperOpen]=useState(false);
  useEffect(()=>{
    const onOpen=()=>{setCommandOpen(false);setBusinessAgentId(null);setPiperOpen(true);};
    window.addEventListener("syncworks:piper-open",onOpen);
    return()=>window.removeEventListener("syncworks:piper-open",onOpen);
  },[]);
  useEffect(()=>{
    const onOpen=e=>{const id=String(e?.detail?.agentId||"");if(id){setCommandOpen(false);setBusinessAgentId(id);}};
    window.addEventListener("syncworks:business-agent-open",onOpen);
    return()=>window.removeEventListener("syncworks:business-agent-open",onOpen);
  },[]);
  useEffect(()=>{setBusinessAgentId(null);setTeamExpanded(false);},[location.pathname]);


  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  useEffect(() => {
    const onDialog = (event) => {
      const opened = Boolean(event?.detail?.open);
      setTaskDialogOpen(opened);
      };
    window.addEventListener("sync-assist:task-dialog", onDialog);
    return () => window.removeEventListener("sync-assist:task-dialog", onDialog);
  }, []);

  // The Chief of Staff has a stable identity; changing a portrait elsewhere
  // must not silently turn another specialist into the Chief of Staff.
  const chiefAvatar = AVATARS.find((a) => a.role === "Chief of Staff") || AVATARS[0];
  const [workdayStatus, setWorkdayStatus] = useState({
    unread: 0, pending: 0, running: 0, completed: 0, receipts: [],
    available: false,
  });
  // Private founder assistant follows operational routes, but never covers
  // immersive Forge and Games experiences or authentication/onboarding flows.
  const pilotFounder = String(user?.email || "").trim().toLowerCase() === "jacoblord7@outlook.com";
  const excludedVictoria = /^\/customer\/(?:forge|games|health)(?:\/|$)/.test(location.pathname) ||
    /^\/connect\/(?:games|sports)(?:\/|$)/.test(location.pathname) ||
    /^\/(?:login|register|logout|forgot-password|reset-password|accept-invite|upgrade)(?:\/|$)/.test(location.pathname);
  const eligibleVictoriaRoute = /^\/(?:customer|sbo|pm|platform|calendar|tickets|tenant|investor|sync|employee|inbox)(?:\/|$)/.test(location.pathname);
  // /sync already renders its own team dock; do not overlay Victoria on it.
  // Keep Victoria on specialist routes including Mail Desk and daily workday.
  const showChief = pilotFounder && eligibleVictoriaRoute && !excludedVictoria;
  const businessTicketRoute = /^\/tickets(?:\/|$)/.test(location.pathname) && Boolean(activeBusinessId) && (mode === "SBO" || new URLSearchParams(location.search).get("workspace") === "business");
  const globalTeamAgents=pilotFounder?getPilotAgentsForUser(user,AVATARS).filter(agent=>!["executive-female","trading-strategy","market-research","market-intelligence"].includes(agent.id)):[];
  const showPiper = showChief && !taskDialogOpen && !businessTicketRoute && !/^\/(?:sbo|employee)(?:\/|$)/.test(location.pathname);
  useEffect(()=>{const listener=event=>{if(!showChief)return;event.preventDefault();setBusinessAgentId(null);openChief();};window.addEventListener("syncworks:victoria-open",listener);return()=>window.removeEventListener("syncworks:victoria-open",listener);},[showChief]);
  // All SBO subpages share one persistent AI dock. The SBO landing already
  // has its header and mobile portrait row, so do not render duplicates there.
  const businessWorkspaceRoute=businessTicketRoute || /^\/(?:sbo(?:\/|$)|pm(?:\/|$)|employee(?:\/|$)|team\/invites(?:\/|$)|ceo(?:\/|$))/.test(location.pathname);
  const showBusinessDock=pilotFounder && businessWorkspaceRoute && !taskDialogOpen;
  const [progress,setProgress]=useState(null);
  const [activeTaskId,setActiveTaskId]=useState(null);
  const [progressStale,setProgressStale]=useState(false);
  useEffect(()=>{
    if(!pilotFounder){setProgress(null);setActiveTaskId(null);return;}
    let alive=true, running=false, queued=false;
    const refresh=async()=>{
      if(document.hidden || /^\/calendar(?:\/|$)/.test(window.location.pathname))return;
      if(running){queued=true;return;}
      running=true;
      try{
        const rows=await getWorkspaceRecords();
        const today=new Date().toDateString();
        const tasks=rows.filter(t=>itemType(t)==="TASK"&&!t.metadata?.project_id);
        const done=t=>String(t.metadata?.task_status||"OPEN").toUpperCase()==="DONE";
        const completed=tasks.filter(t=>done(t)&&new Date(t.metadata?.completed_at||t.updated_at).toDateString()===today);
        const open=tasks.filter(t=>String(t.metadata?.task_status||"OPEN").toUpperCase()==="OPEN");
        if(alive){setProgress({open,completed:completed.length,total:open.length+completed.length});setProgressStale(false);}
      }catch{if(alive)setProgressStale(true);}
      finally{running=false;if(queued&&alive){queued=false;refresh();}}
    };
    const select=e=>setActiveTaskId(e.detail?.id??null);
    const initial=window.setTimeout(refresh,1800);
    window.addEventListener("syncworks:tasks-changed",refresh);
    window.addEventListener("syncworks:sydney-task",select);
    window.addEventListener("focus",refresh);
    const timer=window.setInterval(refresh,120000);
    return()=>{alive=false;window.clearTimeout(initial);window.clearInterval(timer);window.removeEventListener("syncworks:tasks-changed",refresh);window.removeEventListener("syncworks:sydney-task",select);window.removeEventListener("focus",refresh);};
  },[pilotFounder,user?.id]);
  const currentTask=progress?.open.find(t=>String(t.id)===String(activeTaskId));
  const progressPercent=progress?.total?Math.round(100*progress.completed/progress.total):0;
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  const seenKey = "sync-assist-seen-receipts:" + String(user?.id || user?.email || "anonymous").toLowerCase();
  const workdayPoll = useRef({inFlight:false,lastStart:0});
  const loadWorkday = useCallback(async () => {
    if (!showChief || document.visibilityState === "hidden" || /^\/(?:calendar(?:\/|$)|sync\/assist\/?$)/.test(window.location.pathname)) return;
    const poll=workdayPoll.current;
    if(poll.inFlight || Date.now()-poll.lastStart<10000) return;
    poll.inFlight=true;poll.lastStart=Date.now();
    try {
      // Same founder-scoped APIs already used by Workday; never infer
      // successful execution from a queued job or a generated draft.
      const [goalsResponse, jobsResponse] = await Promise.all([
        api.get("/sync-ai/assist/pilot/workday/", { timeout: 15000 }),
        api.get("/sync-ai/assist/pilot/workday/jobs/", { timeout: 15000 }),
      ]);
      const goals = Array.isArray(goalsResponse?.data?.goals) ? goalsResponse.data.goals : [];
      const jobs = Array.isArray(jobsResponse?.data?.jobs) ? jobsResponse.data.jobs : [];
      const steps = goals.flatMap((goal) => Array.isArray(goal.steps) ? goal.steps : []);
      const receipts = steps.filter((step) => step.worker_receipt?.receipt_id)
        .map((step) => ({
          id: String(step.worker_receipt.receipt_id),
          status: step.status,
          role: step.role,
          receiptStatus: step.worker_receipt.status,
        }));
      let seen = [];
      try {
        const parsed = JSON.parse(window.localStorage.getItem(seenKey) || "[]");
        if (Array.isArray(parsed)) seen = parsed.filter((id) => typeof id === "string");
      } catch { /* Malformed local-only read markers must not fail the page. */ }
      const unseen = receipts.filter((receipt) => !seen.includes(receipt.id));
      setWorkdayStatus({
        unread: unseen.length,
        pending: steps.filter((step) => step.status === "AWAITING_APPROVAL").length,
        running: jobs.filter((job) => job.state === "QUEUED" || job.state === "RUNNING" || job.state === "RETRY").length,
        completed: receipts.filter((receipt) => receipt.status === "COMPLETED").length,
        receipts,
        available: true,
      });
    } catch {
      // An API outage is not proof that there is no pending work.
      setWorkdayStatus((previous) => ({ ...previous, available: false }));
    } finally {poll.inFlight=false;}
  }, [seenKey, showChief]);

  useEffect(() => {
    if (!showChief) return;
    const initial = window.setTimeout(loadWorkday, 2200);
    const interval = window.setInterval(loadWorkday, 60000);
    const onFocus = () => loadWorkday();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [showChief, loadWorkday]);

  const unreadPoll=useRef({inFlight:false});
  const loadUnread = useCallback(async () => {
    if(document.hidden||unreadPoll.current.inFlight)return;
    unreadPoll.current.inFlight=true;
    try {
      const response = await api.get("/me/notifications/unread-count/");
      setUnread(Number(response?.data?.sync_alerts || 0));
    } catch {
      // Retain last verified unread count during transient failures.
    } finally {unreadPoll.current.inFlight=false;}
  }, []);

  useEffect(() => {
    const openAlerts = () => setAlertsOpen(true);
    window.addEventListener("sync-assistant:open-alerts", openAlerts);
    return () => window.removeEventListener("sync-assistant:open-alerts", openAlerts);
  }, []);

  useEffect(()=>{
    const publish=()=>window.dispatchEvent(new CustomEvent("syncworks:mobile-assistant-counts",{detail:{owner:user?.id,alerts:unread,workday:workdayStatus.available?workdayStatus.unread:0}}));
    publish();window.addEventListener("syncworks:request-mobile-assistant-counts",publish);
    return()=>window.removeEventListener("syncworks:request-mobile-assistant-counts",publish);
  },[user?.id,unread,workdayStatus.available,workdayStatus.unread]);
  const hiddenForSports = /^\/connect\/groups\/[^/]+\/sports(?:\/|$)/.test(location.pathname);
  
  const suppressUnread=hiddenForSports||HIDDEN_PREFIXES.some(prefix=>location.pathname.startsWith(prefix));
  useEffect(() => {
    if (suppressUnread) return;
    const initial=window.setTimeout(loadUnread,3000);
    const timer = window.setInterval(loadUnread, 60000);
    return () => {window.clearTimeout(initial);window.clearInterval(timer);};
  }, [suppressUnread, loadUnread]);

  if (hiddenForSports || location.pathname === "/customer/store" || HIDDEN_PREFIXES.some((prefix) => location.pathname.startsWith(prefix))) return null;

  const compactWorkroom = location.pathname === "/customer/freelance/workroom" || location.pathname === "/customer/freelance/upwork";
  const isCustomerHome = location.pathname === "/customer";
  const personalDockOwnsLauncher=pilotFounder&&!businessWorkspaceRoute&&/^\/(?:customer|calendar|sync|inbox)(?:\/|$)/.test(location.pathname)&&!/^\/customer\/(?:forge|games|health|store)(?:\/|$)/.test(location.pathname)&&!(/^\/(?:sync|inbox)(?:\/|$)/.test(location.pathname)&&["SBO","PM","EMPLOYEE"].includes(mode))&&!/^\/(?:sync|inbox)(?:\/|$)/.test(location.pathname);
  const mobileVisible = !personalDockOwnsLauncher&&(isCustomerHome || showChief);
  const settingsRoute = location.pathname === "/customer/settings" || location.pathname === "/settings";
  const protectedFooter = /^\/(?:calendar|customer\/(?:new-request|finance))(?:\/|$)/.test(location.pathname);
  const compactLauncher = !isCustomerHome || compactWorkroom || settingsRoute || protectedFooter;
  const launcherPalette = ({modern:["#19232e","#a9bac680","#e4edf4"],classic:["#30251d","#c5a47880","#f1ddc1"],light:["#f3f5f6","#71808b","#24333f"],future:["#061327","#67e8f980","#cffafe"],legacy:["#101c2e","#94a3b866","#e2e8f0"]})[appearance.theme] || ["#101c2e","#94a3b866","#e2e8f0"];
  const launcherStyle={background:launcherPalette[0],borderColor:launcherPalette[1],color:launcherPalette[2],boxShadow:"0 4px 18px #0003"};

  return (
    <>
      <div className={`fixed right-4 z-[260] flex flex-row items-center gap-2 ${protectedFooter ? "bottom-36 lg:bottom-28 lg:right-6" : "bottom-24 lg:bottom-6 lg:right-6"} ${taskDialogOpen && showChief ? "hidden" : mobileVisible ? "" : "hidden lg:flex"}`}>
        {showChief && !commandOpen && !showBusinessDock && (
          <>
            <button type="button" aria-haspopup="dialog" aria-label="Open Sydney Chief of Staff briefing" title="Sydney — Chief of Staff" onClick={openChief} style={launcherStyle}
              className={`group flex min-h-14 items-center gap-2 rounded-full border border-cyan-300/45 bg-[#061327]/95 py-1 pl-1 text-left text-white shadow-[0_0_26px_rgba(34,211,238,.22)] transition hover:border-cyan-300 ${compactLauncher ? "pr-1" : "pr-2"}`}>
              <span className="relative block h-[52px] w-[52px] shrink-0"><img src={getAvatarPhotoForUser(chiefAvatar, user)} alt="" className="h-[52px] w-[52px] rounded-full border border-white/30 object-cover object-top" onError={(event)=>{const fallback=getAvatarFallbackPhotoForUser(chiefAvatar,user);if(fallback && event.currentTarget.src !== new URL(fallback,window.location.href).href)event.currentTarget.src=fallback;}} />
                {workdayStatus.available && workdayStatus.unread > 0 && <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-slate-950" aria-label={`${workdayStatus.unread} new workday results`}>{workdayStatus.unread > 99 ? "99+" : workdayStatus.unread}</span>}
                {workdayStatus.available && workdayStatus.completed > 0 && <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-slate-950" title="Owner-attested completion"><Check size={13} strokeWidth={3} /></span>}
              </span>
              <span className={compactLauncher ? "hidden" : "block min-w-0 w-[132px] sm:w-[190px] pr-1"}><span className="block text-[10px] font-black uppercase tracking-wide text-cyan-300">Sydney · Chief of Staff</span><span className="block truncate text-[11px] text-slate-300">{currentTask?"Current: "+currentTask.title:"Resume daily plan"}</span>{progress&&<><span role="progressbar" aria-label="Personal task progress" aria-valuenow={progressPercent} aria-valuemin={0} aria-valuemax={100} className="block h-1 rounded-full bg-white/15 mt-1 overflow-hidden"><span className="block h-full bg-emerald-400 rounded-full" style={{width:progressPercent+"%"}}/></span><span className="block text-[10px] text-slate-300">{progress.completed}/{progress.total} tasks · {progressStale?"last known":"today & carryover"}</span></>}{!progress&&<span className="block text-[10px] text-slate-300">{progressStale?"Progress unavailable":"Loading progress…"}</span>}</span>
            </button>
          </>
        )}
        {showChief && !showBusinessDock && !commandOpen && !piperOpen && <div className="relative">
          <button type="button" aria-label="Expand AI employees" aria-expanded={teamExpanded} onClick={()=>setTeamExpanded(v=>!v)} style={launcherStyle} className="grid h-11 w-11 shrink-0 place-items-center rounded-full border">{teamExpanded?<ChevronDown size={19}/>:<ChevronUp size={19}/>}</button>
          {teamExpanded&&<section aria-label="Your AI employees" style={launcherStyle} className="absolute bottom-full right-0 mb-2 w-[min(320px,calc(100vw-32px))] max-h-[50dvh] overflow-y-auto rounded-xl border p-2 shadow-xl">
            <div className="mb-2 flex items-center justify-between px-2 text-sm font-semibold"><span>Your AI team</span><button type="button" aria-label="Close AI employees" onClick={()=>setTeamExpanded(false)} className="p-2"><ChevronDown size={17}/></button></div>
            {globalTeamAgents.map(agent=><button key={agent.id} type="button" onClick={()=>openAgent(agent.id)} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-white/10"><img src={agent.photo} alt="" loading="lazy" className="h-8 w-8 rounded-full object-cover"/><span className="min-w-0"><strong className="block text-sm">{agent.name}</strong><small className="block opacity-75">{agent.role}</small></span></button>)}
            {showPiper&&<button type="button" aria-label="Open Piper freelance operations assistant" onClick={()=>{setTeamExpanded(false);setCommandOpen(false);setBusinessAgentId(null);setPiperOpen(true);}} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 py-1 text-left hover:bg-white/10"><img src={PIPER_PROFILE.imageUrl} alt="" loading="lazy" className="h-8 w-8 rounded-full object-cover"/><span><strong className="block text-sm">Piper</strong><small className="block opacity-75">Freelance Operations</small></span></button>}
          </section>}
        </div>}
        {location.pathname !== "/platform" && <button
          type="button"
          onClick={() => setAlertsOpen(true)}
          className="relative grid h-12 w-12 place-items-center rounded-full border border-violet-300/35 bg-gradient-to-br from-slate-950 via-violet-950 to-slate-950 text-violet-100 shadow-[0_0_28px_rgba(139,92,246,0.28)] transition hover:scale-105"
          aria-label={`Open SYNC alerts${unread ? `, ${unread} unread` : ""}`}
          title="SYNC Alerts" style={launcherStyle}
        >
          <Bell aria-hidden="true" className="h-5 w-5" />
          {unread ? <span className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white ring-2 ring-slate-950">{unread > 99 ? "99+" : unread}</span> : null}
        </button>}


      </div>
      {showBusinessDock&&<BusinessAssistantDock user={user} onVictoria={openChief}/>}
      {showChief&&businessAgentId&&!excludedVictoria&&<BusinessAgentQuickChat agentId={businessAgentId} user={user} onClose={()=>setBusinessAgentId(null)}/>}
      {pilotFounder && <OfficeAgentDock key={String(user.id||user.email)} user={user} placement="launcher" theme={appearance.theme} openSignal={commandSignal} initialAgentId={commandAgentId} visible={showChief&&commandOpen} onDismiss={()=>setCommandOpen(false)}/>}
      {showPiper && <PiperTaskDock open={piperOpen} onClose={()=>setPiperOpen(false)} theme={appearance.theme}/>}
      <SyncAlertDrawer open={alertsOpen} onClose={() => { setAlertsOpen(false); loadUnread(); }} onCountChange={setUnread} />
    </>
  );
}
