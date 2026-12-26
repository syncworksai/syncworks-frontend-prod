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
function validRepEvents(events,total){
  const result=[],seen=new Set();
  for(const event of Array.isArray(events)?events:[]){
    if(!Number.isInteger(event?.rep)||event.rep<1||event.rep>total||seen.has(event.rep)||!["tap_report","local_speech_report"].includes(event.source)||!Number.isFinite(Date.parse(event.observed_at)))continue;
    seen.add(event.rep);result.push({rep:event.rep,observed_at:event.observed_at,source:event.source});
  }
  return result.sort((a,b)=>a.rep-b.rep);
}
export function paidRepTimingEnabled(verified,session){return verified===true&&session?.user_led_training===true&&session?.rep_timing_enabled===true&&session?.set_active===true&&!session.paused;}
export function setReportedReps(session,count,expectedKey,options={}) {
  const key=repDraftKey(session);
  if (!key || key!==expectedKey || session.paused || !Number.isInteger(count) || count<0 || count>100) return session;
  const before=readReportedReps(session)??0;
  const old=session.reported_reps_draft?.key===key?session.reported_reps_draft:{};
  const events=validRepEvents(old.events,count);
  // A total or correction never invents a timing. Only an explicit completed-rep
  // report while the set is active can create an observation.
  if(session.set_active&&count>before&&options.confirmedEvent===true&&["tap_report","local_speech_report"].includes(options.source)&&Number.isFinite(options.observedAt)&&options.observedAt>0&&options.observedAt<8e15&&!events.some(e=>e.rep===count)){
    const started=Date.parse(session.active_set_started_at||"");
    if(!Number.isFinite(started)||options.observedAt>=started){
      events.push({rep:count,observed_at:new Date(options.observedAt).toISOString(),source:options.source});
    }
  }
  return {...session,reported_reps_draft:{key,count,events}};
}
export function reportedRepTiming(session,confirmedTotal=readReportedReps(session)){
  const count=Number(confirmedTotal);
  if(!Number.isInteger(count)||count<1||count>100)return null;
  const key=repDraftKey(session),draft=session?.reported_reps_draft;
  const events=key&&draft?.key===key?validRepEvents(draft.events,count):[];
  const intervals=[];
  for(let i=1;i<events.length;i++){
    const a=events[i-1],b=events[i],ms=Date.parse(b.observed_at)-Date.parse(a.observed_at);
    if(b.rep===a.rep+1&&ms>0)intervals.push(ms/1000);
  }
  const mean=intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:null;
  const variation=intervals.length>=2?Math.sqrt(intervals.reduce((n,x)=>n+Math.pow(x-mean,2),0)/intervals.length):null;
  const round=x=>x===null?null:Math.round(x*100)/100;
  return{events,summary:{reported_total:count,timestamped_reps:events.length,untimed_reps:Math.max(0,count-events.length),consecutive_intervals:intervals.length,average_interval_seconds:round(mean),variability_seconds:round(variation),source:"explicit_report_receipt_not_sensor"}};
}
export function suggestedTempoPhase(elapsed,inhale,exhale,hold=0,order="lower_first"){
  const valid=n=>Number.isInteger(Number(n))&&Number(n)>=1&&Number(n)<=8;
  if(!valid(inhale)||!valid(exhale)||!Number.isInteger(Number(hold))||Number(hold)<0||Number(hold)>8||!Number.isFinite(Number(elapsed))||Number(elapsed)<0||!["lower_first","effort_first"].includes(order))return null;
  const i=Number(inhale),e=Number(exhale),h=Number(hold),t=Math.floor(Number(elapsed)),length=i+e+h,cycle=Math.floor(t/length);
  const lower={phase:"inhale_lower",seconds:i},lift={phase:"exhale_lift",seconds:e},squeeze={phase:"hold_squeeze",seconds:h};
  const phases=order==="effort_first"?[lift,squeeze,lower]:[lower,lift,squeeze];
  let remaining=t%length;
  for(const phase of phases){if(remaining<phase.seconds)return{phase:phase.phase,remaining:phase.seconds-remaining,cycle,seconds:phase.seconds};remaining-=phase.seconds;}
  return null;
}
const words=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];
export function parseReportedRepCount(raw) {
  const match=String(raw || "").toLowerCase().trim().match(/^(?:rep|count)\s+(\d{1,3}|[a-z]+)[.!]?$/);
  if(!match)return null;
  const n=/^\d+$/.test(match[1])?Number(match[1]):words.indexOf(match[1]);
  return Number.isInteger(n)&&n>=0&&n<=100?n:null;
}
export function parseReportedRepEvent(raw, allowBare=false){
 const text=String(raw||"").trim().toLowerCase();
 const total=parseReportedRepCount(text);
 if(total!==null)return{count:total,kind:/^rep\s/.test(text)?"rep":"total"};
 if(allowBare){const bare=parseReportedRepCount("rep "+text);if(bare!==null)return{count:bare,kind:"rep"};}
 return null;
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
