// src/components/customer-health/healthWorkoutRecoveryGuard.js
import { dayDistance, localYmd } from "./healthWorkoutDateLifecycle.js";

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function sessionYmd(session = {}) {
  const stamp = session.finished_at || session.completed_at || session.started_at;
  if (stamp) {
    const date = new Date(stamp);
    if (Number.isFinite(date.getTime())) return localYmd(date);
  }
  return String(session.completed_ymd || session.ymd || session.scheduled_ymd || "").slice(0,10);
}

function exerciseNames(workout = {}) {
  return (Array.isArray(workout?.exercises) ? workout.exercises : [])
    .map((exercise) =>
      normalize(
        exercise?.substitute_name ||
          exercise?.name ||
          exercise?.exercise_name ||
          exercise?.title
      )
    )
    .filter(Boolean);
}

const FOCUS_RULES = [
  ["chest", ["chest", "bench", "pec", "push-up", "push up", "fly", "incline press", "decline press"]],
  ["back", ["back", "lat ", "pulldown", "pull-down", "row", "face pull", "rear delt"]],
  ["shoulders", ["shoulder", "overhead press", "lateral raise", "front raise", "arnold press", "delt"]],
  ["biceps", ["bicep", "curl", "preacher"]],
  ["triceps", ["tricep", "pushdown", "skull crusher", "extension"]],
  ["quads", ["quad", "squat", "leg press", "leg extension", "lunge", "split squat"]],
  ["hamstrings", ["hamstring", "leg curl", "romanian deadlift", "rdl"]],
  ["glutes", ["glute", "hip thrust", "bridge"]],
  ["calves", ["calf", "calves"]],
  ["core", ["core", "ab", "plank", "sit-up", "sit up", "crunch", "dead bug"]],
  ["conditioning", ["cardio", "hiit", "tabata", "bike", "treadmill", "run", "walk", "conditioning"]],
];

export function workoutFocus(workout = {}) {
  const text = [
    normalize(workout?.workout_name || workout?.name || workout?.title),
    normalize(workout?.subtitle || workout?.focus || workout?.muscle_focus),
    ...exerciseNames(workout),
  ].join(" ");

  const result = new Set();
  FOCUS_RULES.forEach(([focus, terms]) => {
    if (terms.some((term) => new RegExp("(?:^|[^a-z0-9])" + term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\if (terms.some((term) => text.includes(term)))") + "(?:$|[^a-z0-9])").test(text))) result.add(focus);
  });

  if (/\bpush\b/.test(text)) {
    result.add("chest");
    result.add("shoulders");
    result.add("triceps");
  }
  if (/\bpull\b/.test(text)) {
    result.add("back");
    result.add("biceps");
  }
  if (/\b(lower|legs|leg day)\b/.test(text)) {
    result.add("quads");
    result.add("hamstrings");
    result.add("glutes");
  }

  return [...result];
}

export function actualWorkoutFocus(session = {}) {
  if (!Array.isArray(session.exercises)) return workoutFocus(session);
  const performed = session.exercises.filter(exercise => {
    const logs = Array.isArray(exercise.set_logs) ? exercise.set_logs : [];
    return logs.some(log => log && log.completed !== false && !["planned","skipped"].includes(log.status) && !["warmup","warm-up"].includes(normalize(log.set_type)) && (Number(log.actual_reps ?? log.reps) > 0 || Number(log.actual_duration_seconds ?? log.duration_seconds ?? log.set_duration_seconds) > 0));
  });
  return workoutFocus({exercises:performed});
}

function completedWorkouts(history, today) {
  return (Array.isArray(history) ? history : [])
    .map(entry => ({ ...entry, ...(entry?.session || {}) }))
    .filter(session => {
      const status = normalize(session.status || session.lifecycle_status);
      if (["active","paused","planned","skipped","cancelled","canceled"].includes(status)) return false;
      return ["completed","partial"].includes(status) || session.completed === true || (!status && Boolean(session.finished_at || session.completed_at));
    })
    .map(session => ({ session, ymd: sessionYmd(session) }))
    .filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.ymd) && row.ymd <= today)
    .sort((a,b) => b.ymd.localeCompare(a.ymd) ||
      (Date.parse(b.session.finished_at || b.session.completed_at || "") || 0) -
      (Date.parse(a.session.finished_at || a.session.completed_at || "") || 0));
}

export function latestCompletedWorkout(history = [], today = localYmd()) {
  return completedWorkouts(history, today)[0]?.session || null;
}

export function evaluateRecentMuscleConflict({
  proposedWorkout, history = [], today = localYmd(), recoveryWindowDays = 1,
} = {}) {
  const proposedFocus = proposedWorkout ? workoutFocus(proposedWorkout) : [];
  const rows = completedWorkouts(history, today).filter(row => {
    const age = dayDistance(row.ymd, today);
    return age >= 0 && age <= recoveryWindowDays;
  });
  const recentFocus = [...new Set(rows.flatMap(row => actualWorkoutFocus(row.session)))];
  const overlap = proposedFocus.filter(focus => recentFocus.includes(focus));
  const recentWorkout = rows[0]?.session || null;
  return {
    conflict: overlap.length > 0, recentWorkout, overlap, proposedFocus, recentFocus,
    recentYmd: rows[0]?.ymd || "",
    ageDays: rows.length ? dayDistance(rows[0].ymd, today) : null,
  };
}

export function chooseRecoverySafeWorkout({
  proposedWorkout,
  candidates = [],
  history = [],
  today = localYmd(),
} = {}) {
  const evaluation = evaluateRecentMuscleConflict({
    proposedWorkout,
    history,
    today,
  });

  if (!evaluation.conflict) {
    return {
      workout: proposedWorkout,
      revised: false,
      reason: "",
      evaluation,
    };
  }

  const alternate = [...(Array.isArray(candidates) ? candidates : [])]
    .filter((item) => item && item !== proposedWorkout)
    .filter((item) => item?.workout_name || item?.name || item?.title)
    .find((item) => {
      const focus = workoutFocus(item);
      return focus.length > 0 && !focus.some((muscle) => evaluation.recentFocus.includes(muscle));
    });

  const overlapLabel = evaluation.overlap.join(", ");

  if (alternate) {
    return {
      workout: {
        ...alternate,
        ai_revised_from_workout_name:
          proposedWorkout?.workout_name || proposedWorkout?.name || proposedWorkout?.title || "Scheduled workout",
        ai_revision_reason: `You trained ${overlapLabel} across recent sessions, so SYNC moved to a recovery-safe session.`,
        ai_revised: true,
      },
      revised: true,
      reason: `You trained ${overlapLabel} recently. SYNC selected a different muscle focus so that work can recover.`,
      evaluation,
    };
  }

  return {
    workout: proposedWorkout,
    revised: true,
    needsRebuild: true,
    reason: `You trained ${overlapLabel} recently, and the current plan does not contain a recovery-safe alternate. SYNC recommends rebuilding today's session before you start.`,
    evaluation,
  };
}
