// src/components/customer-health/healthHistorySync.js

const HISTORY_BACKUP_KEY =
  "sw_customer_health_history_backup_v1";

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeDate(value) {
  const time = new Date(value || 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

function normalizeSession(entry = {}) {
  if (entry?.session && typeof entry.session === "object") {
    return entry.session;
  }

  // The dedicated workout-history API returns flat canonical session rows.
  // They need not carry the legacy client wrapper or type field.
  if (
    Array.isArray(entry?.exercises) &&
    (entry?.type === "workout_session" ||
      (entry?.source === "manual_history" && entry?.manual_entry === true && entry?.status === "completed" && /^manual-\d{4}-\d{2}-\d{2}-[a-f0-9]{24}$/.test(String(entry.id || "")) && /^[a-f0-9]{64}$/.test(String(entry.manual_fingerprint || "")) && Number.isFinite(Date.parse(entry?.server_saved_at || ""))))
  ) {
    return entry;
  }

  return null;
}

function normalizeHistoryEntry(entry = {}, index = 0) {
  const session = normalizeSession(entry);
  if (!session) return null;

  const completedAt =
    entry.completed_at ||
    session.finished_at ||
    session.saved_at ||
    session.completed_at ||
    "";

  return {
    ...entry,
    id:
      entry.id ||
      `recovered-history-${session.id || index}`,
    type: entry.type || "workout_session",
    source:
      entry.source || "recovered_health_history",
    ymd: entry.ymd || session.ymd || "",
    workout_name:
      entry.workout_name ||
      session.workout_name ||
      "Workout",
    workout_id:
      entry.workout_id ||
      session.workout_id ||
      "",
    planner_item_id:
      entry.planner_item_id ||
      session.planner_item_id ||
      "",
    completed_at: completedAt,
    session: {
      ...session,
      status: session.status || "completed",
      finished_at:
        session.finished_at || completedAt,
      saved_at:
        session.saved_at || completedAt,
      exercises: Array.isArray(session.exercises)
        ? session.exercises
        : [],
    },
  };
}

function countSetLogs(entry = {}) {
  return asArray(entry?.session?.exercises).reduce(
    (total, exercise) =>
      total + asArray(exercise?.set_logs).length,
    0
  );
}

function completenessScore(entry = {}) {
  const session = entry?.session || {};
  const exercises = asArray(session.exercises);

  return (
    countSetLogs(entry) * 100 +
    exercises.length * 10 +
    (session.summary ? 5 : 0) +
    (entry.summary ? 5 : 0) +
    (session.notes ? 1 : 0)
  );
}

function historyKey(entry = {}, index = 0) {
  const session = entry?.session || {};

  if (session.id) return `session:${session.id}`;
  if (entry.id) return `entry:${entry.id}`;

  const plannerId =
    entry.planner_item_id ||
    session.planner_item_id ||
    "";

  const completedAt =
    entry.completed_at ||
    session.finished_at ||
    session.saved_at ||
    "";

  if (plannerId && completedAt) {
    return `planner:${plannerId}:${completedAt}`;
  }

  return [
    "fallback",
    entry.workout_id || session.workout_id || "",
    entry.workout_name ||
      session.workout_name ||
      "workout",
    completedAt,
    index,
  ].join(":");
}

function chooseMoreComplete(current, candidate) {
  const currentScore = completenessScore(current);
  const candidateScore = completenessScore(candidate);

  if (candidateScore > currentScore) return candidate;
  if (candidateScore < currentScore) return current;

  const currentTime = safeDate(
    current?.completed_at ||
      current?.session?.saved_at
  );

  const candidateTime = safeDate(
    candidate?.completed_at ||
      candidate?.session?.saved_at
  );

  return candidateTime > currentTime
    ? candidate
    : current;
}

export function mergeHealthHistory({
  localHistory = [],
  cloudHistory = [],
  deletedIds = [],
} = {}) {
  const deleted = new Set(asArray(deletedIds).map(String));
  const kept = entry => !deleted.has(String(entry?.session?.id || entry?.session?.session_id || entry?.session?.client_session_id || entry?.id || ""));
  const normalizedLocal = asArray(localHistory)
    .map(normalizeHistoryEntry)
    .filter(Boolean).filter(kept);

  const normalizedCloud = asArray(cloudHistory)
    .map(normalizeHistoryEntry)
    .filter(Boolean).filter(kept);

  const mergedByKey = new Map();
  let duplicatesMerged = 0;
  const authoritative = new Set();

  [...normalizedLocal.map(entry=>({entry,cloud:false})), ...normalizedCloud.map(entry=>({entry,cloud:true}))].forEach(
    ({entry,cloud}, index) => {
      const key = historyKey(entry, index);

      const confirmed = cloud && Boolean(entry?.session?.server_saved_at);
      if (!mergedByKey.has(key)) {
        mergedByKey.set(key, entry);if(confirmed)authoritative.add(key);
        return;
      }

      duplicatesMerged += 1;
      // A fresh confirmed server row wins over cached/unconfirmed data even
      // when the local copy contains more old set logs. Keep endpoint ordering
      // for two identical server receipts rather than reinterpreting history.
      if(confirmed&&!authoritative.has(key)){mergedByKey.set(key,entry);authoritative.add(key);return;}
      if(authoritative.has(key))return;
      mergedByKey.set(
        key,
        chooseMoreComplete(
          mergedByKey.get(key),
          entry
        )
      );
    }
  );

  const history = [...mergedByKey.values()].sort(
    (a, b) =>
      safeDate(
        b.completed_at ||
          b.session?.finished_at
      ) -
      safeDate(
        a.completed_at ||
          a.session?.finished_at
      )
  );

  return {
    history,
    report: {
      local_count: normalizedLocal.length,
      cloud_count: normalizedCloud.length,
      final_count: history.length,
      duplicates_merged: duplicatesMerged,
      local_preserved:
        normalizedLocal.length > 0 &&
        normalizedCloud.length === 0,
    },
  };
}

import {healthOwnerKey} from './healthOwnedRecovery.mjs';
export function backupHealthHistory(history = [], owner) {
  if (
    typeof window === "undefined" || !owner ||
    !Array.isArray(history) ||
    !history.length
  ) {
    return;
  }

  try {
    window.localStorage.setItem(
      healthOwnerKey(HISTORY_BACKUP_KEY, owner),
      JSON.stringify({
        backed_up_at: new Date().toISOString(),
        history,
      })
    );
  } catch {
    // Backup is best effort.
  }
}

export function getHealthHistoryBackup(owner) {
  if (typeof window === "undefined" || !owner) return [];

  try {
    const raw = window.localStorage.getItem(
      healthOwnerKey(HISTORY_BACKUP_KEY, owner)
    );

    if (!raw) return [];

    const parsed = JSON.parse(raw);

    return Array.isArray(parsed?.history)
      ? parsed.history
      : [];
  } catch {
    return [];
  }
}
