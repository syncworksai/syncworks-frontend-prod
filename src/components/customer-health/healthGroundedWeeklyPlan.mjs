import {buildCoachIntelligence} from "./healthCoachIntelligence.js";
const dn=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const norm=x=>String(x??"").toLowerCase().trim().replace(/\s+/g," ");
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
const nextDate=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const list=x=>Array.isArray(x)?x:typeof x==="string"?x.split(/[,;]+/).map(s=>s.trim()).filter(Boolean):[];
const clock=x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(x||""))?String(x):"";
function parseTime(text){
 let m=text.match(/\b(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
 if(m)return String(Number(m[1])%12+(m[3].toLowerCase()==="pm"?12:0)).padStart(2,"0")+":"+(m[2]||"00");
 m=text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
 return m?String(m[1]).padStart(2,"0")+":"+m[2]:"";
}
function equipmentFromText(text) {
 const result=[];
 if(/\b(?:full gym|full equipment|all gym equipment)\b/i.test(text))return ["Full gym"];
 const pairs=[[/\bdumbbells?\b/i,"Dumbbells"],[/\bbarbells?\b/i,"Barbell"],[/\bbenches?\b/i,"Bench"],[/\brack\b/i,"Rack"],[/\bcables?\b/i,"Cable"],[/\bmachines?\b/i,"Machines"],[/\bbands?\b/i,"Bands"],[/\bbodyweight\b|\bno equipment\b/i,"Bodyweight"],[/\bmat\b|\bfloor space\b/i,"Mat"],[/\bcardio\b|\btreadmill\b/i,"Cardio"],[/\bkettlebells?\b/i,"Kettlebell"]];
 for(const [re,name] of pairs)if(re.test(text))result.push(name);
 return result;
}
export function mergeGroundedIntent(input,previous={},savedGyms=[]){
 const raw=String(input||""),text=norm(raw),next={...previous};
 if(/\bnext week\b/.test(text))next.window="next_week";
 else if(/\bthis week\b/.test(text))next.window="this_week";
 else if(!next.window)next.window="next_seven_days";
 const matched=savedGyms.find(g=>norm(g?.name)&&norm(g.name)!=="home"&&text.includes(norm(g.name)));
 let place=matched?.name || (/\bymca\b/.test(text)?"YMCA":/\bat home\b|\bhome gym\b/.test(text)?"Home":/\bhotel gym\b/.test(text)?"Hotel gym":/\boutside\b|\boutdoors\b/.test(text)?"Outdoors":/\bgym\b/.test(text)&&!next.place?"Gym":"");
 if(place){if(norm(place)!==norm(next.place)){next.equipment=[];next.excludedEquipment=[];}next.place=place;}
 const available=equipmentFromText(text.replace(/\b(?:no|without|avoid)\s+(?:dumbbells?|barbells?|benches?|racks?|cables?|machines?|bands?|kettlebells?|cardio)\b/g,""));if(available.length)next.equipment=available;
 if(/\b(?:no pain today|no current pain|pain (?:has )?resolved|pain free now)\b/.test(text))next.painCleared=true;else if(/\b(?:pain|hurts?|injury)\b/.test(text))next.painCleared=false;
 const negatives=text.match(/\b(?:no|without|avoid)\s+(?:dumbbells?|barbells?|benches?|racks?|cables?|machines?|bands?|kettlebells?|cardio)\b/g)||[];
 if(negatives.length)next.excludedEquipment=[...new Set([...list(next.excludedEquipment),...equipmentFromText(negatives.join(" "))])];
 const parsed=parseTime(text);if(parsed)next.time=parsed;
 const days=dn.filter(day=>new RegExp("\\b"+({Sun:"sun(?:day)?",Mon:"mon(?:day)?",Tue:"tue(?:sday)?",Wed:"wed(?:nesday)?",Thu:"thu(?:rsday)?",Fri:"fri(?:day)?",Sat:"sat(?:urday)?"}[day])+"s?\\b","i").test(raw));
 if(/\bweekdays\b/.test(text))next.days=["Mon","Tue","Wed","Thu","Fri"];else if(/\bweekend only\b/.test(text))next.days=["Sat","Sun"];else if(days.length)next.days=days;
 const n=text.match(/\b([1-6])\s*(?:days|times|workouts|sessions)\b/);if(n)next.count=Number(n[1]);
 const d=text.match(/\b(\d{2,3})\s*(?:minutes|minute|min|mins)\b/);if(d&&Number(d[1])>=10&&Number(d[1])<=180)next.minutes=Number(d[1]);
 if(/\bshort\b|\bquick\b/.test(text)&&!d)next.minutes=20;
 if(/\b(easy|recovery|gentle|light)\b/.test(text))next.intensity="careful";else if(/\b(?:full workout|normal|balanced)\b/.test(text))next.intensity="balanced";
 return next;
}
function cleanHistory(history,now){
 const seen=new Set(),rows=[];
 for(const entry of list(history)){
   const raw=entry?.session||entry,stamp=raw?.finished_at||raw?.completed_at||entry?.completed_at;
   const at=new Date(stamp||0).getTime();
   if(!raw?.id||seen.has(raw.id)||!["completed","partial"].includes(raw.status)||!Number.isFinite(at)||at>now.getTime()||at<=0)continue;
   const exercises=list(raw.exercises).map(e=>({...e,set_logs:list(e.set_logs).filter(l=>l?.set_type==="working"&&/^[1-9]\d{0,2}$/.test(String(l.actual_reps??l.reps??""))&&String(l.actual_weight??l.weight??"").trim()!=="") })).filter(e=>e.set_logs.length);
   if(!exercises.length)continue;
   seen.add(raw.id);rows.push({...raw,finished_at:stamp,completed_at:stamp,focus_balance:null,exercises});
 }
 return rows.sort((a,b)=>String(b.finished_at).localeCompare(String(a.finished_at)));
}
function equipAllowed(exercise,available){
 const raw=norm(exercise.equipment),tags=available.map(norm);
 if(!raw)return false;
 if(tags.some(t=>t.includes("full gym")))return !/outdoor only|sled sprint only/.test(raw);
 const has=(re)=>tags.some(t=>re.test(t));
 const option=part=>{
   if(/bodyweight|no equipment/.test(part))return has(/bodyweight|floor|mat/);
   const req=[[/dumbbell/,/dumbbell/],[/barbell/,/barbell/],[/bench/,/bench/],[/rack/,/rack/],[/cable/,/cable|machine/],[/machine|pec deck/,/machine/],[/band/,/band/],[/mat|floor/,/mat|floor|bodyweight/],[/kettlebell/,/kettlebell/],[/treadmill|bike|elliptical|stair/,/cardio|treadmill|bike|elliptical|stair/]];
   let known=false;for(const [need,have]of req)if(need.test(part)){known=true;if(!has(have))return false;}
   return known;
 };
 if(/band optional/.test(raw))return has(/bodyweight|mat|band/);
 return raw.split(/\s+or\s+/).some(option);
}
const avoidRules=[
 [/\b(?:no|avoid) (?:running|run|sprinting|sprints)\b/,/run|sprint|treadmill/],
 [/\b(?:no|avoid) (?:jumping|jumps|plyometrics)\b/,/jump|plyometric|sprint/],
 [/\b(?:no|avoid) overhead\b/,/overhead|shoulder press/],
 [/\b(?:no|avoid) (?:deep )?squats?\b/,/squat/],
 [/\b(?:no|avoid) deadlifts?\b/,/deadlift/],
 [/\b(?:no|avoid) (?:bench|chest) press\b/,/bench press|chest press/],
 [/\b(?:no|avoid) chest\b/,/chest|bench press|push.up|fly/],
 [/\b(?:no|avoid) (?:lunges?|lunge)\b/,/lunge/]
];
const exerciseText=e=>norm([e.name,e.equipment,e.movement_pattern,e.category,...list(e.primary_muscles)].join(" "));
function limitsFor(profile,coach,context){
 const active=list(context?.health_constraints?.active_pain_areas).filter(Boolean);
 const source=[profile.limitations,profile.avoid_movements,coach.pain_limits,context?.health_constraints?.limitations,context?.health_constraints?.avoid_movements].map(norm).filter(x=>x&&!/^(?:none|no pain(?: today)?|no current pain|pain (?:has )?resolved|no limitations?|not needed|n\/a|no restrictions?)\.?$/.test(x)).join(" ; ");
 if(active.length||/\b(?:pain|injur|hurt|surgery|rehab)\b/.test(source))return{unknown:true,text:source,active:Boolean(active.length)};
 const rules=avoidRules.filter(([regex])=>regex.test(source));
 const residual=source.split(/\s*;\s*|\s*,\s*/).filter(Boolean).filter(part=>!avoidRules.some(([re])=>re.test(part)));
 return{unknown:residual.length>0,text:source,rules};
}
function priorSet(exercise,rows){
 const name=norm(exercise.name);
 for(const row of rows){
   const e=list(row.exercises).find(x=>norm(x.substitute_name||x.name)===name&&(!x.equipment||!exercise.equipment||norm(x.equipment)===norm(exercise.equipment)));
   if(!e)continue;
   const log=e.set_logs.at(-1),reps=String(log.actual_reps??log.reps),load=String(log.actual_weight??log.weight);
   const unit=norm(log.weight_unit||e.weight_unit||row.weight_unit);
   const basis=String(log.weight_basis||e.weight_basis||"");
   return {text:reps+" reps at "+load+(/^(?:lb|lbs|kg)$/.test(unit)?" "+unit:" (unit not recorded)"),date:/^\d{4}-\d{2}-\d{2}$/.test(row.finished_at)?row.finished_at:dateKey(new Date(row.finished_at)),unit,basis,pain:Number(log.pain_score||0)>0};
 }
 return null;
}
const patterns={Push:/chest|pector|tricep|front shoulder|shoulder/,Pull:/\bback\b|lat|bicep|rear delt/,Legs:/quad|hamstring|glute|calf|leg/,Core:/core|abs|oblique|abdom/};
function focusFor(e){const primary=norm(list(e.primary_muscles).join(" "));return Object.keys(patterns).find(f=>patterns[f].test(primary))||"";}
export function buildGroundedWeeklyProposal({intent={},profile={},coachProfile={},coachingContext={},savedGyms=[],history=[],snapshot={},catalog=[],now=new Date(),planId=""}){
 const place=intent.place||profile.training_location||coachProfile.location||"";
 const saved=savedGyms.find(g=>norm(g.name)===norm(place)||norm(place)==="ymca"&&norm(g.name).includes("ymca"));
 const sameProfile=norm(place)===norm(profile.training_location);
 const equipment=list(intent.equipment).length?list(intent.equipment):list(saved?.equipment).length?list(saved.equipment):sameProfile?list(profile.available_equipment).length?list(profile.available_equipment):list(profile.preferred_equipment):[];
 const time=clock(intent.time)||clock(profile.preferred_start_time)||clock(snapshot.preferred_workout_time)||clock(profile.preferred_time);
 const minutes=Number(String(intent.minutes||coachProfile.time_available_minutes||profile.session_length_minutes||String(profile.preferred_time||"").match(/^\d{2,3}/)?.[0]||0).match(/^\d{1,3}/)?.[0]||0);
 const count=Number(intent.count||(list(intent.days).length||list(profile.preferred_training_days).length)||coachProfile.days_per_week||profile.training_days||0);
 const goal=String(coachProfile.goal||profile.primary_goal||"").trim().replace(/_/g," "),level=String(profile.experience||coachingContext?.identity?.experience||"").trim();
 const days=list(intent.days).length?list(intent.days):list(profile.preferred_training_days);
 const limits=limitsFor(profile,coachProfile,coachingContext),missing=[];
 if(!place)missing.push("where you will train");if(!equipment.length)missing.push("available equipment at "+(place||"your gym")+" (for example full gym, machines, dumbbells)");
 if(!time)missing.push("a preferred start time (e.g. 9 am)");if(!Number.isInteger(count)||count<1||count>6)missing.push("how many training days (1–6)");if(!Number.isFinite(minutes)||minutes<10||minutes>180)missing.push("minutes per session");if(!goal)missing.push("training goal");if(!level)missing.push("experience level");if(limits.unknown)missing.push("current pain/limitations and movements to avoid (saved restrictions need review)");if(/\b(?:pending|required|not cleared)\b/i.test(profile.medical_clearance||"")&&!/not needed/i.test(profile.medical_clearance||""))missing.push("review of your existing medical clearance restriction");
 if(missing.length)return{missing,proposal:null};
 if(!Array.isArray(snapshot.week_plan)&&snapshot.week_plan)return{missing:[],proposal:null,message:"Your saved planner must be reviewed before I can propose dates."};
 const today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),monday=nextDate(today,-((today.getDay()+6)%7)),window=intent.window||"next_seven_days";
 const start=window==="next_week"?nextDate(monday,7):today;
 const end=window==="this_week"?nextDate(monday,6):nextDate(start,6);
 const occupied=new Set(list(snapshot.week_plan).filter(w=>w?.workout_name||w?.name).map(w=>w.ymd));
 const slots=[];for(let d=start;d<=end;d=nextDate(d,1)){
   const [hh,mm]=time.split(":").map(Number),scheduled=new Date(d.getFullYear(),d.getMonth(),d.getDate(),hh,mm);
   if(scheduled<=now||occupied.has(dateKey(d))||(days.length&&!days.map(norm).some(day=>day.startsWith(norm(dn[d.getDay()])))))continue;
   slots.push(d);
 }
 if(!slots.length)return{missing:[],proposal:null,message:"No remaining reviewed slots fit that window and your existing SYNCFIT plan. Try next week or change the days/time."};
 const desired=Math.min(count,slots.length),selected=[];
 for(let i=0;i<desired;i++)selected.push(slots[Math.floor(i*slots.length/desired)]);
 const actual=cleanHistory(history,now),recent=actual.filter(row=>new Date(row.finished_at)>=new Date(now.getTime()-7*86400000));
 const intelligence=buildCoachIntelligence({history:recent,days:7});
 const recentPain=recent.some(row=>row.exercises.some(e=>e.set_logs.some(l=>Number(l.pain_score||0)>0)));
 if(recentPain&&!intent.painCleared)return{missing:["whether your recent movement pain has resolved and which exercises to avoid"],proposal:null};
 const painfulNames=new Set(recent.flatMap(row=>row.exercises.filter(e=>e.set_logs.some(l=>Number(l.pain_score||0)>0)).map(e=>norm(e.substitute_name||e.name))));
 const careful=intent.intensity==="careful"||norm(coachProfile.intensity)==="careful"||intelligence.recovery?.level==="Recovery"||/recovery|mobility/i.test(goal)||/poor|very low|exhausted|low readiness/i.test(snapshot.readiness||"");
 const beginner=/beginner|restart/i.test(level);
 const blocked=list(intent.excludedEquipment).map(x=>norm(x).replace(/s$/,""));
 const pool=list(catalog).filter(e=>!blocked.some(tag=>norm(e.equipment).includes(tag))&&!painfulNames.has(norm(e.name))&&equipAllowed(e,equipment)&&!(limits.rules||[]).some(([,pattern])=>pattern.test(exerciseText(e)))&&!/advanced|expert/.test(norm(e.difficulty))&&!/plyometric|sprint|olympic|jump|snatch|clean and jerk/.test(exerciseText(e)));
 const safePool=careful?pool.filter(e=>/mobility|stretch|warm.up|recovery/.test(exerciseText(e))):pool.filter(e=>/strength/i.test(e.category||"")&&focusFor(e));
 if(safePool.length<2)return{missing:["more confirmed equipment or safe available movements"],proposal:null};
 const focusOrder=Object.keys(patterns).sort((a,b)=>(intelligence.balance?.[a.toLowerCase()]||0)-(intelligence.balance?.[b.toLowerCase()]||0));
 const limit=Math.max(2,Math.min(5,Math.floor(Math.min(minutes,60)/12)));
 const priors=new Map(safePool.map(e=>[e,priorSet(e,actual)]));
 const id=planId||"grounded-plan-"+now.getTime()+"-"+Math.random().toString(36).slice(2,10);
 let familiarIncluded=false;
 const workouts=selected.map((d,i)=>{
   const focus=careful?"Easy recovery":desired<=2?"Full body":focusOrder[i%focusOrder.length];
   const targets=careful?[]:focus==="Full body"?focusOrder:[focus,...focusOrder.filter(f=>f!==focus)];
   let ranked=[...safePool].sort((a,b)=>Number(Boolean(priors.get(b)))-Number(Boolean(priors.get(a))));
   const chosen=[];if(!careful)for(const target of targets){const e=ranked.find(x=>focusFor(x)===target&&!chosen.includes(x));if(e)chosen.push(e);if(chosen.length>=limit)break;}
   for(const e of ranked){if(chosen.length>=limit)break;if(!chosen.includes(e)&&(!careful&&focus!=="Full body"?focusFor(e)===focus:true))chosen.push(e);}
   if(chosen.length<2)return null;
   if(!careful && chosen.some(e=>priors.get(e)))familiarIncluded=true;
   if(!careful && !familiarIncluded && i===selected.length-1){const familiar=ranked.find(e=>priors.get(e)&&!chosen.includes(e));if(familiar){chosen[chosen.length-1]=familiar;familiarIncluded=true;}}
   return{id:id+"-"+(i+1),title:focus==="Easy recovery"?"Easy mobility / recovery":focus+" strength",workout_name:focus==="Easy recovery"?"Easy mobility / recovery":focus+" strength",focus,ymd:dateKey(d),day_label:dn[d.getDay()],time,duration_minutes:minutes,location:place,workout_location_name:place,training_location:place,source:"coach_chat",status:"Planned",
      exercises:chosen.map((e,j)=>{const prior=priors.get(e);const sets=careful?1:2+(beginner||minutes<=30?0:1),reps=careful?(e.reps||"comfortable movement"):"8-10";return{id:id+"-"+i+"-ex-"+j,catalog_id:e.id,name:e.name,equipment:e.equipment,category:e.category,movement_pattern:e.movement_pattern,primary_muscles:e.primary_muscles,secondary_muscles:e.secondary_muscles,sets,planned_sets:sets,reps,planned_reps:reps,rest_seconds:careful?45:90,previous_actual:prior?prior.text+" on "+prior.date:"No comparable actual working set recorded",notes:careful?"Comfortable range only; stop if pain.":"Choose a comfortable load; no automatic increase. Record actual reps, load and effort."};})};
 }).filter(Boolean);
 if(!workouts.length)return{missing:["more confirmed equipment or safe available movements"],proposal:null};
 const evidence=recent.length?recent.length+" recent recorded workouts, "+intelligence.working_sets+" logged working sets.":"No recent completed working-set records; this is a conservative baseline.";
 const note=evidence+" Readiness, time and pain can change daily; choose the shorter/easy option if needed. No external calendar availability was checked. Review exact slots and exercises before approval. "+(workouts.length<count?"Only "+workouts.length+" free slot(s) fit your selected window; existing rows stay intact.":"Existing workouts stay intact.");
 return{missing:[],proposal:{id,status:"proposed",source:"coach_chat",version:"grounded-v1",created_at:now.toISOString(),updated_at:now.toISOString(),start_ymd:workouts[0].ymd,summary:workouts.length+" time blocks (up to "+minutes+" minutes each) at "+place+" for "+goal+" ("+level+").",coach_note:note,profile_used:{goal,experience:level,location:place,available_equipment:equipment,days_per_week:count,time_available_minutes:minutes,preferred_workout_time:time,intensity:careful?"careful":"balanced",pain_limits:limits.text},workouts}};
}

export function prepareGroundedApproval(snapshot,proposal,now=new Date()){
 if(proposal?.version!=="grounded-v1"||proposal?.status!=="proposed"||!Array.isArray(proposal.workouts)||!proposal.workouts.length)return{ready:false,message:"Build a new plan with exact dates and review it before approval."};
 if(snapshot.week_plan!=null&&!Array.isArray(snapshot.week_plan))return{ready:false,message:"Review your existing planner first."};
 const existing=list(snapshot.week_plan),ids=new Set(),dates=new Set();
 for(const w of proposal.workouts){
  if(!w?.id||ids.has(w.id)||dates.has(w.ymd)||!/^\d{4}-\d{2}-\d{2}$/.test(w.ymd||"")||!clock(w.time)||!Array.isArray(w.exercises)||!w.exercises.length||!w.workout_name)return{ready:false,message:"A reviewed workout is incomplete. Rebuild the draft."};
  const start=new Date(w.ymd+"T"+w.time+":00");
  if(!Number.isFinite(start.getTime())||start<=now)return{ready:false,message:"A reviewed time already passed. Rebuild the draft."};
  if(existing.some(row=>row?.id===w.id||((row?.name||row?.workout_name)&&row.ymd===w.ymd)))return{ready:false,message:"Your planner now has a workout on a proposed date. Review and build another plan; nothing has been changed."};
  ids.add(w.id);dates.add(w.ymd);
 }
 return{ready:true,ids:[...ids],workouts:proposal.workouts};
}
