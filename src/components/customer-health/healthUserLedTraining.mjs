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
export function validUserLedLoad(reps,weight,unit) {
  return validReportedSet(reps,weight)&&(Number(weight)===0||unit==='lb'||unit==='kg');
}
export function addUserRequestedSet(session) {
  if (!session?.user_led_training || session.status!=="active" || session.paused || session.rest_active || session.set_active || session.pending_set_logging) return session;
  const index=Number(session.current_exercise_index||0), e=session.exercises?.[index], n=(e?.set_logs||[]).length;
  if (!e?.completed || e.skipped || n<1 || n>=30) return session;
  return {...session,exercises:session.exercises.map((row,i)=>i===index?{...row,planned_sets:n+1,original_planned_sets:row.original_planned_sets??row.planned_sets,completed:false,user_requested_extra_sets:Number(row.user_requested_extra_sets||0)+1}:row)};
}

function repText(log) {
  if(!log)return null;
  const reps=String(log.actual_reps??log.reps??"").trim(),weight=String(log.actual_weight??log.weight??"").trim(),unit=String(log.weight_unit||"").trim().toLowerCase();
  if(!/^\d{1,3}$/.test(reps)||Number(reps)<1||Number(reps)>100||!weight)return null;
  const unitText=unit==="lbs"?"lb":unit;
  const load= /^(?:bodyweight|body weight|bw)$/i.test(weight) || (Number(weight)===0&&log.weight_basis==="bodyweight") ? "bodyweight" : /^\d+(?:\.\d+)?$/.test(weight) ? weight+(unitText==="lb"||unitText==="kg"?" "+unitText:" (unit not recorded)") : null;
  if(!load)return null;
  return {text:reps+" reps at "+load, reps:Number(reps),weight,unit:unitText,basis:String(log.weight_basis||"").trim()};
}
const normName=e=>String(e?.substitute_name||e?.name||e?.exercise_name||"").toLowerCase().trim().replace(/\s+/g," ");
export function userLedRestRecap(session,ownerHistory) {
  const exercise=session?.exercises?.[Number(session.current_exercise_index||0)],name=normName(exercise);
  if(!name)return null;
  const log=(exercise.set_logs||[]).at(-1),current=repText(log);
  if(!current)return null;
  let prior=null;
  const rows=(Array.isArray(ownerHistory)?ownerHistory:[]).map(entry=>entry?.session||entry).filter(row=>row&&row.id!==session.id&&(row.status==="completed"||row.status==="partial")&&(row.finished_at||row.completed_at)).sort((a,b)=>String(b.finished_at||b.completed_at).localeCompare(String(a.finished_at||a.completed_at)));
  for(const row of rows){
    const matched=(row.exercises||[]).find(item=>normName(item)===name);
    if(!matched)continue;
    if(exercise.equipment&&matched.equipment&&String(exercise.equipment).toLowerCase()!==String(matched.equipment).toLowerCase())continue;
    const set=(matched.set_logs||[]).filter(item=>item.set_type==="working"&&repText(item)).at(-1);
    if(set){prior=repText(set);break;}
  }
  const pain=Number(log.pain_score||0)>0 || log.movement_pain===true;
  const effort=Number(log.rpe),hard=log.reached_failure===true||effort>=9||/hard/i.test(log.effort_label||"");
  const easy=!pain&&!hard&&(/easy/i.test(log.effort_label||"")||(effort>0&&effort<=5));
  const advice=pain?"Stop this movement and assess the pain before any more sets.":hard?"Take longer to recover. Hold or reduce the load rather than forcing another hard set.":easy?"If you feel recovered, repeat the set or choose a small increase; check your form.":"Recover, check effort and form, then repeat or adjust the load yourself.";
  return{last:current.text,prior:prior?.text||null,comparable:Boolean(prior&&current.unit&&prior.unit===current.unit&&current.basis&&current.basis===prior.basis),advice};
}
