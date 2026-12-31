// src/components/customer-health/CoachChatDrawer.jsx

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { Volume2, VolumeX, Ellipsis, X, Send, LoaderCircle, CalendarDays, Phone, Bookmark, Utensils, RotateCcw, AudioLines, ArrowDown, Trash2 } from "lucide-react";
import {SYNCFIT_SOPHIE_AVATAR} from "./healthCoachDock.mjs";
import { createHealthCoachTurn, patchCustomerHealthProfile, getHealthLiveVoiceReadiness, getHealthAiStatus } from "../../api/customerHealth";
import {getToken} from "../../api/client";
import {readSavedGyms,readHealthCoachingContext} from "./healthCoachingContext";
import {HEALTH_EXERCISE_CATALOG} from "./healthExerciseCatalog";
import {prepareGroundedApproval} from "./healthGroundedWeeklyPlan.mjs";
import {healthOwnerKey} from "./healthOwnedRecovery.mjs";
import {coachUsageMeter,coachUsageDollars} from "./healthCoachUsageMeter.mjs";

import {
  clearCoachPlanProposal,
  formatCoachPlanForDisplay,
  normalizeCoachChat,
  resetCoachChat,
  runLocalCoachTurn,
  isWorkoutPlanningRequest,
} from "./healthCoachChat";
import {
  speakCoachText,
  stopCoachVoice,
  replayLatestCoachAudio,
} from "./healthCoachVoice";

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}


function CoachUsageMeter({read}) {
  const meter=coachUsageMeter(read?.status);
  const bar=(label,amount,percent,kind)=>(
    <div className="sf-chat-meter-row">
      <div><span>{label}</span><strong>{coachUsageDollars(amount)}</strong></div>
      <div className={"sf-chat-meter-track "+kind} role="meter" aria-label={label+" of shared included usage"} aria-valuemin={0} aria-valuemax={meter.cap} aria-valuenow={amount} aria-valuetext={coachUsageDollars(amount)+" of "+coachUsageDollars(meter.cap)}>
        <span style={{width:Math.min(100,percent)+"%"}}/>
      </div>
    </div>
  );
  return <section className="sf-chat-menu-usage" aria-label="Current billing period AI usage">
    <div className="sf-chat-meter-heading"><div className="sf-chat-menu-heading">AI usage · Current billing period</div>{meter&&<strong>{meter.percent}%</strong>}</div>
    {read?.phase==="loading" ? <p role="status">Checking the usage ledger…</p> : !meter ?
      <><div className="sf-chat-meter-unverified" aria-hidden="true"/><p role="status">Usage not verified. Paid AI unavailable until verified. Local planning and guidance remain available.</p></> :
      <>
        <p className="sf-chat-meter-summary">{coachUsageDollars(meter.used)} used or reserved of {coachUsageDollars(meter.cap)} included · {coachUsageDollars(meter.remaining)} remaining</p>
        {bar("Combined",meter.used,meter.percent,"sf-chat-meter-combined")}
        <div className="sf-chat-meter-breakdown">{bar("AI · fitness + nutrition",meter.ai,meter.aiPercent,"sf-chat-meter-ai")}
        {bar("Speech",meter.speech,meter.speechPercent,"sf-chat-meter-speech")}</div>
        {meter.percent>=80&&<p className={meter.percent>=90?"sf-chat-meter-warning sf-chat-meter-urgent":"sf-chat-meter-warning"} role="status">
          {meter.percent>=100?"Included usage exhausted; local guidance remains available.":meter.percent>=90?"90%+ used or reserved. Review your remaining included allowance.":"80%+ used or reserved. Keep an eye on your included allowance."}
        </p>}
        <p className="sf-chat-meter-period">One shared included budget. Period ends {new Date(meter.periodEnd).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})}. Top-ups not active.</p>
      </>}
  </section>;
}

function CoachAvatar({sarahAllowed}) {
  return sarahAllowed ? <img src={SYNCFIT_SOPHIE_AVATAR} alt="" className="syncfit-chat-avatar h-8 w-8 shrink-0 rounded-full object-cover object-top" /> : <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#805b49] text-[#e2b5a0]" aria-hidden="true"><CalendarDays size={17}/></span>;
}

function UserAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-lime-300/30 bg-lime-300/10 text-[10px] font-black text-lime-100">
      ME
    </div>
  );
}

function SyncLaunchCard({
  snapshot,
  onStartWorkout,
  onBuildWorkout,
  onOpenNutrition,
  onOpenLog,
}) {
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 18
      ? "Good afternoon"
      : "Good evening";

  const plannedName =
    snapshot?.workout ||
    snapshot?.next_session?.workout_name ||
    snapshot?.next_session_name ||
    "";

  const hasReadiness =
    Boolean(snapshot?.readiness) ||
    Boolean(snapshot?.last_daily_metric_update_at);

  return (
    <div className="rounded-[1.5rem] border border-cyan-300/20 bg-[radial-gradient(circle_at_top_left,rgba(34,211,238,0.10),transparent_34%),linear-gradient(180deg,rgba(15,23,42,0.92),rgba(2,8,23,0.94))] p-4">
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-200">
        SYNC Health
      </div>
      <h3 className="mt-1 text-xl font-black text-white">
        {greeting}. What are we doing today?
      </h3>
      <p className="mt-2 text-sm leading-6 text-slate-300">
        {plannedName
          ? `${plannedName} is ready. ${
              hasReadiness
                ? "Your latest check-in is available."
                : "We should check readiness and pain before starting."
            }`
          : "There is no active workout selected. I can build one, open nutrition, or help log todayÃ¢â‚¬â„¢s data."}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={plannedName ? onStartWorkout : onBuildWorkout}
          className="min-h-12 rounded-2xl border border-lime-300/30 bg-lime-300/12 px-3 text-xs font-black text-lime-100"
        >
          {plannedName ? "Start Workout" : "Build Workout"}
        </button>
        <button
          type="button"
          onClick={onOpenNutrition}
          className="min-h-12 rounded-2xl border border-fuchsia-300/25 bg-fuchsia-300/10 px-3 text-xs font-black text-fuchsia-100"
        >
          Log Nutrition
        </button>
        <button
          type="button"
          onClick={onOpenLog}
          className="min-h-11 rounded-2xl border border-cyan-300/25 bg-cyan-300/10 px-3 text-xs font-black text-cyan-100"
        >
          Daily Check-In
        </button>
        <button
          type="button"
          onClick={onBuildWorkout}
          className="min-h-11 rounded-2xl border border-white/10 bg-white/[0.05] px-3 text-xs font-black text-white"
        >
          Quick Plan
        </button>
      </div>
    </div>
  );
}

function EmptyPlanCard({ onOpenQuestionnaire }) {
  return (
    <div className="rounded-[1.35rem] border border-cyan-300/15 bg-cyan-300/[0.05] p-3 sm:p-4">
      <div className="text-sm font-black text-white">
        Start with what you need today
      </div>

      <p className="mt-1 text-xs leading-5 text-slate-400 sm:text-sm sm:leading-6">
        Tell SYNC your goal, location, available time,
        sore areas, pain limits, or what you want adjusted.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs leading-5 text-slate-300">
          "Build me a 30-minute gym workout that avoids chest."
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs leading-5 text-slate-300">
          "I am home, low energy, and want abs plus mobility."
        </div>
      </div>

      {onOpenQuestionnaire ? (
        <button
          type="button"
          onClick={onOpenQuestionnaire}
          className="mt-3 h-10 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-xs font-black text-white"
        >
          Build Your Profile
        </button>
      ) : null}
    </div>
  );
}

function PlanProposalCard({
  proposal,
  onAddToPlanner,
  onRedoPlan,
  onOpenQuestionnaire,
  onRevisePlan,
}) {
  const workouts = formatCoachPlanForDisplay(proposal);

  if (!proposal) return null;

  const alreadyAdded = proposal.status === "added_to_planner";
  const canApprove=proposal.status==="proposed" && proposal.version==="grounded-v1";

  return (
    <div className="rounded-[1.5rem] border border-lime-300/20 bg-lime-300/[0.06] p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[9px] font-black uppercase tracking-[0.18em] text-lime-200">
            SYNC Plan Proposal
          </div>

          <h3 className="mt-1 text-base font-black text-white sm:text-lg">
            Ready for your planner
          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-300 sm:text-sm sm:leading-6">
            {proposal.summary}
          </p>
        </div>

        <div
          className={cx(
            "shrink-0 rounded-full border px-2 py-1 text-[9px] font-black uppercase tracking-[0.12em]",
            alreadyAdded
              ? "border-lime-300/30 bg-lime-300/10 text-lime-100"
              : "border-cyan-300/30 bg-cyan-300/10 text-cyan-100"
          )}
        >
          {alreadyAdded ? "Added" : "Proposed"}
        </div>
      </div>

      {proposal.coach_note ? (
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3 text-xs leading-5 text-slate-300">
          {proposal.coach_note}
        </div>
      ) : null}

      <div className="mt-3 space-y-2">
        {workouts.map((workout) => (
          <div
            key={workout.id}
            className="rounded-2xl border border-white/10 bg-black/20 p-3"
          >
            <div className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-500">
              {workout.day_label}{workout.ymd ? " · "+workout.ymd+" at "+workout.time : ""}
            </div>

            <div className="mt-1 text-sm font-black text-white">
              {workout.title}
            </div>

            <div className="mt-1 text-[11px] text-slate-400">
              {workout.focus} | {workout.duration_minutes} min
            </div>

            <div className="mt-2 space-y-1.5">
              {workout.exercises
                .slice(0, 7)
                .map((exercise) => (
                  <div
                    key={exercise.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                  >
                    <div className="min-w-0 truncate text-xs font-bold text-slate-100">
                      {exercise.name}{exercise.previous_actual && <small className="block whitespace-normal font-normal text-[10px] text-slate-400">Last: {exercise.previous_actual}</small>}
                    </div>

                    <div className="shrink-0 text-[10px] text-slate-400">
                      {exercise.sets} x {exercise.reps}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>

      {canApprove && onRevisePlan && <div className="mt-3 grid grid-cols-3 gap-1" aria-label="Revise session time or effort"><button type="button" onClick={()=>onRevisePlan("full")} className="min-h-11 rounded-lg border border-white/15 px-1 text-xs">Full time</button><button type="button" onClick={()=>onRevisePlan("short")} className="min-h-11 rounded-lg border border-white/15 px-1 text-xs">Short 20 min</button><button type="button" onClick={()=>onRevisePlan("easy")} className="min-h-11 rounded-lg border border-white/15 px-1 text-xs">Easy recovery</button></div>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onAddToPlanner}
          disabled={!canApprove}
          className="h-11 rounded-xl border border-lime-300/30 bg-lime-300/15 px-3 text-xs font-black text-lime-100 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {alreadyAdded
            ? "Added to Planner"
            : canApprove ? "Approve & schedule" : "Rebuild or check planner"}
        </button>

        <button
          type="button"
          onClick={onRedoPlan}
          className="h-11 rounded-xl border border-white/10 bg-white/[0.05] px-3 text-xs font-black text-white"
        >
          Redo Plan
        </button>

        {onOpenQuestionnaire ? (
          <button
            type="button"
            onClick={onOpenQuestionnaire}
            className="col-span-2 h-10 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 text-xs font-black text-cyan-100"
          >
            Build Your Profile
          </button>
        ) : null}
      </div>
    </div>
  );
}

function MessageBubble({ message, sarahAllowed }) {
  const isUser = message.role === "user";

  return (
    <div
      className={cx(
        "flex items-end gap-2",
        isUser
          ? "justify-end"
          : "justify-start"
      )}
    >
      {!isUser ? <CoachAvatar sarahAllowed={sarahAllowed} /> : null}

      <div
        className={cx(
          "min-w-0 max-w-[82%] whitespace-pre-wrap break-words rounded-2xl border px-3 py-2.5 text-sm leading-5 shadow-lg sm:max-w-[78%] sm:px-4 sm:py-3 sm:leading-6",
          isUser
            ? "rounded-br-md border-lime-300/20 bg-lime-300/10 text-lime-50"
            : "rounded-bl-md border-white/10 bg-white/[0.06] text-slate-100"
        )}
      >
        {String(message.content||"").replace(/\*\*/g,"")}
      </div>

      {isUser ? <UserAvatar /> : null}
    </div>
  );
}

export default function CoachChatDrawer({
  sarahAllowed = false,
  coachAccessPending = false,
  history = [],
  planningOwner = "",
  intakePlanRequest,
  onConsumeIntakeRequest,
  onApprovedSnapshot,
  open,
  onClose,
  snapshot,
  setSnapshot,
  profile,
  initialBriefing = "",
  onOpenQuestionnaire,
  onStartWorkout,
  onOpenWorkout,
  onBuildWorkout,
  onOpenNutrition,
  onOpenLog,
  onOpenUpgrade,
}) {
  const authToken=useRef(getToken()).current;
  const sarahAccessRef=useRef(false);
  sarahAccessRef.current=sarahAllowed===true;
  const inputRef=useRef(null);
  const draftRef=useRef(null);
  const handledIntakeRef=useRef("");
  const approvalBusyRef=useRef(false);
  const reviewedProposalRef=useRef("");
  const audioKey=healthOwnerKey("sw_health_home_sync_audio_v1",planningOwner);
  const [input, setInput] = useState("");
  const [localSnapshot, setLocalSnapshot] =
    useState(snapshot || {});
  const [headerExpanded, setHeaderExpanded] =
    useState(false);
  const [menuOpen, setMenuOpen] =
    useState(false);
  const [usageRead,setUsageRead]=useState(null);
  useEffect(()=>{
    if(!open||!menuOpen||!sarahAllowed||!planningOwner||getToken()!==authToken){setUsageRead(null);return;}
    let active=true;
    setUsageRead({owner:planningOwner,phase:"loading"});
    // Existing authenticated GET only: no provider, reservation or paid operation.
    getHealthAiStatus().then(status=>{if(active&&getToken()===authToken)setUsageRead({owner:planningOwner,phase:"loaded",status});})
      .catch(()=>{if(active&&getToken()===authToken)setUsageRead({owner:planningOwner,phase:"unverified"});});
    return()=>{active=false;};
  },[open,menuOpen,sarahAllowed,planningOwner,authToken]);
  const [sending, setSending] =
    useState(false);
  const [providerNote, setProviderNote] =
    useState("");
  const [audioEnabled, setAudioEnabled] =
    useState(() => {
      try {
        return (
          (audioKey?window.localStorage.getItem(audioKey):null) !== "off"
        );
      } catch {
        return true;
      }
    });
  const [summaryExpanded, setSummaryExpanded] =
    useState(false);

  const [callNote,setCallNote]=useState("");
  const callRequest=useRef(null);
  useEffect(()=>{if(!open||!sarahAllowed){callRequest.current?.abort();callRequest.current=null;setCallNote("");}return()=>{callRequest.current?.abort();callRequest.current=null;};},[open,sarahAllowed]);
  async function checkLiveCall(){
    if(!open||!sarahAccessRef.current||getToken()!==authToken||callRequest.current)return;
    const abort=new AbortController();callRequest.current=abort;setCallNote("Checking secure live call…");
    try{await getHealthLiveVoiceReadiness(authToken,abort.signal);if(callRequest.current!==abort||getToken()!==authToken)return;setCallNote("Live phone conversation isn’t connected yet. No microphone or paid call started. Local guided voice is available inside Open Workout on supported devices.");}
    catch{if(callRequest.current===abort&&getToken()===authToken)setCallNote("Could not verify live call readiness. No call was started.");}
    finally{if(callRequest.current===abort)callRequest.current=null;}
  }
  const [audioLoading,setAudioLoading] = useState(false);
  useEffect(()=>{if(open&&!sarahAllowed){stopCoachVoice();setAudioLoading(false);}},[open,sarahAllowed]);
  const [showPlan,setShowPlan] = useState(false);
  useEffect(()=>{if(open){setShowPlan(false);setMenuOpen(false);}},[open]);
  const scrollRef = useRef(null);
  const [viewport, setViewport] = useState(null);
  useEffect(() => {
    if (!open || !window.visualViewport) return;
    const vv = window.visualViewport;
    const update = () => {
      setViewport({top:vv.offsetTop,height:vv.height,keyboard:window.innerHeight-vv.height>120});
      requestAnimationFrame(()=>{const node=scrollRef.current;if(node && document.activeElement?.tagName==='TEXTAREA') node.scrollTop=node.scrollHeight;});
    };
    update(); vv.addEventListener('resize',update); vv.addEventListener('scroll',update);
    return ()=>{vv.removeEventListener('resize',update);vv.removeEventListener('scroll',update);setViewport(null);};
  },[open]);
  useEffect(()=>{const listener=e=>{setAudioLoading(e.detail==="loading");if(e.detail==="error")setProviderNote("Audio unavailable. Tap Replay latest in coach options.");};window.addEventListener("syncfit:audio-state",listener);return()=>window.removeEventListener("syncfit:audio-state",listener);},[]);
  const previousMessageCountRef = useRef(0);

  useEffect(() => {
    const safeSnapshot = {...(snapshot || {}),...(draftRef.current||{})};
    const chat = normalizeCoachChat(safeSnapshot);

    setLocalSnapshot({
      ...safeSnapshot,
      coach_chat: chat,
    });
  }, [snapshot, open]);

  useEffect(()=>{
    if(!open||!planningOwner||!intakePlanRequest?.id||handledIntakeRef.current===intakePlanRequest.id||getToken()!==authToken)return;
    handledIntakeRef.current=intakePlanRequest.id;
    const intake=intakePlanRequest.profile||profile||{};
    const next=runLocalCoachTurn({snapshot:{...(snapshot||{}),coach_planning_pending:true,coach_grounded_intent:{},profile:{...(snapshot?.profile||{}),...intake}},userText:"Build my workout plan using my saved profile",history,planningContext:{profile:intake,savedGyms:readSavedGyms(planningOwner),coachingContext:readHealthCoachingContext(planningOwner),catalog:HEALTH_EXERCISE_CATALOG}});
    commitPlanningDraft(next.snapshot);setShowPlan(Boolean(next.proposal));setProviderNote("Profile saved. Review the plan before scheduling.");onConsumeIntakeRequest?.();
  },[open,intakePlanRequest?.id,planningOwner]);
  const chat = useMemo(
    () => normalizeCoachChat(localSnapshot || {}),
    [localSnapshot]
  );

  const proposal =
    localSnapshot?.coach_plan_proposal || null;
  useEffect(()=>{if(open&&showPlan&&proposal?.version==="grounded-v1"&&proposal.status==="proposed")reviewedProposalRef.current=proposal.id;},[open,showPlan,proposal?.id,proposal?.status]);

  useEffect(() => {
    if (!open) return;

    const node = scrollRef.current;
    if (!node) return;

    const nextCount = chat.length;
    const previousCount =
      previousMessageCountRef.current;

    if (
      previousCount === 0 ||
      nextCount > previousCount
    ) {
      window.requestAnimationFrame(() => {
        node.scrollTop = node.scrollHeight;
      });
    }

    previousMessageCountRef.current =
      nextCount;
  }, [open, chat.length, proposal]);

  function replayDailyBriefing() {
    const text = String(initialBriefing || "").trim();
    if (!text || !audioEnabled || !sarahAccessRef.current || getToken()!==authToken) return;

    stopCoachVoice();

    speakCoachText({
      text,
      audioMode: "essential",
      voicePreference: "australian",
      rate: 0.92,
      energy: "controlled",
      pitch: 1,
      volume: 1,
      cancelFirst: true,
      eventType: "voice_preview",
      browserFallback: true,
    });
  }

  function replayLatest() {
    if(!sarahAccessRef.current || getToken()!==authToken)return;
    const text=String([...chat].reverse().find(m=>m.role==="coach"||m.role==="assistant")?.content||"").trim();
    if(!text)return;
    if(!audioEnabled){setAudioEnabled(true);try{audioKey && window.localStorage.setItem(audioKey,"on");}catch{}}
    if(!replayLatestCoachAudio(text))speakCoachText({text,provider:"elevenlabs",eventType:"voice_preview",browserFallback:true,rate:.92,cancelFirst:true});
  }

  function toggleAudio() {
    if(!sarahAccessRef.current || getToken()!==authToken)return;
    const next = !audioEnabled;
    setAudioEnabled(next);

    try {
      if(audioKey)window.localStorage.setItem(
        audioKey,
        next ? "on" : "off"
      );
    } catch {
      // Preference persistence is best effort.
    }

    if (!next) {
      stopCoachVoice();
    }
  }

  function jumpToLatest() {
    const node = scrollRef.current;
    if (!node) return;

    node.scrollTo({
      top: node.scrollHeight,
      behavior: "smooth",
    });
  }

  function commitSnapshot(nextSnapshot) {
    setLocalSnapshot(nextSnapshot);

    if (typeof setSnapshot === "function") {
      setSnapshot(nextSnapshot);
    }
  }

  function commitPlanningDraft(nextSnapshot){
    const keys=["coach_profile","coach_planning_pending","coach_planning_next_week","coach_grounded_intent","coach_chat","coach_plan_proposal","last_coach_summary"];
    draftRef.current=Object.fromEntries(keys.map(key=>[key,nextSnapshot[key]]));
    setLocalSnapshot(nextSnapshot);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const clean = input.trim();
    if (!clean || sending || coachAccessPending || !planningOwner || getToken()!==authToken) return;

    // Only explicit scheduling approval is executable; bare yes is ambiguous.
    if (/^(?:yes[, ]+)?(?:go ahead and )?(?:approve(?: and schedule)?(?: the plan)?|schedule (?:it|the plan|my workouts)|add (?:it|the plan|these workouts) to (?:my |the )?(?:calendar|planner))[.!]?$/i.test(clean)) {
      if (proposal?.status !== "proposed" || localSnapshot?.coach_planning_pending === true) {
        setProviderNote("No current proposal ready for approval. Review or build your plan first.");
        return;
      }
      await handleAddToPlanner(clean);
      return;
    }

    // Launch intent is deterministic; do not send it to the weekly-plan generator.
    if (/^(?:(?:it(?:'s| is) )?(?:time|tim) for (?:a |my )?(?:new |today's )?workout|(?:start|begin|launch)(?: my| today's| a| a new| the)? workout|i(?:'m| am) ready to (?:train|work out)|let'?s (?:train|work out))[.!]?$/i.test(clean) && onStartWorkout) {
      setInput("");
      stopCoachVoice();
      onStartWorkout();
      return;
    }
    setSending(true);
    setProviderNote("");

    // Always run SyncWorks deterministic logic first. It remains the
    // validator for proposals, pain guardrails, and planner changes.
    const reviseDraft=proposal?.version==="grounded-v1"&&proposal.status==="proposed"&&/\b(?:change|shorter|short|easy|recovery|full|minutes?|next week|this week|ymca|gym|home|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|am|pm)\b|\b\d{1,2}:\d{2}\b/i.test(clean);
    const planningTurn = isWorkoutPlanningRequest(clean) || localSnapshot?.coach_planning_pending === true || reviseDraft;
    const localResult = runLocalCoachTurn({
      planningContext:planningTurn?{profile:profile||{},savedGyms:readSavedGyms(planningOwner),coachingContext:readHealthCoachingContext(planningOwner),catalog:HEALTH_EXERCISE_CATALOG}:null,
      snapshot: {...(localSnapshot || {}),...(reviseDraft?{coach_planning_pending:true}:{}), profile: {...(localSnapshot?.health_profile || {}), ...(localSnapshot?.profile || {}), ...(profile || {})}},
      userText: clean,
      history,
    });

    if(planningTurn)commitPlanningDraft(localResult.snapshot);else commitSnapshot(localResult.snapshot);
    setInput("");

    // Proposals remain an in-memory, owner-bound draft; no calendar or profile write until approval.
    if (planningTurn) {
      setShowPlan(Boolean(localResult.proposal));
      setProviderNote("No calendar changes made. Review and approve a proposed plan.");
      setSending(false);
      return;
    }
    if (/\b(?:last time|last workout|previous workout|previous session|what did i (?:train|lift)|what weights)\b/i.test(clean)) {setProviderNote("Recorded history only; no AI call or schedule change.");setSending(false);return;}
    if (/\b(?:schedule|calendar|scheduled|tomorrow|next week|planned workout)\b/i.test(clean)) {
      const rows=(Array.isArray(localSnapshot?.week_plan)?localSnapshot.week_plan:[]).filter(w=>w?.id && w?.ymd && w?.workout_name && !["completed","partial","skipped","rescheduled","cancelled","canceled"].includes(String(w.status||"").toLowerCase()));
      const now=new Date(); const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
      const upcoming=rows.filter(w=>w.ymd>=today).sort((a,b)=>(a.ymd+" "+(a.time||"")).localeCompare(b.ymd+" "+(b.time||"")));
      const answer=upcoming.length?"Upcoming workouts recorded in your SYNCFIT planner: "+upcoming.slice(0,7).map(w=>w.ymd+" "+(w.time||"")+" — "+w.workout_name).join("; ")+". No changes made.":"No upcoming workouts are recorded in the available SYNCFIT planner. I can propose a plan for your approval.";
      const chat=normalizeCoachChat(localResult.snapshot); const last=chat.length-1;
      if(last>=0) chat[last]={...chat[last],content:answer};
      commitSnapshot({...localResult.snapshot,coach_chat:chat});setSending(false);return;
    }
    if(!sarahAccessRef.current || getToken()!==authToken){setProviderNote("Local planning only. Free guidance used; no AI or voice call.");setSending(false);return;}
    try {
      const ai = await createHealthCoachTurn({
        userText: clean,
        profile:
          profile || localSnapshot?.profile || localSnapshot?.health_profile || {},
        snapshot: localSnapshot || {},
        history: Array.isArray(history) ? history : [],
      });

      if(!sarahAccessRef.current || getToken()!==authToken)return;
      const reply = String(ai?.reply || "").trim();

      if (reply) {
        const nextChat = normalizeCoachChat(
          localResult.snapshot || {}
        );

        const lastAssistantIndex = [...nextChat]
          .map((message) => message?.role)
          .findLastIndex(role => role === "assistant" || role === "coach");

        if (lastAssistantIndex >= 0) {
          nextChat[lastAssistantIndex] = {
            ...nextChat[lastAssistantIndex],
            content: reply,
            provider: ai?.provider || "openai",
            model: ai?.model || "",
          };
        } else {
          nextChat.push({
            id: `coach-ai-${Date.now()}`,
            role: "assistant",
            content: reply,
            created_at: new Date().toISOString(),
            provider: ai?.provider || "openai",
            model: ai?.model || "",
          });
        }

        commitSnapshot({
          ...localResult.snapshot,
          coach_chat: nextChat,
          coach_last_provider:
            ai?.provider || "openai",
          coach_last_model: ai?.model || "",
        });

        if (audioEnabled) {
          speakCoachText({
            text: reply,
            audioMode: "essential",
            voicePreference: "australian",
            rate: 0.92,
            pitch: 1,
            volume: 1,
            cancelFirst: true,
            eventType: "voice_preview",
            browserFallback: true,
          });
        }

        setProviderNote("Coach response received");
      } else {
        setProviderNote("Conversational coach returned no answer. Showing local guidance.");
      }
    } catch (error) {
      if(!sarahAccessRef.current || getToken()!==authToken)return;
      if (error?.response?.status === 402) {
        setProviderNote(
          "Fitness + Nutrition AI is required for conversational coaching."
        );
        onOpenUpgrade?.();
      } else {
        setProviderNote(
          "OpenAI was unavailable. Local SyncWorks coaching was used."
        );
      }
    } finally {
      setSending(false);
    }
  }

  async function handleAddToPlanner(approvalText = "") {
    if (sending || approvalBusyRef.current || !planningOwner || getToken()!==authToken || !proposal || proposal.status !== "proposed") return;
    if(reviewedProposalRef.current!==proposal.id){setShowPlan(true);setProviderNote("Review these exact workouts and dates before approving.");return;}
    const result=prepareGroundedApproval({...snapshot,...localSnapshot,week_plan:snapshot?.week_plan||localSnapshot?.week_plan},proposal);
    if(!result.ready){setProviderNote(result.message);return;}
    approvalBusyRef.current=true;setSending(true);setInput("");
    try{
      const saved=await patchCustomerHealthProfile({approve_workout_plan:{plan_id:proposal.id,workouts:result.workouts}},authToken);
      if(getToken()!==authToken)return;
      const receipt=saved?.execution_receipt,persisted=saved?.snapshot_json;
      const actual=new Map((Array.isArray(persisted?.week_plan)?persisted.week_plan:[]).map(w=>[w.id,w]));
      const matches=result.workouts.every(w=>{const row=actual.get(w.id);return row&&row.coach_plan_approval_id===proposal.id&&row.ymd===w.ymd&&row.time===w.time&&row.workout_name===w.workout_name;});
      const verified=new Set(receipt?.verified_workout_ids||[]);
      if(!matches || receipt?.approval_id!==proposal.id){setProviderNote("Could not verify the exact reviewed rows. Check the planner before retrying.");return;}
      const ok=receipt.saved===true && result.ids.every(id=>verified.has(id));
      const chat=[...normalizeCoachChat(localSnapshot),...(typeof approvalText==="string"&&approvalText.trim()?[{id:"approval-"+Date.now(),role:"user",content:approvalText,created_at:new Date().toISOString()}]:[]),{id:"execution-"+Date.now(),role:"coach",content:ok?"Saved and verified "+result.ids.length+" workouts in your SYNCFIT Calendar. Existing workouts were kept. No external calendar or nutrition changes were made.":"Workout plan was saved, but calendar verification is incomplete. Check your planner before retrying.",created_at:new Date().toISOString()}];
      const next={...persisted,coach_profile:localSnapshot.coach_profile,coach_grounded_intent:localSnapshot.coach_grounded_intent,coach_planning_pending:false,coach_plan_proposal:{...proposal,status:ok?"added_to_planner":"approved_pending_verification"},coach_chat:chat};
      draftRef.current=null;setLocalSnapshot(next);
      if(onApprovedSnapshot)onApprovedSnapshot(next);else setSnapshot?.(next);
      setShowPlan(false);setProviderNote(ok?"Calendar verified":"Calendar verification pending");
    }catch(error){if(getToken()===authToken)setProviderNote(error?.response?.data?.detail||"Could not verify the save. Check your planner before retrying.");}
    finally{approvalBusyRef.current=false;setSending(false);}
  }

  function handleRevisePlan(mode){
    if(sending || !planningOwner || getToken()!==authToken)return;
    const minutes=Number(String(profile?.session_length_minutes||profile?.preferred_time||proposal?.profile_used?.time_available_minutes||30).match(/^\d{1,3}/)?.[0]||30);
    const text=mode==="short"?"Make the proposed workout short, 20 minutes":mode==="easy"?"Make the proposed sessions easy":"Use the full time and balanced effort, "+minutes+" minutes";
    const next=runLocalCoachTurn({snapshot:{...localSnapshot,coach_planning_pending:true,profile:{...(localSnapshot?.profile||{}),...(profile||{})}},userText:text,history,planningContext:{profile:profile||{},savedGyms:readSavedGyms(planningOwner),coachingContext:readHealthCoachingContext(planningOwner),catalog:HEALTH_EXERCISE_CATALOG}});
    commitPlanningDraft(next.snapshot);setShowPlan(Boolean(next.proposal));setProviderNote("Draft revised locally. No calendar changes made.");
  }

  function handleRedoPlan() {
    const nextSnapshot =
      clearCoachPlanProposal(
        localSnapshot || {}
      );

    if(draftRef.current){commitPlanningDraft({...nextSnapshot,coach_planning_pending:true});setShowPlan(false);setProviderNote("Tell me what changed; nothing has been scheduled.");}else commitSnapshot(nextSnapshot);
    setInput("");
  }

  function handleResetChat() {
    const nextSnapshot = resetCoachChat(
      localSnapshot || {}
    );

    if(draftRef.current)commitPlanningDraft(nextSnapshot);else commitSnapshot(nextSnapshot);
    setInput("");
    setMenuOpen(false);
  }

  function handleOpenQuestionnaire() {
    if (
      typeof onOpenQuestionnaire === "function"
    ) {
      onOpenQuestionnaire();
    }
  }

  function draftPlanIntent(kind){
    if(coachAccessPending || !planningOwner || getToken()!==authToken)return;
    if(kind==="adjust"&&proposal?.status==="proposed"){setShowPlan(true);return;}
    setInput(kind==="adjust"?"Update my workout plan for this week":"Build my workout plan for this week");
    inputRef.current?.focus();
  }
  if (!open) return null;

  return (
    <div className="syncfit-coach-drawer sf-chat-overlay" data-sf-keyboard={viewport?.keyboard ? "true" : "false"} style={viewport ? {"--sf-chat-visible-top":`${viewport.top}px`,"--sf-chat-visible-height":`${viewport.height}px`,...(viewport.keyboard ? {position:"fixed",top:viewport.top,bottom:"auto",height:viewport.height,maxHeight:viewport.height} : {})} : undefined}>
      <button
        type="button"
        aria-label="Close coach chat"
        onClick={onClose}
        className="sf-chat-backdrop"
      />

      <div className="sf-chat-sheet" style={viewport?.keyboard?{height:"100%",maxHeight:"100%",margin:0,display:"flex",flexDirection:"column",overflow:"hidden"}:undefined} role="dialog" aria-modal="true" aria-label={sarahAllowed?"Sophie, SYNCFIT personal trainer":coachAccessPending?"SYNCFIT coach, checking access":"SYNCFIT free coach chat"}>
        <div className="sf-chat-top">
          <div className="sf-chat-bar">
            <div className="sf-chat-person">
              <CoachAvatar sarahAllowed={sarahAllowed}/>

              <div className="sf-chat-name">
                <div className="sf-chat-title">
                  {sarahAllowed?"Sophie":"SYNCFIT Coach"}
                </div>

                <div className="sf-chat-subtitle">
                  {sarahAllowed?"SYNCFIT trainer & nutrition coach":coachAccessPending?"Checking coach access…":"Free rules-based workout guidance"}
                </div>
              </div>
            </div>

            <div className="sf-chat-actions">
              {sarahAllowed&&<button type="button" onClick={checkLiveCall} aria-label="Check Sophie live phone call availability" title="Check live call availability"><Phone size={19}/></button>}
              {sarahAllowed&&<button type="button" onClick={toggleAudio} aria-label={audioEnabled?"Mute coach":"Enable coach audio"} aria-pressed={audioEnabled}>{audioEnabled?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>}
              <button type="button" onClick={()=>setMenuOpen(v=>!v)} aria-label="Coach options" aria-expanded={menuOpen}><Ellipsis size={20}/></button>
              <button type="button" onClick={onClose} aria-label="Close coach"><X size={20}/></button>
            </div>
          </div>
          {menuOpen&&sarahAllowed&&<CoachUsageMeter read={usageRead?.owner===planningOwner&&getToken()===authToken?usageRead:null}/>}
          <div className="sf-chat-extra">
          {sarahAllowed&&callNote&&<div role="status" className="sf-chat-call-note mx-2 my-1 rounded-xl border border-[#805b49]/50 bg-black/60 p-2 text-xs text-slate-200">{callNote}<div className="mt-2 flex items-center gap-3">{onOpenWorkout&&<button type="button" onClick={onOpenWorkout} className="underline font-bold">Open Workout for local guidance</button>}<button type="button" onClick={()=>setCallNote("")} className="underline">Dismiss</button></div></div>}
          {!menuOpen && <div className="syncfit-sarah-plan-actions" aria-label="Coach plan shortcuts"><button type="button" disabled={coachAccessPending} onClick={()=>draftPlanIntent("build")}>Build plan</button><button type="button" disabled={coachAccessPending} onClick={()=>draftPlanIntent("adjust")}>Adjust plan</button></div>}
          {menuOpen && <div className="syncfit-coach-options" aria-label="Coach menu">
            <section className="sf-chat-menu-group" aria-label="Plan">
              <h3 className="sf-chat-menu-heading">Plan</h3>
              <button type="button" aria-label="Workout plan" title="Workout plan" onClick={()=>{setMenuOpen(false);onBuildWorkout?.();}}><CalendarDays aria-hidden="true" size={18}/><span>Workout plan</span></button>
              <button type="button" aria-label={showPlan?"Back to chat":"View saved plan"} title={showPlan?"Back to chat":"View saved plan"} onClick={()=>{setShowPlan(v=>!v);setMenuOpen(false);}}><Bookmark aria-hidden="true" size={18}/><span>{showPlan?"Back to chat":"Saved plan"}</span></button>
              <button type="button" aria-label="Nutrition" title="Nutrition" onClick={()=>{setMenuOpen(false);onOpenNutrition?.();}}><Utensils aria-hidden="true" size={18}/><span>Nutrition</span></button>
            </section>
            <section className="sf-chat-menu-group sf-chat-menu-audio" aria-label="Audio and conversation">
              <h3 className="sf-chat-menu-heading">Audio &amp; conversation</h3>
              {sarahAllowed&&<><button type="button" aria-label="Replay latest" title="Replay latest" onClick={()=>{setMenuOpen(false);replayLatest();}}><RotateCcw aria-hidden="true" size={18}/><span>Replay latest</span></button>
              <button type="button" aria-label="Play briefing" title="Play briefing" onClick={()=>{setMenuOpen(false);replayDailyBriefing();}}><AudioLines aria-hidden="true" size={18}/><span>Play briefing</span></button></>}
              <button type="button" aria-label="Latest message" title="Latest message" onClick={()=>{setMenuOpen(false);jumpToLatest();}}><ArrowDown aria-hidden="true" size={18}/><span>Latest message</span></button>
            </section>
            <section className="sf-chat-menu-reset" aria-label="Reset conversation">
              <button type="button" aria-label="Reset conversation" title="Reset conversation" onClick={()=>{if(window.confirm("Reset this conversation?"))handleResetChat();}}><Trash2 aria-hidden="true" size={16}/><span>Reset conversation</span></button>
            </section>
          </div>}
          </div>
        </div>

        <div
          ref={scrollRef}
          className="sf-chat-messages space-y-3" style={{minHeight:0,flex:"1 1 auto",overflowY:"auto"}}
        >
          {!chat.length && <div className="syncfit-coach-welcome">{sarahAllowed?"Ready when you are. Ask me about your workout, technique or recovery.":"Build or revise a plan using your saved workout information. Review before scheduling."}</div>}
          {proposal && <button type="button" className="syncfit-coach-plan-link" onClick={()=>setShowPlan(v=>!v)}>{showPlan?"Hide workout plan":"View workout plan"}</button>}
          {!showPlan && chat.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              sarahAllowed={sarahAllowed}
            />
          ))}

          {showPlan && proposal ? (
            <PlanProposalCard
              proposal={proposal}
              onRevisePlan={handleRevisePlan}
              onAddToPlanner={
                handleAddToPlanner
              }
              onRedoPlan={handleRedoPlan}
              onOpenQuestionnaire={
                handleOpenQuestionnaire
              }
            />
          ) : null}
        </div>

        {proposal?.status === "proposed" && proposal.version==="grounded-v1" && !showPlan && <div className="sf-chat-plan-review shrink-0 border-t border-[#805b49]/60 bg-[#181310] p-3" aria-label="Workout plan approval">
          <p className="mb-2 text-xs text-[#e2b5a0]">{proposal.workouts?.length || 0} proposed workouts{proposal.start_ymd ? ` · starting ${proposal.start_ymd}` : ""}. Not scheduled yet.</p>
          <button type="button" onClick={()=>setShowPlan(true)} className="min-h-11 w-full rounded-xl border border-[#805b49] px-2 text-sm text-white">Review exact plan</button>
        </div>}
        {proposal?.status === "approved_pending_verification" && <p role="status" className="shrink-0 px-3 py-2 text-xs text-[#e2b5a0]">Calendar verification pending. Check your planner before retrying.</p>}
        <form
          onSubmit={handleSubmit}
          className="sf-chat-composer" style={{flexShrink:0}}
        >
          <div className="sf-chat-input-row">
            <textarea
              ref={inputRef}
              aria-label="Coach message"
              value={input}
              onChange={(event) =>
                setInput(event.target.value)
              }
              rows={1}
              placeholder={sarahAllowed?"Ask Sophie…":coachAccessPending?"Checking access…":"Ask about workouts or logging…"}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-base leading-6 text-white outline-none placeholder:text-slate-500 focus:border-cyan-300/40 sm:text-sm"
            />

            <button
              type="submit"
              disabled={!input.trim() || sending || coachAccessPending}
              aria-label="Send message" className="h-11 shrink-0 rounded-xl border border-cyan-300/30 bg-cyan-300/15 px-4 text-xs font-black text-cyan-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {sending ? <LoaderCircle className="animate-spin" size={18}/> : <Send size={18}/>}
            </button>
          </div>

          <div className="sf-chat-status">
            {audioLoading ? <span role="status" className="syncfit-audio-loading"><LoaderCircle size={14} className="animate-spin"/> Loading audio…</span> : sending ? "Thinking…" : providerNote ||
              ""}
          </div>
        </form>
      </div>
    </div>
  );
}
