// Reported counts are drafts, not inferred movement or saved sets.
export function repDraftKey(session) {
  if (!session || session.status !== "active") return "";
  const exercise=session.exercises?.[Number(session.current_exercise_index || 0)];
  const activeId=session.pending_set_logging ? session.pending_set_exercise_id : session.set_active ? session.active_exercise_id : "";
  if (!exercise || !activeId || activeId !== exercise.id || !session.id) return "";
  return JSON.stringify([session.id,exercise.id,(exercise.set_logs || []).length]);
}
export function readReportedReps(session) {
  const key=repDraftKey(session), draft=session?.reported_reps_draft;
  return key && draft?.key === key && Number.isInteger(draft.count) && draft.count>=0 && draft.count<=100 ? draft.count : null;
}
export function setReportedReps(session,count,expectedKey) {
  const key=repDraftKey(session);
  if (!key || key!==expectedKey || session.paused || !Number.isInteger(count) || count<0 || count>100) return session;
  return {...session,reported_reps_draft:{key,count}};
}
const words=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];
export function parseReportedRepCount(raw) {
  const match=String(raw || "").toLowerCase().trim().match(/^(?:rep|count)\s+(\d{1,3}|[a-z]+)[.!]?$/);
  if(!match)return null;
  const n=/^\d+$/.test(match[1])?Number(match[1]):words.indexOf(match[1]);
  return Number.isInteger(n)&&n>=0&&n<=100?n:null;
}
export function validReportedSet(reps,weight) {
  const r=String(reps??"").trim(),w=String(weight??"").trim();
  return /^\d{1,3}$/.test(r)&&Number(r)>=1&&Number(r)<=100&&/^\d{1,4}(?:\.\d+)?$/.test(w)&&Number(w)>=0&&Number(w)<=2000;
}
export function addUserRequestedSet(session) {
  if (!session?.user_led_training || session.status!=="active" || session.paused || session.rest_active || session.set_active || session.pending_set_logging) return session;
  const index=Number(session.current_exercise_index||0), e=session.exercises?.[index], n=(e?.set_logs||[]).length;
  if (!e?.completed || e.skipped || n<1 || n>=30) return session;
  return {...session,exercises:session.exercises.map((row,i)=>i===index?{...row,planned_sets:n+1,original_planned_sets:row.original_planned_sets??row.planned_sets,completed:false,user_requested_extra_sets:Number(row.user_requested_extra_sets||0)+1}:row)};
}
