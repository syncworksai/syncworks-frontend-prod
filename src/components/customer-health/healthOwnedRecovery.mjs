export function healthOwnerKey(key, owner) {
  const id = String(owner || "").trim();
  return id ? `${key}:account:${encodeURIComponent(id)}` : null;
}
export function readOwnedHealthJson(storage, key, owner, fallback) {
  const scoped = healthOwnerKey(key, owner);
  if (!scoped) return fallback;
  try { const raw = storage.getItem(scoped); return raw ? JSON.parse(raw) ?? fallback : fallback; }
  catch { return fallback; }
}
export function writeOwnedHealthJson(storage, key, owner, value) {
  const scoped = healthOwnerKey(key, owner);
  if (!scoped) return false;
  try { storage.setItem(scoped, JSON.stringify(value)); return true; } catch { return false; }
}
export function createLatestCheckpoint({schedule, cancel, deliver}) {
  let timer = null, latest = null;
  return {
    queue(value, delay) {
      latest = value;
      if (timer !== null) return;
      timer = schedule(() => { timer = null; const checkpoint = latest; latest = null; deliver(checkpoint); }, delay);
    },
    clear() { if (timer !== null) cancel(timer); timer = null; latest = null; },
  };
}

export function activeWorkoutStorageKey(owner, plannerItem) {
  const planner=String(plannerItem?.id || plannerItem?.workout_id || "").trim();
  return planner ? healthOwnerKey("syncworks_health_active_workout_v1:" + encodeURIComponent(planner),owner) : null;
}
export function readActiveWorkoutMarker(storage, owner) {
  if (!owner) return null;
  try {
    const marker=JSON.parse(storage.getItem("syncfit_resume_" + owner) || "null");
    const key=activeWorkoutStorageKey(owner,marker?.plannerItem);
    if (!key) return null;
    const saved=JSON.parse(storage.getItem(key) || "null");
    return saved?.session?.id === marker.sessionId && saved.session.status === "active" ? marker : null;
  } catch { return null; }
}

export function isDiscardableEmptyOpenWorkout(session) {
  return Boolean(session?.id&&session.status==="active"&&session.source==="user_led_workout"&&!(session.set_logs?.length)&&Array.isArray(session.exercises)&&session.exercises.length&&session.exercises.every(row=>Array.isArray(row?.set_logs)&&row.set_logs.length===0));
}
export function clearExactEmptyDraftLocal(storage,owner,plannerItem,sessionId) {
  const key=activeWorkoutStorageKey(owner,plannerItem);
  if(!key||!sessionId)return false;
  try {
    const saved=JSON.parse(storage.getItem(key)||"null");
    if(saved?.session && (saved.session.id!==sessionId||!isDiscardableEmptyOpenWorkout(saved.session)))return false;
    const markerKey="syncfit_resume_"+owner,marker=JSON.parse(storage.getItem(markerKey)||"null");
    if(saved?.session?.id===sessionId)storage.removeItem(key);
    if(marker?.sessionId===sessionId)storage.removeItem(markerKey);
    return true;
  }catch{return false;}
}
