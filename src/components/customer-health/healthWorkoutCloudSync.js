import {
  clearHealthActiveWorkout,
  getHealthActiveWorkout,
  getHealthWorkoutSessions,
  saveHealthActiveWorkout,
  saveHealthWorkoutSession,
} from "../../api/customerHealth";
import {
  annotateWorkoutDateLifecycle,
  shouldOfferPreviousWorkout,
} from "./healthWorkoutDateLifecycle";

import {getToken} from "../../api/client";
import {createLatestCheckpoint} from "./healthOwnedRecovery.mjs";
let lastPayload = "";
let payloadToken = "";
let inFlight = Promise.resolve();

function stableSerialize(value) {
  try {
    return JSON.stringify(value || {});
  } catch {
    return "";
  }
}

function plannerContext(plannerItem = {}, session = {}) {
  return {
    id: plannerItem?.id || session?.planner_item_id || "",
    workout_id: plannerItem?.workout_id || session?.workout_id || "",
    ymd: plannerItem?.ymd || session?.scheduled_ymd || session?.ymd || "",
  };
}

export function loadCloudWorkoutHistory(authToken = getToken()) {
  return getHealthWorkoutSessions(authToken);
}

export async function loadCloudActiveWorkout(authToken = getToken()) {
  const result = await getHealthActiveWorkout(authToken);
  return result?.active_workout || null;
}

export function queueCloudActiveWorkoutSave(
  session,
  plannerItem,
  { delay = 30000, authToken = getToken() } = {}
) {
  if (!session || session.status !== "active" || !authToken || getToken() !== authToken) return;
  if (payloadToken !== authToken) { checkpoints.clear(); lastPayload = ""; payloadToken = authToken; }

  const datedSession = annotateWorkoutDateLifecycle(
    {
      ...session,
      last_activity_at: new Date().toISOString(),
    },
    plannerContext(plannerItem, session)
  );
  const payload = {
    session: datedSession,
    plannerItemId:
      plannerItem?.id || session?.planner_item_id || "",
    workoutId:
      plannerItem?.workout_id || session?.workout_id || "",
  };
  const serialized = stableSerialize(payload);

  if (!serialized || serialized === lastPayload) return;
  lastPayload = serialized;

  checkpoints.queue({payload,authToken}, delay);
}
const checkpoints = createLatestCheckpoint({
  schedule:(fn,ms)=>window.setTimeout(fn,ms),
  cancel:timer=>window.clearTimeout(timer),
  deliver:({payload,authToken})=>{
    inFlight=inFlight.catch(()=>undefined).then(()=>{
      if (!authToken || getToken() !== authToken) return null;
      return saveHealthActiveWorkout(payload,authToken);
    }).catch(error=>{console.warn("Health active workout cloud checkpoint unavailable.",error); if(payloadToken===authToken)lastPayload="";});
  },
});

export function flushCloudActiveWorkoutSave(session, plannerItem, authToken = getToken()) {
  if (!session || session.status !== "active" || !authToken || getToken() !== authToken) {
    return Promise.resolve(null);
  }

  checkpoints.clear(); payloadToken = authToken;

  const datedSession = annotateWorkoutDateLifecycle(
    {
      ...session,
      last_activity_at: new Date().toISOString(),
    },
    plannerContext(plannerItem, session)
  );
  const payload = {
    session: datedSession,
    plannerItemId:
      plannerItem?.id || session?.planner_item_id || "",
    workoutId:
      plannerItem?.workout_id || session?.workout_id || "",
  };
  lastPayload = stableSerialize(payload);

  inFlight = inFlight
    .catch(() => undefined)
    .then(() => { if (getToken() !== authToken) throw new Error("Workout account changed."); return saveHealthActiveWorkout(payload,authToken); });

  return inFlight;
}

export async function saveCompletedWorkoutToCloud(session, authToken = getToken()) {
  if (!session) return null;

  const datedSession = annotateWorkoutDateLifecycle(session, {
    id: session?.planner_item_id,
    workout_id: session?.workout_id,
    ymd: session?.scheduled_ymd || session?.ymd,
  });
  if (!authToken || getToken() !== authToken) throw new Error("Workout account changed.");
  checkpoints.clear(); payloadToken = authToken;
  const result = await (inFlight = inFlight.catch(() => undefined).then(() => { if (getToken() !== authToken) throw new Error("Workout account changed."); return saveHealthWorkoutSession(datedSession,authToken); }));
  lastPayload = "";
  return result;
}

export async function archiveExpiredCloudWorkout(activeWorkout,authToken = getToken()) {
  const lifecycle = shouldOfferPreviousWorkout(activeWorkout);
  if (!lifecycle.expired || !lifecycle.session) return null;

  const archivedAt = new Date().toISOString();
  const partialSession = {
    ...lifecycle.session,
    status: "partial",
    lifecycle_status: "Expired Partial",
    partial: true,
    expired_from_active: true,
    archived_at: archivedAt,
    finished_at: lifecycle.session.finished_at || archivedAt,
    completed_late: false,
  };

  if (!authToken || getToken() !== authToken) throw new Error("Workout account changed.");
  await saveHealthWorkoutSession(partialSession,authToken);
  // Completed/partial save clears only its matching active session on the server.
  lastPayload = "";
  return partialSession;
}

export async function clearCloudActiveWorkout(sessionId,authToken = getToken(),options={}) {
  if (!sessionId) throw new Error("Workout session identity required.");
  checkpoints.clear(); payloadToken = authToken;

  lastPayload = "";
  return (inFlight = inFlight.catch(() => undefined).then(() => { if (!authToken || getToken() !== authToken) throw new Error("Workout account changed."); return clearHealthActiveWorkout(sessionId,authToken,options); }));
}

export function cloudWorkoutMatchesPlanner(active, plannerItem) {
  if (!active?.session || !plannerItem) return false;

  const plannerId = String(plannerItem.id || "");
  const workoutId = String(plannerItem.workout_id || plannerItem.id || "");

  const savedPlannerId = String(active.planner_item_id || active.session.planner_item_id || "");
  if (plannerId && savedPlannerId) return plannerId === savedPlannerId;
  return Boolean(workoutId && String(active.workout_id || active.session.workout_id || "") === workoutId);
}
