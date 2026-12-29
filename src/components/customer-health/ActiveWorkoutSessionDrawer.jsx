import { createPortal } from "react-dom";
// src/components/customer-health/ActiveWorkoutSessionDrawer.jsx
import { createHealthCoachTurn } from "../../api/customerHealth";
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  advanceSessionTimer,
  applyCoachRecommendationDecision,
  completeActiveSet,
  createWorkoutSessionFromPlannerItem,
  finishWorkoutSession,
  formatSeconds,
  markExerciseSkipped,
  markExerciseSubstituted,
  moveToExercise,
  removeSetFromExercise,
  startActiveSet,
  startRestTimer,
  stopRestTimer,
  toggleRestTimer,
  toggleSessionPause,
  updateCompletedWorkoutSession,
  updateExerciseField,
  updateExerciseTarget,
  updateSessionTimer,
  updateSetField,
  validateWorkoutSessionForFinish,
} from "./healthWorkoutSession";

import {
  buildNextSetSuggestion,
  adaptiveTargetDecision,
  adaptiveRestDecision,
  buildTrainerNudge,
} from "./healthTrainerLogic";

import { HEALTH_EXERCISE_CATALOG } from "./healthExerciseCatalog";
import {exactMovementCatalog,movementTutorialSearch} from "./healthWorkoutDisplay.mjs";
import { getExerciseKnowledge } from "./healthExerciseKnowledge";

import {
  buildExerciseIntroSpeech,
} from "./healthCoachVoice";
import {
  playWorkoutCoachMessage,
  stopWorkoutCoachAudio,
} from "./healthWorkoutAudioController";
import {
  annotateWorkoutDateLifecycle,
  formatHealthDay,
} from "./healthWorkoutDateLifecycle";
import {
  cloudWorkoutMatchesPlanner,
  clearCloudActiveWorkout,
  flushCloudActiveWorkoutSave,
  loadCloudActiveWorkout,
  queueCloudActiveWorkoutSave,
  saveCompletedWorkoutToCloud,
} from "./healthWorkoutCloudSync";

import {
  buildExerciseAddedPhrase,
  buildExerciseSwapPhrase,
  buildNaturalExerciseIntroPhrase,
  buildRestCuePhrase,
  buildRestStartPhrase,
  buildSetStartPhrase,
  buildWarmupCompletePhrase,
  buildWorkoutCompletionPhrase,
  buildWorkoutWelcomePhrase,
  getWorkoutCoachDelivery,
} from "./healthCoachPhrases";

import {
  ensureDynamicPreparation,
  skipWarmup,
  toggleWarmupItem,
} from "./healthWarmupCooldown";

import {
  buildSpokenTrainingMemory,
  hydrateSessionWithExerciseMemory,
  persistSessionExerciseMemory,
} from "./healthExerciseMemory";

import {
  buildImmediateSetCoachMessage,
  buildLiveTrainingSummary,
} from "./healthTrainingConnectivity";

import GuidedRepPanel from "./GuidedRepPanel";
import TrainerExerciseIntroCard from "./TrainerExerciseIntroCard";
import CoachVoiceSettingsCard from "./CoachVoiceSettingsCard";
import TrainerNudgeCard from "./TrainerNudgeCard";
import WorkoutProgressionCard from "./WorkoutProgressionCard";
import PersonalRecordsCard from "./PersonalRecordsCard";
import PostWorkoutReportCard from "./PostWorkoutReportCard";
import PostWorkoutCoachAssistant from "./PostWorkoutCoachAssistant";
import LiveWorkoutAdaptationDrawer from "./LiveWorkoutAdaptationDrawer";
import AdaptiveCoachProposalCard from "./AdaptiveCoachProposalCard";
import WorkoutFocusCompactPanel from "./WorkoutFocusCompactPanel";
import MissionModeProgressCard from "./MissionModeProgressCard";
import MultiModeExerciseTimer from "./MultiModeExerciseTimer";
import {
  buildAdaptiveExercise,
  buildPostWorkoutWrapUp,
  buildPreWorkoutBriefing,
  trackWorkoutAdaptationKpi,
} from "./healthWorkoutAdaptation";

import {activeWorkoutStorageKey,isDiscardableEmptyOpenWorkout,clearExactEmptyDraftLocal} from "./healthOwnedRecovery.mjs";
import {cancelWorkoutRecognition,isCurrentWorkoutRecognition} from "./healthSpeechCapture.mjs";
import {repDraftKey,readReportedReps,setReportedReps,parseReportedRepEvent,reportedRepTiming,suggestedTempoPhase,paidRepTimingEnabled,validUserLedLoad,addUserRequestedSet,userLedRestRecap} from "./healthUserLedTraining.mjs";
import {getToken} from "../../api/client";


function PerformanceVolumeHUD({session}) {
  const exercises=Array.isArray(session.exercises)?session.exercises:[];
  const num=v=>/^\d+(\.\d+)?$/.test(String(v??"").trim())?Number(v):null;
  const unit=v=>{const u=String(v||"").toLowerCase();return /^(kg|kilograms?)$/.test(u)?"kg":/^(lbs?|pounds?)$/.test(u)?"lb":"";};
  let actual=0,target=0,sets=0,planned=0,reps=0,unknown=0,missingTargets=0;
  const toLb=(w,u)=>u==="kg"?w*2.2046226218:w;
  for(const e of exercises){
    const count=num(e.planned_sets)||0;
    if(!e.skipped){
      planned+=count;
      const w=num(e.planned_weight),n=num(e.planned_reps),u=unit(e.weight_unit||session.weight_unit);
      if(count&&w!==null&&n!==null&&(w===0||u))target+=count*n*toLb(w,u);
      else if(count)missingTargets++;
    }
    for(const l of (Array.isArray(e.set_logs)?e.set_logs:[])){
      if(l.set_type==="warmup")continue;
      const w=num(l.actual_weight??l.weight),n=num(l.actual_reps??l.reps),u=unit(l.weight_unit||e.weight_unit||session.weight_unit);
      sets++;
      if(n!==null)reps+=n;
      if(w!==null&&n!==null&&(w===0||u))actual+=toLb(w,u)*n;
      else unknown++;
    }
  }
  const hasTarget=target>0&&!missingTargets;
  const percent=hasTarget?Math.round(actual/target*100):0;
  return <div className="mt-2 rounded-xl border border-[#9e6e56]/40 bg-[#17110f] px-3 py-2 text-[#f4e7df]" aria-label="Live training performance">
    <div className="flex items-center justify-between gap-2">
      <div><div className="text-[9px] font-bold uppercase tracking-widest text-[#c99b83]">Recorded training volume</div><div className="text-xl font-black tabular-nums">{Math.round(actual).toLocaleString()} <span className="text-xs">lb · reps</span></div></div>
      <div className="text-right text-xs"><div className="text-[#c99b83]">{hasTarget?"Plan-based goal":"Baseline session"}</div><strong>{hasTarget?Math.round(target).toLocaleString()+" lb · reps":"Goal not established"}</strong></div>
    </div>
    {hasTarget&&<><div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#39271e]" role="progressbar" aria-label="Training volume goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,percent)}><div className="h-full rounded-full bg-[#c58f77]" style={{width:Math.min(100,percent)+"%"}}/></div><div className="mt-1 text-[10px] text-[#e2b5a0]">{percent}% of planned volume · never add sets just to reach a number</div></>}
    <div className="mt-1 flex justify-between text-[11px] text-[#e2b5a0]"><span>{sets} / {planned} working sets</span><span>{reps} recorded reps</span></div>
    {unknown>0&&<div className="mt-1 text-[10px] text-[#e2b5a0]">{unknown} set(s) excluded from volume: load, reps or unit not explicit.</div>}
  </div>;
}

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function hasBrokenEncoding(value) {
  return /[\u00c2\u00c3\u00c6\u0192\u2122\ufffd]/.test(
    String(value ?? "")
  );
}

function cleanLegacyWorkoutText(value, fallback = "") {
  const text = String(value ?? "").trim();

  if (!text) return fallback;
  if (hasBrokenEncoding(text)) return fallback;

  return text;
}

function sanitizeLegacyWorkoutData(value) {
  if (Array.isArray(value)) {
    return value.map(sanitizeLegacyWorkoutData);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        sanitizeLegacyWorkoutData(item),
      ])
    );
  }

  if (typeof value === "string") {
    return cleanLegacyWorkoutText(value, "");
  }

  return value;
}

function formatLoad(value) {
  const text = String(value ?? "").trim();

  if (
    !text ||
    /^(bw|bodyweight|body weight)$/i.test(text)
  ) {
    return "BW";
  }

  return `${text} lb`;
}

function readPersistedWorkout(owner, plannerItem) {
  if (typeof window === "undefined" || !activeWorkoutStorageKey(owner, plannerItem)) return null;

  try {
    const raw = window.localStorage.getItem(
      activeWorkoutStorageKey(owner, plannerItem)
    );

    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.session ||
      parsed.session.status !== "active"
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function persistWorkoutSession(session, plannerItem, owner) {
  if (
    typeof window === "undefined" || !activeWorkoutStorageKey(owner, plannerItem) ||
    !session ||
    session.status !== "active"
  ) {
    return;
  }

  try {
    window.localStorage.setItem(
      activeWorkoutStorageKey(owner, plannerItem),
      JSON.stringify({
        version: 1,
        persisted_at: new Date().toISOString(),
        planner_item_id:
          plannerItem?.id ||
          session.planner_item_id ||
          "",
        workout_id:
          plannerItem?.workout_id ||
          session.workout_id ||
          "",
        session,
      })
    );
    if (persistedSessionHasProgress({session})) {
      const markerKey = "syncfit_resume_" + owner;
      const marker = JSON.parse(window.localStorage.getItem(markerKey) || "null");
      if (marker?.sessionId !== session.id) {
        window.localStorage.setItem(markerKey,JSON.stringify({sessionId:session.id,plannerItem}));
        window.dispatchEvent(new Event("syncfit:paused"));
      }
    }
  } catch {
    // Local persistence is best effort.
  }
}

function clearPersistedWorkout(owner, plannerItem) {
  if (typeof window === "undefined" || !activeWorkoutStorageKey(owner,plannerItem)) return;

  try {
    window.localStorage.removeItem(
      activeWorkoutStorageKey(owner, plannerItem)
    );
  } catch {
    // Local persistence is best effort.
  }
}

function persistedSessionHasProgress(persisted) {
  const session = persisted?.session;

  if (!session || session.status !== "active") {
    return false;
  }

  const completedSets = Number(session.completed_sets || 0);
  const activeSeconds = Number(session.active_seconds || 0);
  const pendingSet = Boolean(session.pending_set_logging);
  const loggedSets = Array.isArray(session.exercises)
    ? session.exercises.reduce(
        (total, exercise) =>
          total +
          (Array.isArray(exercise?.set_logs)
            ? exercise.set_logs.length
            : 0),
        0
      )
    : 0;

  return Boolean(
    session.paused || session.set_active ||
    completedSets > 0 ||
      activeSeconds >= 30 ||
      pendingSet ||
      loggedSets > 0
  );
}

function persistedWorkoutMatches(  persisted,
  plannerItem
) {
  if (
    !persisted?.session ||
    !plannerItem ||
    !persistedSessionHasProgress(persisted)
  ) {
    return false;
  }

  const plannerId = String(plannerItem.id || "");
  const workoutId = String(
    plannerItem.workout_id || plannerItem.id || ""
  );

  return Boolean(
    (plannerId &&
      String(
        persisted.planner_item_id ||
          persisted.session.planner_item_id ||
          ""
      ) === plannerId) ||
      (workoutId &&
        String(
          persisted.workout_id ||
            persisted.session.workout_id ||
            ""
        ) === workoutId)
  );
}

function restorePersistedSession(
  persisted
) {
  const session = persisted?.session;

  if (!session || session.status !== "active") {
    return null;
  }

  const persistedAt = new Date(
    persisted.persisted_at || 0
  ).getTime();

  if (!Number.isFinite(persistedAt)) {
    return session;
  }

  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.now() - persistedAt) / 1000)
  );

  return advanceSessionTimer(
    session,
    elapsedSeconds
  );
}

function DynamicWarmupCard({
  plan,
  onToggle,
  onSkip,
  onComplete,
}) {
  const [started, setStarted] = useState(false);
  const [prepSeconds, setPrepSeconds] = useState(0);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!prepSeconds) return undefined;

    const timer = window.setTimeout(() => {
      if (prepSeconds <= 1) {
        setPrepSeconds(0);
        onComplete?.();
      } else {
        setPrepSeconds(prepSeconds - 1);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [prepSeconds, onComplete]);

  if (
    !plan ||
    plan.completed ||
    plan.skipped
  ) {
    return null;
  }

  const items = Array.isArray(plan.items)
    ? plan.items
    : [];

  const completedCount = items.filter(
    (item) => item.completed
  ).length;

  const allComplete =
    items.length > 0 &&
    completedCount >= items.length;

  const nextIndex = items.findIndex(item => !item.completed);
  const visibleItems = showAll ? items : allComplete ? [] : items.filter((_,index) => index === nextIndex);

  function finishWarmup() {
    setPrepSeconds(10);
  }

  return (
    <section className="syncfit-warmup-card rounded-[1.5rem] border border-amber-300/25 bg-[radial-gradient(circle_at_top_left,rgba(251,191,36,0.14),transparent_34%),linear-gradient(145deg,#0d130f,#040705)] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.28)] sm:rounded-[2rem]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-200">
            Dynamic Warmup
          </div>

          <h3 className="mt-1 text-xl font-black text-white">
            {prepSeconds > 0
              ? "Get your equipment ready"
              : plan.title}
          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-400">
            {prepSeconds > 0
              ? "Move to the first station, set your weight, and get into position."
              : plan.reason}
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-center">
          <div className="text-[8px] font-black uppercase tracking-[0.14em] text-amber-200">
            {prepSeconds > 0 ? "Starting In" : "Warmup"}
          </div>
          <div className="mt-0.5 text-lg font-black text-amber-100">
            {prepSeconds > 0
              ? prepSeconds
              : `${Math.max(
                  1,
                  Math.round(
                    Number(plan.estimated_seconds || 0) / 60
                  )
                )} min`}
          </div>
        </div>
      </div>

      {prepSeconds > 0 ? (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-lime-300 transition-all duration-1000"
              style={{
                width: `${Math.max(
                  0,
                  Math.min(100, ((10 - prepSeconds) / 10) * 100)
                )}%`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => { setPrepSeconds(0); onComplete?.(); }}
            className="mt-3 h-12 w-full rounded-2xl border border-emerald-300/55 bg-emerald-400 text-sm font-black text-black shadow-[0_0_28px_rgba(0,245,106,0.20)]"
          >
            Start First Exercise Now
          </button>
        </div>
      ) : !started ? (
        <div className="mt-4 grid grid-cols-[1.3fr_0.7fr] gap-2">
          <button
            type="button"
            onClick={() => setStarted(true)}
            className="h-12 rounded-2xl border border-amber-300/30 bg-amber-300/15 text-sm font-black text-amber-100"
          >
            Start Warmup
          </button>

          <button
            type="button"
            onClick={onSkip}
            className="h-12 rounded-2xl border border-white/10 bg-white/[0.04] text-xs font-black text-slate-300"
          >
            Skip Warmup
          </button>
        </div>
      ) : (
        <>
          <div className="mt-3 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#e2b5a0]">{allComplete ? "All movements checked" : `Movement ${nextIndex + 1} of ${items.length}`}</span>
            <button type="button" aria-expanded={showAll} onClick={() => setShowAll(value => !value)} className="min-h-10 rounded-xl border border-[#805b49] px-3 text-xs font-bold text-[#e2b5a0]">{showAll ? "Focus movement" : "View all"}</button>
          </div>
          <div className="syncfit-warmup-items mt-4 space-y-2">
            {visibleItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggle(item.id)}
                aria-pressed={Boolean(item.completed)}
                className={cx(
                  "flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition",
                  item.completed
                    ? "border-lime-300/25 bg-lime-300/10"
                    : item.type === "safety"
                    ? "border-rose-300/20 bg-rose-300/[0.07]"
                    : "border-white/10 bg-black/20"
                )}
              >
                <div
                  className={cx(
                    "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-black",
                    item.completed
                      ? "border-lime-300/40 bg-lime-300/20 text-lime-100"
                      : "border-white/15 bg-white/[0.04] text-slate-400"
                  )}
                >
                  {item.completed ? "Done" : items.indexOf(item) + 1}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black text-white">
                    {item.label}
                  </div>

                  <div className="mt-1 text-xs leading-5 text-slate-400">
                    {item.detail}
                  </div>
                </div>

                <div className="shrink-0 text-[10px] font-black text-slate-500">
                  {item.seconds}s
                </div>
              </button>
            ))}
          </div>

          {!showAll && !allComplete && <p className="mt-2 text-xs text-[#e2b5a0]">Tap the movement after you complete it to advance.</p>}
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
              <span>Warmup progress</span>
              <span>
                {completedCount}/{items.length}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-amber-300 transition-all"
                style={{
                  width: `${
                    items.length
                      ? (completedCount / items.length) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          <div className="syncfit-warmup-actions mt-4 grid grid-cols-[1.25fr_0.75fr] gap-2">
            <button
              type="button"
              onClick={finishWarmup}
              disabled={!allComplete}
              className="h-12 rounded-2xl border border-emerald-300/55 bg-emerald-400 text-sm font-black text-black shadow-[0_0_28px_rgba(0,245,106,0.20)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Warmup Complete
            </button>

            <button
              type="button"
              onClick={onSkip}
              className="h-12 rounded-2xl border border-white/10 bg-white/[0.04] text-xs font-black text-slate-300"
            >
              Skip
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function ScoreSelect({
  label,
  value,
  onChange,
  options,
}) {
  return (
    <label className="block rounded-2xl border border-white/10 bg-white/[0.04] p-3">
      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
        {label}
      </div>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-emerald-300/40"
      >
        <option value="">Select</option>

        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function StatTile({ label, value, tone = "cyan" }) {
  const tones = {
    cyan: "border-emerald-300/20 bg-emerald-300/10 text-emerald-100",
    emerald:
      "border-lime-300/20 bg-lime-300/10 text-lime-100",
    amber:
      "border-amber-300/20 bg-amber-300/10 text-amber-100",
    purple:
      "border-fuchsia-300/20 bg-fuchsia-300/10 text-fuchsia-100",
    rose:
      "border-rose-300/20 bg-rose-300/10 text-rose-100",
    slate:
      "border-white/10 bg-white/[0.04] text-slate-200",
  };

  return (
    <div
      className={cx(
        "rounded-2xl border px-3 py-3",
        tones[tone] || tones.cyan
      )}
    >
      <div className="text-[10px] font-black uppercase tracking-[0.16em] opacity-75">
        {label}
      </div>

      <div className="mt-1 text-lg font-black">
        {value}
      </div>
    </div>
  );
}

function MobileStat({
  label,
  value,
  tone = "cyan",
}) {
  const tones = {
    cyan: "border-emerald-300/20 bg-emerald-300/10 text-emerald-100",
    emerald:
      "border-lime-300/20 bg-lime-300/10 text-lime-100",
    amber:
      "border-amber-300/20 bg-amber-300/10 text-amber-100",
    purple:
      "border-fuchsia-300/20 bg-fuchsia-300/10 text-fuchsia-100",
  };

  return (
    <div
      className={cx(
        "min-w-0 rounded-xl border px-1.5 py-2 text-center",
        tones[tone] || tones.cyan
      )}
    >
      <div className="truncate text-[8px] font-black uppercase tracking-[0.1em] opacity-75">
        {label}
      </div>

      <div className="mt-0.5 truncate text-sm font-black">
        {value}
      </div>
    </div>
  );
}

function SetCompletionSheet({
  open,
  exercise,
  durationSeconds,
  restActive = false,
  restRemainingSeconds = 0,
  suggestion,
  saving = false,
  userLed = false,
  initialReportedReps = null,
  onCancel,
  onSave,
}) {
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [weightUnit,setWeightUnit]=useState("");
  const [weightBasis,setWeightBasis]=useState("");
  const [rpe, setRpe] = useState("");
  const [effortLabel, setEffortLabel] = useState("");
  const [formQuality, setFormQuality] = useState("Good");
  const [pain, setPain] = useState("0");
  const [painArea, setPainArea] = useState("");
  const [setType, setSetType] = useState("working");
  const [reachedFailure, setReachedFailure] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    if (!open || !exercise) return;

    // This drawer intentionally resets its temporary form state
    // whenever a different set check-in opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReps(
      initialReportedReps !== null ? String(initialReportedReps) : userLed ? "" : (exercise.current_target_reps ||
        suggestion?.target_reps ||
        suggestion?.reps ||
        exercise.planned_reps ||
        "")
    );

    setWeight(
      userLed ? "" : (exercise.current_target_weight ||
        suggestion?.target_weight ||
        suggestion?.weight ||
        exercise.planned_weight ||
        "")
    );

    const storedUnit=String(exercise.weight_unit||"").toLowerCase().replace(/^lbs$/,"lb");
    setWeightUnit(["lb","kg"].includes(storedUnit)?storedUnit:"");
    setWeightBasis(["total","per_hand"].includes(exercise.weight_basis)?exercise.weight_basis:"");
    setRpe("");
    setEffortLabel("");
    setFormQuality("Good");
    setPain("0");
    setPainArea("");
    setSetType("working");
    setReachedFailure(false);
    setAdvancedOpen(false);
  }, [
    open,
    exercise?.id,
    exercise?.current_target_reps,
    exercise?.current_target_weight,
    suggestion?.target_reps,
    suggestion?.target_weight,
    suggestion?.reps,
    suggestion?.weight,
    initialReportedReps,
    userLed,
  ]);

  if (!open || !exercise) return null;

  const targetWeight =
    exercise.current_target_weight ||
    exercise.planned_weight ||
    "";

  const targetReps =
    exercise.current_target_reps ||
    exercise.planned_reps ||
    "";

  function saveSet() {
    if (userLed && !validUserLedLoad(reps,weight,weightUnit)) return;
    onSave({
      actual_reps: reps,
      actual_weight: weight,
      ...(userLed?{weight_unit:weightUnit,weight_basis:Number(weight)===0?"bodyweight":weightBasis}:{}),
      reps,
      weight,
      target_reps: targetReps,
      target_weight: targetWeight,
      planned_reps: exercise.planned_reps || "",
      planned_weight: exercise.planned_weight || "",
      rpe,
      ease_score: rpe,
      effort_label: effortLabel,
      perceived_difficulty: effortLabel,
      form_quality: formQuality,
      movement_pain: Number(pain || 0) > 0,
      pain_score: pain,
      pain_area: Number(pain || 0) > 0 ? painArea : "",
      pain_context:
        Number(pain || 0) > 0
          ? "caused_or_increased_by_movement"
          : "no_movement_pain",
      set_type: setType,
      reached_failure: reachedFailure,
      adjustment_source:
        exercise.target_adjustment_source || "",
      recommendation:
        exercise.last_recommendation?.recommendation || null,
      recommendation_accepted:
        exercise.last_recommendation?.accepted || false,
      recommendation_overridden:
        exercise.last_recommendation?.overridden || false,
      recommendation_decision:
        exercise.last_recommendation?.decision || "",
      recommendation_decided_at:
        exercise.last_recommendation?.decided_at || "",
    });
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center">
      <button
        type="button"
        aria-label="Close set check-in"
        onClick={onCancel}
        className="absolute inset-0"
      />

      <section className="relative z-[131] max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[2rem] border border-lime-300/20 bg-[#040705] p-4 shadow-[0_28px_90px_rgba(0,0,0,0.7)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-lime-300">
              Set Complete
            </div>

            <h3 className="mt-1 truncate text-xl font-black text-white">
              {exercise.name}
            </h3>

            <div className="mt-1 text-xs text-slate-400">
              Set {(exercise.set_logs || []).length + 1}
              {" - "}
              {formatSeconds(durationSeconds)}
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2">
            <div className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-center text-xs font-black text-emerald-100">
              Goal: {targetWeight || "Set load"} × {targetReps || "—"}
            </div>

            {restActive ? (
              <div className="rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-center">
                <div className="text-[8px] font-black uppercase tracking-[0.14em] text-amber-200">
                  Rest Running
                </div>
                <div className="mt-0.5 text-base font-black text-amber-100">
                  {formatSeconds(restRemainingSeconds)}
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {userLed && <p className="mt-3 text-xs text-slate-300">Confirm the reps actually performed and actual load. Enter 0 for bodyweight; the goal is not a recorded result.</p>}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label>
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
              Weight
            </div>

            <input
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              inputMode="decimal"
              placeholder="Bodyweight"
              className="mt-2 h-14 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 text-center text-xl font-black text-white outline-none placeholder:text-slate-600 focus:border-emerald-300/40"
            />
          </label>

          <label>
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
              Reps
            </div>

            <input
              value={reps}
              onChange={(event) => setReps(event.target.value)}
              inputMode="numeric"
              className="mt-2 h-14 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 text-center text-xl font-black text-white outline-none focus:border-emerald-300/40"
            />
          </label>
        </div>

        {userLed && Number(weight)!==0 && <div className="mt-3 rounded-xl border border-white/10 p-2"><div className="text-xs font-bold">Load unit (confirm before saving)</div><div className="mt-2 grid grid-cols-2 gap-2">{["lb","kg"].map(unit=><button key={unit} type="button" aria-pressed={weightUnit===unit} onClick={()=>setWeightUnit(unit)} className={cx("min-h-11 rounded-xl border text-sm font-bold",weightUnit===unit?"border-[#c58f77] bg-[#c58f77] text-black":"border-white/15")}>{unit}</button>)}</div><label className="mt-2 block text-xs">Load convention (optional)<select value={weightBasis} onChange={event=>setWeightBasis(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-white/15 bg-black p-2 text-sm"><option value="">Not specified</option><option value="total">Total / machine</option><option value="per_hand">Per hand</option></select></label></div>}
        <div className="mt-4 rounded-2xl border border-fuchsia-300/15 bg-fuchsia-300/[0.06] p-3">
          <div className="text-xs font-black text-white">How did that feel?</div>
          <div className="mt-1 text-[11px] leading-5 text-slate-400">Choose what best describes the set. No number needed.</div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Too Easy", "", "Could do more"],
              ["Just Right", "", "Good challenge"],
              ["Too Hard", "", "Reduce or rest"],
              ["Pain", "", "Stop and assess"],
            ].map(([label, value, detail]) => (
              <button
                key={label}
                type="button"
                onClick={() => {
                  setEffortLabel(label);
                  setRpe(value);
                  if(label === "Pain") { setPain(p => Number(p)>0?p:"1"); setAdvancedOpen(true); }
                }}
                className={cx(
                  "rounded-xl border px-2 py-3 text-center",
                  effortLabel === label
                    ? "border-fuchsia-300/35 bg-fuchsia-300/15 text-fuchsia-100"
                    : "border-white/10 bg-white/[0.03] text-slate-300"
                )}
              >
                <div className="text-xs font-black">{label}</div>
                <div className="mt-1 text-[9px] leading-4 opacity-70">{detail}</div>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAdvancedOpen((current) => !current)}
          className="mt-3 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3 text-xs font-black text-slate-200"
        >
          {advancedOpen ? "Hide More Details" : "More Details"}
        </button>

        {advancedOpen ? (
          <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-black/20 p-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
                Form quality
              </div>
              <div className="mt-1 text-[11px] leading-5 text-slate-400">
                Poor form prevents automatic weight increases and helps the coach choose a safer next target.
              </div>

              <div className="mt-2 grid grid-cols-3 gap-2">
                {["Good", "Okay", "Poor"].map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setFormQuality(option)}
                    className={cx(
                      "rounded-xl border px-2 py-3 text-xs font-black",
                      formQuality === option
                        ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-100"
                        : "border-white/10 bg-white/[0.03] text-slate-300"
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
                Did this movement cause or increase pain?
              </div>
              <div className="mt-1 text-[11px] leading-5 text-slate-400">
                Do not count unrelated existing pain. Hip pain during a biceps curl only belongs here if the curl position made the hip pain worse.
              </div>

              <div className="mt-2 grid grid-cols-4 gap-2">
                {[
                  ["0", "No"],
                  ["1", "Mild"],
                  ["3", "Moderate"],
                  ["5", "Stop"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setPain(value);
                      if (value === "0") setPainArea("");
                    }}
                    className={cx(
                      "rounded-xl border px-2 py-3 text-[10px] font-black",
                      pain === value
                        ? value === "0"
                          ? "border-lime-300/30 bg-lime-300/10 text-lime-100"
                          : "border-rose-300/30 bg-rose-300/10 text-rose-100"
                        : "border-white/10 bg-white/[0.03] text-slate-300"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {pain !== "0" ? (
                <div className="mt-3">
                  <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">Where did the movement hurt?</div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {["Neck", "Shoulder", "Elbow", "Wrist", "Chest", "Upper Back", "Lower Back", "Hip", "Knee", "Ankle", "Other"].map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => setPainArea(area)}
                        className={cx(
                          "rounded-xl border px-2 py-2.5 text-[10px] font-black",
                          painArea === area
                            ? "border-rose-300/30 bg-rose-300/10 text-rose-100"
                            : "border-white/10 bg-white/[0.03] text-slate-300"
                        )}
                      >
                        {area}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setSetType(
                    setType === "warmup"
                      ? "working"
                      : "warmup"
                  )
                }
                className={cx(
                  "rounded-xl border px-3 py-3 text-xs font-black",
                  setType === "warmup"
                    ? "border-amber-300/30 bg-amber-300/10 text-amber-100"
                    : "border-white/10 bg-white/[0.03] text-slate-300"
                )}
              >
                {setType === "warmup"
                  ? "Warm-Up Set"
                  : "Working Set"}
              </button>

              <button
                type="button"
                onClick={() =>
                  setReachedFailure((current) => !current)
                }
                className={cx(
                  "rounded-xl border px-3 py-3 text-xs font-black",
                  reachedFailure
                    ? "border-rose-300/30 bg-rose-300/10 text-rose-100"
                    : "border-white/10 bg-white/[0.03] text-slate-300"
                )}
              >
                {reachedFailure
                  ? " | Failure"
                  : "Not to Failure"}
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-[0.75fr_1.25fr] gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-12 rounded-2xl border border-white/10 bg-white/[0.04] text-sm font-black text-slate-200"
          >
            Back
          </button>

          <button
            type="button"
            onClick={saveSet}
            disabled={saving || (userLed && !validUserLedLoad(reps,weight,weightUnit))}
            className="health-primary-action syncfit-save-set h-12 rounded-2xl border text-sm font-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving Set..." : "Save Set"}
          </button>
        </div>
      </section>
    </div>
  );
}

function SetHistory({
  exercise,
  onUpdateSet,
  onRemoveSet,
  onTargetChange,
  onCopyPrevious,
  targetControlsRef,
}) {
  const logs = Array.isArray(exercise?.set_logs)
    ? exercise.set_logs
    : [];

  const plannedSets = Math.max(
    1,
    Number(exercise?.planned_sets || 1)
  );

  const currentIndex = logs.length;

  const rows = Array.from(
    { length: Math.max(plannedSets, logs.length) },
    (_, index) => ({
      index,
      setNumber: index + 1,
      log: logs[index] || null,
    })
  );

  const targetWeight =
    exercise?.current_target_weight ??
    exercise?.planned_weight ??
    "";

  const targetReps =
    exercise?.current_target_reps ??
    exercise?.planned_reps ??
    "";

  function bump(value, amount, minimum = 0) {
    const current = Number(value || 0);
    return String(Math.max(minimum, current + amount));
  }

  return (
    <div className="space-y-3">
      {exercise?.previous_performance ? (
        <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/[0.07] p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-200">
                Previous Exercise Memory
              </div>

              <div className="mt-1 text-xs text-slate-400">
                From {exercise.previous_performance.last_workout_name || "a previous workout"}
                {exercise.previous_performance.last_performed_at
                  ? ` | ${new Date(
                      exercise.previous_performance.last_performed_at
                    ).toLocaleDateString()}`
                  : ""}
              </div>
            </div>

            {exercise.previous_performance.average_rpe ? (
              <div className="rounded-full border border-fuchsia-300/20 bg-fuchsia-300/10 px-3 py-1 text-[9px] font-black text-fuchsia-100">
                Avg Effort {exercise.previous_performance.average_rpe}
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {(exercise.previous_performance.last_sets || [])
              .filter((set) => set.set_type !== "warmup")
              .slice(0, 5)
              .map((set, index) => (
                <div
                  key={set.id || index}
                  className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs font-black text-white"
                >
                  {set.weight || "BW"} x {set.reps || "-"}
                  {set.rpe ? ` | Effort ${set.rpe}` : ""}
                </div>
              ))}
          </div>

          {exercise?.memory_recommendation ? (
            <div className="mt-3 rounded-xl border border-lime-300/20 bg-lime-300/10 p-3">
              <div className="text-[9px] font-black uppercase tracking-[0.15em] text-lime-200">
                SYNC Starting Target
              </div>

              <div className="mt-1 text-sm font-black text-white">
                {exercise.memory_recommendation.weight || "BW"} x{" "}
                {exercise.memory_recommendation.reps || "-"}
              </div>

              <div className="mt-1 text-[11px] leading-5 text-lime-50/75">
                {exercise.memory_recommendation.reason}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        ref={targetControlsRef}
        className="rounded-2xl border border-fuchsia-300/20 bg-fuchsia-300/[0.07] p-3"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.18em] text-fuchsia-200">
              Current Set Target
            </div>

            <div className="mt-1 text-xs text-slate-400">
              Changes carry forward to the remaining sets.
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {logs.length ? (
              <button
                type="button"
                onClick={onCopyPrevious}
                className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-[10px] font-black text-emerald-100"
              >
                Copy Last Set
              </button>
            ) : null}

            {exercise?.target_adjustment_source ? (
              <div className="rounded-full border border-fuchsia-300/20 bg-fuchsia-300/10 px-3 py-1 text-[9px] font-black uppercase tracking-[0.12em] text-fuchsia-100">
                {exercise.target_adjustment_source === "coach"
                  ? "Coach adjusted"
                  : "Adjusted"}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-500">
              Weight
            </div>

            <div className="mt-2 grid grid-cols-[44px_1fr_44px] gap-2">
              <button
                type="button"
                onClick={() =>
                  onTargetChange({
                    weight: bump(targetWeight, -5, 0),
                    reps: targetReps,
                    source: "user",
                  })
                }
                className="h-11 rounded-xl border border-white/10 bg-white/[0.05] text-sm font-black text-white"
              >
                -5
              </button>

<input
                value={targetWeight}
                onChange={(event) =>
                  onTargetChange({
                    weight: event.target.value,
                    reps: targetReps,
                    source: "user",
                  })
                }
                inputMode="decimal"
                placeholder="BW"
                className="h-11 min-w-0 rounded-xl border border-white/10 bg-slate-950 px-2 text-center text-base font-black text-white outline-none focus:border-fuchsia-300/40"
              />

              <button
                type="button"
                onClick={() =>
                  onTargetChange({
                    weight: bump(targetWeight, 5, 0),
                    reps: targetReps,
                    source: "user",
                  })
                }
                className="h-11 rounded-xl border border-white/10 bg-white/[0.05] text-sm font-black text-white"
              >
                +5
              </button>
            </div>
          </div>

          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.15em] text-slate-500">
              Reps
            </div>

            <div className="mt-2 grid grid-cols-[44px_1fr_44px] gap-2">
              <button
                type="button"
                onClick={() =>
                  onTargetChange({
                    weight: targetWeight,
                    reps: bump(targetReps, -1, 1),
                    source: "user",
                  })
                }
                className="h-11 rounded-xl border border-white/10 bg-white/[0.05] text-sm font-black text-white"
              >-1</button>

<input
                value={targetReps}
                onChange={(event) =>
                  onTargetChange({
                    weight: targetWeight,
                    reps: event.target.value,
                    source: "user",
                  })
                }
                inputMode="numeric"
                className="h-11 min-w-0 rounded-xl border border-white/10 bg-slate-950 px-2 text-center text-base font-black text-white outline-none focus:border-fuchsia-300/40"
              />

              <button
                type="button"
                onClick={() =>
                  onTargetChange({
                    weight: targetWeight,
                    reps: bump(targetReps, 1, 1),
                    source: "user",
                  })
                }
                className="h-11 rounded-xl border border-white/10 bg-white/[0.05] text-sm font-black text-white"
              >
                +1
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {rows.map(({ setNumber, index, log }) => {
          const isCurrent = !log && index === currentIndex;

          return (
            <div
              key={log?.id || `planned_set_${setNumber}`}
              className={cx(
                "rounded-2xl border p-3",
                log
                  ? "border-lime-300/20 bg-lime-300/[0.07]"
                  : isCurrent
                  ? "border-emerald-300/30 bg-emerald-300/[0.09] shadow-[0_0_28px_rgba(0,245,106,0.08)]"
                  : "border-white/10 bg-white/[0.025]"
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={cx(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-sm font-black",
                      log
                        ? "border-lime-300/25 bg-lime-300/10 text-lime-100"
                        : isCurrent
                        ? "border-emerald-300/25 bg-emerald-300/10 text-emerald-100"
                        : "border-white/10 bg-white/[0.04] text-slate-400"
                    )}
                  >
                    {setNumber}
                  </div>

                  <div className="min-w-0">
                    <div className="text-sm font-black text-white">
                      Set {setNumber}
                    </div>

                    {log ? (
                      <div className="mt-0.5 text-sm text-slate-300">
                        {log.actual_weight ||
                          log.weight ||
                          "Bodyweight"}{" "}
                         x {" "}
                        {log.actual_reps ||
                          log.reps ||
                          "-"}
                        {log.rpe || log.ease_score
                          ? ` | Effort ${log.rpe || log.ease_score}`
                          : ""}
                        {log.set_type === "warmup"
                          ? " | Warm-up"
                          : ""}
                        {log.reached_failure
                          ? " | Failure"
                          : ""}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-sm text-slate-400">
                        Goal: {targetWeight || "Set load"} × {" "}
                        {targetReps || "-"}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className={cx(
                    "shrink-0 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-[0.12em]",
                    log
                      ? "border-lime-300/20 bg-lime-300/10 text-lime-100"
                      : isCurrent
                      ? "border-emerald-300/20 bg-emerald-300/10 text-emerald-100"
                      : "border-white/10 bg-white/[0.04] text-slate-500"
                  )}
                >
                  {log ? "Complete" : isCurrent ? "Current" : "Planned"}
                </div>
              </div>

              {log ? (
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                  <input
                    value={log.actual_reps || log.reps || ""}
                    onChange={(event) =>
                      onUpdateSet(
                        log.id,
                        "actual_reps",
                        event.target.value
                      )
                    }
                    aria-label={`Set ${setNumber} reps`}
                    className="h-10 min-w-0 rounded-xl border border-white/10 bg-slate-950 px-2 text-sm font-bold text-white outline-none"
                  />

                  <input
                    value={log.actual_weight || log.weight || ""}
                    onChange={(event) =>
                      onUpdateSet(
                        log.id,
                        "actual_weight",
                        event.target.value
                      )
                    }
                    aria-label={`Set ${setNumber} weight`}
                    className="h-10 min-w-0 rounded-xl border border-white/10 bg-slate-950 px-2 text-sm font-bold text-white outline-none"
                  />

                  <input
                    value={log.rpe || log.ease_score || ""}
                    onChange={(event) =>
                      onUpdateSet(
                        log.id,
                        "rpe",
                        event.target.value
                      )
                    }
                    aria-label={`Set ${setNumber} effort score`}
                    placeholder="Effort"
                    className="h-10 min-w-0 rounded-xl border border-white/10 bg-slate-950 px-2 text-sm font-bold text-white outline-none"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSet(
                        log.id,
                        "set_type",
                        log.set_type === "warmup"
                          ? "working"
                          : "warmup"
                      )
                    }
                    className={cx(
                      "h-10 rounded-xl border px-3 text-[10px] font-black",
                      log.set_type === "warmup"
                        ? "border-amber-300/25 bg-amber-300/10 text-amber-100"
                        : "border-white/10 bg-white/[0.04] text-slate-300"
                    )}
                  >
                    {log.set_type === "warmup"
                      ? " | Warm-up"
                      : "Working"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSet(
                        log.id,
                        "reached_failure",
                        !log.reached_failure
                      )
                    }
                    className={cx(
                      "h-10 rounded-xl border px-3 text-[10px] font-black",
                      log.reached_failure
                        ? "border-rose-300/25 bg-rose-300/10 text-rose-100"
                        : "border-white/10 bg-white/[0.04] text-slate-300"
                    )}
                  >
                    Failure
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveSet(log.id)}
                    className="col-span-2 h-10 rounded-xl border border-rose-300/20 bg-rose-300/10 px-3 text-xs font-black text-rose-100 sm:col-span-1"
                  >
                    Remove
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FinishReviewPanel({
  validation,
  session,
  saving = false,
  onBack,
  onSave,
}) {
  const [cooldownChoice, setCooldownChoice] =
    useState("guided");
  const [energy, setEnergy] = useState("Good");
  const [difficulty, setDifficulty] =
    useState("Challenging");
  const [overallForm, setOverallForm] =
    useState("Good");
  const [painAfterWorkout, setPainAfterWorkout] =
    useState("None");
  const [painLocation, setPainLocation] =
    useState("");
  const [notes, setNotes] = useState("");
  const [reviewStep, setReviewStep] = useState(0);
  const [cooldownConfirmed, setCooldownConfirmed] = useState(false);
  const reviewSteps = ["Summary", "Check-in", "Cooldown", "Recap"];

  const exercises = Array.isArray(session?.exercises)
    ? session.exercises
    : [];

  const completedExercises = exercises.filter(
    (exercise) =>
      (exercise.set_logs || []).length > 0 ||
      exercise.completed
  );

  const skippedExercises = exercises.filter(
    (exercise) => exercise.skipped
  );

  const allSetLogs = exercises.flatMap(
    (exercise) =>
      (exercise.set_logs || []).map((log) => ({
        ...log,
        exercise_name:
          exercise.substitute_name ||
          exercise.name ||
          "Exercise",
      }))
  );

  const trainedMuscles = Array.from(
    new Set(
      completedExercises.flatMap((exercise) => [
        ...(exercise.primary_muscles || []),
        ...(exercise.secondary_muscles || []),
      ])
    )
  ).slice(0, 6);

  const painLogs = allSetLogs.filter(
    (log) => Number(log.pain_score || 0) > 0
  );

  const highEffortSets = allSetLogs.filter(
    (log) => Number(log.rpe || log.ease_score || 0) >= 9
  );

  const incompleteSetLogs = allSetLogs.filter((log) => {
    const reps =
      log.actual_reps ?? log.reps ?? "";
    const weight =
      log.actual_weight ?? log.weight ?? "";
    const rpe =
      log.rpe ?? log.ease_score ?? "";

    return (
      String(reps).trim() === "" ||
      String(weight).trim() === "" ||
      (String(rpe).trim() === "" && !String(log.effort_label || log.perceived_difficulty || "").trim())
    );
  });

  const totalVolume = allSetLogs.reduce(
    (total, log) => {
      const weight = Number(
        log.actual_weight ?? log.weight ?? 0
      );
      const reps = Number(
        log.actual_reps ?? log.reps ?? 0
      );

      if (
        !Number.isFinite(weight) ||
        !Number.isFinite(reps)
      ) {
        return total;
      }

      return total + weight * reps;
    },
    0
  );

  const bestSet = allSetLogs.reduce(
    (best, log) => {
      const weight = Number(
        log.actual_weight ?? log.weight ?? 0
      );
      const reps = Number(
        log.actual_reps ?? log.reps ?? 0
      );
      const score =
        Number.isFinite(weight) &&
        Number.isFinite(reps)
          ? weight * reps
          : 0;

      if (!best || score > best.score) {
        return {
          score,
          weight,
          reps,
          exercise_name: log.exercise_name,
        };
      }

      return best;
    },
    null
  );

  const activeRatio =
    Number(session?.total_seconds || 0) > 0
      ? Math.round(
          (Number(session.active_seconds || 0) /
            Number(session.total_seconds || 1)) *
            100
        )
      : 0;

  const nextRecommendation =
    painLogs.length > 0 ||
    painAfterWorkout !== "None"
      ? "Reduce load, use a pain-free variation, and prioritize recovery before repeating this session."
      : highEffortSets.length > 1 ||
        difficulty === "Max Effort"
      ? "Keep the next session controlled. Repeat the load or reduce volume before progressing."
      : overallForm === "Needs Work"
      ? "Repeat these movements with lighter weight and cleaner technique before adding load."
      : Number(session?.completed_sets || 0) >= 8
      ? "You handled solid volume. Progress one variable next time: load, reps, or control."
      : "Build consistency first, then increase load or reps gradually.";

  const cooldownOptions = [
    {
      id: "guided",
      label: "Guided cooldown",
      detail:
        "3-5 minutes of breathing, walking, and targeted mobility.",
    },
    {
      id: "quick",
      label: "Quick reset",
      detail:
        "60-90 seconds of breathing and one gentle stretch.",
    },
    {
      id: "skip",
      label: "Skip cooldown",
      detail: "Save now and continue with your day.",
    },
  ];

  const reviewRows = [
    {
      label: "Energy",
      value: energy,
      setter: setEnergy,
      options: ["Low", "Good", "High"],
    },
    {
      label: "Difficulty",
      value: difficulty,
      setter: setDifficulty,
      options: ["Easy", "Challenging", "Max Effort"],
    },
    {
      label: "Overall Form",
      value: overallForm,
      setter: setOverallForm,
      options: ["Good", "Fair", "Needs Work"],
    },
    {
      label: "Pain After Workout",
      value: painAfterWorkout,
      setter: setPainAfterWorkout,
      options: ["None", "Mild", "Moderate", "Stop"],
    },
  ];

  function submitWorkout() {
    onSave?.({
      cooldown_choice: cooldownChoice,
      cooldown_completed: cooldownChoice !== "skip" && cooldownConfirmed,
      cooldown_skipped: cooldownChoice === "skip",
      completion_notes: notes.trim(),
      trained_muscles: trainedMuscles,
      active_ratio_percent: activeRatio,
      pain_flags:
        painLogs.length +
        (painAfterWorkout === "None" ? 0 : 1),
      pain_after_workout: painAfterWorkout,
      pain_location: painLocation.trim(),
      high_effort_sets: highEffortSets.length,
      energy,
      difficulty,
      overall_form: overallForm,
      total_volume: Math.round(totalVolume),
      session_score:
        buildWorkoutModeMetrics(session).score,
      skipped_exercises: skippedExercises.length,
      incomplete_set_logs: incompleteSetLogs.length,
      next_recommendation: nextRecommendation,
    });
  }

  return (
    <div className="syncfit-session-review syncfit-staged-review">
      <nav aria-label="Workout review stages" className="syncfit-review-stage-nav">
        {reviewSteps.map((label,index) => <button key={label} type="button" aria-current={reviewStep === index ? "step" : undefined} disabled={saving || index > reviewStep} onClick={() => setReviewStep(index)}>{index+1}. {label}</button>)}
      </nav>
      <div className="syncfit-review-stage-content" key={reviewStep}>
      <div hidden={reviewStep !== 0} className="rounded-[2rem] border border-amber-300/25 bg-amber-300/10 p-4 sm:p-5">
        <div className="text-xs font-black uppercase tracking-[0.22em] text-amber-100">
          Finish Workout
        </div>

        <h3 className="mt-2 text-2xl font-black text-white">
          Review, recover, and save
        </h3>

        <p className="mt-2 text-sm leading-6 text-amber-50/80">
          Confirm the workout data and tell the coach how
          the session felt before it updates your plan.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile
            label="Sets"
            value={session.completed_sets || 0}
            tone="emerald"
          />

          <StatTile
            label="Volume"
            value={
              totalVolume > 0
                ? Math.round(totalVolume).toLocaleString()
                : "-"
            }
            tone="cyan"
          />

          <StatTile
            label="Active"
            value={formatSeconds(session.active_seconds)}
            tone="emerald"
          />

          <StatTile
            label="Active Ratio"
            value={`${activeRatio}%`}
            tone="purple"
          />

          <StatTile
            label="Session Score"
            value={
              buildWorkoutModeMetrics(session).score
            }
            tone="amber"
          />
        </div>
      </div>

      {reviewStep === 0 && (validation?.missing?.length ||
        incompleteSetLogs.length > 0) ? (
        <div className="rounded-[2rem] border border-rose-300/25 bg-rose-300/10 p-4">
          <div className="text-sm font-black text-rose-100">
            Check before saving
          </div>

          <div className="mt-2 space-y-2 text-sm leading-6 text-rose-50">
            {validation?.missing?.map((item) => (
              <div key={item.id}>{item.label}</div>
            ))}

            {incompleteSetLogs.length > 0 ? (
              <div>
                {incompleteSetLogs.length} logged set
                {incompleteSetLogs.length === 1
                  ? ""
                  : "s"}{" "}
                are missing reps, weight, or Effort.
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onBack}
            disabled={saving}
            className="mt-3 h-11 w-full rounded-2xl border border-rose-200/20 bg-black/20 text-sm font-black text-rose-50"
          >
            Return to Workout and Fix
          </button>
        </div>
      ) : null}

      <div hidden={reviewStep !== 1} className="rounded-[2rem] border border-emerald-300/20 bg-emerald-300/[0.07] p-4">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-emerald-100">
          Session Check-In
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {reviewRows.map((row) => (
            <div
              key={row.label}
              className="rounded-2xl border border-white/10 bg-black/20 p-3"
            >
              <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
                {row.label}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-2">
                {row.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => row.setter(option)}
                    aria-pressed={row.value === option}
                    className={cx(
                      "min-h-11 rounded-xl border px-2 text-[10px] font-black sm:text-xs",
                      row.value === option
                        ? "border-emerald-300/35 bg-emerald-300/12 text-emerald-100"
                        : "border-white/10 bg-white/[0.03] text-slate-300"
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {painAfterWorkout !== "None" ? (
          <label className="mt-3 block">
            <div className="text-[10px] font-black uppercase tracking-[0.16em] text-rose-200">
              Pain location or movement
            </div>

            <input
              value={painLocation}
              onChange={(event) =>
                setPainLocation(event.target.value)
              }
              placeholder="Example: front of right hip during squats"
              className="mt-2 h-12 w-full rounded-2xl border border-rose-300/20 bg-slate-950 px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-rose-300/45"
            />
          </label>
        ) : null}
      </div>

      <div hidden={reviewStep !== 2} className="rounded-[2rem] border border-emerald-300/20 bg-emerald-300/[0.07] p-4">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-emerald-100">
          Choose Your Cooldown
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {cooldownOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={cooldownChoice === option.id}
              onClick={() => { setCooldownChoice(option.id); setCooldownConfirmed(false); }}
              className={cx(
                "rounded-2xl border p-3 text-left transition",
                cooldownChoice === option.id
                  ? "border-lime-300/35 bg-lime-300/15"
                  : "border-white/10 bg-black/20"
              )}
            >
              <div className="text-sm font-black text-white">
                {option.label}
              </div>

              <div className="mt-1 text-xs leading-5 text-slate-400">
                {option.detail}
              </div>
            </button>
          ))}
        </div>

        {cooldownChoice === "guided" ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs font-black uppercase tracking-[0.16em] text-lime-200">
              {session.cooldown_plan?.title ||
                "Guided cooldown"}
            </div>

            <div className="mt-1 text-xs leading-5 text-slate-400">
              {session.cooldown_plan?.reason ||
                "Matched to the muscles trained today."}
            </div>

            <div className="mt-3 space-y-2">
              {(session.cooldown_plan?.items || []).map(
                (item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm font-black text-white">
                        {item.label}
                      </div>

                      <div className="text-[10px] font-black text-slate-500">
                        {item.seconds}s
                      </div>
                    </div>

                    <div className="mt-1 text-xs leading-5 text-slate-400">
                      {item.detail}
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        ) : null}

        {cooldownChoice === "quick" ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 p-3 text-sm leading-6 text-slate-200">
            Take five slow breaths, lower your heart
            rate, and hold one comfortable stretch for
            30 seconds per side.
          </div>
        ) : null}
        {cooldownChoice !== "skip" && <button type="button" aria-pressed={cooldownConfirmed} onClick={() => setCooldownConfirmed(value => !value)} className="mt-3 min-h-11 w-full rounded-xl border border-[#805b49] bg-[#241a15] text-[#e2b5a0] font-bold">{cooldownConfirmed ? "Cooldown completed ✓" : "Confirm cooldown performed"}</button>}
      </div>

      <div hidden={reviewStep !== 3} className="rounded-[2rem] border border-fuchsia-300/20 bg-fuchsia-300/[0.06] p-4">
        <div className="text-xs font-black uppercase tracking-[0.18em] text-fuchsia-100">
          Coach Recap
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
              Performance
            </div>

            <div className="mt-1 text-sm font-black text-white">
              {session.completed_sets || 0} sets across{" "}
              {completedExercises.length} exercise
              {completedExercises.length === 1
                ? ""
                : "s"}
              .
            </div>

            {bestSet?.score > 0 ? (
              <div className="mt-2 text-xs leading-5 text-slate-400">
                Best work set: {bestSet.exercise_name},{" "}
                {bestSet.weight} x {bestSet.reps}.
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
            <div className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
              Next Move
            </div>

            <div className="mt-1 text-sm font-black text-white">
              {nextRecommendation}
            </div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <StatTile
            label="Skipped"
            value={skippedExercises.length}
            tone="rose"
          />
          <StatTile
            label="Pain Flags"
            value={
              painLogs.length +
              (painAfterWorkout === "None" ? 0 : 1)
            }
            tone="amber"
          />
          <StatTile
            label="Effort 9+"
            value={highEffortSets.length}
            tone="purple"
          />
        </div>

        <label className="mt-3 block">
          <div className="text-[10px] font-black uppercase tracking-[0.16em] text-slate-500">
            Optional workout note
          </div>

          <textarea
            value={notes}
            onChange={(event) =>
              setNotes(event.target.value)
            }
            rows={3}
            placeholder="Anything the coach should remember for next time?"
            className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-fuchsia-300/40"
          />
        </label>
      </div>

      {reviewStep === 0 && validation?.warnings?.length ? (
        <details className="rounded-2xl border border-white/10 bg-black/20">
          <summary className="cursor-pointer px-4 py-3 text-sm font-black text-white">
            Review helpful details
          </summary>

          <div className="space-y-2 px-4 pb-4">
            {validation.warnings.map((item) => (
              <div
                key={item.id}
                className="text-sm leading-6 text-slate-400"
              >
                {item.label}
              </div>
            ))}
          </div>
        </details>
      ) : null}

      </div>
      <div className="syncfit-review-actions grid grid-cols-[0.75fr_1.25fr] gap-2">
        <button
          type="button"
          onClick={() => reviewStep === 0 ? onBack?.() : setReviewStep(step => step - 1)}
          disabled={saving}
          className="h-12 rounded-2xl border border-white/10 bg-white/[0.04] text-sm font-black text-slate-200 disabled:opacity-40"
        >
          {reviewStep === 0 ? "Go Back" : "Previous"}
        </button>

        <button
          type="button"
          onClick={() => reviewStep < 3 ? setReviewStep(step => step + 1) : submitWorkout()}
          disabled={saving}
          className="health-primary-action h-12 rounded-2xl border text-sm font-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? "Saving Workout..."
            : reviewStep < 3 ? "Continue" : "Save Workout"}
        </button>
      </div>
    </div>
  );
}


function numericWorkoutValue(value) {
  const parsed = Number(
    String(value ?? "").replace(/[^\d.-]/g, "")
  );

  return Number.isFinite(parsed) ? parsed : 0;
}

function buildWorkoutModeMetrics(session) {
  const exercises = Array.isArray(session?.exercises)
    ? session.exercises
    : [];

  const allLogs = exercises.flatMap((exercise) =>
    (exercise?.set_logs || []).map((log) => ({
      ...log,
      exercise_name:
        exercise?.substitute_name ||
        exercise?.name ||
        "Exercise",
    }))
  );

  const plannedSets = exercises.reduce(
    (total, exercise) =>
      total +
      Math.max(
        Number(exercise?.planned_sets || 0),
        (exercise?.set_logs || []).length
      ),
    0
  );

  const completedSets = allLogs.length;

  const completedVolume = allLogs.reduce(
    (total, log) =>
      total +
      numericWorkoutValue(
        log?.actual_weight ?? log?.weight
      ) *
        numericWorkoutValue(
          log?.actual_reps ?? log?.reps
        ),
    0
  );

  const plannedVolume = exercises.reduce(
    (total, exercise) => {
      const sets = Math.max(
        0,
        Number(exercise?.planned_sets || 0)
      );
      const reps = numericWorkoutValue(
        exercise?.current_target_reps ||
          exercise?.planned_reps
      );
      const weight = numericWorkoutValue(
        exercise?.current_target_weight ||
          exercise?.planned_weight
      );

      return total + sets * reps * weight;
    },
    0
  );

  const completedExercises = exercises.filter(
    (exercise) =>
      exercise?.completed ||
      (exercise?.set_logs || []).length >=
        Number(exercise?.planned_sets || 1)
  ).length;

  const setProgress = plannedSets
    ? Math.round((completedSets / plannedSets) * 100)
    : 0;

  const exerciseProgress = exercises.length
    ? Math.round(
        (completedExercises / exercises.length) * 100
      )
    : 0;

  const progressPercent = Math.max(
    setProgress,
    exerciseProgress
  );

  const effortScores = allLogs
    .map((log) =>
      numericWorkoutValue(
        log?.rpe || log?.ease_score
      )
    )
    .filter((value) => value > 0);

  const averageEffort = effortScores.length
    ? effortScores.reduce(
        (total, value) => total + value,
        0
      ) / effortScores.length
    : 0;

  const painFlags = allLogs.filter(
    (log) => numericWorkoutValue(log?.pain_score) > 0
  ).length;

  const activeRatio =
    numericWorkoutValue(session?.total_seconds) > 0
      ? Math.min(
          100,
          Math.round(
            (numericWorkoutValue(
              session?.active_seconds
            ) /
              numericWorkoutValue(
                session?.total_seconds
              )) *
              100
          )
        )
      : 0;

  const score = completedSets === 0 ? 0 : Math.max(
    0,
    Math.min(
      100,
      Math.round(
        progressPercent * 0.55 +
          activeRatio * 0.25 +
          (averageEffort
            ? Math.min(100, averageEffort * 10)
            : 70) *
            0.2 -
          painFlags * 3
      )
    )
  );

  return {
    plannedSets,
    completedSets,
    completedVolume: Math.round(completedVolume),
    plannedVolume: Math.round(plannedVolume),
    progressPercent: Math.min(100, progressPercent),
    activeRatio,
    score,
  };
}

function getRestMotivation(metrics, session) {
  if (!session?.rest_active) return "";

  const setNumber = Number(metrics?.completedSets || 0);

  if (metrics?.progressPercent >= 80) {
    return "Strong finish. Stay controlled and complete the plan clean.";
  }

  if (setNumber > 0 && setNumber % 4 === 0) {
    return `You have completed ${setNumber} sets. Reset your breathing and keep the next set sharp.`;
  }

  if (metrics?.completedVolume > 0) {
    return `You have moved ${metrics.completedVolume.toLocaleString()} pounds so far. Recover now, then earn the next set.`;
  }

  return "Use the rest. Breathe, reset your position, and prepare for the next set.";
}

function WorkoutCommandCenter({
  session,
  currentExercise,
}) {
  const metrics = useMemo(
    () => buildWorkoutModeMetrics(session),
    [session]
  );

  const motivation = getRestMotivation(
    metrics,
    session
  );

  const isCardio = /cardio|run|walk|bike|cycle|rower|elliptical|stair|treadmill/i.test(
    [
      session?.workout_name,
      currentExercise?.name,
      currentExercise?.category,
    ]
      .filter(Boolean)
      .join(" ")
  );

  return (
    <section className="rounded-[1.5rem] border border-emerald-300/20 bg-[radial-gradient(circle_at_top_left,rgba(57,255,136,0.11),transparent_34%),linear-gradient(145deg,rgba(4,8,18,0.96),rgba(7,17,31,0.96))] p-3 shadow-[0_18px_55px_rgba(0,0,0,0.32)] sm:rounded-[2rem] sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-200">
            Workout Mode
          </div>

          <h3 className="mt-1 text-lg font-black text-white">
            {isCardio
              ? "Cardio progress"
              : "Session command center"}
          </h3>
        </div>

        <div className="rounded-2xl border border-fuchsia-300/25 bg-fuchsia-300/10 px-3 py-2 text-center">
          <div className="text-[8px] font-black uppercase tracking-[0.14em] text-fuchsia-200">
            Score
          </div>
          <div className="text-xl font-black text-fuchsia-100">
            {metrics.score}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <MobileStat
          label="Progress"
          value={`${metrics.progressPercent}%`}
          tone="emerald"
        />

        <MobileStat
          label={isCardio ? "Completed" : "Sets"}
          value={
            isCardio
              ? formatSeconds(
                  session?.active_seconds || 0
                )
              : `${metrics.completedSets}/${metrics.plannedSets || "-"}`
          }
          tone="cyan"
        />

        <MobileStat
          label={isCardio ? "Total Time" : "Volume"}
          value={
            isCardio
              ? formatSeconds(
                  session?.total_seconds || 0
                )
              : metrics.completedVolume > 0
              ? metrics.completedVolume.toLocaleString()
              : "-"
          }
          tone="purple"
        />

        <MobileStat
          label={isCardio ? "Active Ratio" : "Volume Goal"}
          value={
            isCardio
              ? `${metrics.activeRatio}%`
              : metrics.plannedVolume > 0
              ? metrics.plannedVolume.toLocaleString()
              : "-"
          }
          tone="amber"
        />
      </div>

      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-300 via-cyan-300 to-fuchsia-300 transition-all duration-500"
          style={{
            width: `${metrics.progressPercent}%`,
          }}
        />
      </div>

      {motivation ? (
        <div className="mt-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.08] px-3 py-2.5 text-xs font-bold leading-5 text-amber-50">
          {motivation}
        </div>
      ) : null}
    </section>
  );
}



function playWorkoutCountdownBeep(step = 3) {
  if (typeof window === "undefined") return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = step === 1 ? 1040 : step === 2 ? 920 : 820;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.13);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.14);
    window.setTimeout(() => context.close?.(), 250);
  } catch {
    // Countdown audio is best effort.
  }
}

function AskSyncCoachSheet({
  open,
  listening,
  transcript,
  error,
  messages,
  draft,
  audioEnabled,
  autoStart,
  onDraftChange,
  onSend,
  onListen,
  onClose,
  onToggleAudio,
  onToggleAutoStart,
}) {
  if (!open) return null;

  const prompts = [
    "Should I increase the weight?",
    "My shoulder feels tight",
    "Swap this exercise",
    "Why did you choose 10 reps?",
    "I only have 30 minutes",
    "I feel stronger today",
    "Make the rest shorter",
    "What should I focus on this set?",
  ];

  return (
    <div className="fixed inset-0 z-[190] flex items-end justify-center bg-black/80 p-2 backdrop-blur-md sm:items-center">
      <button type="button" aria-label="Close Ask SYNC" onClick={onClose} className="absolute inset-0" />
      <section className="relative z-[191] max-h-[88dvh] w-full max-w-lg overflow-hidden rounded-[1.75rem] border border-[#39ff88]/35 bg-[#030604] shadow-[0_0_44px_rgba(57,255,136,0.18),0_26px_90px_rgba(0,0,0,0.72)]">
        <div className="flex items-center justify-between border-b border-[#39ff88]/15 px-4 py-3">
          <div>
            <div className="text-[9px] font-black uppercase tracking-[0.22em] text-[#65ff9a]">Live Session Intelligence</div>
            <div className="mt-0.5 text-lg font-black text-white">Ask SYNC</div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onToggleAudio} aria-label={audioEnabled ? "Mute coach audio" : "Enable coach audio"} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/50 text-lg text-white">
              {audioEnabled ? "🔊" : "🔇"}
            </button>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-black/50 text-lg text-white">×</button>
          </div>
        </div>

        <div className="max-h-[50dvh] space-y-3 overflow-y-auto px-4 py-3">
          <div className="flex flex-wrap gap-2">
            {prompts.map((prompt) => (
              <button key={prompt} type="button" onClick={() => onSend(prompt)} className="rounded-full border border-[#39ff88]/18 bg-[#39ff88]/[0.06] px-3 py-2 text-[10px] font-bold text-[#b8ffd1]">
                {prompt}
              </button>
            ))}
          </div>

          {(messages || []).map((message) => (
            <div key={message.id} className={message.role === "user" ? "ml-8 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-sm text-white" : "mr-8 rounded-2xl border border-[#39ff88]/20 bg-[#39ff88]/[0.07] px-3 py-2 text-sm leading-6 text-[#dfffea]"}>
              {message.text}
            </div>
          ))}

          {transcript ? <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-300">Heard: {transcript}</div> : null}
          {error ? <div className="rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-xs text-amber-100">{error}</div> : null}
        </div>

        <div className="border-t border-white/10 p-3">
          <div className="mb-2 flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2">
            <div>
              <div className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-500">Automatic Set Start</div>
              <div className="text-xs font-bold text-white">3-second beep countdown</div>
            </div>
            <button type="button" onClick={onToggleAutoStart} className={autoStart ? "rounded-full border border-[#39ff88]/40 bg-[#39ff88]/15 px-3 py-1.5 text-[10px] font-black text-[#8affb4]" : "rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[10px] font-black text-slate-400"}>
              {autoStart ? "ON" : "OFF"}
            </button>
          </div>

          <div className="grid grid-cols-[44px_1fr_54px] gap-2">
            <button type="button" onClick={onListen} aria-label="Speak to SYNC" className={listening ? "flex h-11 items-center justify-center rounded-xl border border-rose-300/35 bg-rose-300/12 text-lg" : "flex h-11 items-center justify-center rounded-xl border border-[#39ff88]/35 bg-[#39ff88]/10 text-lg"}>
              {listening ? "■" : "🎙️"}
            </button>
            <input
              value={draft}
              onChange={(event) => onDraftChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onSend(draft);
                }
              }}
              placeholder="Ask about this set..."
              className="h-11 min-w-0 rounded-xl border border-white/10 bg-black/55 px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-[#39ff88]/40"
            />
            <button type="button" onClick={() => onSend(draft)} aria-label="Send" className="h-11 rounded-xl border border-[#65ff9a]/55 bg-[#39ff88] text-lg font-black text-black">↑</button>
          </div>
        </div>
      </section>
    </div>
  );
}

function WorkoutVoiceCommandCard({
  listening,
  transcript,
  error,
  onListen,
  onStop,
}) {
  return (
    <section className="rounded-[1.5rem] border border-emerald-300/20 bg-emerald-300/[0.06] p-3 sm:rounded-[2rem] sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-emerald-200">
            Hands-Free SYNC
          </div>

          <h3 className="mt-1 text-lg font-black text-white">
            Controlled listening window
          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-400">
            Tap Listen, say one command, then SYNC stops listening automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={listening ? onStop : onListen}
          className={`shrink-0 rounded-2xl border px-4 py-3 text-xs font-black ${
            listening
              ? "border-rose-300/30 bg-rose-300/12 text-rose-100"
              : "border-lime-300/30 bg-lime-300/15 text-lime-100"
          }`}
        >
          {listening ? "Stop" : "Listen"}
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          "start set",
          "finish set",
          "pause",
          "repeat cue",
          "exercise info",
          "finish workout",
          "stop rest",
          "modify workout",
        ].map((command) => (
          <div
            key={command}
            className="rounded-xl border border-white/10 bg-black/20 px-2 py-2 text-center text-[10px] font-black text-slate-300"
          >
            {command}
          </div>
        ))}
      </div>

      {transcript ? (
        <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs font-bold leading-5 text-slate-200">
          Heard: {transcript}
        </div>
      ) : null}

      {error ? (
        <div className="mt-3 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-xs font-bold leading-5 text-amber-100">
          {error}
        </div>
      ) : null}
    </section>
  );
}


function ExerciseMemoryCarryForwardCard({ exercise }) {
  const previous = exercise?.previous_performance;
  const recommendation = exercise?.memory_recommendation;

  if (!previous && !recommendation) {
    return (
      <section className="rounded-[1.35rem] border border-[#39ff88]/20 bg-[#39ff88]/[0.06] p-3 sm:rounded-[2rem] sm:p-4">
        <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#65ff9a]">
          New Exercise Baseline
        </div>
        <h3 className="mt-1 text-base font-black text-white">
          Create a safe starting point
        </h3>
        <p className="mt-2 text-xs leading-5 text-slate-300">
          Choose a comfortable working weight and complete two or three quality sets around effort 6 to 8. This is not a max-out test. SYNC will save your weight, reps, effort, form, and pain feedback for the next session.
        </p>
      </section>
    );
  }

  const action =
    exercise?.memory_action ||
    recommendation?.action ||
    "repeat";

  const actionLabel =
    action === "progress"
      ? "Progress"
      : action === "protect"
      ? "Protect"
      : action === "hold"
      ? "Hold"
      : "Repeat";

  const tone =
    action === "progress"
      ? "border-lime-300/20 bg-lime-300/[0.08] text-lime-100"
      : action === "protect"
      ? "border-rose-300/20 bg-rose-300/[0.08] text-rose-100"
      : action === "hold"
      ? "border-amber-300/20 bg-amber-300/[0.08] text-amber-100"
      : "border-emerald-300/20 bg-emerald-300/[0.08] text-emerald-100";

  const previousSet = previous?.last_set || {};
  const targetWeight =
    recommendation?.weight ||
    exercise?.current_target_weight ||
    exercise?.planned_weight ||
    "";
  const targetReps =
    recommendation?.reps ||
    exercise?.current_target_reps ||
    exercise?.planned_reps ||
    "";

  return (
    <section className="rounded-[1.35rem] border border-fuchsia-300/15 bg-[radial-gradient(circle_at_top_left,rgba(255,59,212,0.1),transparent_34%),linear-gradient(135deg,rgba(8,13,26,0.96),rgba(6,16,30,0.96))] p-3 sm:rounded-[2rem] sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[9px] font-black uppercase tracking-[0.2em] text-fuchsia-200">
            Workout Memory
          </div>

          <h3 className="mt-1 text-base font-black text-white">
            Last session carry-forward
          </h3>

          <p className="mt-1 text-xs leading-5 text-slate-400">
            SYNC is using your previous logged sets to choose the safest next target.
          </p>
        </div>

        <div
          className={`shrink-0 rounded-2xl border px-3 py-2 text-center ${tone}`}
        >
          <div className="text-[8px] font-black uppercase tracking-wider opacity-80">
            Move
          </div>
          <div className="mt-0.5 text-sm font-black">
            {actionLabel}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-center">
          <div className="text-[8px] font-black uppercase tracking-[0.14em] text-slate-500">
            Last
          </div>
          <div className="mt-0.5 text-xs font-black text-white">
            {previousSet?.reps || "-"} x{" "}
            {formatLoad(previousSet?.weight)}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-center">
          <div className="text-[8px] font-black uppercase tracking-[0.14em] text-emerald-200">
            Next
          </div>
          <div className="mt-0.5 text-xs font-black text-emerald-100">
            {targetReps || "-"} x {formatLoad(targetWeight)}
          </div>
        </div>

        <div className="rounded-2xl border border-fuchsia-300/20 bg-fuchsia-300/10 px-3 py-2 text-center">
          <div className="text-[8px] font-black uppercase tracking-[0.14em] text-fuchsia-200">
            Effort
          </div>
          <div className="mt-0.5 text-xs font-black text-fuchsia-100">
            {exercise?.memory_previous_effort ||
              previous?.average_rpe ||
              "-"}
          </div>
        </div>
      </div>

      {exercise?.memory_warning ||
      recommendation?.warning ? (
        <div className="mt-3 rounded-2xl border border-rose-300/20 bg-rose-300/[0.08] px-3 py-2 text-xs font-bold leading-5 text-rose-100">
          {exercise?.memory_warning ||
            recommendation?.warning}
        </div>
      ) : null}

      <div className="mt-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-xs font-bold leading-5 text-slate-200">
        {exercise?.memory_note ||
          recommendation?.note ||
          recommendation?.reason ||
          "Repeat the last logged target until the movement is clean."}
      </div>

      {exercise?.memory_performance_note ||
      recommendation?.performance_note ? (
        <div className="mt-2 text-[11px] font-bold leading-5 text-slate-500">
          {exercise?.memory_performance_note ||
            recommendation?.performance_note}
        </div>
      ) : null}
    </section>
  );
}


export default function ActiveWorkoutSessionDrawer({
  open,
  onClose,
  plannerItem,
  workouts,
  snapshot,
  setSnapshot,
  history,
  setHistory,
  onWorkoutComplete,
  onPauseSaved,
  onEmptyDraftDiscarded,
  preferenceOwner,
  adaptiveCoachAllowed = false,
  sarahAllowed = false,
}) {
  const [session, setSession] = useState(null);
  const followMyLead = session?.user_led_training === true;
  const [repListening,setRepListening] = useState(false);
  const [guidedEnabled,setGuidedEnabled]=useState(false);
  const guidedSaveLockRef=useRef("");
  const paceAllowed = adaptiveCoachAllowed === true;
  const paceAllowedRef=useRef(paceAllowed);paceAllowedRef.current=paceAllowed;
  const [deviceCueEnabled,setDeviceCueEnabled]=useState(false);
  useEffect(()=>{if(!open||!paceAllowed||!followMyLead)setGuidedEnabled(false);},[open,paceAllowed,followMyLead]);
  const tempoVoiceRef=useRef(null),tempoUtteranceRef=useRef(null),lastTempoCueRef=useRef("");
  const authToken = useRef(getToken()).current;
  const [restoreStatus,setRestoreStatus] = useState("checking");
  const [restoreAttempt,setRestoreAttempt] = useState(0);
  const [discardBusy,setDiscardBusy]=useState(false);
  const [discardError,setDiscardError]=useState("");
  const discardingRef=useRef(false);
  const [chatViewport, setChatViewport] = useState(null);
  useEffect(()=>{
    if(!open || !window.visualViewport) return;
    const vv=window.visualViewport;
    const update=()=>setChatViewport({top:vv.offsetTop,height:vv.height,keyboard:window.innerHeight-vv.height>120});
    update();vv.addEventListener("resize",update);vv.addEventListener("scroll",update);
    return()=>{vv.removeEventListener("resize",update);vv.removeEventListener("scroll",update);setChatViewport(null);};
  },[open]);
  const adaptiveEnabled = !followMyLead && adaptiveCoachAllowed === true && snapshot?.adaptive_coaching_enabled !== false;
  const pendingCoachAction = useRef(null);
  const [queueOpen,setQueueOpen]=useState(false);
  const [viewPreference, setViewPreference] = useState({ owner: "", mode: "" });
  const storedView = viewPreference.owner === preferenceOwner ? viewPreference.mode : "";
  const workoutView = storedView === "full" ? "full" : adaptiveCoachAllowed ? (storedView || "chat") : "focus";
  const conversationView = workoutView === "chat";
  useEffect(() => {
    let mode = "";
    if (preferenceOwner) {
      try {
        const saved = window.localStorage.getItem("syncfit_workout_view_" + preferenceOwner);
        if (["full","chat","focus"].includes(saved)) mode = saved;
      } catch {}
    }
    setViewPreference({ owner: preferenceOwner, mode });
  }, [preferenceOwner]);
  function setWorkoutView(mode) {
    if (!["focus","full","chat"].includes(mode)) return;
    setViewPreference({ owner: preferenceOwner, mode });
    if (preferenceOwner) {
      try { window.localStorage.setItem("syncfit_workout_view_" + preferenceOwner, mode); } catch {}
    }
  }
  const [reviewMode, setReviewMode] = useState(false);
  const [finishMessage, setFinishMessage] = useState("");
  const [savingWorkout, setSavingWorkout] =
    useState(false);
  const [savingSet, setSavingSet] =
    useState(false);
  const [editAfterFinish, setEditAfterFinish] =
    useState(false);
  const [setCheckInOpen, setSetCheckInOpen] =
    useState(false);
  const [
    pendingSetDurationSeconds,
    setPendingSetDurationSeconds,
  ] = useState(0);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [adaptationMode, setAdaptationMode] =
    useState("");
  const [modifyMenuOpen, setModifyMenuOpen] =
    useState(false);
  const [changeWorkoutOpen, setChangeWorkoutOpen] =
    useState(false);
  const [voiceListening, setVoiceListening] =
    useState(false);
  const [voiceTranscript, setVoiceTranscript] =
    useState("");
  const [voiceError, setVoiceError] =
    useState("");
  const [askSyncOpen, setAskSyncOpen] = useState(false);
  const [askSyncDraft, setAskSyncDraft] = useState("");
  const [askSyncMessages, setAskSyncMessages] = useState([]);
  const [countdownSeconds, setCountdownSeconds] = useState(0);
  const countdownTimerRef = useRef([]);
  const preWorkoutBriefingRef = useRef("");
  const initializedWorkoutKeyRef = useRef("");
  const latestSessionRef = useRef(null);
  const primaryActionLockRef = useRef(false);
  const voiceRecognitionRef = useRef(null);
  const latestVoiceCommandRef = useRef(null);
  latestVoiceCommandRef.current = executeWorkoutVoiceCommand;
  const voiceListenTimeoutRef = useRef(null);

  const lastExerciseCueRef = useRef("");
  const lastRestCueRef = useRef("");
  const targetControlsRef = useRef(null);

  useEffect(() => {
    latestSessionRef.current = session;
  }, [session]);

  useEffect(() => {
    if (
      !open ||
      !session ||
      !Array.isArray(history) ||
      !history.length
    ) {
      return;
    }

    setSession((previous) => {
      if (!previous) return previous;

      const hydrated =
        hydrateSessionWithExerciseMemory({
          session: previous,
          history, owner: preferenceOwner,
        });

      return sanitizeLegacyWorkoutData(hydrated);
    });
  }, [open, history]);

  useEffect(() => {
    if (!open || !plannerItem) return;

    const workoutKey = String(
      plannerItem.id ||
        plannerItem.workout_id ||
        plannerItem.workout_name ||
        ""
    );

    if (
      initializedWorkoutKeyRef.current === workoutKey &&
      (session || plannerItem.cloud_resume_expected_session_id)
    ) {
      return;
    }

    setRestoreStatus("checking");
    const persisted = readPersistedWorkout(preferenceOwner, plannerItem);
    const restored =
      persistedWorkoutMatches(
        persisted,
        plannerItem
      )
        ? restorePersistedSession(persisted)
        : null;

    // A cloud resume is never initialized as a new workout from its copied exercise logs.
    const expectedCloudId=plannerItem.cloud_resume_expected_session_id;
    if (expectedCloudId && restored?.id!==expectedCloudId) {
      initializedWorkoutKeyRef.current=workoutKey;
      setSession(null);
      return;
    }

    const initializedSession =
      hydrateSessionWithExerciseMemory({
        session: ensureDynamicPreparation(
          restored ||
            createWorkoutSessionFromPlannerItem({
              plannerItem,
              workouts,
            }),
          snapshot || {}
        ),
        history, owner: preferenceOwner,
      });

    setSession(
      sanitizeLegacyWorkoutData(
        annotateWorkoutDateLifecycle(initializedSession, plannerItem)
      )
    );

    initializedWorkoutKeyRef.current = workoutKey;
    setReviewMode(false);
    setFinishMessage(
      restored?.pending_set_logging
        ? "Workout restored safely. Your completed set still needs weight, reps, and effort before you continue."
        : restored
        ? `Workout restored safely at exercise ${
            Number(restored.current_exercise_index || 0) + 1
          } of ${restored.exercises?.length || 0}. Your timers and completed sets were preserved.`
        : ""
    );
    setSavingWorkout(false);
    setSavingSet(false);
    setEditAfterFinish(false);
    setSetCheckInOpen(
      Boolean(initializedSession?.pending_set_logging)
    );
    setPendingSetDurationSeconds(
      Number(
        initializedSession?.pending_set_duration_seconds || 0
      )
    );
    setDetailsOpen(false);
    setAdaptationMode("");
    setModifyMenuOpen(false);
    preWorkoutBriefingRef.current = "";
    lastExerciseCueRef.current = "";
    lastRestCueRef.current = "";
  }, [open, plannerItem, workouts, session, snapshot]);

  useEffect(() => {
    if (!open || !plannerItem) return undefined;

    let cancelled = false;

    setRestoreStatus("checking");
    loadCloudActiveWorkout(authToken)
      .then((activeWorkout) => {
        if (cancelled || getToken() !== authToken) return;
        const expectedCloudId=plannerItem.cloud_resume_expected_session_id;
        if (!activeWorkout?.session || activeWorkout.session.status !== "active") {
          setRestoreStatus(expectedCloudId ? "conflict" : "ready"); return;
        }
        if(expectedCloudId && activeWorkout.session.id!==expectedCloudId){setRestoreStatus("conflict");return;}
        if (!cloudWorkoutMatchesPlanner(activeWorkout, plannerItem)) {
          setRestoreStatus("conflict"); return;
        }
        const localPersisted = readPersistedWorkout(preferenceOwner, plannerItem);
        const matchingLocal = persistedWorkoutMatches(localPersisted, plannerItem);
        if(matchingLocal && persistedSessionHasProgress(localPersisted) && localPersisted.session.id!==activeWorkout.session.id){setRestoreStatus("conflict");return;}
        // Never replace sets logged while the request was in flight with an older cloud copy.
        if (!matchingLocal || !persistedSessionHasProgress(localPersisted)) {
          const restored = restorePersistedSession({session:activeWorkout.session,persisted_at:activeWorkout.saved_at});
          if (restored) {
            setSession(sanitizeLegacyWorkoutData(hydrateSessionWithExerciseMemory({
              session:ensureDynamicPreparation(restored,snapshot || {}),history,owner:preferenceOwner,
            })));
            setSetCheckInOpen(Boolean(restored.pending_set_logging));
            setPendingSetDurationSeconds(Number(restored.pending_set_duration_seconds || 0));
            setFinishMessage("Workout restored from SYNC Cloud. Your saved sets and timers are preserved.");
          }
        }
        setRestoreStatus("ready");
      })
      .catch(() => { if (!cancelled) setRestoreStatus("offline"); });
    const retry = () => setRestoreAttempt(value => value + 1);
    window.addEventListener("online",retry);
    return () => { cancelled = true; window.removeEventListener("online",retry); };
  }, [open, plannerItem?.id, plannerItem?.workout_id, plannerItem?.cloud_resume_expected_session_id, preferenceOwner, restoreAttempt]);

  useEffect(() => {
    if (
      !open ||
      !session ||
      session.status !== "active"
    ) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setSession((previous) =>
        previous &&
        previous.status === "active"
          ? updateSessionTimer(previous)
          : previous
      );
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, session?.id, session?.status]);

  useEffect(() => {
    if (!session || !preferenceOwner || getToken() !== authToken || discardingRef.current) return;

    persistSessionExerciseMemory(session, history, preferenceOwner);

    if (session.status === "active") {
      persistWorkoutSession(session, plannerItem, preferenceOwner);
      if (restoreStatus === "ready") queueCloudActiveWorkoutSave(session, plannerItem, {authToken});
      return;
    }

    clearPersistedWorkout(preferenceOwner, plannerItem);
  }, [session, plannerItem, history, restoreStatus, preferenceOwner]);

  useEffect(() => {
    if (!open || !session?.id) {
      return undefined;
    }

    let hiddenAt = 0;

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        if(discardingRef.current)return;
        hiddenAt = Date.now();

        persistWorkoutSession(latestSessionRef.current, plannerItem, preferenceOwner);
        if (restoreStatus === "ready") flushCloudActiveWorkoutSave(latestSessionRef.current, plannerItem, authToken).catch(() => undefined);

        return;
      }

      if (!hiddenAt) return;

      const elapsedSeconds = Math.max(
        0,
        Math.floor((Date.now() - hiddenAt) / 1000)
      );

      hiddenAt = 0;

      setSession((previous) =>
        previous
          ? advanceSessionTimer(
              previous,
              elapsedSeconds
            )
          : previous
      );
    }

    function handlePageHide() {
      persistWorkoutSession(latestSessionRef.current, plannerItem, preferenceOwner);
      if (restoreStatus === "ready") flushCloudActiveWorkoutSave(latestSessionRef.current, plannerItem, authToken).catch(() => undefined);
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange
    );

    window.addEventListener(
      "pagehide",
      handlePageHide
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange
      );

      window.removeEventListener(
        "pagehide",
        handlePageHide
      );
    };
  }, [open, session?.id, plannerItem, restoreStatus, preferenceOwner]);

  useEffect(() => {
    if (!open) stopWorkoutCoachAudio();

    return () => stopWorkoutCoachAudio();
  }, [open]);

  useEffect(() => {
    const cancel = () => cancelWorkoutRecognition(voiceRecognitionRef,voiceListenTimeoutRef,window.clearTimeout.bind(window));
    const hide = () => { if (document.visibilityState === "hidden") finishVoiceListening(); };
    if (!open) { cancel(); setVoiceListening(false); setRepListening(false); return; }
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("pagehide",cancel);
    return () => { document.removeEventListener("visibilitychange",hide); window.removeEventListener("pagehide",cancel); cancel(); };
  }, [open]);

  useEffect(() => {
    if (repListening && (!open || !session?.set_active || session?.paused || !followMyLead || reviewMode)) finishVoiceListening();
  }, [open,session?.set_active,session?.paused,followMyLead,repListening,reviewMode]);

  const currentExercise = useMemo(() => {
    if (!Array.isArray(session?.exercises)) return null;

    return (
      session.exercises[
        session.current_exercise_index || 0
      ] || null
    );
  }, [session]);

  const isTimedExercise = useMemo(() => {
    if (!currentExercise) return false;

    const searchable = [
      currentExercise.name,
      currentExercise.planned_reps,
      currentExercise.current_target_reps,
      currentExercise.category,
      currentExercise.movement_pattern,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return /sec|second|min|minute|timed|hold|plank|carry|wall sit|isometric|stretch|mobility|battle rope|jump rope|interval/.test(
      searchable
    );
  }, [currentExercise]);

  const currentSuggestion = useMemo(
    () =>
      currentExercise
        ? buildNextSetSuggestion(
            currentExercise,
            session
          )
        : {},
    [currentExercise, session]
  );

  const validation = useMemo(
    () => validateWorkoutSessionForFinish(session || {}),
    [session]
  );

  const coachAudioMode = !adaptiveCoachAllowed || getToken()!==authToken || guidedEnabled ? "off" : (
    snapshot?.coach_audio_mode ||
    (snapshot?.audible_trainer_enabled
      ? "essential"
      : "off"));

  useEffect(()=>{if(!adaptiveCoachAllowed || getToken()!==authToken)stopWorkoutCoachAudio();},[adaptiveCoachAllowed,authToken]);

  const coachVoicePreference =
    snapshot?.coach_voice_preference || "female";

  const trainerNudge = useMemo(
    () =>
      buildTrainerNudge({
        session,
        exercise: currentExercise,
        audibleEnabled: coachAudioMode !== "off",
      }),
    [session, currentExercise, coachAudioMode]
  );

  const totalExercises = Array.isArray(session?.exercises)
    ? session.exercises.length
    : 0;

  const isCompleted =
    session?.status === "completed";

  const warmupReady = Boolean(
    !session?.warmup_plan ||
      session.warmup_plan.completed ||
      session.warmup_plan.skipped
  );

  const canEdit =
    !isCompleted || editAfterFinish;

  useEffect(() => {
    if (
      !open || voiceRecognitionRef.current ||
      !session ||
      plannerItem?.launch_briefing_completed_at ||
      coachAudioMode === "off"
    ) {
      return;
    }

    const key = `preworkout:${session.id}`;

    if (preWorkoutBriefingRef.current === key) {
      return;
    }

    playWorkoutCoachMessage({
      text: [
        buildWorkoutWelcomePhrase(session),
        buildPreWorkoutBriefing(session),
      ]
        .filter(Boolean)
        .join(" "),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 0.98,
      pitch: 1,
      volume: 1,
      ...getWorkoutCoachDelivery(
        "workout_welcome"
      ),
    });

    trackWorkoutAdaptationKpi(
      "preworkout_briefing_played",
      {
        session_id: session.id,
        workout_name: session.workout_name,
        exercise_count: session.exercises?.length || 0,
      }
    );

    preWorkoutBriefingRef.current = key;
  }, [
    open,
    session?.id,
    plannerItem?.launch_briefing_completed_at,
    coachAudioMode,
    coachVoicePreference,
  ]);

  useEffect(() => {
    if (
      !open || voiceRecognitionRef.current ||
      !currentExercise ||
      coachAudioMode === "off" ||
      (
        session?.warmup_plan &&
        !session.warmup_plan.completed &&
        !session.warmup_plan.skipped
      )
    ) {
      return;
    }

    const key = `${session?.id}:${currentExercise.id}:${currentExercise.substituted ? currentExercise.substitute_name : currentExercise.name}`;

    if (lastExerciseCueRef.current === key) return;

    const exerciseName =
      currentExercise.substituted &&
      currentExercise.substitute_name
        ? currentExercise.substitute_name
        : currentExercise.name;

    const knowledge =
      getExerciseKnowledge(exerciseName);

    playWorkoutCoachMessage({
      text: [
        !isTimedExercise ? buildSpokenTrainingMemory(currentExercise, history) : "",
        buildNaturalExerciseIntroPhrase({
          exercise: currentExercise,
          knowledge,
        }),
        buildExerciseIntroSpeech(knowledge),
      ]
        .filter(Boolean)
        .join(" "),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.02,
      pitch: 1,
      volume: 1,
      ...getWorkoutCoachDelivery(
        "exercise_intro"
      ),
    });

    lastExerciseCueRef.current = key;
  }, [
    open,
    currentExercise,
    session?.warmup_plan?.completed,
    session?.warmup_plan?.skipped,
    coachAudioMode,
    coachVoicePreference,
    session?.id,
  ]);

  useEffect(() => {
    if (
      !open || voiceRecognitionRef.current ||
      !session?.rest_active ||
      coachAudioMode === "off"
    ) {
      return;
    }

    const remaining = Number(
      session.rest_remaining_seconds || 0
    );

    const target = Number(
      session.rest_target_seconds || 0
    );

    let message = "";

    if (
      (target > 30 && remaining === 30) ||
      remaining === 10
    ) {
      message = buildRestCuePhrase({
        remaining,
      });
    } else if (target > 0 && remaining === 0) {
      const completedSets =
        currentExercise?.set_logs?.length || 0;

      const plannedSets = Number(
        currentExercise?.planned_sets || 0
      );

      const exerciseFinished =
        plannedSets > 0 &&
        completedSets >= plannedSets;

      const nextExercise =
        exerciseFinished &&
        Array.isArray(session.exercises) &&
        session.current_exercise_index <
          session.exercises.length - 1
          ? session.exercises[
              session.current_exercise_index + 1
            ]
          : null;

      message = buildRestCuePhrase({
        remaining,
        nextExerciseName:
          nextExercise?.name || "",
        exerciseFinished,
      });
    }

    if (!message) return;

    const key = `${session.id}:${session.current_exercise_index}:${remaining}:${message}`;

    if (lastRestCueRef.current === key) return;

    playWorkoutCoachMessage({
      text: message,
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.02,
      pitch: 1,
      volume: 1,
      ...getWorkoutCoachDelivery(
        remaining === 0
          ? "rest_ending"
          : "rest_halfway"
      ),
    });

    lastRestCueRef.current = key;

    if (remaining === 0) {
      setSession((previous) =>
        previous ? stopRestTimer(previous) : previous
      );
    }
  }, [
    open,
    session?.id,
    session?.rest_active,
    session?.rest_remaining_seconds,
    session?.rest_target_seconds,
    session?.current_exercise_index,
    currentExercise,
    coachAudioMode,
    coachVoicePreference,
  ]);


  const autoStartSets =
    !followMyLead && snapshot?.auto_start_active_set !== false;

  function toggleCoachAudio() {
    if(!adaptiveCoachAllowed || getToken()!==authToken || guidedEnabled)return;
    if (coachAudioMode === "off") {
      patchCoachSettings({ audioMode: "essential" });
      return;
    }
    stopWorkoutCoachAudio();
    patchCoachSettings({ audioMode: "off" });
  }

  function toggleAutoStartSets() {
    setSnapshot?.((previous) => ({
      ...previous,
      auto_start_active_set:
        previous?.auto_start_active_set === false,
      updated_at: new Date().toISOString(),
    }));
  }

  function coachReplyForQuestion(rawQuestion) {
    const question = String(rawQuestion || "").toLowerCase().trim();
    const exerciseName = currentExercise?.substitute_name || currentExercise?.name || "this exercise";
    const currentWeight = Number(currentExercise?.current_target_weight || currentExercise?.planned_weight || 0);
    const currentReps = Number(currentExercise?.current_target_reps || currentExercise?.planned_reps || 0);
    const previous = currentExercise?.previous_performance || null;
    const recommendation = currentExercise?.memory_recommendation || null;

    if (/last time|previous (?:workout|session|sets?)|what did i lift|last weight|last reps/.test(question)) return buildSpokenTrainingMemory(currentExercise, history);
    if (/should i (?:increase|add weight|go heavier)|increase the weight|feel stronger/.test(question)) {
      return buildSpokenTrainingMemory(currentExercise, history) + " Tell me how many more clean reps you could do, whether you have any pain, and how recovered you feel before changing the target.";
    }

    if (question.includes("shoulder") && (question.includes("tight") || question.includes("hurt") || question.includes("pain"))) {
      return `Stop before forcing the next rep. Recheck your shoulder position and range of motion. If tightness remains, use Swap Exercise for a pain-free variation of ${exerciseName}. Do not train through sharp pain.`;
    }

    if (question.includes("swap") || question.includes("change exercise")) {
      if (!session?.set_active && !session?.rest_active) {
        setAdaptationMode("replace");
        setAskSyncOpen(false);
        return `Opening exercise alternatives for ${exerciseName}.`;
      }
      return "Finish the active set or rest period first, then I can open exercise alternatives.";
    }

    if (question.includes("why") && question.includes("rep")) {
      return `The ${currentReps || "planned"}-rep target balances useful training volume with controlled form. SYNC will adjust it using completed reps, effort, pain feedback, and your previous ${exerciseName} history.`;
    }

    if (question.includes("30 minutes") || question.includes("short on time") || question.includes("less time")) {
      return "Keep the main working exercises, shorten rest by 15 to 20 seconds, and skip optional accessories. I will prioritize the highest-value sets first.";
    }

    if (question.includes("shorter") && question.includes("rest")) {
      const nextRest = Math.max(30, Number(currentExercise?.rest_seconds || 60) - 15);
      patchExercise("rest_seconds", nextRest);
      return `Rest for ${nextRest} seconds after this exercise. I reduced it by 15 seconds while keeping enough recovery for quality reps.`;
    }

    if (question.includes("focus") || question.includes("cue") || question.includes("form")) {
      const cue =
        currentExercise?.form_cue ||
        currentExercise?.tempo_instruction ||
        currentExercise?.grip_instruction ||
        currentExercise?.notes ||
        getExerciseKnowledge(exerciseName)?.feel ||
        "Use controlled form, stable joints, and stop one to two reps before technique breaks down.";
      return `Focus on this: ${cue}`;
    }

    if (question.includes("baseline") || (!previous && question.includes("new exercise"))) {
      return `You have not logged ${exerciseName} before. Choose a comfortable working weight and complete two or three quality working sets around effort 6 to 8. This is not a max test. SYNC will save the weight, reps, effort, form, and pain feedback to create your starting baseline.`;
    }

    return `I am tracking ${exerciseName}, your target, completed sets, effort, rest, and exercise history. Ask whether to increase weight, shorten rest, swap the exercise, explain the rep target, or give you a form cue.`;
  }

  function conversationalWorkoutAction(question) {
    const q=question.toLowerCase().trim();
    const e=currentExercise;
    if(!session || !e) return null;
    const blocked=session.set_active || session.pending_set_logging || session.rest_active || savingSet || countdownSeconds>0;
    const normalize=v=>String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const pending=pendingCoachAction.current;
    const setMatch=q.match(/^(?:log(?: set)?[,: ]+)?(?:set done[,: ]+)?(?:i (?:got|did|completed|finished) )?(?:1 set of |one set of )?(\d{1,3})(?: reps)?(?: (?:of )?([a-z][a-z -]*?))?(?: (each leg|per leg|each side|per side))? (?:at|with) (\d{1,4}(?:\.\d+)?)\s*(pounds|lbs?|kg|kilograms)(?:\s+(each hand|per hand|each dumbbell|per dumbbell|total|each leg|per leg|each))?(?:[, ]+(?:and )?(?:rpe|effort(?: was)?) (\d{1,2})(?: out of (?:10|ten))?)?[.!]?$/);
    if(setMatch) {
      if(session.status!=="active"||session.paused||savingSet||isTimedExercise||e.completed||e.skipped||countdownSeconds>0) return "Open an active resistance exercise first so I can attach the set correctly.";
      if(session.pending_set_logging&&session.pending_set_exercise_id!==e.id) return "Finish logging the pending exercise before recording this one.";
      if(!session.pending_set_logging&&!session.set_active&&session.rest_active) return "Finish your rest before reporting another set.";
      const reps=Number(setMatch[1]),named=normalize(setMatch[2]),side=setMatch[3]||"",weight=Number(setMatch[4]),unit=/kg|kilograms/.test(setMatch[5])?"kg":"lb",basis=setMatch[6]||"",effort=setMatch[7]?Number(setMatch[7]):null;
      const actualName=normalize(e.substitute_name||e.name);
      if(named&&named!==actualName) return "I'm tracking "+e.name+" right now. Select the exercise you performed in Workout Log before recording.";
      const plannedUnit=String(e.weight_unit||session.weight_unit||"").toLowerCase().replace(/^lbs$/,"lb");
      if(plannedUnit&&plannedUnit!==unit) return "Your exercise uses a different weight unit. Please check the set log before saving.";
      if(reps<1||reps>100||weight<0||weight>2000||(effort!==null&&(effort<1||effort>10))) return "Those numbers need checking. Please repeat the set or use the log.";
      if(side||/leg|^each$/.test(basis)) return "For each-leg or each-side sets, please use the set log to confirm the repetition and load convention. I won't guess your total volume.";
      const perHand=/hand|dumbbell/.test(basis);
      if(perHand) return "Please use the set log to confirm whether the stored weight is per hand or total. I won't guess your total volume.";
      pendingCoachAction.current={kind:"set",session:session.id,exercise:e.id,pendingStarted:session.pending_set_started_at,ordinal:(e.set_logs||[]).length,wasPending:Boolean(session.pending_set_logging),wasActive:Boolean(session.set_active),log:{actual_reps:String(reps),reps:String(reps),actual_weight:String(weight),weight:String(weight),weight_unit:unit,weight_basis:basis==="total"?"total":"",rpe:effort===null?"":String(effort),set_type:"working"}};
      return e.name+": "+reps+" reps at "+weight+" "+unit+". Say confirm to record, or tell me how it felt. If you had pain, tell me before confirming.";
    }
    if(pending?.kind==="set"){
      const difficulty = /^(?:too easy|pretty easy|easy|just right|good challenge|too hard|pretty hard|hard)[.!]?$/.test(q) ? (/easy/.test(q)?"Too Easy":/hard/.test(q)?"Too Hard":"Just Right") : "";
      if(difficulty){pending.log.effort_label=difficulty;pending.log.perceived_difficulty=difficulty;return "Got it: "+difficulty+". Say confirm to save the set.";}
      if(/^(?:no|cancel|not now)[.!]?$/.test(q)){pendingCoachAction.current=null;return "Not recorded. Tell me the corrected numbers when ready.";}
      if(/pain|hurt|injur|sharp/.test(q)){pendingCoachAction.current=null;return "Stop that movement and assess the pain. The pending entry has not been recorded; use the set log to record your actual symptoms.";}
      if(/^(?:yes|confirm|do it|yes please)[.!]?$/.test(q)){
        pendingCoachAction.current=null;
        if(session.status!=="active" || session.paused || e.completed || e.skipped || session.id!==pending.session || e.id!==pending.exercise || Boolean(session.pending_set_logging)!==pending.wasPending || Boolean(session.set_active)!==pending.wasActive || (session.pending_set_logging && (session.pending_set_exercise_id!==e.id || session.pending_set_started_at!==pending.pendingStarted)) || (!session.pending_set_logging&&!session.set_active&&session.rest_active) || (e.set_logs||[]).length!==pending.ordinal || savingSet || countdownSeconds>0) return "That set has changed. Please check the current log before recording.";
        saveTimedSet(pending.log);
        return {recordedSet:true};
      }
      return "Your set is awaiting confirmation. Say confirm, cancel, or repeat the corrected reps and weight with units.";
    }
    if(/(?:\b\d{1,3}\s+reps\b|^(?:log(?: set)?[,: ]+)?(?:i (?:got|did) )?\d{1,3} (?:at|with) )/.test(q)) return "Tell me the number of reps, weight and pounds or kilograms, for example 12 reps at 50 pounds, effort 7.";

    if (/^(?:yes|confirm|do it|use it|sounds good|yes please)[.!]?$/.test(q) && pending) {
      pendingCoachAction.current=null;
      if(pending.session!==session.id || pending.exercise!==e.id || blocked || (e.set_logs||[]).length) return "The workout state has changed. Let's review the alternative again before switching.";
      selectAdaptiveExercise(pending.candidate,"replace");
      return "Switched to "+pending.candidate.name+". Aim for "+pending.candidate.sets+" sets of "+pending.candidate.reps+". Start with a comfortable load; don't copy the previous machine's weight.";
    }
    if (/^(?:no|cancel|not now)[.!]?$/.test(q) && pending) {pendingCoachAction.current=null;return "Keeping the current exercise.";}
    if (/unavailable|occupied|(?:machine|bench|rack|cable).*(?:busy|taken)|alternative|instead of|swap/.test(q)) {
      pendingCoachAction.current=null;
      if (/pain|hurt|injur|sharp/.test(q)) return "Stop that movement and assess the symptoms before choosing another exercise.";
      if(blocked) return "Finish logging your current set and complete your rest before changing exercises.";
      if((e.set_logs||[]).length) return "You've already logged sets here. Keep those records and choose an unfinished exercise from Workout Log, or add an alternative without replacing your completed work.";
      const name=normalize(e.substitute_name||e.name);
      const source=HEALTH_EXERCISE_CATALOG.find(c=>normalize(c.name)===name || c.id===e.catalog_id);
      if(!source) return "I can't verify a matching alternative for this movement yet. Open Swap Exercise to choose one from the library.";
      const alternatives=HEALTH_EXERCISE_CATALOG.filter(c=>c.id!==source.id && (source.alternatives||[]).includes(c.id) && c.movement_pattern===source.movement_pattern && (c.primary_muscles||[]).some(m=>(source.primary_muscles||[]).includes(m)));
      const named=alternatives.find(c=>q.includes(normalize(c.name)));
      const candidate=named||alternatives[0];
      if(!candidate) return "I don't have a verified like-for-like substitute for this exercise. We can defer it using Workout Log.";
      pendingCoachAction.current={session:session.id,exercise:e.id,candidate};
      return "For "+e.name+", try "+candidate.name+" ("+candidate.equipment+"), "+candidate.sets+" sets of "+candidate.reps+". If the equipment is available and the movement is comfortable and appropriate for you, say confirm to switch. Otherwise tell me what is available.";
    }
    return null;
  }

  async function submitAskSync(rawQuestion, useAI = true) {
    if(guidedEnabled){setVoiceError("Local guided mode is active. Use its exact commands or turn it off before using Sophie chat.");return;}
    const question = String(rawQuestion || "").trim();
    if (!question) return;
    if (conversationView && /^(done|next|ready|start|start set|warmup done|warm-up done|warm up done|finish workout)[.!]?$/i.test(question)) {
      const command = question.toLowerCase().replace(/[.!]$/,"");
      if (command === "finish workout") {
        if (!session?.set_active && !session?.pending_set_logging && !savingSet && countdownSeconds === 0) setReviewMode(true);
        else setFinishMessage("Finish the current set or countdown before reviewing your workout.");
      } else if (!warmupReady) {
        if (["done","warmup done","warm-up done","warm up done"].includes(command)) completePreparation();
      } else if (session?.pending_set_logging) {
        setFinishMessage("Finish logging your actual reps and weight in chat, or choose Manual log, before moving on.");
      } else if (session?.set_active && command === "done") {
        requestCompleteSet();
      } else if (!session?.rest_active && !session?.set_active && !currentExercise?.completed && !currentExercise?.skipped && !session?.paused && ["next","ready","start","start set"].includes(command)) {
        startSet();
      }
      setAskSyncDraft("");
      return;
    }
    const actionReply=conversationalWorkoutAction(question);
    if(actionReply?.recordedSet){
      const stamp = Date.now();
      setAskSyncMessages(previous => [...previous, {id:`ask-user-${stamp}`,role:"user",text:question}]);
      setAskSyncDraft("");setVoiceError("");return;
    }
    let reply = actionReply || (conversationView && !isCoachQuestion(question.toLowerCase()) ? (!warmupReady ? "Finish the warm-up shown above, then say warm-up done." : session?.pending_set_logging ? "Tell me your actual reps and weight with units, then confirm." : session?.rest_active ? "Take your rest. Next: " + (currentExercise?.substitute_name || currentExercise?.name || "your next exercise") + "." : session?.set_active ? "Keep going with " + (currentExercise?.substitute_name || currentExercise?.name || "your current exercise") + ". Say done when you finish." : "We are on " + (currentExercise?.substitute_name || currentExercise?.name || session?.workout_name || "your current workout") + ". Say start set when ready, or tell me if equipment is unavailable.") : coachReplyForQuestion(question));
    if (!conversationView && !actionReply && useAI && adaptiveCoachAllowed && !isCoachQuestion(question.toLowerCase())) {
      try {
        const result = await createHealthCoachTurn({ userText: question, profile: snapshot?.profile || snapshot?.health_profile || {}, snapshot: { workout_name: session?.workout_name, current_exercise: currentExercise ? {name: currentExercise.name, current_target_weight: currentExercise.current_target_weight, current_target_reps: currentExercise.current_target_reps, set_logs: currentExercise.set_logs} : null, previous_training_recap: buildSpokenTrainingMemory(currentExercise, history), rest_active: session?.rest_active, set_active: session?.set_active, readiness: snapshot?.readiness }, history: [] });
        if (String(result?.reply || "").trim()) reply = String(result.reply).trim();
      } catch { /* retain deterministic coaching fallback */ }
    }
    const stamp = Date.now();

    setAskSyncMessages((previous) => [
      ...previous,
      { id: `ask-user-${stamp}`, role: "user", text: question },
      { id: `ask-sync-${stamp}`, role: "assistant", text: reply },
    ]);
    setAskSyncDraft("");
    setVoiceError("");

    if (coachAudioMode !== "off") {
      stopWorkoutCoachAudio();
      playWorkoutCoachMessage({
        text: reply,
        audioMode: "essential",
        voicePreference: coachVoicePreference,
        rate: 1.02,
        pitch: 1,
        volume: 1,
      });
    }
  }

  function isCoachQuestion(command) {
    return [
      "last time",
      "previous workout",
      "previous session",
      "previous set",
      "what did i lift",
      "last weight",
      "last reps",
      "should i increase",
      "should i add weight",
      "should i go heavier",
      "my shoulder",
      "swap this exercise",
      "change this exercise",
      "why did you choose",
      "why ten reps",
      "why 10 reps",
      "i only have",
      "short on time",
      "i feel stronger",
      "make the rest shorter",
      "shorter rest",
      "what should i focus",
      "form cue",
      "build a baseline",
      "new exercise",
    ].some((phrase) => command.includes(phrase));
  }

  function patchCoachSettings(patch = {}) {
    if (typeof setSnapshot !== "function") return;

    setSnapshot((previous) => {
      const audioMode =
        patch.audioMode ??
        previous?.coach_audio_mode ??
        (previous?.audible_trainer_enabled
          ? "essential"
          : "off");

      const voicePreference =
        patch.voicePreference ??
        previous?.coach_voice_preference ??
        "female";

      return {
        ...previous,
        coach_audio_mode: audioMode,
        coach_voice_preference:
          voicePreference,
        audible_trainer_enabled:
          audioMode !== "off",
        updated_at: new Date().toISOString(),
      };
    });
  }

  function replayExerciseCue() {
    if (!currentExercise) return;

    const exerciseName =
      currentExercise.substituted &&
      currentExercise.substitute_name
        ? currentExercise.substitute_name
        : currentExercise.name;

    playWorkoutCoachMessage({
      text: [!isTimedExercise ? buildSpokenTrainingMemory(currentExercise, history) : "", buildExerciseIntroSpeech(getExerciseKnowledge(exerciseName))].filter(Boolean).join(" "),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.02,
      pitch: 1,
      volume: 1,
    });
  }

  function replayNudge() {
    if (!trainerNudge) return;

    playWorkoutCoachMessage({
      text: [
        trainerNudge.title,
        trainerNudge.message,
      ]
        .filter(Boolean)
        .join(". "),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.02,
      pitch: 1,
      volume: 1,
    });
  }

  function finishVoiceListening() {
    cancelWorkoutRecognition(voiceRecognitionRef,voiceListenTimeoutRef,window.clearTimeout.bind(window));
    setVoiceListening(false);
    setRepListening(false);
  }

  function executeWorkoutVoiceCommand(rawCommand) {
    if(guidedEnabled)return;
    const command = String(rawCommand || "")
      .toLowerCase()
      .trim();

    setVoiceTranscript(command);
    if (conversationView && /^(done|next|ready|start|start set|warmup done|warm-up done|warm up done|finish workout)[.!]?$/.test(command)) { submitAskSync(command); return; }

    if (!command) {
      setVoiceError("No command was heard. Try again.");
      return;
    }

    if (/(?:\b\d{1,3}\s+reps\b|^(?:log(?: set)?[,: ]+)?(?:i (?:got|did) )?\d{1,3} (?:at|with) )/.test(command) || (/^(?:yes|confirm|cancel|no)[.!]?$/.test(command) && pendingCoachAction.current?.kind==="set")) {
      submitAskSync(command);
      return;
    }

    if (/unavailable|occupied|alternative|instead of|swap|^(yes|confirm|do it|use it|sounds good|cancel|no|too easy|pretty easy|easy|just right|good challenge|too hard|pretty hard|hard|pain)[.!]?$/.test(command)) { submitAskSync(command); return; }
    if (isCoachQuestion(command)) {
      submitAskSync(command);
      return;
    }

    if (
      command.includes("start") &&
      (command.includes("set") ||
        command.includes("exercise"))
    ) {
      startSet();
      setVoiceError("");
      return;
    }

    if (
      (command.includes("finish") ||
        command.includes("done") ||
        command.includes("complete")) &&
      command.includes("set")
    ) {
      requestCompleteSet();
      setVoiceError("");
      return;
    }

    if (
      command.includes("pause") ||
      command.includes("hold workout")
    ) {
      if (session && !session.paused) {
        countdownTimerRef.current.forEach(timer => window.clearTimeout(timer));
        countdownTimerRef.current = [];
        setCountdownSeconds(0);
        setSession(toggleSessionPause(session));
      }
      setVoiceError("");
      return;
    }

    if (
      command.includes("resume") ||
      command.includes("continue workout")
    ) {
      if (session && session.paused) {
        setSession(toggleSessionPause(session));
      }
      setVoiceError("");
      return;
    }

    if (
      command.includes("stop rest") ||
      command.includes("end rest") ||
      command.includes("skip rest")
    ) {
      if (session?.rest_active) {
        setSession(stopRestTimer(session));
      }
      setVoiceError("");
      return;
    }

    if (
      command.includes("repeat") ||
      command.includes("cue") ||
      command.includes("say again")
    ) {
      replayExerciseCue();
      setVoiceError("");
      return;
    }

    if (
      command.includes("info") ||
      command.includes("form") ||
      command.includes("explain")
    ) {
      setDetailsOpen(true);
      replayExerciseCue();
      setVoiceError("");
      return;
    }

    if (
      command.includes("modify") ||
      command.includes("swap") ||
      command.includes("change exercise")
    ) {
      if (!session?.set_active && !session?.rest_active) {
        setModifyMenuOpen(true);
      }
      setVoiceError("");
      return;
    }

    if (
      command.includes("skip warmup") ||
      command.includes("skip warm up")
    ) {
      skipPreparation();
      setVoiceError("");
      return;
    }

    if (
      command.includes("warmup complete") ||
      command.includes("warm up complete")
    ) {
      completePreparation();
      setVoiceError("");
      return;
    }

    if (
      command.includes("finish workout") ||
      command.includes("end workout") ||
      command.includes("complete workout")
    ) {
      if (!session?.set_active) {
        setReviewMode(true);
      }
      setVoiceError("");
      return;
    }

    submitAskSync(command);
  }

  function startVoiceListening() {
    if(guidedEnabled){setVoiceError("Use the local guided microphone, or turn guided mode off for Sophie chat.");return;}
    if (typeof window === "undefined" || !open || getToken() !== authToken) return;

    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceError(
        "Voice capture is unavailable in this browser. Type to your trainer or choose Manual log."
      );
      return;
    }

    finishVoiceListening();
    stopWorkoutCoachAudio();
    setVoiceError("");
    setVoiceTranscript("");

    let recognition;
    try { recognition = new SpeechRecognition(); } catch { setVoiceError("Microphone capture could not be initialized. Use Manual log or try again."); return; }
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      if (!isCurrentWorkoutRecognition(voiceRecognitionRef,recognition) || getToken() !== authToken) return;
      const transcript = event?.results?.[0]?.[0]?.transcript || "";
      finishVoiceListening();
      latestVoiceCommandRef.current?.(transcript);
    };

    recognition.onerror = (event) => {
      if (!isCurrentWorkoutRecognition(voiceRecognitionRef,recognition)) return;
      finishVoiceListening();
      setVoiceError(
        event?.error === "not-allowed"
          ? "Microphone permission was blocked. Allow mic access and try again."
          : "Voice command was interrupted. Tap Listen and try again."
      );
    };

    recognition.onend = () => {
      if (!isCurrentWorkoutRecognition(voiceRecognitionRef,recognition)) return;
      finishVoiceListening();
    };

    voiceRecognitionRef.current = recognition;
    setVoiceListening(true);

    try {
      recognition.start();

      voiceListenTimeoutRef.current =
        window.setTimeout(() => {
          if (!isCurrentWorkoutRecognition(voiceRecognitionRef,recognition)) return;
          finishVoiceListening();
          setVoiceError("No complete phrase was heard. Tap the mic again or type your set.");
        }, 8000);
    } catch {
      finishVoiceListening();
      setVoiceError(
        "Voice command could not start. Try tapping Listen again."
      );
    }
  }

  function changeRepDraft(delta, markCompleted=false) {
    const key=repDraftKey(session);
    if (!key || isTimedExercise) return;
    const timestamp=Date.now();
    setSession(previous=>setReportedReps(previous,Math.max(0,Math.min(100,(readReportedReps(previous)??0)+delta)),key,{confirmedEvent:markCompleted && paidRepTimingEnabled(paceAllowedRef.current,previous),source:"tap_report",observedAt:timestamp}));
  }
  function startLocalRepListening() {
    if(guidedEnabled)return;
    if (!open || !followMyLead || !session?.set_active || session.paused || isTimedExercise || getToken()!==authToken) return;
    const key=repDraftKey(session);
    if (!key) return;
    const Speech=window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {setVoiceError("On-device rep speech is unavailable. Use +/− or report your total in the set log.");return;}
    let recognition;
    try {
      recognition=new Speech();
      if (!("processLocally" in recognition)) throw new Error("local recognition unavailable");
      recognition.processLocally=true;
      if (recognition.processLocally!==true) throw new Error("local recognition unavailable");
    } catch {setVoiceError("This browser does not support on-device speech counting. Use +/− or enter the actual total.");return;}
    finishVoiceListening();stopWorkoutCoachAudio();setVoiceError("");
    recognition.lang="en-US";recognition.continuous=true;recognition.interimResults=false;recognition.maxAlternatives=1;
    recognition.onresult=event=>{
      if (!isCurrentWorkoutRecognition(voiceRecognitionRef,recognition) || getToken()!==authToken) return;
      const current=latestSessionRef.current;
      if (!current?.set_active || current.paused || repDraftKey(current)!==key) {finishVoiceListening();return;}
      for(let i=event.resultIndex??0;i<(event.results?.length||0);i++){
        if (!event.results[i]?.isFinal) continue;
        const timed=paidRepTimingEnabled(paceAllowedRef.current,current);
        const parsed=parseReportedRepEvent(event.results[i]?.[0]?.transcript,timed);
        if(parsed){const observedAt=Date.now();setSession(previous=>setReportedReps(previous,parsed.count,key,{confirmedEvent:timed&&parsed.kind==="rep"&&paidRepTimingEnabled(paceAllowedRef.current,previous),source:"local_speech_report",observedAt}));}
      }
    };
    recognition.onerror=()=>{if(isCurrentWorkoutRecognition(voiceRecognitionRef,recognition)){finishVoiceListening();setVoiceError("Local speech stopped. Check your count or use the set log.");}};
    recognition.onend=()=>{if(isCurrentWorkoutRecognition(voiceRecognitionRef,recognition))finishVoiceListening();};
    voiceRecognitionRef.current=recognition;setRepListening(true);setVoiceListening(true);
    try {recognition.start();voiceListenTimeoutRef.current=window.setTimeout(()=>{if(isCurrentWorkoutRecognition(voiceRecognitionRef,recognition)){finishVoiceListening();setVoiceError("60-second listening window ended. Check your count.");}},60000);}
    catch {finishVoiceListening();setVoiceError("Local speech could not start. Use the set log.");}
  }

  const tempoGuide=session?.tempo_guides?.[currentExercise?.id]||{enabled:false,inhale:3,exhale:1,hold:0,order:"lower_first"};
  function updateTempo(patch) {
    if(!paceAllowedRef.current||!currentExercise?.id)return;
    const exerciseId=currentExercise.id;
    setSession(previous=>{if(!previous||previous.exercises?.[Number(previous.current_exercise_index||0)]?.id!==exerciseId)return previous;return {...previous,tempo_guides:{...(previous.tempo_guides||{}),[exerciseId]:{enabled:false,inhale:3,exhale:1,hold:0,order:"lower_first",...(previous.tempo_guides?.[exerciseId]||{}),...patch}}};});
  }
  function guidedToggle(enabled){if(enabled){finishVoiceListening();stopWorkoutCoachAudio();stopDeviceCue();setGuidedEnabled(true);}else setGuidedEnabled(false);}
  function guidedCancelStart(){countdownTimerRef.current.forEach(timer=>window.clearTimeout(timer));countdownTimerRef.current=[];setCountdownSeconds(0);}
  function guidedRecordRep(reps){const current=latestSessionRef.current,key=repDraftKey(current);if(!guidedEnabled||!paceAllowedRef.current||!current?.set_active||!key||getToken()!==authToken)return;const observedAt=Date.now();setSession(previous=>setReportedReps(previous,reps,key,{confirmedEvent:true,source:"local_speech_report",observedAt}));}
  function guidedSaveSet(proof,key){const current=latestSessionRef.current;if(!currentExercise||!guidedEnabled||!paceAllowedRef.current||getToken()!==authToken||!current?.pending_set_logging||repDraftKey(current)!==key||repDraftKey(session)!==key||savingSet||guidedSaveLockRef.current===key)return false;guidedSaveLockRef.current=key;try{saveTimedSet(proof,{guidedLocal:true});return true;}catch(error){guidedSaveLockRef.current="";return false;}}
  function guidedPrepareAnotherSet(){const current=latestSessionRef.current;if(!current||current.paused||current.set_active||current.pending_set_logging||current.rest_active)return false;const row=current.exercises?.[Number(current.current_exercise_index||0)];if(!row||row.skipped)return false;if(!row.completed)return true;const next=addUserRequestedSet(current);if(next===current)return false;setSession(next);return true;}
  function guidedChooseExercise(name){
    const current=latestSessionRef.current;
    if(!current||!guidedEnabled||!paceAllowedRef.current||getToken()!==authToken||current.id!==session?.id||current.paused||current.set_active||current.pending_set_logging||current.rest_active||savingSet||countdownSeconds>0)return false;
    const normalize=v=>String(v||"").trim().toLowerCase().replace(/\s+/g," ");
    const requested=normalize(name);
    const existing=(current.exercises||[]).map((row,index)=>({row,index})).filter(({row})=>!row.completed&&!row.skipped&&normalize(row.substitute_name||row.name)===requested);
    if(existing.length===1){moveExercise(existing[0].index);return true;}
    if(existing.length>1)return false;
    const matches=HEALTH_EXERCISE_CATALOG.filter(row=>normalize(row.name)===requested);
    if(matches.length!==1)return false;
    // This is the same existing add/variation path; never replace logged sets.
    selectAdaptiveExercise(matches[0],"variation");return true;
  }
  function guidedFinishRest(prepareSide){setSession(previous=>{if(!previous?.rest_active||previous.pending_set_logging)return previous;const next=stopRestTimer(previous);return prepareSide?addUserRequestedSet(next):next;});}
  function stopDeviceCue(){
    if(tempoUtteranceRef.current){
      try{window.speechSynthesis?.cancel();}catch{}
      tempoUtteranceRef.current=null;
    }
  }
  function toggleDeviceCue(){
    if(deviceCueEnabled){stopDeviceCue();tempoVoiceRef.current=null;setDeviceCueEnabled(false);return;}
    if(!paceAllowedRef.current)return;
    const voice=window.speechSynthesis?.getVoices?.().find(v=>v.localService===true && /^en/i.test(v.lang||""));
    if(!voice){setVoiceError("No confirmed on-device English voice is available. Visual tempo cues still work.");return;}
    tempoVoiceRef.current=voice;lastTempoCueRef.current="";setDeviceCueEnabled(true);
  }
  const tempo = !guidedEnabled && paceAllowed && followMyLead && !isTimedExercise && tempoGuide.enabled===true && session?.set_active && !session?.paused ? suggestedTempoPhase(session.current_set_seconds||0,tempoGuide.inhale??3,tempoGuide.exhale??1,tempoGuide.hold??0,tempoGuide.order||"lower_first"):null;
  const effortVerb=/curl/i.test(currentExercise?.name||"")?"curl":/press/i.test(currentExercise?.name||"")?"press":/row|pulldown|pull/i.test(currentExercise?.name||"")?"pull":"lift";
  const tempoText=tempo?.phase==="inhale_lower"?"Inhale, controlled return":tempo?.phase==="hold_squeeze"?"Squeeze gently, keep breathing":"Exhale, "+effortVerb;
  useEffect(()=>{
    if(!open||!paceAllowed||!deviceCueEnabled||!tempo||repListening||voiceListening||document.visibilityState==="hidden"||!tempoVoiceRef.current?.localService){stopDeviceCue();return;}
    const key=String(session?.id)+":"+String(session?.active_set_started_at)+":"+String(currentExercise?.id)+":"+tempo.cycle+":"+tempo.phase;
    if(lastTempoCueRef.current===key)return;
    lastTempoCueRef.current=key;stopDeviceCue();
    try{
      const utterance=new SpeechSynthesisUtterance(tempoText);
      utterance.voice=tempoVoiceRef.current;utterance.lang=tempoVoiceRef.current.lang;
      utterance.onend=()=>{if(tempoUtteranceRef.current===utterance)tempoUtteranceRef.current=null;};
      tempoUtteranceRef.current=utterance;window.speechSynthesis.speak(utterance);
    }catch{tempoUtteranceRef.current=null;}
  },[open,paceAllowed,deviceCueEnabled,tempo?.cycle,tempo?.phase,repListening,voiceListening,session?.id,session?.active_set_started_at,currentExercise?.id,tempoText]);
  useEffect(()=>{
    const hide=()=>{if(document.visibilityState==="hidden")stopDeviceCue();};
    document.addEventListener("visibilitychange",hide);
    return()=>{document.removeEventListener("visibilitychange",hide);stopDeviceCue();};
  },[]);
  useEffect(()=>{if(!open||!paceAllowed){stopDeviceCue();tempoVoiceRef.current=null;setDeviceCueEnabled(false);}},[open,paceAllowed]);

  function useCoachRecommendation(
    recommendation
  ) {
    if (
      !session ||
      !currentExercise ||
      !recommendation
    ) {
      return;
    }

    setSession(
      applyCoachRecommendationDecision(
        session,
        currentExercise.id,
        recommendation,
        "accepted"
      )
    );
  }

  function keepCurrentTarget(
    recommendation
  ) {
    if (
      !session ||
      !currentExercise ||
      !recommendation
    ) {
      return;
    }

    setSession(
      applyCoachRecommendationDecision(
        session,
        currentExercise.id,
        recommendation,
        "keep_current"
      )
    );
  }

  function adjustTargetManually(
    recommendation
  ) {
    if (
      session &&
      currentExercise &&
      recommendation
    ) {
      setSession(
        applyCoachRecommendationDecision(
          session,
          currentExercise.id,
          recommendation,
          "manual",
          {
            weight:
              currentExercise.current_target_weight,
            reps:
              currentExercise.current_target_reps,
          }
        )
      );
    }

    window.setTimeout(() => {
      targetControlsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 50);
  }

  function patchCurrentTarget({
    weight,
    reps,
    source = "user",
  }) {
    if (
      !session ||
      !currentExercise ||
      !canEdit
    ) {
      return;
    }

    setSession(
      updateExerciseTarget(
        session,
        currentExercise.id,
        {
          weight,
          reps,
          source,
          applyToFutureSets: true,
        }
      )
    );
  }

  function applyProgressionRecommendation(
    recommendation
  ) {
    if (
      !recommendation ||
      !currentExercise ||
      !session
    ) {
      return;
    }

    patchCurrentTarget({
      weight:
        recommendation.weight ??
        currentExercise.current_target_weight ??
        "",
      reps:
        recommendation.reps ??
        currentExercise.current_target_reps ??
        "",
      source: `progression_${recommendation.action || "coach"}`,
    });
  }

  function togglePreparationItem(itemId) {
    if (!session || !itemId) return;

    setSession((previous) =>
      previous
        ? toggleWarmupItem(previous, itemId)
        : previous
    );
  }

  function skipPreparation() {
    if (!session) return;

    setSession((previous) => {
      if (!previous) return previous;
      const skipped = skipWarmup(previous);
      const next = {
        ...skipped,
        current_exercise_index: Number.isFinite(Number(skipped.current_exercise_index))
          ? Number(skipped.current_exercise_index)
          : 0,
        warmup_plan: {
          ...(skipped.warmup_plan || previous.warmup_plan || {}),
          skipped: true,
          completed: true,
          completed_at: new Date().toISOString(),
        },
      };
      persistWorkoutSession(next, plannerItem, preferenceOwner);
      return next;
    });
    setFinishMessage("Warmup skipped. Your first exercise is ready.");
  }

  function completePreparation() {
    setSession((previous) => {
      if (!previous?.warmup_plan) return previous;

      return {
        ...previous,
        warmup_plan: {
          ...previous.warmup_plan,
          completed: true,
          skipped: false,
          completed_at: new Date().toISOString(),
          items: (previous.warmup_plan.items || []).map(
            (item) => ({
              ...item,
              completed: true,
            })
          ),
        },
      };
    });

    playWorkoutCoachMessage({
      text: buildWarmupCompletePhrase(),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.02,
      pitch: 1,
      volume: 1,
      ...getWorkoutCoachDelivery(
        "set_countdown"
      ),
    });
  }

  function startSet() {
    if (
      primaryActionLockRef.current ||
      !session ||
      !currentExercise ||
      isCompleted ||
      !warmupReady ||
      currentExercise.completed || currentExercise.skipped ||
      session.set_active || savingSet ||
      session.paused ||
      session.rest_active ||
      session.pending_set_logging ||
      countdownSeconds > 0
    ) {
      return;
    }

    const useCountdown = autoStartSets && !followMyLead;
    const beginSet = () => {
      const activeSession = latestSessionRef.current;
      setCountdownSeconds(0);
      const activeExercise = activeSession?.exercises?.[Number(activeSession.current_exercise_index || 0)];
      if (!activeSession || !currentExercise || activeSession.id !== session.id || activeExercise?.id !== currentExercise.id || activeExercise.completed || activeExercise.skipped || activeSession.status !== "active" || activeSession.paused || activeSession.set_active || activeSession.rest_active || activeSession.pending_set_logging) return;

      setSession(startActiveSet(activeSession, currentExercise.id));
      setSetCheckInOpen(false);

      if (coachAudioMode !== "off") {
        stopWorkoutCoachAudio();
        playWorkoutCoachMessage({
          id: `${session?.id || "workout"}:set-start:${currentExercise.id}:${(currentExercise.set_logs || []).length + 1}`,
          text: `Set ${(currentExercise.set_logs || []).length + 1}. Go.`,
          priority: "high",
          replace: true,
          audioMode: "essential",
          voicePreference: coachVoicePreference,
          rate: 1.04,
          pitch: 1,
          volume: 1,
        });
      }
    };

    primaryActionLockRef.current = true;
    window.setTimeout(() => {
      primaryActionLockRef.current = false;
    }, useCountdown ? 3800 : 700);

    countdownTimerRef.current.forEach((timer) => window.clearTimeout(timer));
    countdownTimerRef.current = [];

    if (!useCountdown) {
      beginSet();
      return;
    }

    setCountdownSeconds(3);
    playWorkoutCountdownBeep(3);

    [2, 1].forEach((step, index) => {
      const timer = window.setTimeout(() => {
        setCountdownSeconds(step);
        playWorkoutCountdownBeep(step);
      }, (index + 1) * 1000);
      countdownTimerRef.current.push(timer);
    });

    const startTimer = window.setTimeout(beginSet, 3000);
    countdownTimerRef.current.push(startTimer);
  }

  function requestCompleteSet(options={}) {
    const localStop=options?.forceLocalStop===true&&guidedEnabled&&paceAllowed&&followMyLead;
    if (
      (primaryActionLockRef.current&&!localStop) ||
      !session?.set_active ||
      !currentExercise ||
      savingSet
    ) {
      return;
    }

    if (repListening) finishVoiceListening();
    primaryActionLockRef.current = true;
    window.setTimeout(() => {
      primaryActionLockRef.current = false;
    }, 650);

    const completedDuration = Math.max(
      1,
      Number(session.current_set_seconds || 0)
    );

    if (isTimedExercise) {
      saveTimedSet({
        actual_reps: `${completedDuration} sec`,
        reps: `${completedDuration} sec`,
        actual_weight:
          currentExercise.current_target_weight ||
          currentExercise.planned_weight ||
          "",
        weight:
          currentExercise.current_target_weight ||
          currentExercise.planned_weight ||
          "",
        target_reps:
          currentExercise.current_target_reps ||
          currentExercise.planned_reps ||
          "",
        target_weight:
          currentExercise.current_target_weight ||
          currentExercise.planned_weight ||
          "",
        rpe: "7",
        ease_score: "7",
        form_quality: "Good",
        pain_score: "0",
        set_type: "working",
        reached_failure: false,
        timed_set: true,
        timed_seconds: completedDuration,
        set_duration_seconds: completedDuration,
      });

      return;
    }

    setPendingSetDurationSeconds(completedDuration);
    setSession((previous) => {
      if (!previous) return previous;

      return {
        ...startRestTimer(
          previous,
          currentExercise.rest_seconds || 60
        ),
        pending_set_logging: true,
        pending_set_exercise_id: currentExercise.id,
        pending_set_duration_seconds: completedDuration,
        pending_set_started_at: new Date().toISOString(),
      };
    });
    setSetCheckInOpen(!conversationView&&!localStop);
    if (conversationView&&!localStop) setFinishMessage("Tell me your actual reps and weight, including pounds or kilograms. Then confirm, or use Manual log.");

    if(!localStop)playWorkoutCoachMessage({
      text: conversationView ? `${buildRestStartPhrase({restSeconds: currentExercise.rest_seconds || 60})} Tell me your actual reps and weight, including units.` : buildRestStartPhrase({
        restSeconds:
          currentExercise.rest_seconds || 60,
      }),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.02,
      pitch: 1,
      volume: 1,
      ...getWorkoutCoachDelivery(
        "rest_started"
      ),
    });
  }

  function saveTimedSet(setLog, options={}) {
    const guidedLocal=options?.guidedLocal===true&&guidedEnabled&&paceAllowedRef.current&&followMyLead;
    if (!session || !currentExercise || savingSet || (options?.guidedLocal===true&&!guidedLocal)) {
      return;
    }

    setSavingSet(true);

    const repTiming=reportedRepTiming(session,Number(setLog.actual_reps??setLog.reps));
    const enrichedSetLog = {
      ...setLog,
      ...(repTiming?.events?.length?{reported_rep_events:repTiming.events,reported_rep_timing:repTiming.summary}:{}),
      set_duration_seconds:
        setLog.set_duration_seconds ||
        pendingSetDurationSeconds ||
        session.current_set_seconds ||
        1,
      target_weight:
        setLog.target_weight ??
        currentExercise.current_target_weight ??
        currentExercise.planned_weight ??
        "",
      target_reps:
        setLog.target_reps ??
        currentExercise.current_target_reps ??
        currentExercise.planned_reps ??
        "",
      planned_weight:
        setLog.planned_weight ??
        currentExercise.planned_weight ??
        "",
      planned_reps:
        setLog.planned_reps ??
        currentExercise.planned_reps ??
        "",
    };

    const restWasAlreadyRunning =
      session.rest_active;
    const elapsedRestSeconds = Number(
      session.current_rest_seconds || 0
    );
    const remainingRestSeconds = Number(
      session.rest_remaining_seconds || 0
    );
    const originalRestStartedAt =
      session.rest_started_at || "";

    let nextSession = completeActiveSet(
      session,
      currentExercise.id,
      enrichedSetLog
    );

    if (restWasAlreadyRunning) {
      nextSession = {
        ...nextSession,
        rest_active: remainingRestSeconds > 0,
        current_rest_seconds:
          elapsedRestSeconds,
        rest_remaining_seconds:
          remainingRestSeconds,
        rest_started_at:
          originalRestStartedAt ||
          nextSession.rest_started_at,
      };
    }

    const completedExercise =
      (nextSession.exercises || []).find(
        (exercise) => exercise.id === currentExercise.id
      );
    const exerciseFinished = Boolean(completedExercise?.completed);
    const currentIndex = Number(
      nextSession.current_exercise_index || 0
    );
    const hasNextExercise =
      exerciseFinished &&
      currentIndex < (nextSession.exercises || []).length - 1;

    nextSession = {
      ...nextSession,
      pending_set_logging: false,
      pending_set_exercise_id: "",
      pending_set_duration_seconds: 0,
      pending_set_started_at: "",
      reported_reps_draft: null,
      current_exercise_index: hasNextExercise && !followMyLead
        ? currentIndex + 1
        : currentIndex,
      last_completed_exercise_name: exerciseFinished
        ? currentExercise.name
        : nextSession.last_completed_exercise_name || "",
    };

    const adaptiveSuggestion = completedExercise && !exerciseFinished
      ? buildNextSetSuggestion(completedExercise, nextSession)
      : null;
    const automaticTarget = adaptiveTargetDecision({
      allowed: adaptiveCoachAllowed&&!guidedLocal,
      enabled: adaptiveEnabled,
      timed: isTimedExercise,
      exercise: completedExercise,
      session: nextSession,
      recommendation: adaptiveSuggestion?.recommendation,
    });
    if (automaticTarget) {
      nextSession = applyCoachRecommendationDecision(
        nextSession, completedExercise.id, automaticTarget, "accepted"
      );
    }
    const automaticRest = adaptiveRestDecision({allowed:adaptiveCoachAllowed&&!guidedLocal,enabled:adaptiveEnabled,timed:isTimedExercise,exercise:completedExercise,session:nextSession,savedSet:enrichedSetLog});
    if (automaticRest) {
      nextSession = {...nextSession,rest_target_seconds:automaticRest.rest_target_seconds,rest_remaining_seconds:automaticRest.rest_remaining_seconds};
    }
    const adaptationNotice = [automaticTarget ? "Coach updated your next set target. You can change it at any time." : "", automaticRest ? `Added ${automaticRest.extra} seconds of rest after that hard set.` : ""].filter(Boolean).join(" ");
    if (adaptationNotice) setFinishMessage(adaptationNotice);

    persistWorkoutSession(nextSession, plannerItem, preferenceOwner);

    persistSessionExerciseMemory(nextSession, history, preferenceOwner);
    if (restoreStatus === "ready") flushCloudActiveWorkoutSave(nextSession, plannerItem, authToken).catch(() => setRestoreStatus("offline"));

    const liveTrainingSummary =
      buildLiveTrainingSummary(
        nextSession
      );

    setSnapshot?.((previous) => ({
      ...previous,
      live_training_session:
        liveTrainingSummary,
      live_working_sets:
        liveTrainingSummary.completed_sets,
      live_focus_balance:
        liveTrainingSummary.focus_balance,
      last_set_saved_at:
        new Date().toISOString(),
      updated_at:
        new Date().toISOString(),
    }));

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent(
          "syncworks:health-set-saved",
          {
            detail: {
              session_id:
                nextSession.id || "",
              exercise_id:
                currentExercise.id || "",
              completed_sets:
                liveTrainingSummary.completed_sets,
              focus_balance:
                liveTrainingSummary.focus_balance,
            },
          }
        )
      );
    }

    setSession(nextSession);
    setSetCheckInOpen(false);
    setPendingSetDurationSeconds(0);
    setSavingSet(false);

    if (exerciseFinished) {
      const nextExercise = hasNextExercise
        ? nextSession.exercises[currentIndex + 1]
        : null;

      setFinishMessage(
        nextExercise
          ? followMyLead ? `${currentExercise.name} complete. Choose your next exercise or add another set.` : `${currentExercise.name} complete. Next: ${nextExercise.name}.`
          : `${currentExercise.name} complete. All planned exercises are resolved.`
      );
    }

    const restSeconds =
      nextSession.rest_remaining_seconds ||
      nextSession.rest_target_seconds ||
      currentExercise.rest_seconds ||
      0;

    const nextSetSuggestion =
      completedExercise
        ? buildNextSetSuggestion(
            completedExercise,
            nextSession
          )
        : {};

    if(!guidedLocal)playWorkoutCoachMessage({
      text:
        [adaptationNotice, buildImmediateSetCoachMessage({
          history,
          session,
          timed: isTimedExercise,
          exercise:
            currentExercise,
          savedSet:
            enrichedSetLog,
          suggestion:
            nextSetSuggestion,
          restSeconds,
          exerciseFinished,
          nextExerciseName:
            hasNextExercise && !followMyLead
              ? nextSession.exercises[
                  currentIndex + 1
                ]?.name || ""
              : "",
        })].filter(Boolean).join(" "),
      audioMode: coachAudioMode,
      voicePreference: coachVoicePreference,
      rate: 1.04,
      pitch: 1.02,
      volume: 1,
      ...getWorkoutCoachDelivery(
        "set_completed",
        {
          exerciseFinished,
          important:
            Number(enrichedSetLog.pain_score || 0) > 0,
        }
      ),
    });
  }

  function moveExercise(index) {
    if (!session || session.set_active || session.pending_set_logging || savingSet || countdownSeconds > 0 || session.rest_active) {
      setFinishMessage("Finish logging your set and complete your rest before switching exercises.");
      return;
    }
    const target = session.exercises?.[index];
    if (!target || target.completed || target.skipped) return;
    // Move the chosen unfinished exercise to the current slot, preserving all IDs and logs.
    const current = Number(session.current_exercise_index || 0);
    const exercises = [...session.exercises];
    const [chosen] = exercises.splice(index, 1);
    exercises.splice(Math.min(current, exercises.length), 0, chosen);
    const next = {...session, exercises, current_exercise_index: Math.min(current, exercises.length - 1)};
    persistWorkoutSession(next, plannerItem, preferenceOwner);
    setSession(next);
    setSetCheckInOpen(false);
    setFinishMessage("Now training: "+(chosen.substitute_name || chosen.name)+". Unfinished exercises remain in your workout.");
  }

  function patchExercise(field, value) {
    if (!session || !currentExercise || !canEdit) return;

    setSession(
      updateExerciseField(
        session,
        currentExercise.id,
        field,
        value
      )
    );
  }

  function openAdaptation(mode) {
    if (
      !session ||
      session.set_active ||
      session.rest_active || session.pending_set_logging || savingSet || countdownSeconds > 0
    ) {
      return;
    }

    setAdaptationMode(mode);
    setModifyMenuOpen(false);

    trackWorkoutAdaptationKpi(
      "adaptation_drawer_opened",
      {
        mode,
        session_id: session.id,
        current_exercise_id: currentExercise?.id || "",
      }
    );
  }

  function selectAdaptiveExercise(catalogExercise, mode) {
    if (!session || !catalogExercise || session.set_active || session.pending_set_logging || session.rest_active || savingSet || countdownSeconds > 0) return;
    if (mode === "replace" && (currentExercise?.set_logs || []).length) { setFinishMessage("Keep your recorded sets. Add an alternative or choose another exercise instead."); return; }

    if (mode === "replace" && currentExercise) {
      setSession((previous) => ({
        ...previous,
        exercises: (previous.exercises || []).map(
          (exercise) =>
            exercise.id === currentExercise.id
              ? {
                  ...exercise,
                  name: catalogExercise.name,
                  substituted: true,
                  substitute_name: catalogExercise.name,
                  original_exercise_name:
                    exercise.original_exercise_name ||
                    exercise.name,
                  substitution_source: "live_library",
                  catalog_id: catalogExercise.id,
                  slug: catalogExercise.slug,
                  image: catalogExercise.image,
                  equipment: catalogExercise.equipment,
                  location: catalogExercise.location,
                  category: catalogExercise.category,
                  difficulty: catalogExercise.difficulty,
                  movement_pattern:
                    catalogExercise.movement_pattern,
                  primary_muscles:
                    catalogExercise.primary_muscles || [],
                  secondary_muscles:
                    catalogExercise.secondary_muscles || [],
                  feel: catalogExercise.feel || "",
                  instructions:
                    catalogExercise.instructions || [],
                  mistakes:
                    catalogExercise.mistakes || [],
                  safety: catalogExercise.safety || "",
                  alternatives:
                    catalogExercise.alternatives || [],
                  variations:
                    catalogExercise.variations || [],
                  notes: catalogExercise.feel || "",
                  current_target_weight: "",
                  planned_weight: "",
                  current_target_reps:
                    catalogExercise.reps,
                  planned_reps:
                    catalogExercise.reps,
                  planned_sets:
                    catalogExercise.sets,
                  rest_seconds: Number(
                    String(
                      catalogExercise.rest || "60"
                    ).match(/\d+/)?.[0] || 60
                  ),
                  set_logs: [],
                  completed: false,
                  skipped: false,
                }
              : exercise
        ),
      }));

      playWorkoutCoachMessage({
        text: buildExerciseSwapPhrase({
          previousName: currentExercise.name,
          nextName: catalogExercise.name,
        }),
        audioMode: coachAudioMode,
        voicePreference: coachVoicePreference,
        rate: 0.98,
        ...getWorkoutCoachDelivery(
          "exercise_swap"
        ),
      });
    } else {
      const builtExercise = buildAdaptiveExercise(catalogExercise,mode);
      const addedExercise = followMyLead ? {...builtExercise,planned_sets:1,planned_reps:"",current_target_reps:"",current_target_weight:"",planned_weight:""} : builtExercise;

      setSession((previous) => {
        const currentIndex =
          previous.current_exercise_index || 0;
        const exercises = [
          ...(previous.exercises || []),
        ];

        const insertAt =
          mode === "variation"
            ? currentIndex + 1
            : exercises.length;

        exercises.splice(insertAt, 0, addedExercise);

        return {
          ...previous,
          exercises,
          current_exercise_index: previous.user_led_training && mode === "variation" ? insertAt : previous.current_exercise_index,
          workout_extended:
            mode === "finisher" ||
            previous.workout_extended,
          adaptive_additions:
            Number(previous.adaptive_additions || 0) + 1,
        };
      });

      const label =
        mode === "variation"
          ? "variation"
          : mode === "accessory"
          ? "accessory"
          : "extra exercise";

      playWorkoutCoachMessage({
        text: buildExerciseAddedPhrase({
          name: catalogExercise.name,
          label,
        }),
        audioMode: coachAudioMode,
        voicePreference: coachVoicePreference,
        rate: 0.98,
        ...getWorkoutCoachDelivery(
          "exercise_swap"
        ),
      });
    }

    setAdaptationMode("");
  }

  function requestChangeWorkout() {
    if (
      session?.set_active ||
      session?.rest_active ||
      session?.pending_set_logging
    ) {
      setFinishMessage(
        "Finish or save the current set before changing workouts."
      );
      return;
    }

    setModifyMenuOpen(false);
    setChangeWorkoutOpen(true);
  }

  async function discardEmptyDraft() {
    const draft=latestSessionRef.current;
    if(discardingRef.current||restoreStatus!=="ready"||!preferenceOwner||getToken()!==authToken||!isDiscardableEmptyOpenWorkout(draft)||savingSet||savingWorkout||draft.set_active)return;
    if(!window.confirm("Discard this empty Open Workout draft? Any unsaved set in this draft will be lost. Completed workouts in History will not be changed."))return;
    discardingRef.current=true;setDiscardBusy(true);setDiscardError("");
    countdownTimerRef.current.forEach(timer=>window.clearTimeout(timer));countdownTimerRef.current=[];setCountdownSeconds(0);
    finishVoiceListening();stopWorkoutCoachAudio();stopDeviceCue();
    try {
      const receipt=await clearCloudActiveWorkout(draft.id,authToken,{emptyOnly:true});
      if(getToken()!==authToken||receipt?.cleared!==true||receipt?.empty_only!==true||receipt?.discarded_session_id!==draft.id)throw new Error("Discard could not be verified.");
      // Do not delete a different local workout or any locally saved set.
      const localCleared=clearExactEmptyDraftLocal(window.localStorage,preferenceOwner,plannerItem,draft.id);
      latestSessionRef.current=null;initializedWorkoutKeyRef.current="";setSession(null);
      window.dispatchEvent(new Event("syncfit:paused"));
      onEmptyDraftDiscarded?.({sessionId:draft.id,localCleared});onClose?.();
    } catch(error) {
      if(getToken()===authToken)setDiscardError(error?.response?.data?.detail||"Discard not confirmed. Your local draft has been kept. Check the connection and try again.");
    } finally {discardingRef.current=false;setDiscardBusy(false);}
  }

  function confirmChangeWorkout() {
    const activeSession = latestSessionRef.current;

    if (
      activeSession?.set_active ||
      activeSession?.rest_active ||
      activeSession?.pending_set_logging
    ) {
      setChangeWorkoutOpen(false);
      setFinishMessage(
        "Finish or save the current set before changing workouts."
      );
      return;
    }

    clearPersistedWorkout(preferenceOwner, plannerItem);
    initializedWorkoutKeyRef.current = "";
    latestSessionRef.current = null;
    preWorkoutBriefingRef.current = "";
    lastExerciseCueRef.current = "";
    lastRestCueRef.current = "";

    setSnapshot?.((previous) => ({
      ...previous,
      live_training_session: null,
      live_working_sets: 0,
      live_focus_balance: {},
      active_workout_changed_at:
        new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));

    stopWorkoutCoachAudio();
    setSession(null);
    setReviewMode(false);
    setFinishMessage("");
    setSetCheckInOpen(false);
    setPendingSetDurationSeconds(0);
    setModifyMenuOpen(false);
    setChangeWorkoutOpen(false);
    onClose?.();
  }

  function closeDrawer() {
    if(discardingRef.current)return;
    finishVoiceListening();
    const activeSession = latestSessionRef.current;

    if (
      activeSession?.pending_set_logging &&
      typeof window !== "undefined"
    ) {
      const shouldLeave = window.confirm(
        "This completed set has not been saved yet. Leave the workout and finish logging it when you return?"
      );

      if (!shouldLeave) return;
    }

    if (activeSession?.status === "active") {
      const pausedSession = { ...activeSession, paused: true };
      latestSessionRef.current = pausedSession;
      setSession(pausedSession);
      persistWorkoutSession(pausedSession, plannerItem, preferenceOwner);
      restoreStatus === "ready" && flushCloudActiveWorkoutSave(pausedSession, plannerItem, authToken).catch(() => undefined);
      onPauseSaved?.(pausedSession, plannerItem);
    }

    setReviewMode(false);
    setFinishMessage("");
    setSavingWorkout(false);
    setEditAfterFinish(false);
    setSetCheckInOpen(false);
    setPendingSetDurationSeconds(0);
    stopWorkoutCoachAudio();
    onClose?.();
  }

  function saveWorkout(completionMeta = {}) {
    if (!session || savingWorkout || isCompleted) return;

    countdownTimerRef.current.forEach((timer) =>
      window.clearTimeout(timer)
    );
    countdownTimerRef.current = [];
    setCountdownSeconds(0);
    finishVoiceListening();
    stopWorkoutCoachAudio();
    setSavingWorkout(true);

    try {
      const sessionToFinish = {
        ...session,
        completion_meta: {
          ...(session.completion_meta || {}),
          ...completionMeta,
          completed_review_at: new Date().toISOString(),
        },
        cooldown_choice:
          completionMeta.cooldown_choice || "",
        cooldown_completed:
          !!completionMeta.cooldown_completed,
        cooldown_skipped:
          !!completionMeta.cooldown_skipped,
        completion_notes:
          completionMeta.completion_notes || "",
        coach_next_recommendation:
          completionMeta.next_recommendation || "",
      };

      const result = finishWorkoutSession({
        session: sessionToFinish,
        snapshot: snapshot || {},
        history: history || [],
      });

      clearPersistedWorkout(preferenceOwner, plannerItem);
      initializedWorkoutKeyRef.current = "";
      const completedAt =
        result.finishedSession.finished_at ||
        new Date().toISOString();
      const completedPlannerId =
        result.finishedSession.planner_item_id ||
        plannerItem?.id ||
        "";

      const currentWeekPlan = Array.isArray(
        result.nextSnapshot?.week_plan
      )
        ? result.nextSnapshot.week_plan
        : Array.isArray(snapshot?.week_plan)
        ? snapshot.week_plan
        : [];

      const completedPlannerItem = currentWeekPlan.find(
        (item) => item?.id === completedPlannerId
      );

      const nextOpenTodaySession = currentWeekPlan.find(
        (item) =>
          item?.id !== completedPlannerId &&
          item?.ymd === result.finishedSession.ymd &&
          item?.status !== "Completed" &&
          item?.status !== "Skipped" &&
          item?.status !== "Rescheduled"
      );

      const nextSnapshot = {
        ...result.nextSnapshot,
        workout:
          nextOpenTodaySession?.workout_name || "",
        today_workout_id:
          nextOpenTodaySession?.id || "",
        last_completed_workout_at: completedAt,
        last_completed_workout_name:
          result.finishedSession.workout_name || "",
        week_plan: currentWeekPlan.map((item) =>
          item?.id === completedPlannerId
            ? {
                ...item,
                status: "Completed",
                completed_at: completedAt,
                completed_session_id:
                  result.finishedSession.id,
                completed_sets:
                  result.summary.completed_sets || 0,
                total_seconds:
                  result.summary.total_seconds || 0,
                active_seconds:
                  result.finishedSession.active_seconds || 0,
                total_volume:
                  completionMeta.total_volume || 0,
                pain_flags:
                  completionMeta.pain_flags || 0,
                completion_source:
                  "active_workout_completion",
                completion_meta: {
                  ...(item?.completion_meta || {}),
                  ...(result.finishedSession
                    .completion_meta || {}),
                },
              }
            : item
        ),
        completed_scheduled_workout_count:
          Number(
            result.nextSnapshot
              ?.completed_scheduled_workout_count || 0
          ) + (completedPlannerItem ? 1 : 0),
        workout_adherence_log: [
          ...(result.finishedSession.source==="user_led_workout" && !completedPlannerItem ? [] : [{
            id: `workout-completed-${result.finishedSession.id}`,
            workout_id: completedPlannerId,
            workout_name:
              result.finishedSession.workout_name || "Workout",
            original_ymd: result.finishedSession.ymd || "",
            action: "completed",
            status: "Completed",
            created_at: completedAt,
            session_id: result.finishedSession.id,
            source: "active_workout_completion",
          }]),
          ...(
            Array.isArray(result.nextSnapshot?.workout_adherence_log)
              ? result.nextSnapshot.workout_adherence_log
              : []
          ),
        ].slice(0, 100),
      };

      const finishedSession = {
        ...result.finishedSession,
        planner_item_id:
          completedPlannerId ||
          result.finishedSession.planner_item_id ||
          "",
        scheduled_instance_completed:
          Boolean(completedPlannerItem),
      };

      const cloudSave = saveCompletedWorkoutToCloud(finishedSession,authToken)
        .then((receipt) => {
          if (!receipt?.saved || receipt?.session?.id !== finishedSession.id) {
            throw new Error("Workout save receipt did not match session.");
          }
          const saved = receipt.session;
          setHistory?.(previous => previous.map(row => {
            if ((row?.session?.id || row?.id) !== finishedSession.id) return row;
            return row.session ? {...row, session: {...row.session, ...saved}} : {...row, ...saved};
          }));
          return { status: "saved", sessionId: finishedSession.id };
        })
        .catch(error => {
          console.warn("Completed workout cloud save failed.", error);
          return { status: "unverified", sessionId: finishedSession.id };
        });
      // The completion endpoint clears its own active session atomically. Never clear before the save succeeds.

      const nextHistory = (
        Array.isArray(result.nextHistory)
          ? result.nextHistory
          : []
      ).map((item) =>
        item?.id === result.finishedSession.id
          ? finishedSession
          : item
      );

      setHistory?.(nextHistory);
      setSnapshot?.(nextSnapshot);
      setSession(finishedSession);
      // Retain recap until the parent closes the workout; never reopen warmup.
      setEditAfterFinish(false);

      setFinishMessage(
        `Workout saved on this device. Cloud confirmation pending. ${
          result.summary.completed_sets
        } sets logged in ${formatSeconds(
          result.summary.total_seconds
        )}.`
      );

      playWorkoutCoachMessage({
        id: `${result.finishedSession.id}:workout-debrief`,
        priority: "high",
        playOnce: true,
        replace: true,
        text: buildWorkoutCompletionPhrase({
          wrapUp: buildPostWorkoutWrapUp(
            result.finishedSession,
            result.summary
          ),
          recommendation:
            completionMeta.next_recommendation ||
            "",
        }),
        audioMode: coachAudioMode,
        voicePreference: coachVoicePreference,
        rate: 0.96,
        pitch: 1,
        volume: 1,
        ...getWorkoutCoachDelivery(
          "workout_completed"
        ),
      });

      {
        onWorkoutComplete?.({
          session: finishedSession,
          cloudSave,
          summary: result.summary,
          nextSnapshot,
          nextHistory,
          next_recommendation:
            completionMeta.next_recommendation || "",
        });
      }

      trackWorkoutAdaptationKpi(
        "postworkout_wrapup_played",
        {
          session_id: result.finishedSession.id,
          completed_sets: result.summary.completed_sets,
          total_seconds: result.summary.total_seconds,
          adaptive_additions:
            result.finishedSession.adaptive_additions || 0,
          cooldown_choice:
            completionMeta.cooldown_choice || "",
          pain_flags:
            completionMeta.pain_flags || 0,
          active_ratio_percent:
            completionMeta.active_ratio_percent || 0,
        }
      );
    } finally {
      window.setTimeout(() => {
        setSavingWorkout(false);
      }, 400);
    }
  }

  function saveEditedWorkout() {
    if (!session) return;

    const result =
      updateCompletedWorkoutSession({
        session,
        snapshot: snapshot || {},
        history: history || [],
      });

    const plannerId =
      result.editedSession?.planner_item_id ||
      session.planner_item_id ||
      plannerItem?.id ||
      "";

    const editedAt = new Date().toISOString();

    const nextSnapshot = {
      ...result.nextSnapshot,
      week_plan: (
        Array.isArray(result.nextSnapshot?.week_plan)
          ? result.nextSnapshot.week_plan
          : Array.isArray(snapshot?.week_plan)
          ? snapshot.week_plan
          : []
      ).map((item) =>
        item?.id === plannerId
          ? {
              ...item,
              status: result.editedSession?.status === "partial" ? "Partial" : "Completed",
              completed_at:
                item.completed_at ||
                result.editedSession?.finished_at ||
                editedAt,
              completed_session_id:
                result.editedSession?.id ||
                item.completed_session_id ||
                "",
              completed_sets:
                result.editedSession?.completed_sets ||
                0,
              total_seconds:
                result.editedSession?.total_seconds ||
                0,
              active_seconds:
                result.editedSession?.active_seconds ||
                0,
              edited_after_completion_at: editedAt,
            }
          : item
      ),
      updated_at: editedAt,
    };

    setHistory?.(result.nextHistory);
    setSnapshot?.(nextSnapshot);
    setSession(result.editedSession);
    saveCompletedWorkoutToCloud(result.editedSession,authToken).catch((error) => {
      console.warn("Edited workout cloud save failed.", error);
    });
    setEditAfterFinish(false);
    setFinishMessage(
      "Workout edits saved. Coach statistics updated."
    );
  }

  const paceSummary=paceAllowed&&followMyLead&&repDraftKey(session)?reportedRepTiming(session)?.summary:null;
  const setupCatalog=exactMovementCatalog(HEALTH_EXERCISE_CATALOG,currentExercise);
  const setupKnowledge=getExerciseKnowledge(currentExercise?.substitute_name||currentExercise?.name||"");
  const beginnerSetup={equipment:String(setupCatalog?.equipment||(!currentExercise?.substitute_name?currentExercise?.equipment:"")||""),cue:setupCatalog?.instructions?.[0]||setupKnowledge?.steps?.[0]?.cue||"Set your position and confirm equipment before beginning.",more:setupCatalog?.instructions?.slice(1,3).join(" ")||setupKnowledge?.short_cue||"",tutorial:movementTutorialSearch(currentExercise?.substitute_name||currentExercise?.name)};
  const followRestRecap=useMemo(()=>followMyLead && session?.rest_active && !session?.pending_set_logging ? userLedRestRecap(session,history):null,[followMyLead,session?.id,session?.rest_active,session?.pending_set_logging,session?.current_exercise_index,session?.exercises,history]);
  if (!open) return null;

  return createPortal(
    <div className="syncfit-workout-hud health-active-workout-root fixed inset-0 z-[1100] bg-[#020617]" style={conversationView&&chatViewport?.keyboard?{top:chatViewport.top,bottom:"auto",height:chatViewport.height,maxHeight:chatViewport.height}:undefined}>
<section style={conversationView&&chatViewport?.keyboard?{height:"100%",maxHeight:"100%"}:undefined} className="health-active-workout-shell relative z-[1101] flex h-[100dvh] w-full flex-col overflow-hidden bg-[radial-gradient(circle_at_50%_-10%,rgba(34,211,238,0.12),transparent_30%),linear-gradient(180deg,#050816_0%,#020617_100%)]">
        <header className="health-active-workout-header shrink-0 relative z-30 border-b border-[#9e6e56]/40 bg-[#130f0d] px-3 py-2 backdrop-blur-xl sm:px-6 sm:py-4">
          {isDiscardableEmptyOpenWorkout(session)&&!session.set_active&&restoreStatus==="ready"&&<button type="button" disabled={discardBusy||savingSet||savingWorkout} onClick={discardEmptyDraft} className="mb-2 min-h-10 w-full rounded-lg border border-rose-300/30 px-2 py-1 text-xs text-rose-100">Discard empty draft · no saved sets</button>}
          {discardError&&<div role="alert" className="mb-2 rounded-lg border border-amber-500/30 p-2 text-xs text-amber-100">{discardError}</div>}
          {discardBusy&&<div role="status" aria-live="polite" className="fixed inset-0 z-[190] grid place-items-center bg-black/90 text-white">Verifying empty draft discard…</div>}
          {restoreStatus !== "ready" && <div role="status" className="mb-2 rounded-lg border border-amber-500/30 px-2 py-1 text-xs text-amber-100">{restoreStatus === "checking" ? "Checking saved workout…" : restoreStatus === "conflict" ? "The saved workout state changed or conflicts. No cloud workout was replaced." : session ? "Offline: sets are saved on this device. Cloud recovery is unavailable." : "Unable to recover this saved workout. Retry when connected."} {restoreStatus !== "checking" && <button type="button" className="underline" onClick={()=>setRestoreAttempt(value=>value+1)}>Retry sync</button>}</div>}
          <div className="syncfit-workout-header-row flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[9px] font-black uppercase tracking-[0.24em] text-[#c99b83] sm:text-xs">
                {formatHealthDay(session?.scheduled_ymd || session?.ymd || new Date())} · SYNCFIT TRAINING
              </div>

              <h2 className="mt-0.5 truncate text-lg font-black text-white sm:text-4xl">
                {session?.workout_name ||
                  "Active Workout"}
              </h2>

              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-[0.12em] text-cyan-100">
                  {plannerItem?.workout_location_name ||
                    plannerItem?.location_name ||
                    session?.workout_location_name ||
                    session?.location_name ||
                    "Workout location"}
                </span>
                <span className="hidden text-xs font-bold text-slate-400 sm:inline">
                  Dashboard hidden until you finish or exit.
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!isCompleted ? (
                <button
                  type="button"
                  onClick={() => setModifyMenuOpen((current) => !current)}
                  disabled={session?.set_active}
                  className="hidden h-10 rounded-2xl border border-emerald-300/25 bg-emerald-300/10 px-4 text-xs font-black text-emerald-100 disabled:opacity-40 sm:block"
                >
                  Modify
                </button>
              ) : null}

              <button
                type="button"
                onClick={closeDrawer}
                className="h-10 rounded-2xl border border-white/10 bg-white/[0.06] px-4 text-xs font-black text-white"
              >
                Pause & save
              </button>
            </div>
          </div>

          {session ? (
            <>
              {!conversationView && <div className="syncfit-workout-header-stats"><PerformanceVolumeHUD session={session} /></div>}
              {!isCompleted && !reviewMode && (
                <div role="group" aria-label="Workout viewing mode" className={`syncfit-view-switch mt-2 grid ${adaptiveCoachAllowed ? "grid-cols-3" : "grid-cols-2"} gap-1 rounded-xl border border-[#805b49]/50 p-1`}>
                  {(adaptiveCoachAllowed ? ["chat","focus","full"] : ["focus","full"]).map(mode => (
                    <button key={mode} type="button" aria-pressed={workoutView === mode}
                      onClick={() => setWorkoutView(mode)}
                      className={cx("min-h-[36px] rounded-lg px-2 text-xs font-bold", workoutView === mode ? "bg-[#c58f77] text-black" : "text-white")}>
                      {mode === "chat" ? "Trainer chat" : mode === "focus" ? "Focus view" : "Full workout"}
                    </button>
                  ))}
                </div>
              )}

              <div className={conversationView ? "hidden" : "syncfit-workout-header-stats mt-2 grid grid-cols-4 gap-1 sm:hidden"}>
                <MobileStat
                  label="Total"
                  value={formatSeconds(
                    session.total_seconds
                  )}
                  tone="cyan"
                />

                <MobileStat
                  label="Active"
                  value={formatSeconds(
                    session.active_seconds
                  )}
                  tone="emerald"
                />

                <MobileStat
                  label={
                    session.rest_active
                      ? "Rest Left"
                      : "Rest"
                  }
                  value={formatSeconds(
                    session.rest_active
                      ? session.rest_remaining_seconds
                      : session.rest_seconds
                  )}
                  tone="amber"
                />

                <MobileStat
                  label="Sets"
                  value={session.completed_sets || 0}
                  tone="purple"
                />
              </div>

              <div className={conversationView ? "hidden" : "syncfit-workout-header-stats mt-4 hidden gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-6"}>
                <StatTile
                  label="Total"
                  value={formatSeconds(
                    session.total_seconds
                  )}
                  tone="cyan"
                />

                <StatTile
                  label="Active"
                  value={formatSeconds(
                    session.active_seconds
                  )}
                  tone="emerald"
                />

                <StatTile
                  label={
                    session.rest_active
                      ? "Rest Remaining"
                      : "Rest"
                  }
                  value={formatSeconds(
                    session.rest_active
                      ? session.rest_remaining_seconds
                      : session.rest_seconds
                  )}
                  tone="amber"
                />

                <StatTile
                  label="Idle"
                  value={formatSeconds(
                    session.idle_seconds
                  )}
                  tone="slate"
                />

                <StatTile
                  label="Sets"
                  value={session.completed_sets || 0}
                  tone="purple"
                />

                <StatTile
                  label="Skipped"
                  value={
                    session.skipped_exercises || 0
                  }
                  tone="rose"
                />
              </div>
            </>
          ) : null}
        </header>

        <main className="health-active-workout-main mx-auto min-h-0 w-full max-w-5xl flex-1 overflow-y-auto px-2.5 py-2.5 pb-[calc(7.2rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-5 sm:pb-40">
              {session && !isCompleted && !reviewMode && <div className="mx-auto mb-3 w-full max-w-lg rounded-xl border border-[#805b49]/50 bg-black/30 p-3 text-sm text-white"><div className="flex items-center justify-between gap-2"><div><div className="font-bold">Follow my lead</div><div className="text-[11px] text-slate-300">You choose sets and movements. Targets are suggestions.</div></div><button type="button" aria-pressed={followMyLead} onClick={()=>{if(repListening)finishVoiceListening();setSession(previous=>previous?{...previous,user_led_training:!previous.user_led_training}:previous);}} className="min-h-10 rounded-lg border border-[#805b49] px-3 text-xs font-bold">{followMyLead?"On":"Off"}</button></div>{followMyLead && session.source==="user_led_workout" && !warmupReady && <button type="button" onClick={skipPreparation} className="mt-2 min-h-11 w-full rounded-lg border border-[#805b49] text-xs">I have warmed up — skip the guided warm-up</button>}{paceAllowed&&followMyLead&&!isTimedExercise&&<GuidedRepPanel key={session.id} enabled={guidedEnabled} onEnable={guidedToggle} exercise={currentExercise} session={session} tempoGuide={tempoGuide} setup={beginnerSetup} onTempoChange={updateTempo}  authCurrent={()=>getToken()===authToken&&paceAllowedRef.current} readSession={()=>latestSessionRef.current} onStartSet={startSet} onCancelStart={guidedCancelStart} onStopSet={()=>requestCompleteSet({forceLocalStop:true})} onSaveSet={guidedSaveSet} onRep={guidedRecordRep} onRestDone={guidedFinishRest} onAnotherSet={guidedPrepareAnotherSet} onNextExercise={()=>setQueueOpen(true)} onChooseExercise={guidedChooseExercise}/>}{!guidedEnabled&&paceAllowed && followMyLead && !isTimedExercise && !repDraftKey(session) && <button type="button" aria-pressed={Boolean(session.rep_timing_enabled)} onClick={()=>setSession(previous=>previous?{...previous,rep_timing_enabled:!previous.rep_timing_enabled}:previous)} className="mt-2 min-h-11 w-full rounded-lg border border-[#805b49] px-2 text-xs">Premium rep timing: {session.rep_timing_enabled?"On":"Off"} (opt in before set)</button>}{!guidedEnabled&&followMyLead && !isTimedExercise && repDraftKey(session) && <div className="mt-2 grid grid-cols-[44px_1fr_44px] items-center gap-1"><button type="button" aria-label="Remove one reported rep" disabled={session.paused} onClick={()=>changeRepDraft(-1)} className="h-11 rounded-lg border border-white/20">−</button><div aria-live="polite" className="text-center"><span className="text-xl font-black tabular-nums">{readReportedReps(session)??"—"}</span><span className="block text-[10px] text-slate-300">Reported reps · not sensor counted</span></div><button type="button" aria-label="Add one reported rep" disabled={session.paused} onClick={()=>changeRepDraft(1)} className="h-11 rounded-lg border border-white/20">+</button>{paceAllowed && <div className="col-span-3 mt-1 rounded-lg border border-[#805b49]/60 p-2 text-xs"><div className="flex items-center justify-between gap-2"><strong>Premium rep timing</strong><button type="button" aria-pressed={Boolean(session.rep_timing_enabled)} onClick={()=>setSession(previous=>previous?{...previous,rep_timing_enabled:!previous.rep_timing_enabled}:previous)} className="min-h-10 rounded-lg border border-[#805b49] px-3">{session.rep_timing_enabled?"On":"Off"}</button></div>{session.rep_timing_enabled&&<><p className="my-1 text-slate-300">Say the completed rep number on the exhale, or mark a rep once it is safe. Total-count corrections do not invent timings.</p>{session.set_active&&<button type="button" disabled={session.paused} onClick={()=>changeRepDraft(1,true)} className="min-h-11 w-full rounded-lg bg-[#c58f77] px-2 font-bold text-black">Mark completed rep now</button>}<div aria-live="polite" className="mt-1">Timestamped {paceSummary?.timestamped_reps||0}/{paceSummary?.reported_total||0} · {paceSummary?.consecutive_intervals||0} consecutive intervals</div><div>Average reported interval: {paceSummary?.average_interval_seconds??"—"} s · variability: {paceSummary?.variability_seconds??"—"} s</div><div>Elapsed set: {formatSeconds(session.pending_set_logging?session.pending_set_duration_seconds||0:session.current_set_seconds||0)}</div><div className="text-[10px] text-slate-400">Speech/tap receipt time, not a motion or oxygen sensor.</div></>}</div>}{session.set_active && <button type="button" onClick={repListening?finishVoiceListening:startLocalRepListening} disabled={session.paused} className="col-span-3 min-h-10 rounded-lg border border-[#805b49] text-xs font-bold">{repListening?"Stop listening":"Try on-device rep speech (60s)"} </button>}<p className="col-span-3 text-[10px] text-slate-300">Say “count 12” for a total or “rep 12” for a completed rep. With premium timing enabled, single spoken numbers count as completed reps. No automatic logging. Check the total after your set; only tap when safe.</p></div>}{!guidedEnabled&&paceAllowed && followMyLead && !isTimedExercise && <details className="mt-2 rounded-xl border border-[#805b49]/50 p-2"><summary className="min-h-9 font-bold text-xs">Premium tempo / breathing guide · {currentExercise?.name||"exercise"}</summary><div className="flex flex-wrap items-center gap-2 text-xs"><button type="button" aria-pressed={Boolean(tempoGuide.enabled)} onClick={()=>updateTempo({enabled:!tempoGuide.enabled})} className="min-h-10 rounded-lg border border-[#805b49] px-2">{tempoGuide.enabled?"Disable guide":"Enable guide"}</button><label>Inhale/return <select value={tempoGuide.inhale??3} onChange={e=>updateTempo({inhale:Number(e.target.value)})} className="min-h-10 rounded bg-black border border-white/20">{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}s</option>)}</select></label><label>Exhale/effort <select value={tempoGuide.exhale??1} onChange={e=>updateTempo({exhale:Number(e.target.value)})} className="min-h-10 rounded bg-black border border-white/20">{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}s</option>)}</select></label><label>Squeeze/hold <select value={tempoGuide.hold??0} onChange={e=>updateTempo({hold:Number(e.target.value)})} className="min-h-10 rounded bg-black border border-white/20">{[0,1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n?`${n}s`:"Off"}</option>)}</select></label><label>Start with <select value={tempoGuide.order||"lower_first"} onChange={e=>updateTempo({order:e.target.value})} className="min-h-10 rounded bg-black border border-white/20"><option value="lower_first">Return / lower</option><option value="effort_first">Effort / lift</option></select></label><button type="button" onClick={toggleDeviceCue} className="min-h-10 rounded-lg border border-[#805b49] px-2">{deviceCueEnabled?"Device voice off":"Enable on-device voice"}</button></div><p className="mt-1 text-[10px] text-slate-300">Adjust for each exercise. A suggested pace only, not measured breathing or form. During contraction hold, keep breathing; do not hold your breath. Device voice stays silent while listening to reps. Do not force the rhythm.</p>{tempo&&<div role="status" className="mt-2 rounded-lg bg-black/30 p-2 text-center font-bold">Suggested: {tempoText} · {tempo.remaining}s</div>}</details>}{followMyLead && session.rest_active && !session.pending_set_logging && !session.paused && <div className="mt-2 flex items-center justify-between gap-2"><div><div className="font-bold tabular-nums">{formatSeconds(session.rest_remaining_seconds)} suggested rest left</div><div className="text-[11px] text-slate-300">Elapsed since set end: {formatSeconds(session.current_rest_seconds||0)}</div><div className="text-[10px] text-slate-300">Recover at your own pace.</div></div>{!guidedEnabled&&<button type="button" onClick={()=>setSession(previous=>stopRestTimer(previous))} className="min-h-11 rounded-lg border border-[#805b49] px-3 text-xs">Rest done</button>}</div>}{followRestRecap && <div className="mt-2 rounded-xl border border-[#805b49]/50 bg-white/[.03] p-2 text-xs leading-5"><div className="font-bold text-white">Set recap</div><div>Just logged: {followRestRecap.last}</div><div>{followRestRecap.prior?`Previous recorded set: ${followRestRecap.prior}${followRestRecap.comparable?"":" (load basis or unit may differ)"}`:"No comparable previous working set recorded."}</div><p className="mt-1 text-[#e2b5a0]">{followRestRecap.advice}</p></div>}{followMyLead && !session.set_active && !session.pending_set_logging && !session.rest_active && !session.paused && warmupReady && <div className="mt-2 flex flex-wrap gap-2">{!guidedEnabled&&<button type="button" onClick={()=>setQueueOpen(true)} className="min-h-10 rounded-lg border border-[#805b49] px-2 text-xs">Choose exercise</button>}<button type="button" onClick={()=>openAdaptation("variation")} className="min-h-10 rounded-lg border border-[#805b49] px-2 text-xs">Add exercise</button>{!guidedEnabled&&currentExercise?.completed && !currentExercise.skipped && (currentExercise.set_logs||[]).length<30 && <button type="button" onClick={()=>setSession(addUserRequestedSet)} className="min-h-10 rounded-lg border border-[#805b49] px-2 text-xs">Add another set</button>}</div>}{followMyLead && voiceError && <p role="status" className="mt-1 text-xs text-amber-100">{voiceError}</p>}</div>}
          {!session ? (
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-sm text-slate-300">
              {restoreStatus==="checking"?"Checking your saved workout…":"No active workout available. Retry or close to preserve your records."}
            </div>
          ) : reviewMode ? (
            <FinishReviewPanel
              validation={validation}
              session={session}
              saving={savingWorkout}
              onBack={() => setReviewMode(false)}
              onSave={saveWorkout}
            />
          ) : conversationView && !isCompleted ? (
            <div className="mx-auto flex w-full max-w-lg flex-col gap-3 text-white">
              <div className="flex items-center justify-between text-xs text-[#e2b5a0]">
                <span>{(session.exercises || []).filter(e=>e.completed||e.skipped).length}/{totalExercises} exercises resolved · {session.completed_sets || 0} sets</span>
                <button type="button" onClick={()=>setQueueOpen(true)} className="min-h-[44px] px-3 font-bold">Workout lineup</button>
              </div>
              <section aria-label="Current trainer instruction" className="rounded-2xl border border-[#805b49]/60 bg-[#191613] p-4">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#e2b5a0]">SYNCFIT · Your trainer</div>
                {!warmupReady ? <>
                  <p className="text-sm">Let's warm up first. Follow these movements, then tell me when you're done.</p>
                  <div className="mt-2 space-y-1 text-sm">{(session.warmup_plan?.items || []).map((item,i)=><div key={item.id||i}>{item.label || item.name || item.title || item.exercise_name || "Warm-up movement"} {(item.seconds || item.duration_seconds) ? " · "+(item.seconds || item.duration_seconds)+" sec" : ""}</div>)}</div>
                </> : currentExercise ? <>
                  <p className="text-sm">{session.pending_set_logging ? "Nice work. Tell me your actual reps and weight with units, or open the set log." : session.rest_active ? "Recover before your next set. I'll show your next target here." : session.set_active ? "You're working now. Say done when you finish." : currentExercise.completed || currentExercise.skipped ? "This exercise is resolved. Check your lineup for unfinished movements or finish your workout." : "Let's work on this exercise. Tell me if the equipment isn't available."}</p>
                  <div className="mt-3 rounded-xl bg-black/30 p-3">
                    <div className="text-lg font-black">{currentExercise.substitute_name || currentExercise.name}</div>
                    <div className="text-xs text-[#e2b5a0]">{(currentExercise.set_logs || []).length} / {currentExercise.planned_sets || "?"} sets logged</div>
                    <div className="mt-2 text-2xl font-black text-[#e2b5a0]">{currentExercise.current_target_weight || currentExercise.planned_weight || "Choose load"} {currentExercise.weight_unit || ""} · {currentExercise.current_target_reps || currentExercise.planned_reps || "Confirm reps"}</div>
                    {countdownSeconds>0 && <div className="text-3xl font-black">{countdownSeconds}</div>}
                    {session.rest_active && <div className="mt-2 text-3xl font-black tabular-nums">{formatSeconds(session.rest_remaining_seconds)}</div>}
                  </div>
                </> : <p>Choose an exercise in your workout lineup.</p>}
              </section>
              {finishMessage && <div className="rounded-2xl bg-[#191613] p-3 text-sm">{finishMessage}</div>}
              {(askSyncMessages || []).slice(-12).map((message,i)=><div key={message.id+"-"+i} className={message.role==="user"?"ml-8 rounded-2xl bg-[#46332a] p-3 text-sm":"mr-8 rounded-2xl bg-[#191613] p-3 text-sm"}>{message.text}</div>)}
              <div className="flex flex-wrap gap-2">
                {!warmupReady ? <button type="button" onClick={completePreparation} className="min-h-[44px] rounded-xl bg-[#c58f77] px-4 font-bold text-black">Warm-up done</button> : session.pending_set_logging ? <button type="button" onClick={()=>setSetCheckInOpen(true)} className="min-h-[44px] rounded-xl bg-[#c58f77] px-4 font-bold text-black">Manual log</button> : session.set_active ? <button type="button" onClick={requestCompleteSet} className="min-h-[44px] rounded-xl bg-[#c58f77] px-4 font-bold text-black">Done</button> : <button type="button" disabled={session.rest_active||session.paused||!currentExercise||currentExercise.completed||currentExercise.skipped||countdownSeconds>0} onClick={startSet} className="min-h-[44px] rounded-xl bg-[#c58f77] px-4 font-bold text-black disabled:opacity-40">Start set</button>}
                <button type="button" onClick={()=>openAdaptation("replace")} disabled={!warmupReady||!currentExercise||session.set_active||session.pending_set_logging||session.rest_active||savingSet||countdownSeconds>0||Boolean(currentExercise?.set_logs?.length)} className="min-h-[44px] rounded-xl border border-[#805b49] px-3 text-xs disabled:opacity-40">Exercise library</button>
                <button type="button" onClick={()=>submitAskSync("Equipment unavailable")} disabled={!warmupReady||session.set_active||session.pending_set_logging||session.rest_active} className="min-h-[44px] rounded-xl border border-[#805b49] px-3 text-xs disabled:opacity-40">Unavailable</button>
                <button type="button" onClick={()=>setReviewMode(true)} disabled={session.set_active||session.pending_set_logging||savingSet||countdownSeconds>0} className="min-h-[44px] rounded-xl border border-[#805b49] px-3 text-xs disabled:opacity-40">Finish workout</button>
              </div>
            </div>
          ) : (
            <div className="syncfit-session-content space-y-3 sm:space-y-4">
              {workoutView === "full" && !isCompleted && (
                <section aria-label="Full workout lineup" className="syncfit-compact-lineup rounded-xl border border-[#805b49]/60 bg-[#171310] p-2 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-black uppercase tracking-wider text-[#e2b5a0]">Mission lineup</div>
                      <div className="text-xs text-white">{(session.exercises || []).filter(exercise => exercise.completed || exercise.skipped).length}/{(session.exercises || []).length} resolved</div>
                    </div>
                    <button type="button" onClick={() => setQueueOpen(true)} className="min-h-[44px] shrink-0 rounded-xl border border-[#805b49] px-3 text-xs font-bold text-[#e2b5a0]">View full log</button>
                  </div>
                </section>
              )}
              {finishMessage ? (
                <div className="rounded-2xl border border-lime-300/25 bg-lime-300/10 p-3 text-sm font-bold text-lime-100">
                  {finishMessage}
                </div>
              ) : null}

              {!isCompleted && warmupReady && currentExercise ? (
                <>

                  <WorkoutFocusCompactPanel
                    session={session}
                    currentExercise={currentExercise}
                    formatSeconds={formatSeconds}
                    suggestion={currentSuggestion}
                    audioOn={coachAudioMode !== "off"}
                    manualMode={!adaptiveCoachAllowed}
                    sarahAllowed={sarahAllowed}
                    onSwap={()=>openAdaptation("replace")}
                    onComeBackLater={()=>setQueueOpen(true)}
                    onSkipExercise={()=>setSession(previous=>markExerciseSkipped(previous,currentExercise.id))}
                    guidedEnabled={guidedEnabled}
                    onStartSet={startSet}
                    onFinishSet={()=>session.pending_set_logging?setSetCheckInOpen(true):requestCompleteSet()}
                    onStopRest={()=>setSession(previous=>stopRestTimer(previous))}
                    onPause={() => setSession(toggleSessionPause(session))}
                    onToggleAudio={toggleCoachAudio}
                    onAskSync={() => setAskSyncOpen(true)}
                    onEndWorkout={() => setReviewMode(true)}
                    onModify={() => setModifyMenuOpen((current) => !current)}
                    onReplay={replayExerciseCue}
                    onUseRecommendation={useCoachRecommendation}
                    onKeepCurrent={keepCurrentTarget}
                    onAdjustManually={adjustTargetManually}
                  />
                </>
              ) : null}

              {!isCompleted && !warmupReady ? (
                <DynamicWarmupCard
                  plan={session.warmup_plan}
                  onToggle={togglePreparationItem}
                  onSkip={skipPreparation}
                  onComplete={completePreparation}
                />
              ) : null}

              {!isCompleted && !warmupReady ? (
                <button type="button" onClick={()=>setAskSyncOpen(true)} className="w-full rounded-xl border border-[#9e6e56]/50 bg-[#211914] p-3 font-bold text-[#e2b5a0]">Ask coach</button>
              ):null}
              {warmupReady || isCompleted ? (
                <details open={isCompleted || detailsOpen || modifyMenuOpen || undefined} className="syncfit-workout-details rounded-xl border border-[#9e6e56]/35 bg-[#17110f]">
                  <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-[#e2b5a0]">Workout details · history · settings</summary>
                  <div className="space-y-3 p-2">
              {!isCompleted && warmupReady ? (
                <details className="rounded-2xl border border-white/10 bg-white/[0.025]">
                  <summary className="cursor-pointer px-4 py-3 text-xs font-black text-white">
                    Voice Commands
                  </summary>
                  <div className="px-3 pb-3">
                    <WorkoutVoiceCommandCard
                      listening={voiceListening}
                      transcript={voiceTranscript}
                      error={voiceError}
                      onListen={startVoiceListening}
                      onStop={finishVoiceListening}
                    />
                  </div>
                </details>
              ) : null}

              {!isCompleted && warmupReady && currentExercise ? (
                <div
                  className={cx(
                    !canEdit &&
                      "pointer-events-none opacity-60"
                  )}
                >
                  <MultiModeExerciseTimer
                    exercise={currentExercise}
                  />

                  <TrainerExerciseIntroCard
                    exerciseName={
                      currentExercise?.substituted &&
                      currentExercise?.substitute_name
                        ? currentExercise.substitute_name
                        : currentExercise?.name
                    }
                    exercise={currentExercise}
                    onReplayCue={replayExerciseCue}
                    onFindAlternative={() => {
                      if (
                        !session ||
                        !currentExercise
                      ) {
                        return;
                      }

                      setSession(
                        markExerciseSubstituted(
                          session,
                          currentExercise.id,
                          currentExercise.substitute_name ||
                            `Alternative for ${currentExercise.name}`
                        )
                      );
                    }}
                  />
                </div>
              ) : null}

              {!isCompleted && warmupReady && currentExercise ? (
                <ExerciseMemoryCarryForwardCard
                  exercise={currentExercise}
                />
              ) : null}

              {!isCompleted && warmupReady && currentExercise ? (
                <AdaptiveCoachProposalCard
                  exercise={currentExercise}
                  audioMode={coachAudioMode}
                  voicePreference={
                    coachVoicePreference
                  }
                  onApply={
                    applyProgressionRecommendation
                  }
                />
              ) : null}

              {!isCompleted && warmupReady && currentExercise ? (
                <div className="rounded-[1.35rem] border border-emerald-300/15 bg-[linear-gradient(135deg,rgba(0,245,106,0.08),rgba(57,255,136,0.06))] p-3 shadow-[0_12px_36px_rgba(0,0,0,0.18)] sm:rounded-[2rem] sm:p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[9px] font-black uppercase tracking-[0.18em] text-emerald-200">
                        Current Exercise
                      </div>

                      <div className="mt-1 truncate text-lg font-black text-white">
                        {currentExercise.substituted &&
                        currentExercise.substitute_name
                          ? currentExercise.substitute_name
                          : currentExercise.name}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>Set{" "}
                        {(currentExercise.set_logs || []).length + 1}
                        {" of "}
                        {currentExercise.planned_sets || "-"}
                        {" | "}
                        {currentExercise.planned_reps || "clean reps"}</span>
                        <span className="rounded-full border border-lime-300/20 bg-lime-300/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.12em] text-lime-200">{currentExercise.workout_stage || "Training"}</span>
                      </div>
                    </div>

                    {session.set_active ? (
                      <div className="shrink-0 rounded-2xl border border-lime-300/25 bg-lime-300/10 px-3 py-2 text-center">
                        <div className="text-[8px] font-black uppercase tracking-[0.14em] text-lime-200">
                          Set Time
                        </div>

                        <div className="mt-0.5 text-lg font-black text-lime-100">
                          {formatSeconds(
                            session.current_set_seconds
                          )}
                        </div>
                      </div>
                    ) : session.rest_active ? (
                      <div className="shrink-0 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-center">
                        <div className="text-[8px] font-black uppercase tracking-[0.14em] text-amber-200">
                          Rest Left
                        </div>

                        <div className="mt-0.5 text-lg font-black text-amber-100">
                          {formatSeconds(
                            session.rest_remaining_seconds
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-center">
                      <div className="text-[8px] font-black uppercase tracking-[0.14em] text-slate-500">
                        Exercise
                      </div>
                      <div className="mt-0.5 text-sm font-black text-white">
                        {(session.current_exercise_index || 0) + 1}/{totalExercises}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-lime-300/20 bg-lime-300/10 px-3 py-2 text-center">
                      <div className="text-[8px] font-black uppercase tracking-[0.14em] text-lime-200">
                        Target
                      </div>
                      <div className="mt-0.5 text-sm font-black text-lime-100">
                        {currentExercise.current_target_reps ||
                          currentExercise.planned_reps ||
                          "-"} x {formatLoad(
                          currentExercise.current_target_weight ||
                            currentExercise.planned_weight
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-center">
                      <div className="text-[8px] font-black uppercase tracking-[0.14em] text-emerald-200">
                        Completed
                      </div>
                      <div className="mt-0.5 text-sm font-black text-emerald-100">
                        {(currentExercise.set_logs || []).length}/{currentExercise.planned_sets || "-"}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
              {!isCompleted && warmupReady && currentExercise ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDetailsOpen((current) => !current)
                      }
                      className="health-secondary-action h-11 rounded-2xl border px-2 text-[10px] font-black sm:px-3 sm:text-xs"
                    >
                      Exercise Info
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDetailsOpen(true);
                        window.setTimeout(() => {
                          targetControlsRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "center",
                          });
                        }, 60);
                      }}
                      className="health-secondary-action h-11 rounded-2xl border px-1 text-[9px] font-black sm:px-3 sm:text-xs"
                    >
                      Adjust Set
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setModifyMenuOpen((current) => !current)
                      }
                      disabled={session.set_active || session.rest_active}
                      className="health-secondary-action h-11 rounded-2xl border px-2 text-[10px] font-black disabled:opacity-40 sm:px-3 sm:text-xs"
                    >
                      Modify Workout
                    </button>

                    <button
                      type="button"
                      onClick={() => setReviewMode(true)}
                      disabled={session.set_active}
                      className="health-secondary-action h-11 rounded-2xl border px-2 text-[10px] font-black disabled:opacity-40 sm:px-3 sm:text-xs"
                    >
                      Finish Workout
                    </button>
                  </div>

                  {modifyMenuOpen ? (
                    <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/20 p-2 sm:grid-cols-4">
                      <button
                        type="button"
                        onClick={() => openAdaptation("replace")}
                        className="h-10 rounded-xl border border-emerald-300/20 bg-emerald-300/10 text-xs font-black text-emerald-100"
                      >
                        Swap Exercise
                      </button>

                      <button
                        type="button"
                        onClick={() => openAdaptation("variation")}
                        className="h-10 rounded-xl border border-fuchsia-300/20 bg-fuchsia-300/10 text-xs font-black text-fuchsia-100"
                      >
                        Add Variation
                      </button>

                      <button
                        type="button"
                        onClick={() => openAdaptation("accessory")}
                        className="h-10 rounded-xl border border-amber-300/20 bg-amber-300/10 text-xs font-black text-amber-100"
                      >
                        Add Accessory
                      </button>

                      <button
                        type="button"
                        onClick={() => openAdaptation("finisher")}
                        className="h-10 rounded-xl border border-lime-300/20 bg-lime-300/10 text-xs font-black text-lime-100"
                      >
                        Keep Training
                      </button>

                      <button
                        type="button"
                        onClick={requestChangeWorkout}
                        className="col-span-2 h-11 rounded-xl border border-rose-300/25 bg-rose-300/10 text-xs font-black text-rose-100 sm:col-span-4"
                      >
                        Change Entire Workout
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="overflow-x-auto pb-1">
                <div className="flex min-w-max gap-2">
                  {(session.exercises || []).map(
                    (exercise, index) => (
                      <button
                        key={exercise.id}
                        type="button"
                        onClick={() =>
                          moveExercise(index)
                        }
                        className={cx(
                          "w-[155px] rounded-2xl border px-3 py-3 text-left transition",
                          index ===
                            session.current_exercise_index
                            ? "border-emerald-300/30 bg-emerald-300/10"
                            : "border-white/10 bg-white/[0.03]"
                        )}
                      >
                        <div className="text-[9px] font-black uppercase tracking-[0.14em] text-slate-500">
                          {String(index + 1).padStart(
                            2,
                            "0"
                          )}
                        </div>

                        <div className="mt-1 truncate text-sm font-black text-white">
                          {exercise.substituted &&
                          exercise.substitute_name
                            ? exercise.substitute_name
                            : exercise.name}
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          {(exercise.set_logs || [])
                            .length}
                          /{exercise.planned_sets} sets
                        </div>
                      </button>
                    )
                  )}
                </div>
              </div>

              {isCompleted ? (
                <PostWorkoutCoachAssistant
                  session={session}
                  snapshot={snapshot}
                />
              ) : null}

              {isCompleted ? (
                <PostWorkoutReportCard
                  session={session}
                />
              ) : null}

              {isCompleted ? (
                <div className="rounded-2xl border border-emerald-300/25 bg-emerald-300/10 p-4">
                  <div className="text-xs font-black uppercase tracking-[0.18em] text-emerald-100">
                    Workout Completed
                  </div>

                  <div className="mt-2 text-sm leading-6 text-slate-200">
                    This workout is saved. You can
                    edit it before closing.
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {!editAfterFinish ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEditAfterFinish(true)
                        }
                        className="rounded-2xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-sm font-black text-amber-100"
                      >
                        Edit Completed Workout
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={saveEditedWorkout}
                        className="rounded-2xl border border-lime-300/25 bg-lime-300/10 px-4 py-3 text-sm font-black text-lime-100"
                      >
                        Save Edits
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-black text-white"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ) : null}

              {!isCompleted && currentExercise ? (
                <WorkoutProgressionCard
                  history={history}
                  exercise={currentExercise}
                  session={session}
                  onApply={
                    applyProgressionRecommendation
                  }
                />
              ) : null}

              {!isCompleted && currentExercise ? (
                <PersonalRecordsCard
                  history={history}
                  exercise={currentExercise}
                  session={session}
                />
              ) : null}



              <TrainerNudgeCard
                nudge={session?.rest_active ? null : trainerNudge}
                audioMode={coachAudioMode}
                voicePreference={
                  coachVoicePreference
                }
                onReplay={replayNudge}
                onUseRecommendation={
                  useCoachRecommendation
                }
                onKeepCurrent={
                  keepCurrentTarget
                }
                onAdjustManually={
                  adjustTargetManually
                }
              />

              <details className="rounded-[1.5rem] border border-white/10 bg-white/[0.03]">
                <summary className="cursor-pointer px-4 py-3 text-sm font-black text-white">
                  Coach Voice Settings
                </summary>

                <div className="px-3 pb-3">
                  {adaptiveCoachAllowed && (
                    <label className="mb-3 flex items-center justify-between gap-3 text-sm font-bold text-white">
                      Adaptive set targets
                      <input type="checkbox" checked={adaptiveEnabled} disabled={followMyLead}
                        onChange={event => { const enabled = event.target.checked; setSnapshot?.(previous => ({...previous, adaptive_coaching_enabled: enabled})); }} />
                    </label>
                  )}
                  <CoachVoiceSettingsCard
                    liveVoicePilot={paceAllowed && followMyLead}
                    audioMode={coachAudioMode}
                    voicePreference={
                      coachVoicePreference
                    }
                    onChange={patchCoachSettings}
                  />
                </div>
              </details>

              {currentExercise ? (
                <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-3 sm:rounded-[2rem] sm:p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-200">
                        Live Set Board
                      </div>

                      <div className="mt-1 text-lg font-black text-white">
                        Planned and completed sets
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setDetailsOpen(
                          (previous) => !previous
                        )
                      }
                      className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-black text-slate-200"
                    >
                      {detailsOpen
                        ? "Hide Details"
                        : "Info: Set and Exercise"}
                    </button>
                  </div>
                  {detailsOpen ? (
                    <div className="mt-3">
                      <SetHistory
                      exercise={currentExercise}
                      targetControlsRef={
                        targetControlsRef
                      }
                      onTargetChange={
                        patchCurrentTarget
                      }
                      onUpdateSet={(
                        setId,
                        field,
                        value
                      ) =>
                        setSession(
                          updateSetField(
                            session,
                            currentExercise.id,
                            setId,
                            field,
                            value
                          )
                        )
                      }
                      onRemoveSet={(setId) =>
                        setSession(
                          removeSetFromExercise(
                            session,
                            currentExercise.id,
                            setId
                          )
                        )
                      }
                    />

                    </div>
                  ) : (
                    <div className="mt-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-black text-white">
                            Set log
                          </div>
                          <div className="mt-0.5 text-[10px] text-slate-500">
                            Tap a completed set to correct reps, weight, or effort.
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDetailsOpen(true)}
                          className="rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2 text-[10px] font-black text-emerald-100"
                        >
                          Edit Sets
                        </button>
                      </div>

                      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                        {Array.from(
                          {
                            length: Math.max(
                              Number(currentExercise.planned_sets || 1),
                              (currentExercise.set_logs || []).length
                            ),
                          },
                          (_, index) => {
                            const log =
                              (currentExercise.set_logs || [])[index];
                            const isCurrent =
                              !log &&
                              index ===
                                (currentExercise.set_logs || []).length;
                            const reps =
                              log?.actual_reps ??
                              log?.reps ??
                              "";
                            const weight =
                              log?.actual_weight ??
                              log?.weight ??
                              "";

                            return (
                              <button
                                key={log?.id || `set-chip-${index + 1}`}
                                type="button"
                                onClick={() =>
                                  log
                                    ? setDetailsOpen(true)
                                    : null
                                }
                                className={cx(
                                  "min-w-[88px] rounded-xl border px-2.5 py-2 text-center transition",
                                  log
                                    ? "border-lime-300/25 bg-lime-300/10 text-lime-100"
                                    : isCurrent
                                    ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-100"
                                    : "border-white/10 bg-white/[0.03] text-slate-500"
                                )}
                              >
                                <div className="text-[9px] font-black uppercase tracking-[0.1em] opacity-70">
                                  Set {index + 1}
                                </div>
                                <div className="mt-0.5 whitespace-nowrap text-xs font-black">
                                  {log
                                    ? `${reps || "-"} x ${formatLoad(weight)}`
                                    : isCurrent
                                    ? "Current"
                                    : "Planned"}
                                </div>
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  )}

                  {detailsOpen ? (
                    <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <ScoreSelect
                          label="Exercise Pain"
                          value={
                            currentExercise.pain_score ??
                            ""
                          }
                          onChange={(value) =>
                            patchExercise(
                              "pain_score",
                              value
                            )
                          }
                          options={[
                            "0",
                            "1",
                            "2",
                            "3",
                            "4",
                            "5",
                          ]}
                        />

                        <ScoreSelect
                          label="Difficulty"
                          value={
                            currentExercise.difficulty_score ||
                            ""
                          }
                          onChange={(value) =>
                            patchExercise(
                              "difficulty_score",
                              value
                            )
                          }
                          options={[
                            "Easy",
                            "Medium",
                            "Hard",
                            "Max",
                          ]}
                        />
                      </div>

                      <label className="block">
                        <div className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">
                          Substitute exercise
                        </div>

                        <input
                          value={
                            currentExercise.substitute_name ||
                            ""
                          }
                          onChange={(event) =>
                            setSession(
                              markExerciseSubstituted(
                                session,
                                currentExercise.id,
                                event.target.value
                              )
                            )
                          }
                          placeholder="Enter replacement exercise"
                          className="mt-2 h-11 w-full rounded-2xl border border-white/10 bg-slate-950 px-3 text-sm font-bold text-white outline-none"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() =>
                          setSession(
                            markExerciseSkipped(
                              session,
                              currentExercise.id
                            )
                          )
                        }
                        className={cx(
                          "w-full rounded-2xl border px-4 py-3 text-sm font-black",
                          currentExercise.skipped
                            ? "border-lime-300/25 bg-lime-300/10 text-lime-100"
                            : "border-rose-300/25 bg-rose-300/10 text-rose-100"
                        )}
                      >
                        {currentExercise.skipped
                          ? "Undo Skip"
                          : "Skip Exercise"}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="rounded-[1.5rem] border border-white/10 bg-black/20 p-3 sm:rounded-[2rem] sm:p-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() =>
                      setSession(
                        toggleSessionPause(session)
                      )
                    }
                    disabled={isCompleted}
                    className="h-11 rounded-2xl border border-white/10 bg-white/[0.04] text-sm font-black text-white disabled:opacity-40"
                  >
                    {session.paused
                      ? "Resume"
                      : "Pause"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSession(
                        toggleRestTimer(session)
                      )
                    }
                    disabled={
                      isCompleted ||
                      session.set_active
                    }
                    className={cx(
                      "h-11 rounded-2xl border text-sm font-black disabled:opacity-40",
                      session.rest_active
                        ? "border-amber-300/25 bg-amber-300/10 text-amber-100"
                        : "border-emerald-300/25 bg-emerald-300/10 text-emerald-100"
                    )}
                  >
                    {session.rest_active
                      ? "Stop Rest"
                      : "Start Rest"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setReviewMode(true)
                    }
                    disabled={
                      isCompleted ||
                      session.set_active
                    }
                    className="h-11 rounded-2xl border border-lime-300/25 bg-lime-300/10 text-sm font-black text-lime-100 disabled:opacity-40"
                  >
                    Finish Workout
                  </button>

                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="h-11 rounded-2xl border border-white/10 bg-white/[0.04] text-sm font-black text-slate-200"
                  >
                    Close
                  </button>
                </div>
              </div>

                  </div>
                </details>
              ):null}
            </div>
          )}
        </main>

        {false && session &&
        warmupReady &&
        !reviewMode &&
        !isCompleted ? (
          <div className="absolute inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#020617]/96 px-2 pb-[calc(env(safe-area-inset-bottom)+0.55rem)] pt-2 backdrop-blur-xl">
            {session.pending_set_logging ? (
              <div className="mx-auto mb-2 max-w-4xl rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-center text-[10px] font-black text-amber-100">
                Set complete — finish logging before starting another set.
              </div>
            ) : null}

            <div className="mx-auto grid max-w-4xl grid-cols-[0.72fr_0.72fr_1.5fr_0.72fr_0.9fr] gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() =>
                  setSession(
                    toggleSessionPause(session)
                  )
                }
                className="h-12 rounded-2xl border border-white/10 bg-white/[0.04] px-1 text-[10px] font-black text-slate-200 sm:text-xs"
              >
                {session.paused ? "Resume" : "Pause"}
              </button>

              <button
                type="button"
                onClick={replayExerciseCue}
                className="h-12 rounded-2xl border border-fuchsia-300/20 bg-fuchsia-300/10 px-1 text-[10px] font-black text-fuchsia-100 sm:text-xs"
              >
                Replay
              </button>

              <button
                type="button"
                onClick={
                  session.set_active
                    ? requestCompleteSet
                    : startSet
                }
                disabled={
                  session.paused ||
                  session.rest_active ||
                  session.pending_set_logging ||
                  savingSet
                }
                className={cx(
                  "h-12 rounded-2xl border px-1 text-xs font-black disabled:opacity-45 sm:text-sm",
                  session.set_active
                    ? "border-fuchsia-300/30 bg-fuchsia-300/15 text-fuchsia-100"
                    : "border-lime-300/35 bg-lime-300/20 text-lime-100"
                )}
              >
                {session.pending_set_logging
                  ? "Log Set"
                  : session.set_active
                  ? isTimedExercise
                    ? "Finish Timer"
                    : "Finish Set"
                  : session.rest_active
                  ? `Rest ${formatSeconds(
                      session.rest_remaining_seconds
                    )}`
                  : isTimedExercise
                  ? "Start Timer"
                  : "Start Set"}
              </button>

              <button
                type="button"
                onClick={() =>
                  moveExercise(
                    Math.min(
                      totalExercises - 1,
                      (session.current_exercise_index || 0) + 1
                    )
                  )
                }
                disabled={
                  session.set_active ||
                  session.pending_set_logging ||
                  (session.current_exercise_index || 0) >=
                    totalExercises - 1
                }
                className="h-12 rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-1 text-[10px] font-black text-emerald-100 disabled:opacity-35 sm:text-xs"
              >
                Next
              </button>

              <button
                type="button"
                onClick={() => setReviewMode(true)}
                disabled={
                  session.set_active ||
                  session.pending_set_logging ||
                  savingSet
                }
                className="h-12 rounded-2xl border border-amber-300/25 bg-amber-300/10 px-1 text-[10px] font-black text-amber-100 disabled:opacity-35 sm:text-xs"
              >
                Finish
              </button>
            </div>
          </div>
        ) : null}

        {changeWorkoutOpen ? (
          <div className="fixed inset-0 z-[160] flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center">
            <button
              type="button"
              aria-label="Cancel changing workout"
              onClick={() => setChangeWorkoutOpen(false)}
              className="absolute inset-0"
            />

            <section className="relative z-[161] w-full max-w-lg rounded-[2rem] border border-rose-300/25 bg-[#080b09] p-4 shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-5">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-rose-200">
                Change Workout
              </div>

              <h3 className="mt-2 text-2xl font-black text-white">
                Choose a different workout?
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-400">
                This will discard the current unfinished session and return you to Health so you can select Push, Pull, Legs, Cardio, recovery, or another saved workout.
              </p>

              <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.08] p-3 text-xs font-bold leading-5 text-amber-100">
                Completed sets in this unfinished session will not be added to workout history. Use Finish Workout when you want to preserve logged work.
              </div>

              <div className="mt-4 grid grid-cols-[0.85fr_1.15fr] gap-2">
                <button
                  type="button"
                  onClick={() => setChangeWorkoutOpen(false)}
                  className="h-12 rounded-2xl border border-white/10 bg-white/[0.04] text-sm font-black text-white"
                >
                  Keep Current
                </button>

                <button
                  type="button"
                  onClick={confirmChangeWorkout}
                  className="h-12 rounded-2xl border border-rose-300/30 bg-rose-300/15 text-sm font-black text-rose-100"
                >
                  Discard and Change
                </button>
              </div>
            </section>
          </div>
        ) : null}


        {conversationView && session && !isCompleted && !reviewMode && <div className="shrink-0 border-t border-[#805b49]/60 bg-[#130f0d] p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-lg">
            {voiceError && <p className="mb-2 text-xs text-amber-200">{voiceError}</p>}
            <div className="mb-2 flex items-center justify-between gap-2 text-xs text-[#e2b5a0]"><button type="button" onClick={toggleCoachAudio}>{guidedEnabled?"Local guide active":coachAudioMode==="off"?"Unmute trainer":"Mute trainer"}</button><label><input type="checkbox" checked={adaptiveEnabled} disabled={followMyLead} onChange={event=>{const enabled=event.target.checked;setSnapshot?.(previous=>({...previous,adaptive_coaching_enabled:enabled}));}}/> Adaptive targets</label></div>
            <form onSubmit={event=>{event.preventDefault();submitAskSync(askSyncDraft);}} className="grid grid-cols-[44px_1fr_44px] gap-2"><button type="button" onClick={voiceListening?finishVoiceListening:startVoiceListening} aria-label="Talk to trainer" className="h-11 rounded-xl border border-[#805b49]">{voiceListening?"■":"🎙️"}</button><input value={askSyncDraft} onChange={event=>setAskSyncDraft(event.target.value)} placeholder="Talk to your trainer…" className="h-11 min-w-0 rounded-xl border border-[#805b49] bg-black/30 px-3 text-base text-white"/><button type="submit" aria-label="Send" className="h-11 rounded-xl bg-[#c58f77] font-black text-black">↑</button></form>
          </div>
        </div>}
        {!conversationView && !isCompleted && !reviewMode && warmupReady && currentExercise ? (
          <div className="health-workout-action-dock fixed bottom-0 left-1/2 z-[145] w-[calc(100%-1rem)] max-w-md -translate-x-1/2 rounded-[1.4rem] border border-[#39ff88]/25 bg-[#020403]/96 p-2 shadow-[0_0_30px_rgba(57,255,136,0.12),0_18px_50px_rgba(0,0,0,0.62)] backdrop-blur-xl lg:bottom-4">
            {countdownSeconds > 0 ? (
              <div className="mb-2 flex h-16 items-center justify-center rounded-2xl border border-[#65ff9a]/45 bg-[#39ff88]/10 text-4xl font-black text-[#8affb4]">
                {countdownSeconds}
              </div>
            ) : null}

            <div className="grid grid-cols-[44px_1fr_44px_44px] gap-2">
              <button type="button" onClick={() => setSession(toggleSessionPause(session))} aria-label={session?.paused ? "Resume workout" : "Pause workout"} className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-lg text-white">
                {session?.paused ? "▶" : "⏸"}
              </button>

              <button
                type="button"
                onClick={session?.set_active ? requestCompleteSet : startSet}
                disabled={session?.paused || session?.rest_active || session?.pending_set_logging || savingSet || countdownSeconds > 0}
                className="h-11 rounded-xl border border-[#65ff9a]/70 bg-[#39ff88] px-3 text-sm font-black uppercase tracking-[0.08em] text-black shadow-[0_0_18px_rgba(57,255,136,0.32)] disabled:opacity-45"
              >
                {countdownSeconds > 0
                  ? `Starting ${countdownSeconds}`
                  : session?.set_active
                  ? "✓ Finish Set"
                  : session?.rest_active
                  ? `Rest ${formatSeconds(session.rest_remaining_seconds)}`
                  : "▶ Start Set"}
              </button>

              <button type="button" onClick={toggleCoachAudio} aria-label={coachAudioMode === "off" ? "Enable coach audio" : "Mute coach audio"} className="flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-lg text-white">
                {coachAudioMode === "off" ? "🔇" : "🔊"}
              </button>

              <button type="button" onClick={() => setAskSyncOpen(true)} aria-label="Ask SYNC" className="flex h-11 items-center justify-center rounded-xl border border-[#39ff88]/35 bg-[#39ff88]/10 text-lg">
                ✦
              </button>
            </div>

            <button type="button" onClick={()=>setQueueOpen(true)} className="mt-2 w-full rounded-xl border border-white/15 py-2 text-xs font-bold text-white">Workout log · Change exercise order</button>
          </div>
        ) : null}

        {queueOpen && session && <div className="fixed inset-0 z-[2147483200] flex items-end justify-center bg-black/60 p-3" role="dialog" aria-modal="true" aria-label="Live workout log">
          <div className="flex max-h-[75dvh] w-full max-w-md flex-col rounded-2xl border border-[#805b49] bg-[#171310] p-3 text-white" style={{marginBottom:"env(safe-area-inset-bottom)"}}>
            <div className="flex items-center justify-between gap-2"><strong>Workout log</strong><button type="button" onClick={()=>setQueueOpen(false)} aria-label="Close workout log" className="p-3">✕</button></div>
            <p className="mb-2 text-xs text-[#e2b5a0]">Select an unfinished exercise to do next. Completed sets stay recorded.</p>
            <div className="min-h-0 overflow-y-auto space-y-2">
              {(session.exercises || []).map((e,index)=><div key={e.id} className="rounded-xl border border-[#805b4966] p-3">
                <div className="flex items-center justify-between gap-2"><div><strong>{e.substitute_name || e.name}</strong><div className="text-xs text-[#e2b5a0]">{e.completed?"Complete":e.skipped?"Skipped":index===session.current_exercise_index?"Current":"Pending"} · {(e.set_logs||[]).length}/{e.planned_sets} sets</div></div>
                {!e.completed&&!e.skipped&&index!==session.current_exercise_index&&<button type="button" disabled={session.set_active||session.pending_set_logging||session.rest_active||savingSet||countdownSeconds>0} onClick={()=>{moveExercise(index);setQueueOpen(false);}} className="rounded-lg bg-[#c58f77] px-3 py-2 text-xs font-bold text-black disabled:opacity-40">Do next</button>}</div>
                {(e.set_logs||[]).map((l,j)=><div key={l.id||j} className="mt-1 text-xs text-slate-300">Set {j+1}: {l.actual_reps??l.reps??"—"} · {l.actual_weight??l.weight??"—"} {l.weight_unit||e.weight_unit||""}</div>)}
              </div>)}
            </div>
          </div>
        </div>}
        <AskSyncCoachSheet
          open={askSyncOpen}
          listening={voiceListening}
          transcript={voiceTranscript}
          error={voiceError}
          messages={askSyncMessages}
          draft={askSyncDraft}
          audioEnabled={coachAudioMode !== "off"}
          autoStart={autoStartSets}
          onDraftChange={setAskSyncDraft}
          onSend={submitAskSync}
          onListen={startVoiceListening}
          onClose={() => {
            finishVoiceListening();
            stopWorkoutCoachAudio();
            setAskSyncOpen(false);
          }}
          onToggleAudio={toggleCoachAudio}
          onToggleAutoStart={toggleAutoStartSets}
        />

        <LiveWorkoutAdaptationDrawer
          open={!!adaptationMode}
          onClose={() => setAdaptationMode("")}
          mode={adaptationMode}
          userLed={followMyLead}
          session={session}
          currentExercise={currentExercise}
          onSelect={selectAdaptiveExercise}
        />

        <SetCompletionSheet
          open={setCheckInOpen}
          exercise={currentExercise}
          durationSeconds={
            pendingSetDurationSeconds ||
            session?.current_set_seconds ||
            0
          }
          restActive={!!session?.rest_active}
          restRemainingSeconds={
            session?.rest_remaining_seconds || 0
          }
          suggestion={currentSuggestion}
          userLed={followMyLead || readReportedReps(session)!==null}
          initialReportedReps={readReportedReps(session)}
          saving={savingSet}
          onCancel={() => {
            setSetCheckInOpen(false);
            setFinishMessage(
              "Set logging is still required. Reopen the log before continuing."
            );
          }}
          onSave={saveTimedSet}
        />
      </section>
    </div>, document.body
  );
}
