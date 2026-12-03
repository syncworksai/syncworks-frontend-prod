// src/components/customer-health/WorkoutFocusCompactPanel.jsx
import React, { useMemo, useState, useEffect } from "react";
import WorkoutFocusDrawer from "./WorkoutFocusDrawer";

const TIMER_PREFS_KEY = "syncworks_health_workout_timer_preferences_v3";

function safeNumber(value, fallback = 0) {
  const parsed = Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : fallback;
}

function cleanText(value, fallback = "") {
  const text = String(value ?? "").trim();
  if (!text) return fallback;
  if (/[ÃÂ�]|â€|â€”|â€“/.test(text)) return fallback;
  return text;
}

function formatLoad(value, fallback = "—") {
  const text = cleanText(value, "");
  if (!text) return fallback;
  if (/^(bw|bodyweight|body weight)$/i.test(text)) return "BW";
  const numeric = safeNumber(text, NaN);
  return Number.isFinite(numeric) ? `${numeric} lb` : text;
}

function slugify(value) {
  return String(value || "exercise")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function exerciseImageSlug(name) {
  const slug = slugify(name);
  const aliases = [
    [/bench|chest-press/, "bench-press"],
    [/deadlift|romanian-deadlift|rdl/, "deadlift"],
    [/squat/, "squat"],
    [/push-up|pushup/, "push-up"],
    [/leg-press/, "leg-press"],
    [/leg-curl|hamstring-curl/, "leg-curl"],
    [/shoulder-press|overhead-press/, "shoulder-press"],
    [/lat-pulldown|pulldown/, "lat-pulldown"],
    [/seated-row|cable-row/, "seated-row"],
    [/biceps-curl|bicep-curl|curl/, "biceps-curl"],
    [/triceps-pushdown|tricep-pushdown/, "triceps-pushdown"],
    [/chest-fly|pec-fly|cable-fly/, "chest-fly"],
    [/lateral-raise/, "lateral-raise"],
    [/calf-raise/, "calf-raise"],
    [/plank/, "plank"],
    [/sit-up|situp/, "sit-up"],
    [/leg-extension/, "leg-extension"],
  ];
  return aliases.find(([pattern]) => pattern.test(slug))?.[1] || slug;
}

function isBodyweightExercise(name) {
  return /push[- ]?up|plank|sit[- ]?up|bodyweight|air squat|walking lunge|burpee/i.test(String(name || ""));
}

function clickLegacyWorkoutControl(label) {
  if (typeof document === "undefined") return false;
  const root = document.querySelector(".health-active-workout-root");
  if (!root) return false;
  const target = String(label || "").trim().toLowerCase();
  const button = [...root.querySelectorAll("button")].find((node) => {
    const text = String(node.textContent || "").trim().replace(/\s+/g, " ").toLowerCase();
    return text === target || text.includes(target);
  });
  if (!button || button.disabled) return false;
  button.click();
  return true;
}

function readTimerPreferences() {
  if (typeof window === "undefined") {
    return { mode: "standard", restSeconds: 60, workSeconds: 40, rounds: 8 };
  }
  try {
    return {
      mode: "standard",
      restSeconds: 60,
      workSeconds: 40,
      rounds: 8,
      ...JSON.parse(window.localStorage.getItem(TIMER_PREFS_KEY) || "{}"),
    };
  } catch {
    return { mode: "standard", restSeconds: 60, workSeconds: 40, rounds: 8 };
  }
}

function RecommendationBanner({ suggestion, hasHistory, onUse, onKeep, onAdjust }) {
  const action = String(suggestion?.action || "").toLowerCase();
  const proposedWeight = suggestion?.weight ?? suggestion?.next_weight ?? "";
  const proposedReps = suggestion?.reps ?? suggestion?.next_reps ?? "";
  const isProgress = ["increase", "progress", "advance"].includes(action);
  const isDecrease = ["decrease", "reduce", "protect"].includes(action);
  const isHold = !action || ["hold", "repeat", "maintain"].includes(action);

  const label = !hasHistory
    ? "Establish today's baseline"
    : isProgress
    ? "Increase next set"
    : isDecrease
    ? "Reduce next set"
    : isHold
    ? "Hold this target"
    : "SYNC recommendation";

  const tone = isProgress && hasHistory
    ? "border-lime-300/30 bg-lime-300/[0.08] text-lime-100"
    : isDecrease && hasHistory
    ? "border-amber-300/30 bg-amber-300/[0.08] text-amber-100"
    : "border-[#9e6e56]/40 bg-[#291d17] text-[#e2b5a0]";

  const reason = !hasHistory
    ? "Complete a clean working set first. SYNC will use your reps and effort to tell you whether to increase, hold, or reduce the next set."
    : suggestion?.reason || (isHold
      ? "Stay with the current target until your completed reps and effort support a clean increase."
      : "SYNC is using your completed reps, effort and previous performance to guide the next set.");

  return (
    <div className={`mt-2 rounded-xl border p-2.5 ${tone}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[8px] font-black uppercase tracking-[0.14em] opacity-80">SYNC set intelligence</div>
          <div className="mt-0.5 text-xs font-black">{label}</div>
          <div className="mt-1 text-[10px] leading-4 text-slate-300">{reason}</div>
        </div>
        {hasHistory ? (
          <div className="shrink-0 rounded-lg border border-white/10 bg-black/25 px-2 py-1.5 text-right">
            <div className="text-[7px] font-black uppercase tracking-wider text-slate-500">Next</div>
            <div className="mt-0.5 text-[11px] font-black text-white">
              {proposedWeight !== "" ? formatLoad(proposedWeight, "Current") : "Current load"}
              {proposedReps !== "" ? ` × ${proposedReps}` : ""}
            </div>
          </div>
        ) : null}
      </div>
      {hasHistory ? (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          <button type="button" onClick={() => onKeep?.(suggestion)} className="h-9 rounded-lg border border-white/10 bg-white/[0.04] text-[9px] font-black text-slate-200">Keep</button>
          <button type="button" onClick={() => onUse?.(suggestion)} className="h-9 rounded-lg border border-lime-300/30 bg-lime-300/15 text-[9px] font-black text-lime-100">Use SYNC</button>
          <button type="button" onClick={() => onAdjust?.(suggestion)} className="h-9 rounded-lg border border-[#9e6e56]/40 bg-[#291d17] text-[9px] font-black text-[#e2b5a0]">Adjust</button>
        </div>
      ) : (
        <button type="button" onClick={() => onAdjust?.(suggestion)} className="mt-2 h-9 w-full rounded-lg border border-[#9e6e56]/40 bg-[#291d17] text-[9px] font-black text-[#e2b5a0]">Set starting load</button>
      )}
    </div>
  );
}

export default function WorkoutFocusCompactPanel({
  session,
  currentExercise,
  formatSeconds,
  suggestion,
  audioOn,
  manualMode = false,
  onStartSet,
  onFinishSet,
  onStopRest,
  onPause,
  onToggleAudio,
  onAskSync,
  onEndWorkout,
  onModify,
  onSkipExercise,
  onReplay,
  onUseRecommendation,
  onKeepCurrent,
  onAdjustManually,
}) {
  const [drawerMode, setDrawerMode] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [timerPreferences, setTimerPreferences] = useState(readTimerPreferences);
  const exercises = Array.isArray(session?.exercises) ? session.exercises : [];
  const setLogs = Array.isArray(currentExercise?.set_logs) ? currentExercise.set_logs : [];
  const plannedSets = Math.max(1, safeNumber(currentExercise?.planned_sets, 1));
  const setNumber = Math.min(setLogs.length + 1, plannedSets);
  const totalPlannedSets = exercises.reduce((sum, exercise) => sum + Math.max(0, safeNumber(exercise?.planned_sets, 0)), 0);
  const completedSets = exercises.reduce((sum, exercise) => sum + (Array.isArray(exercise?.set_logs) ? exercise.set_logs.length : 0), 0);
  const allSetsComplete = Boolean(totalPlannedSets > 0 && completedSets >= totalPlannedSets);
  const exerciseName = cleanText(currentExercise?.substitute_name || currentExercise?.name, "Exercise");
  const reps = cleanText(currentExercise?.current_target_reps || currentExercise?.planned_reps, "—");
  const weight = currentExercise?.current_target_weight || currentExercise?.planned_weight || "";
  const timed = /\b(?:sec(?:onds?)?|min(?:utes?)?)\b/i.test(reps) || currentExercise?.tracking_type === "timed";
  const previousSets = currentExercise?.previous_performance?.last_sets || currentExercise?.previous_working_sets || currentExercise?.last_working_sets || currentExercise?.exercise_memory?.working_sets || [];
  const previousSet = Array.isArray(previousSets) ? previousSets[previousSets.length - 1] : null;
  const hasHistory = Boolean(previousSet || setLogs.length);
  const explicitImage = currentExercise?.image_url || currentExercise?.hero_image || currentExercise?.image || currentExercise?.demo_image || "";
  const canonicalSlug = exerciseImageSlug(exerciseName);
  useEffect(()=>setImageFailed(false),[exerciseName]);
  const fallbackImage = `/health/exercises/${canonicalSlug}/${canonicalSlug}-hero.png`;
  const image = "/jarvis-avatars/sarahgym1.png";
  const loadLabel = timed ? "—" : weight
    ? formatLoad(weight)
    : isBodyweightExercise(exerciseName)
    ? "BW"
    : "Set load";

  const workoutProgress = useMemo(() => {
    const resolved = exercises.filter((exercise) => exercise?.skipped || (exercise?.set_logs || []).length >= safeNumber(exercise?.planned_sets, 0)).length;
    return { resolved, total: exercises.length, percent: exercises.length ? Math.round((resolved / exercises.length) * 100) : 0 };
  }, [exercises]);

  function updateTimer(patch) {
    const next = { ...timerPreferences, ...patch };
    setTimerPreferences(next);
    try { window.localStorage.setItem(TIMER_PREFS_KEY, JSON.stringify(next)); } catch { /* best effort */ }
  }

  function stopRestNow() {
    if (onStopRest) {
      onStopRest();
      return;
    }
    clickLegacyWorkoutControl("Stop Rest");
  }

  function openSwapNow() {
    setDrawerMode("");
    onModify?.();
    window.setTimeout(() => clickLegacyWorkoutControl("Swap Exercise"), 60);
  }

  function skipCurrentNow() {
    setDrawerMode("");
    if (onSkipExercise) {
      onSkipExercise();
      return;
    }
    onModify?.();
    window.setTimeout(() => clickLegacyWorkoutControl("Skip Exercise"), 60);
  }

  if (!session || !currentExercise) return null;

  const primaryLabel = session.pending_set_logging
    ? "Log Set"
    : session.set_active
    ? (timed ? "Finish Timer" : "Finish Set")
    : session.rest_active
    ? `End Rest · ${formatSeconds(session.rest_remaining_seconds)}`
    : (timed ? "Start Timer" : "Start Set");

  function primaryAction() {
    if (session.pending_set_logging || session.set_active) {
      onFinishSet?.();
      return;
    }
    if (session.rest_active) {
      stopRestNow();
      return;
    }
    onStartSet?.();
  }

  return (
    <>
      <section id="health-workout-command-center" className="overflow-hidden rounded-[1.15rem] border border-[#9e6e56]/40 bg-[#17110f] shadow-[0_14px_42px_rgba(0,0,0,0.38)]">
        <div className="border-b border-white/8 px-3 py-2">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[7px] font-black uppercase tracking-[0.14em] text-[#c99b83]">{manualMode ? "FREE · MANUAL LOG" : "PREMIUM · AI COACH"}</div>
              <div className="mt-0.5 truncate text-[12px] font-black text-white">{cleanText(session.workout_name, "Workout")}</div>
            </div>
            <button type="button" onClick={onEndWorkout} disabled={session.set_active} className="h-8 rounded-lg border border-rose-300/20 bg-rose-300/8 px-3 text-[8px] font-black text-rose-100 disabled:opacity-35">Finish</button>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/8"><div className="h-full rounded-full bg-[#c58f77]" style={{ width: `${workoutProgress.percent}%` }} /></div>
            <div className="text-[7px] font-black text-slate-500">{workoutProgress.resolved}/{workoutProgress.total}</div>
          </div>
          <div className="mt-2 flex items-center justify-between gap-1">
            {exercises.map((exercise, index) => (
              <div key={exercise.id || `${exercise.name}-${index}`} className={`flex h-7 min-w-7 items-center justify-center rounded-full border text-xs font-bold ${index === safeNumber(session.current_exercise_index, 0) ? "border-[#c58f77] bg-[#523729] text-white" : "border-[#9e6e56]/40 bg-black/20 text-[#c99b83]"}`}>
                {(exercise.set_logs || []).length >= safeNumber(exercise.planned_sets,1) ? "✓" : index+1}
              </div>
            ))}
          </div>
        </div>

        <div key={currentExercise.id || exerciseName} className="syncfit-current-exercise p-2.5 pb-3 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[7px] font-black uppercase tracking-[0.13em] text-[#c99b83]">Exercise {safeNumber(session.current_exercise_index, 0) + 1} of {Math.max(1, exercises.length)}</div>
              <h2 className="mt-0.5 truncate text-[16px] font-black text-white">{exerciseName}</h2>
              <div className="mt-0.5 text-[9px] font-bold text-slate-400">Set {setNumber} of {plannedSets} · {session.pending_set_logging ? "Log your result" : session.rest_active ? "Recover before next set" : session.set_active ? "Complete your reps" : "Ready to train"}</div>
            </div>
            <button type="button" onClick={() => setDrawerMode("insight")} className="h-8 rounded-lg border border-[#9e6e56]/40 bg-[#291d17] px-3 text-[8px] font-black text-[#e2b5a0]">Info</button>
          </div>

          {image ? (
            <button type="button" onClick={() => setDrawerMode("insight")} className="mt-2 flex w-full items-start justify-center overflow-hidden rounded-xl border border-[#9e6e56]/35 bg-[#17110f]" style={{height:"clamp(112px, 22dvh, 190px)",padding:0}}>
              <img src={image} alt="SYNCFIT fitness coach" className="syncfit-coach-face" ref={node=>{if(node){for(const [k,v] of Object.entries({"width":"100%","height":"100%","object-fit":"contain","object-position":"center top","transform":"none","max-height":"100%"}))node.style.setProperty(k,v,"important");}}} style={{display:"block"}} />
            </button>
          ) : (
            <button type="button" onClick={() => setDrawerMode("insight")} className="mt-2 flex h-20 w-full items-center justify-center rounded-xl border border-dashed border-[#9e6e56]/40 bg-[#291d17] text-center text-[9px] font-bold text-slate-500">Exercise guide · tap for movement details</button>
          )}

          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <div className="rounded-lg border border-white/10 bg-black/25 p-1.5 text-center"><div className="text-[6px] font-black uppercase tracking-wider text-slate-500">{timed ? "Duration" : "Reps"}</div><div className="mt-0.5 text-[15px] font-black text-white">{reps}</div></div>
            <button type="button" onClick={() => onAdjustManually?.(suggestion)} className="rounded-lg border border-[#9e6e56]/40 bg-black/25 p-1.5 text-center"><div className="text-[6px] font-black uppercase tracking-wider text-slate-500">Load</div><div className="mt-0.5 text-[15px] font-black text-white">{loadLabel}</div></button>
            <button type="button" onClick={() => setDrawerMode("history")} className="rounded-lg border border-[#9e6e56]/40 bg-[#291d17] p-1.5 text-center"><div className="text-[6px] font-black uppercase tracking-wider text-[#c99b83]">Last</div><div className="mt-0.5 text-[9px] font-black text-[#e2b5a0]">{previousSet ? `${formatLoad(previousSet.actual_weight || previousSet.weight, "BW")} × ${cleanText(previousSet.actual_reps || previousSet.reps, "—")}` : "Baseline"}</div></button>
          </div>

          {!manualMode && !timed && <RecommendationBanner suggestion={suggestion} hasHistory={hasHistory} onUse={onUseRecommendation} onKeep={onKeepCurrent} onAdjust={onAdjustManually} />}

          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <button type="button" onClick={() => setDrawerMode("history")} className="h-8 rounded-lg border border-white/10 bg-white/[0.035] text-[8px] font-black text-slate-200">History</button>
            <button type="button" onClick={() => setDrawerMode("insight")} className="h-8 rounded-lg border border-white/10 bg-white/[0.035] text-[8px] font-black text-slate-200">Exercise</button>
            <button type="button" onClick={() => setDrawerMode("change")} disabled={session.set_active} className="h-8 rounded-lg border border-white/10 bg-white/[0.035] text-[8px] font-black text-slate-200 disabled:opacity-35">Change</button>
          </div>
          {allSetsComplete ? <button type="button" onClick={onEndWorkout} className="mt-2 h-11 w-full rounded-xl border border-lime-300/40 bg-lime-300 text-[10px] font-black uppercase tracking-[0.08em] text-black">End Workout and Review</button> : null}
        </div>
      </section>

      <div className="syncfit-compact-actions mt-2 rounded-xl border border-[#9e6e56]/40 bg-[#17110f] px-3 py-2">
        <div className="mx-auto grid max-w-xl grid-cols-[48px_1fr_48px] gap-1.5">
          <button type="button" onClick={onToggleAudio} className={`h-10 rounded-lg border text-[8px] font-black ${audioOn ? "border-[#9e6e56]/40 bg-[#291d17] text-[#e2b5a0]" : "border-white/10 bg-white/[0.04] text-slate-300"}`}>Audio<br />{audioOn ? "On" : "Off"}</button>
          <button type="button" onClick={primaryAction} disabled={session.paused} className={`h-11 rounded-xl border text-[11px] font-black uppercase tracking-[0.07em] shadow-[0_0_20px_rgba(34,211,238,0.18)] disabled:opacity-55 ${session.rest_active ? "border-amber-300/35 bg-amber-300/15 text-amber-100" : "border-[#9e6e56]/40 bg-[#95654e] text-white"}`}>{primaryLabel}</button>
          <button type="button" onClick={manualMode ? onFinishSet : onAskSync} className="h-10 rounded-lg border border-[#9e6e56]/40 bg-[#291d17] text-[10px] font-black text-[#e2b5a0]">{manualMode ? "Log" : "Ask"}<br />{manualMode ? "Set" : "SYNC"}</button>
        </div>
        <div className="mx-auto mt-0.5 flex max-w-xl items-center justify-between px-1 text-[10px] font-black uppercase tracking-[0.08em] text-[#c99b83]"><button type="button" onClick={onPause} className="py-1">{session.paused ? "Resume" : "Pause"}</button><button type="button" onClick={() => setDrawerMode("timer")} className="py-1">Timer</button><button type="button" onClick={() => setDrawerMode("more")} className="py-1">More</button></div>
      </div>

      <WorkoutFocusDrawer
        open={Boolean(drawerMode)}
        mode={drawerMode}
        exercise={currentExercise}
        session={session}
        suggestion={suggestion}
        timerPreferences={timerPreferences}
        onTimerPreferencesChange={updateTimer}
        onClose={() => setDrawerMode("")}
        onReplay={() => { onReplay?.(); setDrawerMode(""); }}
        onSwap={openSwapNow}
        onSkip={skipCurrentNow}
        onComeBackLater={skipCurrentNow}
        onFinish={() => { setDrawerMode(""); onEndWorkout?.(); }}
      />
    </>
  );
}
