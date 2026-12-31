import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {buildSetRecommendation,adaptiveTargetDecision,adaptiveRestDecision} from "../src/components/customer-health/healthTrainerLogic.js";
const log={actual_weight:30,actual_reps:12,effort_label:"Too Easy",form_quality:"Good",pain_score:0,weight_unit:"lb"};
const run=(changes={},exerciseChanges={})=>buildSetRecommendation({session:{},exercise:{name:"Cable fly",planned_reps:"8-12",weight_unit:"lb",weight_increment:5,set_logs:[{...log,...changes}],...exerciseChanges}});
test("easy clean set with known increment progresses",()=>{const r=run();assert.equal(r.action,"increase_weight");assert.equal(Number(r.recommended_weight),35);assert.equal(r.recommended_reps,12)});
test("pain stops movement without numerical target",()=>{const r=run({pain_score:1});assert.equal(r.action,"stop_or_swap");assert.equal(r.recommended_weight,"")});
test("hard effort reduces using available increment",()=>{assert.equal(Number(run({effort_label:"Too Hard"}).recommended_weight),25);assert.equal(run({effort_label:"Too Hard"},{weight_increment:0}).recommended_weight,"")});
test("unknown load or increment, conflicting units and high RPE never increase",()=>{for(const r of [run({actual_weight:""},{planned_weight:30}),run({},{weight_increment:0}),run({weight_unit:"kg"}),run({rpe:10}),run({form_quality:""}),run({pain_score:""})])assert.notEqual(r.action,"increase_weight")});
test("warm-up does not become working-set progression evidence",()=>{assert.equal(run({set_type:"warmup"}).action,"start")});

test("session or exercise pain remains protective even with a zero-pain set",()=>{const exercise={name:"Cable fly",planned_reps:"8-12",weight_unit:"lb",weight_increment:5,set_logs:[log]};for(const input of [{session:{pain_score:3},exercise},{session:{},exercise:{...exercise,pain_score:2}},{session:{},exercise:{...exercise,set_logs:[{...log,movement_pain:true}]}}]){const r=buildSetRecommendation(input);assert.equal(r.action,"stop_or_swap");assert.equal(r.recommended_weight,"");assert.equal(r.recommended_reps,"")}});

test("adaptive target gate requires authorized mode and explicit achievable working-set evidence",()=>{
 const exercise={name:"Cable fly",planned_reps:"8-12",weight_unit:"lb",weight_increment:5,set_logs:[log]};
 const recommendation=buildSetRecommendation({session:{},exercise});
 const input={allowed:true,enabled:true,exercise,session:{},recommendation};
 assert.equal(adaptiveTargetDecision(input).recommended_weight,35);
 for(const patch of [{allowed:false},{enabled:false},{timed:true},{session:{pain_score:2}},{exercise:{...exercise,completed:true}},{exercise:{...exercise,target_adjustment_source:"user"}},{exercise:{...exercise,set_logs:[{...log,weight_unit:""}]}},{recommendation:{...recommendation,recommended_weight:37}},{recommendation:{action:"stop_or_swap"}}])assert.equal(adaptiveTargetDecision({...input,...patch}),null);
});

test("adaptive rest extends high effort only and preserves elapsed rest",()=>{
 const input={allowed:true,enabled:true,exercise:{},session:{rest_active:true,rest_target_seconds:60,rest_remaining_seconds:40},savedSet:{...log,effort_label:"Too Hard"}};
 assert.deepEqual(adaptiveRestDecision(input),{rest_target_seconds:90,rest_remaining_seconds:70,extra:30});
 for(const patch of [{allowed:false},{enabled:false},{timed:true},{savedSet:log},{savedSet:{...input.savedSet,pain_score:2}},{exercise:{completed:true}},{session:{...input.session,rest_active:false}},{session:{...input.session,rest_target_seconds:180}}])assert.equal(adaptiveRestDecision({...input,...patch}),null);
});

import {healthOwnerKey,readOwnedHealthJson,writeOwnedHealthJson,createLatestCheckpoint,activeWorkoutStorageKey,readActiveWorkoutMarker} from "../src/components/customer-health/healthOwnedRecovery.mjs";
test("workout cache never adopts legacy or another owner's data on reload",()=>{
 const map=new Map([["history",JSON.stringify([{id:"legacy"}])]]);const store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 assert.deepEqual(readOwnedHealthJson(store,"history","A",[]),[]);
 assert.equal(writeOwnedHealthJson(store,"history","",[{id:"unsafe"}]),false);
 assert.equal(writeOwnedHealthJson(store,"history","A",[{id:"A1"}]),true);
 assert.deepEqual(readOwnedHealthJson(store,"history","B",[]),[]);
 assert.deepEqual(readOwnedHealthJson(store,"history","A",[]),[{id:"A1"}]);assert.ok(map.has("history"));assert.notEqual(healthOwnerKey("history","A"),healthOwnerKey("history","B"));
});
test("continuous timer activity does not postpone pending checkpoint, latest data is delivered",()=>{
 let task;let count=0;const delivered=[];const q=createLatestCheckpoint({schedule:fn=>{count++;task=fn;return count},cancel:()=>{task=null},deliver:v=>delivered.push(v)});
 q.queue({set:1},30000);q.queue({set:2},30000);q.queue({set:3},30000);assert.equal(count,1);task();assert.deepEqual(delivered,[{set:3}]);q.queue({set:4},30000);q.clear();assert.equal(task,null);assert.equal(delivered.length,1);
});

test("resume marker verifies selected owner and planner, not old global active session",()=>{
 const map=new Map();const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};const plannerItem={id:"today"};map.set("syncworks_health_active_workout_v1",JSON.stringify({session:{id:"one",status:"active"}}));map.set("syncfit_resume_A",JSON.stringify({sessionId:"one",plannerItem}));assert.equal(readActiveWorkoutMarker(storage,"A"),null);map.set(activeWorkoutStorageKey("A",plannerItem),JSON.stringify({session:{id:"one",status:"active"}}));assert.equal(readActiveWorkoutMarker(storage,"A").sessionId,"one");assert.equal(readActiveWorkoutMarker(storage,"B"),null);map.set("syncfit_resume_B",map.get("syncfit_resume_A"));assert.equal(readActiveWorkoutMarker(storage,"B"),null);
});
import {cancelWorkoutRecognition,isCurrentWorkoutRecognition} from "../src/components/customer-health/healthSpeechCapture.mjs";
test("cancelled mic turn cannot deliver late result or clear newer turn",()=>{
 let aborts=0,cleared=[];const old={abort(){aborts++},onresult:()=>{},onerror:()=>{},onend:()=>{}};const ref={current:old},timer={current:7};assert.equal(isCurrentWorkoutRecognition(ref,old),true);cancelWorkoutRecognition(ref,timer,id=>cleared.push(id));assert.equal(aborts,1);assert.deepEqual(cleared,[7]);assert.equal(old.onresult,null);assert.equal(old.onerror,null);assert.equal(old.onend,null);assert.equal(timer.current,null);const fresh={};ref.current=fresh;assert.equal(isCurrentWorkoutRecognition(ref,old),false);assert.equal(isCurrentWorkoutRecognition(ref,fresh),true);cancelWorkoutRecognition(ref,timer,()=>{});assert.equal(ref.current,null);
});

import {repDraftKey,readReportedReps,setReportedReps,parseReportedRepCount,validReportedSet,validUserLedLoad,addUserRequestedSet} from "../src/components/customer-health/healthUserLedTraining.mjs";
test("reported rep counter requires explicit count and never saves or invents a set",()=>{const s={id:"s",status:"active",set_active:true,active_exercise_id:"e",exercise_index:0,exercises:[{id:"e",set_logs:[]}]};const k=repDraftKey(s);assert.equal(readReportedReps(s),null);assert.equal(parseReportedRepCount("rep twelve"),12);assert.equal(parseReportedRepCount("count 8"),8);assert.equal(parseReportedRepCount("I did 8"),null);assert.equal(parseReportedRepCount("confirm"),null);assert.equal(parseReportedRepCount("rep 200"),null);let d=setReportedReps(s,12,k);assert.equal(readReportedReps(d),12);assert.equal(d.exercises[0].set_logs.length,0);assert.equal(setReportedReps(d,15,"old"),d);assert.equal(setReportedReps({...d,paused:true},9,k).reported_reps_draft.count,12);const pending={...d,set_active:false,active_exercise_id:"",pending_set_logging:true,pending_set_exercise_id:"e",rest_active:true};assert.equal(readReportedReps(pending),12);const next={...d,exercises:[{id:"e",set_logs:[{reps:12}]}]};assert.equal(readReportedReps(next),null);assert.equal(validReportedSet("",100),false);assert.equal(validReportedSet(12,""),false);assert.equal(validReportedSet(12,0),true);assert.equal(validReportedSet(12,55.5),true);assert.equal(validUserLedLoad(12,55.5,""),false);assert.equal(validUserLedLoad(12,55.5,"lb"),true);assert.equal(validUserLedLoad(12,0,""),true);});
test("user-led mode can explicitly add a set after completing plan without losing logs",()=>{const s={id:"s",status:"active",user_led_training:true,exercises:[{id:"e",completed:true,planned_sets:2,set_logs:[{reps:10},{reps:12}]}]};const added=addUserRequestedSet(s);assert.equal(added.exercises[0].planned_sets,3);assert.equal(added.exercises[0].completed,false);assert.equal(added.exercises[0].set_logs.length,2);assert.equal(added.exercises[0].original_planned_sets,2);assert.equal(addUserRequestedSet(added),added);const busy={...s,rest_active:true};assert.equal(addUserRequestedSet(busy),busy);});

import {HEALTH_COACHING_CONTEXT_KEY,HEALTH_SAVED_GYMS_KEY,HEALTH_MEASUREMENT_SETTINGS_KEY,readSavedGyms,writeSavedGyms,readHealthCoachingContext,writeHealthCoachingContext,readMeasurementSettings,writeMeasurementSettings,ensureHealthCoachingContext} from "../src/components/customer-health/healthCoachingContext.js";
test("coaching context, gym and measurements never adopt legacy or another account",()=>{
 const prior=globalThis.window;const legacy=JSON.stringify([{id:"legacy",name:"Private"}]);const map=new Map([[HEALTH_SAVED_GYMS_KEY,legacy],[HEALTH_COACHING_CONTEXT_KEY,JSON.stringify({identity:{primary_goal:"Legacy goal"}})],[HEALTH_MEASUREMENT_SETTINGS_KEY,JSON.stringify({weight:{last_logged_at:"legacy"}})]]);globalThis.window={localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
 try {ensureHealthCoachingContext({primary_goal:"Owner A goal"},"A");writeSavedGyms([{id:"A-gym",name:"Owner A gym",equipment:["Dumbbells"]}],"A");writeMeasurementSettings({weight:{last_logged_at:"A-date"}},"A");assert.equal(readSavedGyms("A")[0].id,"A-gym");assert.equal(readHealthCoachingContext("A").identity.primary_goal,"Owner A goal");assert.equal(readMeasurementSettings("A").weight.last_logged_at,"A-date");assert.equal(readSavedGyms("B")[0].id,"home");assert.equal(readHealthCoachingContext("B").identity.primary_goal,"General fitness");assert.equal(readMeasurementSettings("B").weight.last_logged_at,"");assert.equal(readSavedGyms()[0].id,"home");writeSavedGyms([{id:"no-owner"}]);assert.equal(map.get(HEALTH_SAVED_GYMS_KEY),legacy);assert.equal(readSavedGyms("A")[0].id,"A-gym");}finally{if(prior===undefined)delete globalThis.window;else globalThis.window=prior;}
});

import {buildOpenWorkoutItem,decideOpenWorkoutLaunch} from "../src/components/customer-health/healthOpenWorkout.mjs";
import {createWorkoutSessionFromPlannerItem,finishWorkoutSession} from "../src/components/customer-health/healthWorkoutSession.js";
test("open workout is explicitly chosen, unique, one set at a time and leaves scheduled plan intact",()=>{const item=buildOpenWorkoutItem({exercise:{id:"row",name:"Cable Row",sets:4,reps:12},id:"open-one",ymd:"2026-12-26"});assert.equal(item.exercises.length,1);assert.equal(item.exercises[0].planned_sets,1);assert.equal(item.exercises[0].planned_reps,"");const s=createWorkoutSessionFromPlannerItem({plannerItem:item});assert.equal(s.user_led_training,true);assert.equal(s.exercises.length,1);assert.equal(s.exercises[0].name,"Cable Row");assert.equal(s.planner_item_id,"open-one");const planned={id:"other",status:"Planned",workout_name:"Scheduled workout"};const done=finishWorkoutSession({session:s,snapshot:{week_plan:[planned]},history:[]});assert.deepEqual(done.nextSnapshot.week_plan,[planned]);assert.equal(buildOpenWorkoutItem({exercise:{name:""},id:"x",ymd:"2026-12-26"}),null);});
test("open workout start fails closed on cloud unavailable or active conflict and never replaces local session",()=>{assert.equal(decideOpenWorkoutLaunch({cloudResponse:null}).kind,"unavailable");assert.equal(decideOpenWorkoutLaunch({cloudResponse:{}}).kind,"unavailable");assert.equal(decideOpenWorkoutLaunch({cloudResponse:{active_workout:null}}).kind,"start");const marker={sessionId:"local",plannerItem:{id:"local-plan"}};assert.equal(decideOpenWorkoutLaunch({localMarker:marker,cloudResponse:{active_workout:null}}).kind,"resume");const saved={active_workout:{planner_item_id:"cloud-plan",session:{id:"cloud",status:"active",exercises:[{id:"e"}]}}};const conflict=decideOpenWorkoutLaunch({localMarker:marker,cloudResponse:saved});assert.equal(conflict.kind,"conflict");const resumeCloud=decideOpenWorkoutLaunch({cloudResponse:saved});assert.equal(resumeCloud.kind,"resume");assert.equal(resumeCloud.sessionId,"cloud");assert.equal(resumeCloud.plannerItem.cloud_resume_expected_session_id,"cloud");assert.equal(decideOpenWorkoutLaunch({cloudResponse:{active_workout:{session:{status:"active"}}}}).kind,"blocked");});

import {userLedRestRecap} from "../src/components/customer-health/healthUserLedTraining.mjs";
test("between-set recap uses actual logged reps and owner history including wrapped records, never planned targets",()=>{const e={id:"e",name:"Cable Row",planned_reps:12,planned_weight:150,set_logs:[{actual_reps:8,actual_weight:95,weight_unit:"lb",weight_basis:"total",set_type:"working",rpe:9}]};const s={id:"now",exercises:[e]};const h=[{session:{id:"past",status:"completed",finished_at:"2026-12-25",exercises:[{name:"Cable Row",set_logs:[{actual_reps:10,actual_weight:90,weight_unit:"lb",weight_basis:"total",set_type:"working"}]}]}}];const r=userLedRestRecap(s,h);assert.equal(r.last,"8 reps at 95 lb");assert.equal(r.prior,"10 reps at 90 lb");assert.equal(r.comparable,true);assert.match(r.advice,/Hold or reduce/);assert.equal(userLedRestRecap({id:"x",exercises:[{...e,set_logs:[]}]},h),null);assert.equal(userLedRestRecap(s,[]).prior,null);assert.match(userLedRestRecap({id:"x",exercises:[{...e,set_logs:[{...e.set_logs[0],pain_score:3}]}]},h).advice,/Stop this movement/);});

import {mergeGroundedIntent,buildGroundedWeeklyProposal,prepareGroundedApproval} from "../src/components/customer-health/healthGroundedWeeklyPlan.mjs";
import {runLocalCoachTurn} from "../src/components/customer-health/healthCoachChat.js";
const planNow=new Date();const profilePlan={primary_goal:"Strength",experience:"Beginner",training_days:"3",preferred_time:"30 minutes",preferred_start_time:"09:00",training_location:"YMCA",medical_clearance:"Not needed"};const gymPlan=[{id:"ymca",name:"YMCA",equipment:["Dumbbells","Mat","Bodyweight"]}];const catalogPlan=[{id:"row",name:"Dumbbell Row",equipment:"Dumbbells",category:"Strength",primary_muscles:["Back"],difficulty:"Beginner"},{id:"squat",name:"Bodyweight Squat",equipment:"Bodyweight",category:"Strength",primary_muscles:["Quadriceps"],difficulty:"Beginner"},{id:"push",name:"Push-Up",equipment:"Bodyweight",category:"Strength",primary_muscles:["Chest"],difficulty:"Beginner"},{id:"core",name:"Dead Bug",equipment:"Mat",category:"Strength",primary_muscles:["Core"],difficulty:"Beginner"},{id:"bench",name:"Barbell Bench Press",equipment:"Barbell and bench",category:"Strength",primary_muscles:["Chest"],difficulty:"Beginner"},{id:"stretch1",name:"Gentle Hip Mobility",equipment:"Mat",category:"Mobility",primary_muscles:["Hips"],difficulty:"Beginner"},{id:"stretch2",name:"Gentle Stretch",equipment:"Mat",category:"Mobility",primary_muscles:["Back"],difficulty:"Beginner"}];const priorPlan=[{session:{id:"history-one",status:"completed",finished_at:new Date(planNow.getTime()-86400000).toISOString(),exercises:[{name:"Dumbbell Row",equipment:"Dumbbells",set_logs:[{set_type:"working",actual_reps:8,actual_weight:30,weight_unit:"lb"}]}]}}];
test("weekly proposal reads registered gym and actual owner history, uses exact free dates, never schedules a draft",()=>{const intent=mergeGroundedIntent("Build a workout plan for next week. I have access to YMCA",{},gymPlan),base={week_plan:[]};const res=buildGroundedWeeklyProposal({intent,profile:profilePlan,coachProfile:{goal:"strength",days_per_week:3},savedGyms:gymPlan,history:priorPlan,snapshot:base,catalog:catalogPlan,now:planNow,planId:"test-open"});assert.ok(res.proposal,JSON.stringify(res));assert.equal(res.proposal.workouts.length,3);assert.equal(res.proposal.status,"proposed");assert.equal(res.proposal.profile_used.location,"YMCA");assert.ok(res.proposal.workouts.every(w=>w.time==="09:00"&&w.exercises.every(e=>e.name!=="Barbell Bench Press"&&e.planned_sets<=2)));assert.ok(res.proposal.workouts.some(w=>w.exercises.some(e=>e.name==="Dumbbell Row"&&/8 reps at 30 lb/.test(e.previous_actual))));assert.deepEqual(base.week_plan,[]);const approved=prepareGroundedApproval(base,res.proposal,planNow);assert.equal(approved.ready,true);assert.deepEqual(approved.workouts,res.proposal.workouts);assert.equal(prepareGroundedApproval({week_plan:[{id:"kept",ymd:approved.workouts[0].ymd,workout_name:"Existing"}]},res.proposal,planNow).ready,false);assert.equal(prepareGroundedApproval(base,{...res.proposal,status:"added_to_planner"},planNow).ready,false);});
test("unknown YMCA equipment is not assumed, clarification offers full gym only when explicitly reported",()=>{const intent=mergeGroundedIntent("give me a workout plan for this week, I have access to YMCA",{},[]);const profile={...profilePlan,training_location:"Home",preferred_equipment:"Bodyweight"};const out=buildGroundedWeeklyProposal({intent,profile,coachProfile:{goal:"strength",days_per_week:3},savedGyms:[],catalog:catalogPlan,now:planNow});assert.equal(out.proposal,null);assert.ok(out.missing.some(x=>x.includes("equipment")));const clarified=mergeGroundedIntent("full gym",intent,[]);assert.equal(clarified.place,"YMCA");assert.deepEqual(clarified.equipment,["Full gym"]);});
test("coach planning turn proposes locally without changing week plan, pain restriction fails safely",()=>{const snapshot={week_plan:[],profile:profilePlan};const result=runLocalCoachTurn({snapshot,userText:"give me a workout plan for next week, I have access to YMCA",history:priorPlan,planningContext:{profile:profilePlan,savedGyms:gymPlan,catalog:catalogPlan,coachingContext:{}}});assert.ok(result.proposal);assert.deepEqual(result.snapshot.week_plan,[]);assert.equal(result.proposal.version,"grounded-v1");const blocked=buildGroundedWeeklyProposal({intent:mergeGroundedIntent("next week YMCA",{},gymPlan),profile:{...profilePlan,limitations:"current knee pain"},coachProfile:{goal:"strength",days_per_week:3},savedGyms:gymPlan,catalog:catalogPlan,now:planNow});assert.equal(blocked.proposal,null);assert.ok(blocked.missing.some(x=>x.includes("pain")));});

import {parseManualWorkout,manualSetLabel,formatManualHistoryDate,matchesManualHistoryReceipt} from "../src/components/customer-health/healthManualHistory.mjs";
test("manual history parser requires explicit date, actual reps, unit, working/warmup and per-side conventions; unknown duration stays null",()=>{const rows="Cable row | 10 | 25 | lb | each side | unspecified | warmup\nCable row | 8 | 35 | lb | each side | unspecified | working\nLeg press | 12 | 100 | kg | total | total | working";const good=parseManualWorkout({date:"2026-12-26",rows,duration:"",notes:"Reported after workout"},"2026-12-26");assert.deepEqual(good.errors,[]);assert.equal(good.payload.duration_minutes,null);assert.equal(good.payload.exercises.length,2);assert.equal(good.payload.exercises[0].sets[0].set_type,"warmup");assert.equal(good.payload.exercises[0].sets[1].reps_basis,"each_side");assert.match(manualSetLabel(good.payload.exercises[0].sets[0]),/each side.*warm-up/);assert.equal(parseManualWorkout({date:"2026-12-27",rows},"2026-12-26").payload,null);assert.equal(parseManualWorkout({date:"2026-12-26",rows:"Cable row | 10 | 25 | | total | total | working"},"2026-12-26").payload,null);assert.equal(parseManualWorkout({date:"2026-12-26",rows:"Cable row | 10 | 25 | lb | total | total"},"2026-12-26").payload,null);assert.equal(formatManualHistoryDate("2026-12-26"),"2026-12-26T12:00:00");});

test("manual history receipt must match every actual set and unknown duration, not just number of sets",()=>{const {payload}=parseManualWorkout({date:"2026-12-26",rows:"Cable row | 10 | 25 | lb | each side | unspecified | warmup"},"2026-12-26");const record={id:"manual",source:"manual_history",actual_completion_date:payload.date,total_seconds:null,active_seconds:null,rest_seconds:null,exercises:[{name:"Cable row",set_logs:[{actual_reps:"10",actual_weight:"25",weight_unit:"lb",weight_basis:"unspecified",reps_basis:"each_side",set_type:"warmup",set_duration_seconds:null}]}]};assert.equal(matchesManualHistoryReceipt(record,payload),true);assert.equal(matchesManualHistoryReceipt({...record,total_seconds:45},payload),false);assert.equal(matchesManualHistoryReceipt({...record,exercises:[{...record.exercises[0],set_logs:[{...record.exercises[0].set_logs[0],actual_reps:"11"}]}]},payload),false);});

import {paidRepTimingEnabled,parseReportedRepEvent,reportedRepTiming,suggestedTempoPhase} from "../src/components/customer-health/healthUserLedTraining.mjs";
import {startActiveSet,completeActiveSet} from "../src/components/customer-health/healthWorkoutSession.js";
test("premium rep timing is fail closed and requires opted-in active user-led set; bare counts require explicit listening mode",()=>{const s={user_led_training:true,rep_timing_enabled:true,set_active:true,paused:false};assert.equal(paidRepTimingEnabled(false,s),false);assert.equal(paidRepTimingEnabled(undefined,s),false);assert.equal(paidRepTimingEnabled(true,{...s,rep_timing_enabled:false}),false);assert.equal(paidRepTimingEnabled(true,{...s,paused:true}),false);assert.equal(paidRepTimingEnabled(true,s),true);assert.equal(parseReportedRepEvent("one",false),null);assert.deepEqual(parseReportedRepEvent("one",true),{count:1,kind:"rep"});assert.deepEqual(parseReportedRepEvent("count 12",true),{count:12,kind:"total"});assert.equal(parseReportedRepEvent("one two",true),null);});
test("explicit completed-rep receipts are timestamped, totals and corrections never invent intermediate times",()=>{const start=Date.now()-10000;let s={id:"s",status:"active",set_active:true,active_exercise_id:"e",active_set_started_at:new Date(start).toISOString(),exercises:[{id:"e",set_logs:[]}]};const key=repDraftKey(s);const mark=(n,seconds)=>setReportedReps(s,n,key,{confirmedEvent:true,source:"local_speech_report",observedAt:start+seconds*1000});s=mark(1,1);s=mark(2,3);s=setReportedReps(s,5,key);s=mark(6,8);s=mark(7,11);s=mark(7,12);const recap=reportedRepTiming(s,7);assert.deepEqual(recap.events.map(x=>x.rep),[1,2,6,7]);assert.equal(recap.summary.untimed_reps,3);assert.equal(recap.summary.consecutive_intervals,2);assert.equal(recap.summary.average_interval_seconds,2.5);assert.equal(recap.summary.variability_seconds,.5);s=setReportedReps(s,4,key);assert.deepEqual(reportedRepTiming(s,4).events.map(e=>e.rep),[1,2]);});
test("tempo is a configurable suggested cycle, and explicit timestamps survive actual set confirmation",()=>{assert.deepEqual(suggestedTempoPhase(0,3,1),{phase:"inhale_lower",remaining:3,cycle:0,seconds:3});assert.equal(suggestedTempoPhase(3,3,1).phase,"exhale_lift");assert.equal(suggestedTempoPhase(4,3,1).cycle,1);assert.equal(suggestedTempoPhase(0,0,1),null);assert.deepEqual(suggestedTempoPhase(0,4,2,2,"effort_first"),{phase:"exhale_lift",remaining:2,cycle:0,seconds:2});assert.equal(suggestedTempoPhase(2,4,2,2,"effort_first").phase,"hold_squeeze");assert.equal(suggestedTempoPhase(4,4,2,2,"effort_first").phase,"inhale_lower");assert.equal(suggestedTempoPhase(8,4,2,2,"effort_first").cycle,1);let s=createWorkoutSessionFromPlannerItem({plannerItem:{id:"p",source:"user_led_workout",user_led_training:true,exercises:[{id:"e",name:"Test movement",planned_sets:1}]}});s=startActiveSet(s,s.exercises[0].id);const key=repDraftKey(s),at=Date.parse(s.active_set_started_at);s=setReportedReps(s,1,key,{confirmedEvent:true,source:"tap_report",observedAt:at+1000});const timing=reportedRepTiming(s,3);const saved=completeActiveSet(s,s.exercises[0].id,{actual_reps:"3",actual_weight:"10",weight_unit:"lb",set_duration_seconds:10,reported_rep_events:timing.events,reported_rep_timing:timing.summary});assert.equal(saved.exercises[0].set_logs[0].actual_reps,"3");assert.equal(saved.exercises[0].set_logs[0].reported_rep_events.length,1);assert.equal(saved.exercises[0].set_logs[0].reported_rep_timing.untimed_reps,2);assert.equal(saved.exercises[0].set_logs[0].set_duration_seconds,10);});

import {isDiscardableEmptyOpenWorkout,clearExactEmptyDraftLocal} from "../src/components/customer-health/healthOwnedRecovery.mjs";
test("only empty Open Workout drafts, including an unsaved pending set, are eligible for exact discard",()=>{
 const draft={id:"draft",status:"active",source:"user_led_workout",pending_set_logging:true,exercises:[{id:"e",set_logs:[]}]};
 assert.equal(isDiscardableEmptyOpenWorkout(draft),true);
 assert.equal(isDiscardableEmptyOpenWorkout({...draft,source:"scheduled"}),false);
 assert.equal(isDiscardableEmptyOpenWorkout({...draft,status:"completed"}),false);
 assert.equal(isDiscardableEmptyOpenWorkout({...draft,exercises:[{id:"e",set_logs:[{reps:12}]}]}),false);
 assert.equal(isDiscardableEmptyOpenWorkout({...draft,exercises:[{id:"e"}]}),false);
});
test("verified empty discard removes only matching owner+planner+session and preserves any local recorded sets",()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const planner={id:"open"},draft={id:"draft",status:"active",source:"user_led_workout",exercises:[{id:"e",set_logs:[]}]};
 const key=activeWorkoutStorageKey("A",planner),otherKey=activeWorkoutStorageKey("B",planner);
 map.set(key,JSON.stringify({session:draft}));map.set(otherKey,JSON.stringify({session:draft}));
 map.set("syncfit_resume_A",JSON.stringify({sessionId:"draft",plannerItem:planner}));map.set("syncfit_resume_B",map.get("syncfit_resume_A"));
 assert.equal(clearExactEmptyDraftLocal(storage,"A",planner,"wrong"),false);assert.ok(map.has(key));
 map.set(key,JSON.stringify({session:{...draft,exercises:[{id:"e",set_logs:[{reps:10}]}]}}));
 assert.equal(clearExactEmptyDraftLocal(storage,"A",planner,"draft"),false);assert.ok(map.has(key));
 map.set(key,JSON.stringify({session:draft}));
 assert.equal(clearExactEmptyDraftLocal(storage,"A",planner,"draft"),true);assert.equal(map.has(key),false);assert.equal(map.has("syncfit_resume_A"),false);assert.ok(map.has(otherKey));assert.ok(map.has("syncfit_resume_B"));
});

import {mergeHealthHistory} from "../src/components/customer-health/healthHistorySync.js";
test("canonical verified manual workout returned by dedicated History survives reload and deduplicates profile and local copies",()=>{
 const id="manual-2026-12-26-"+"a".repeat(24);
 const manual={id,source:"manual_history",manual_entry:true,status:"completed",manual_fingerprint:"a".repeat(64),server_saved_at:"2026-12-26T12:34:00Z",actual_completion_date:"2026-12-26",finished_at:"2026-12-26",completion_time_unknown:true,total_seconds:1800,exercises:[{name:"Synthetic movement",set_logs:[{actual_reps:"8",actual_weight:"20",weight_unit:"lb",set_duration_seconds:null}]}]};
 const reload=mergeHealthHistory({cloudHistory:[manual,manual]});
 assert.equal(reload.history.length,1);assert.equal(reload.history[0].session.id,id);
 assert.equal(reload.history[0].session.total_seconds,1800);assert.equal(reload.history[0].session.completion_time_unknown,true);assert.equal(reload.history[0].session.exercises[0].set_logs[0].actual_reps,"8");
 const local={...reload.history[0],session:{...manual,server_saved_at:null,exercises:[{...manual.exercises[0],set_logs:[{actual_reps:"99"},{actual_reps:"99"}]}]}};
 const merged=mergeHealthHistory({localHistory:[local],cloudHistory:[manual]});assert.equal(merged.history[0].session.exercises[0].set_logs.length,1);assert.equal(merged.history[0].session.exercises[0].set_logs[0].actual_reps,"8");
 assert.equal(mergeHealthHistory({localHistory:[local],cloudHistory:[manual],deletedIds:[id]}).history.length,0);
 assert.equal(mergeHealthHistory({cloudHistory:[{...manual,server_saved_at:""}]}).history.length,0);
 assert.equal(mergeHealthHistory({cloudHistory:[{...manual,source:"unverified"}]}).history.length,0);
 assert.equal(mergeHealthHistory({cloudHistory:[{...manual,status:"active"}]}).history.length,0);
});

import {parseGuidedCommand,createGuidedCycle,tickGuidedCycle,handleGuidedCommand,guidePhase,guideSaveProof,otherSide} from "../src/components/customer-health/healthGuidedCycle.mjs";
test("guided cycle checkpoints and interruption never invent actual reps or catch up hidden time",()=>{
 let guide=createGuidedCycle({key:"set",target:2,inhale:2,exhale:1,hold:1,order:"effort_first",now:1000});
 assert.equal(guide.actual,null);assert.equal(guidePhase(guide).phase,"exhale_lift");
 for(let time=2000;time<=9000;time+=1000)guide=tickGuidedCycle(guide,time);
 assert.equal(guide.guidedCycles,2);assert.equal(guide.state,"checkpoint");assert.equal(guide.actual,null);
 assert.equal(tickGuidedCycle(guide,50000),guide);
 guide=handleGuidedCommand(guide,{type:"continue",target:4},51000,"set");
 assert.equal(guide.state,"running");assert.equal(guide.guidedCycles,2);
 guide=tickGuidedCycle(guide,55000);assert.equal(guide.state,"interrupted");assert.equal(guide.guidedCycles,2);
 const unchanged=handleGuidedCommand(guide,{type:"stop"},55000,"different");assert.equal(unchanged,guide);
 guide=handleGuidedCommand(guide,{type:"stop"},55000,"set");assert.equal(guide.state,"awaiting_actual");assert.equal(guide.actual,null);
 assert.equal(guideSaveProof(guide,{weight:"20",unit:"lb",basis:"total"},"left","set","working"),null);
 guide=handleGuidedCommand(guide,{type:"actual",reps:3},55000,"set");
 const proof=guideSaveProof(guide,{weight:"20",unit:"lb",basis:"total"},"left","set","working");assert.equal(proof.actual_reps,"3");assert.equal(proof.guided_rep_summary.guided_cycles,2);assert.equal(proof.guided_rep_summary.confirmed_actual,3);assert.equal(proof.side,"left");assert.equal(proof.set_type,"working");assert.equal(guideSaveProof(guide,{weight:"20",unit:"lb",basis:"total"},"left","set","warmup").set_type,"warmup");assert.equal(guideSaveProof(guide,{weight:"20",unit:"lb",basis:"total"},"left","set"),null);
 assert.equal(guideSaveProof(guide,{weight:"20",unit:"lb",basis:"total"},"","set","working"),null);
 assert.equal(guideSaveProof(guide,{weight:"20",unit:"lb",basis:"total"},"left","wrong","working"),null);
 assert.equal(guideSaveProof({...guide,state:"saved"},{weight:"20",unit:"lb",basis:"total"},"left","set","working"),null);
});
test("guided command grammar allows explicit stop, continuation and actual confirmation, never ambiguous yes or cue echo",()=>{
 assert.deepEqual(parseGuidedCommand("all stop"),{type:"stop"});
 assert.deepEqual(parseGuidedCommand("continue to twelve"),{type:"continue",target:12});
 assert.deepEqual(parseGuidedCommand("actual 12"),{type:"actual",reps:12});
 assert.deepEqual(parseGuidedCommand("load 50 lb total"),{type:"load",weight:"50",unit:"lb",basis:"total"});
 assert.deepEqual(parseGuidedCommand("left side"),{type:"side",side:"left"});
 assert.deepEqual(parseGuidedCommand("save set"),{type:"save"});assert.deepEqual(parseGuidedCommand("warm-up set"),{type:"set_kind",kind:"warmup"});
 for(const raw of ["yes","confirm","guided 6","6","do not stop guide","stop and save seven","continue to 100","load 50","actual 0"])assert.equal(parseGuidedCommand(raw),null,raw);
 assert.equal(otherSide("left"),"right");assert.equal(otherSide("both"),null);
});
test("guided actual set preserves side and separate cycle evidence with no invented effort",()=>{
 let s=createWorkoutSessionFromPlannerItem({plannerItem:{id:"g",source:"user_led_workout",user_led_training:true,exercises:[{id:"e",name:"Test movement",planned_sets:1}]}});
 s=startActiveSet(s,s.exercises[0].id);let guide={key:repDraftKey(s),state:"awaiting_actual",actual:3,guidedCycles:2,target:4};
 const proof=guideSaveProof(guide,{weight:"10",unit:"kg",basis:"per_side"},"right",repDraftKey(s),"working");assert.ok(proof);
 const saved=completeActiveSet(s,s.exercises[0].id,{...proof,set_duration_seconds:8});const row=saved.exercises[0].set_logs[0];assert.equal(row.actual_reps,"3");assert.equal(row.side,"right");assert.equal(row.guided_rep_summary.guided_cycles,2);assert.equal(row.guided_rep_summary.confirmed_actual,3);assert.equal(row.rpe,"");assert.equal(row.pain_score,"");
});


import {createWorkoutDuplexSession} from "../src/components/customer-health/healthDuplexWorkout.mjs";
test("duplex contract cannot connect without explicit consent, verified server availability and owner scope",async()=>{
 let connects=0;const scope={owner:"owner",workoutId:"work",setKey:"set1",allowed:true,visible:true};
 const live=createWorkoutDuplexSession({readScope:()=>scope,connect:async()=>{connects++;return {end:async()=>{},setMuted:async()=>{}}},schedule:()=>1,cancel:()=>{}});
 assert.equal(await live.start({consent:true}),false);
 assert.equal(await live.start({serverAvailable:true}),false);
 scope.allowed=false;assert.equal(await live.start({consent:true,serverAvailable:true}),false);
 assert.equal(connects,0);
 scope.allowed=true;assert.equal(await live.start({consent:true,serverAvailable:true}),true);
 assert.equal(connects,1);await live.dispose();
});
test("duplex transcript proposals cannot automatically save sets, and scope drift stops the connection",async()=>{
 let callbacks,beat,ends=0,stops=0,proposal=null;const applied=[];
 const scope={owner:"owner",workoutId:"work",setKey:"set1",allowed:true,visible:true};
 const controller=createWorkoutDuplexSession({
   readScope:()=>scope,connect:async cb=>{callbacks=cb;return {end:async()=>{ends++},setMuted:async()=>{},sendText:async()=>{}}},
   onProposal:value=>{proposal=value},onProtectiveStop:()=>stops++,
   applyConfirmed:c=>{applied.push(c);return true;},schedule:fn=>{beat=fn;return 1},cancel:()=>{}
 });
 assert.equal(await controller.start({serverAvailable:true,consent:true}),true);
 callbacks.onTranscript({role:"agent",text:"save set"});assert.equal(proposal,null);
 callbacks.onTranscript({role:"user",text:"save set"});assert.equal(proposal.command.type,"save");assert.deepEqual(applied,[]);
 const stale=proposal.id;scope.setKey="set2";beat();assert.equal(controller.confirm(stale),false);
 callbacks.onTranscript({role:"user",text:"actual 12"});const valid=proposal.id;
 assert.equal(controller.confirm(valid),true);assert.equal(controller.confirm(valid),false);
 assert.deepEqual(applied,[{type:"actual",reps:12}]);
 callbacks.onTranscript({role:"user",text:"all stop"});assert.equal(stops,1);
 scope.owner="different";beat();await controller.end();assert.equal(ends,1);
 callbacks.onTranscript({role:"user",text:"save set"});assert.equal(proposal,null);
 assert.equal(applied.length,1);
});
test("declining and ending duplex voice never mutates actual workout logs",async()=>{
 let callbacks,proposal=null;const scope={owner:"a",workoutId:"w",setKey:"s",allowed:true,visible:true};
 const ctl=createWorkoutDuplexSession({readScope:()=>scope,
   connect:async cb=>{callbacks=cb;return {end:async()=>{},setMuted:async()=>{}}},
   applyConfirmed:()=>{throw Error("Must not be called")},onProposal:p=>{proposal=p},schedule:()=>1,cancel:()=>{}});
 assert.equal(await ctl.start({consent:true,serverAvailable:true}),true);
 callbacks.onTranscript({role:"user",text:"load 50 lb total"});const id=proposal.id;ctl.decline();
 assert.equal(ctl.confirm(id),false);await ctl.dispose();
 callbacks.onTranscript({role:"user",text:"actual 10"});assert.equal(proposal,null);
});


import {createLocalWorkoutListener} from "../src/components/customer-health/healthLocalWorkoutListener.mjs";
test("local workout voice re-arms across normal recognition ends while bounded and owner-scoped",()=>{
 let authorized=true,instances=[],next=0,timers=new Map(),commands=[],statuses=[];
 class Speech {constructor(){this.processLocally=false;instances.push(this);}start(){assert.equal(this.processLocally,true);}abort(){}}
 const listener=createLocalWorkoutListener({Speech,authorized:()=>authorized,parse:parseGuidedCommand,onCommand:c=>commands.push(c),onStatus:(a,m)=>statuses.push(a),schedule:(fn,ms)=>{timers.set(++next,{fn,ms});return next;},cancel:id=>timers.delete(id),now:()=>1000});
 assert.equal(listener.start(),true);assert.equal(instances.length,1);
 const late=instances[0].onresult;instances[0].onend();
 assert.equal(instances[0].onresult,null);
 const retry=[...timers.values()].find(t=>t.ms===350);retry.fn();
 assert.equal(instances.length,2);late({results:[Object.assign([{transcript:"save set"}],{isFinal:true})]});
 assert.equal(commands.length,0);
 instances[1].onresult({results:[Object.assign([{transcript:"Sophie, actual 12"}],{isFinal:true})]});
 assert.deepEqual(commands,[{type:"actual",reps:12}]);
 const staleMovement=instances[1].onresult;assert.equal(listener.rebind(),true);staleMovement({results:[Object.assign([{transcript:"save set"}],{isFinal:true})]});assert.equal(commands.length,1);const fresh=[...timers.values()].filter(t=>t.ms===350).at(-1);fresh.fn();assert.equal(instances.length,3);
 authorized=false;instances[2].onend();assert.equal(listener.isActive(),false);assert.equal(statuses.at(-1),false);
});
test("local mic never attempts remote speech or retries denied permission",()=>{
 let starts=0,status=false;class Remote {start(){starts++;}}
 const ctl=createLocalWorkoutListener({Speech:Remote,authorized:()=>true,parse:parseGuidedCommand,onCommand:()=>{},onStatus:v=>{status=v;},schedule:()=>1,cancel:()=>{}});
 assert.equal(ctl.start(),false);assert.equal(starts,0);assert.equal(status,false);
 let rec;class Local{constructor(){this.processLocally=false;rec=this;}start(){starts++;}abort(){}}
 const mic=createLocalWorkoutListener({Speech:Local,authorized:()=>true,parse:parseGuidedCommand,onCommand:()=>{},onStatus:v=>{status=v;},schedule:()=>1,cancel:()=>{}});
 assert.equal(mic.start(),true);rec.onerror({error:"not-allowed"});assert.equal(mic.isActive(),false);assert.equal(starts,1);assert.equal(status,false);
});
test("Sophie and legacy Sarah command grammar remains explicit; pause resumes pace without invented actuals",()=>{
 assert.deepEqual(parseGuidedCommand("Sophie, target 12"),{type:"target",target:12});
 assert.deepEqual(parseGuidedCommand("Sarah, target 12"),{type:"target",target:12});
 assert.deepEqual(parseGuidedCommand("Sophie choose exercise machine chest press"),{type:"choose_exercise",name:"machine chest press"});
 assert.deepEqual(parseGuidedCommand("Sarah choose exercise machine chest press"),{type:"choose_exercise",name:"machine chest press"});
 assert.equal(parseGuidedCommand("I think save the set for me"),null);
 let g=createGuidedCycle({key:"set",target:12,inhale:2,exhale:1,now:1000});
 g=handleGuidedCommand(g,{type:"pause"},1200,"set");
 assert.equal(g.state,"interrupted");assert.equal(tickGuidedCycle(g,5000),g);
 g=handleGuidedCommand(g,{type:"resume"},5100,"set");assert.equal(g.state,"running");assert.equal(g.actual,null);assert.equal(g.guidedCycles,0);
});


import {createReadyCountdown,tickReadyCountdown,workoutPace,interruptAndRetimeGuide,restartGuidedCycle,correctGuidedDraftLoad,validGuidedSetup} from "../src/components/customer-health/healthGuidedCycle.mjs";
test("founder headset readiness: exact 3-2-1 stops for a pause without ever starting or counting a set",()=>{
 assert.deepEqual(parseGuidedCommand("Sophie pause"),{type:"pause"});
 assert.deepEqual(parseGuidedCommand("not ready"),{type:"pause"});
 assert.deepEqual(parseGuidedCommand("I'm ready"),{type:"ready"});
 const started=createReadyCountdown(0);assert.equal(started.count,3);assert.equal(started.state,"counting");
 let waiting=tickReadyCountdown(started,1000);assert.equal(waiting.count,2);
 // A discarded countdown can never signal readiness; resume is explicitly new.
 waiting={...waiting,state:"interrupted",lastAt:null};assert.equal(tickReadyCountdown(waiting,10000),waiting);
 let next=createReadyCountdown(10000);assert.equal(next.count,3);
 next=tickReadyCountdown(next,11000);assert.equal(next.count,2);
 next=tickReadyCountdown(next,12000);assert.equal(next.count,1);
 next=tickReadyCountdown(next,13000);assert.equal(next.state,"ready");
 assert.equal(tickReadyCountdown(createReadyCountdown(0),2000).state,"interrupted");
});
test("slower two-up three-down and user-paced changes never count actual reps or catch up paused time",()=>{
 const slow=workoutPace({inhale:2,exhale:1,hold:0,order:"lower_first"},"slow");
 assert.deepEqual(slow,{inhale:3,exhale:2,hold:0,order:"effort_first",paceMode:"guided"});
 let g=createGuidedCycle({key:"row",target:10,...slow,now:0});assert.equal(guidePhase(g).phase,"exhale_lift");
 for(let t=1000;t<=10000;t+=1000)g=tickGuidedCycle(g,t);
 assert.equal(g.guidedCycles,2);assert.equal(g.actual,null);
 const myPace=workoutPace(slow,"user");g=interruptAndRetimeGuide(g,myPace,"row");assert.equal(g.state,"interrupted");
 assert.equal(tickGuidedCycle(g,20000),g);
 g=handleGuidedCommand(g,{type:"resume"},21000,"row");for(let t=22000;t<=25000;t+=1000)g=tickGuidedCycle(g,t);
 assert.equal(g.guidedCycles,2);assert.equal(g.actual,null);assert.equal(guidePhase(g),null);
 g=interruptAndRetimeGuide(g,slow,"row");g=restartGuidedCycle(g,26000,"row");assert.equal(g.guidedCycles,0);assert.equal(g.actual,null);
 assert.deepEqual(parseGuidedCommand("slow down"),{type:"pace",mode:"slow"});
 assert.deepEqual(parseGuidedCommand("my pace"),{type:"pace",mode:"user"});
});
test("actual Dec29 curl report 15 lb x9 is saved only after explicit actual count, not guided ten; draft correction and feedback keep one row",()=>{
 const initial={weight:"20",unit:"lb",basis:"per_hand"};
 assert.equal(validGuidedSetup(initial,"both","working"),true);
 assert.equal(validGuidedSetup({weight:"",unit:"lb",basis:"per_hand"},"both","working"),false);
 const correction=parseGuidedCommand("actually 25 pounds");
 assert.deepEqual(correctGuidedDraftLoad(initial,correction),{weight:"25",unit:"lb",basis:"per_hand"});
 assert.equal(correctGuidedDraftLoad({...initial,basis:""},correction),null);
 let s=createWorkoutSessionFromPlannerItem({plannerItem:{id:"coach-test",source:"user_led_workout",user_led_training:true,exercises:[{id:"curl",name:"Dumbbell curl",planned_sets:1}]}});
 s=startActiveSet(s,s.exercises[0].id);
 const key=repDraftKey(s);let g=createGuidedCycle({key,target:10,inhale:3,exhale:2,hold:0,order:"effort_first",now:0});
 for(let t=1000;t<=50000;t+=1000)g=tickGuidedCycle(g,t);
 assert.equal(g.guidedCycles,10);assert.equal(g.actual,null);assert.equal(g.state,"checkpoint");assert.equal(s.exercises[0].set_logs.length,0);
 assert.equal(parseGuidedCommand("Guide 10"),null);
 g=handleGuidedCommand(g,{type:"stop"},50000,key);
 assert.equal(guideSaveProof(g,initial,"both",key,"working"),null);
 const actual=parseGuidedCommand("15 pounds for nine reps");
 assert.deepEqual(actual,{type:"actual_set",weight:"15",unit:"lb",reps:9});
 const load=correctGuidedDraftLoad(initial,actual);
 g=handleGuidedCommand(g,{type:"actual",reps:actual.reps},51000,key);
 const feel=parseGuidedCommand("better contraction and normal muscle burn");
 const proof=guideSaveProof(g,load,"both",key,"working","Too Hard",[...feel.notes,"invented"]);
 assert.equal(proof.actual_reps,"9");assert.equal(proof.actual_weight,"15");
 assert.equal(proof.guided_rep_summary.guided_cycles,10);assert.equal(proof.guided_rep_summary.confirmed_actual,9);
 assert.deepEqual(proof.guided_rep_summary.user_feedback,["better_contraction","normal_muscle_burn"]);
 assert.equal(proof.pain_score,"");assert.equal(proof.rpe,"");
 const saved=completeActiveSet(s,s.exercises[0].id,{...proof,set_duration_seconds:50});
 const row=saved.exercises[0].set_logs[0];assert.equal(saved.exercises[0].set_logs.length,1);assert.equal(row.actual_reps,"9");assert.equal(row.actual_weight,"15");
 assert.deepEqual(row.guided_rep_summary.user_feedback,["better_contraction","normal_muscle_burn"]);
 assert.equal(guideSaveProof({...g,state:"saved"},load,"both",key,"working"),null);
 assert.equal(otherSide("left"),"right");
});
test("guided panel gates actual parent start behind readiness, pauses on account/exercise drift and disables automatic target/rest changes",()=>{
 const panel=readFileSync("src/components/customer-health/GuidedRepPanel.jsx","utf8"),drawer=readFileSync("src/components/customer-health/ActiveWorkoutSessionDrawer.jsx","utf8");
 assert.match(panel,/createReadyCountdown\(performance.now\(\),intent,target\)/);
 assert.match(panel,/if\(next.state==="ready"\)\{completeReadiness\(next\);return;\}/);
 assert.match(panel,/sameScope\(ready.scope,s\)/);
 assert.match(panel,/if\(c.type==="pause"\)\{interrupt/);
 assert.match(panel,/cancelSpeech\(\);updateReady\(null\)/);
 assert.match(panel,/updateGuide\(\{\.\.\.g,state:"saved"\}\)/);
 assert.match(panel,/onSaveSet\(proof,key\)===true/);
 assert.match(drawer,/saveTimedSet\(proof,\{guidedLocal:true\}\)/);
 assert.match(drawer,/allowed: adaptiveCoachAllowed&&!guidedLocal/);
 assert.match(drawer,/adaptiveRestDecision\(\{allowed:adaptiveCoachAllowed&&!guidedLocal/);
});

test("Sophie mobile overlay follows visual viewport and anchors independent chat controls",()=>{
 const coach=readFileSync(new URL("../src/components/customer-health/CoachChatDrawer.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/components/customer-health/syncfit.css",import.meta.url),"utf8");
 assert.match(coach,/visualViewport/);
 assert.match(coach,/--sf-chat-visible-height/);
 assert.match(coach,/data-sf-keyboard=/);
 assert.match(coach,/aria-expanded=\{menuOpen\}/);
 assert.match(coach,/aria-label="Coach message"/);
 assert.match(css,/@media \(max-width:1023px\)\s*\{\s*\.syncfit-coach-drawer\.sf-chat-overlay/);
 assert.match(css,/height:var\(--sf-chat-visible-height,100dvh\)/);
 assert.match(css,/\.sf-chat-overlay \.sf-chat-sheet\s*\{[^}]*display:flex!important/);
 assert.match(css,/\.sf-chat-overlay \.sf-chat-messages\s*\{[^}]*overflow-y:auto!important/);
 assert.match(css,/\.sf-chat-overlay \.sf-chat-composer\s*\{[^}]*flex:0 0 auto!important/);
 assert.match(css,/\.sf-chat-overlay\[data-sf-keyboard="true"\] \.syncfit-coach-options/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)\s*\{\s*\.sf-chat-overlay \.sf-chat-sheet\s*\{animation:none!important/);
});

import {coachUsageMeter,coachUsageDollars} from "../src/components/customer-health/healthCoachUsageMeter.mjs";
test("Sophie meter displays only the current enforced combined server ledger; no legacy, expired, inconsistent or invented number",()=>{
 const now=new Date("2027-01-01T12:00:00Z"),status={paid_provider_calls_require_verified_budget:true,included_usage:{status:"ledger_available",enforcement_active:true,included_micros:2000000,ai_micros:600000,speech_micros:200000,remaining_micros:1200000,period_end:"2027-02-01T00:00:00Z"}};
 const meter=coachUsageMeter(status,now);
 assert.deepEqual([meter.used,meter.remaining,meter.percent,meter.aiPercent,meter.speechPercent],[800000,1200000,40,30,10]);
 assert.equal(coachUsageDollars(800000),"$0.80");
 const coach=readFileSync(new URL("../src/components/customer-health/CoachChatDrawer.jsx",import.meta.url),"utf8");assert.match(coach,/const \[usageRead,setUsageRead\]=useState\(null\)/);assert.match(coach,/getHealthAiStatus\(\).then/);assert.match(coach,/meter.percent>=80/);assert.match(coach,/meter.percent>=90/);assert.match(coach,/Included usage exhausted/);assert.equal(coachUsageDollars(1),"<$0.01");
 for(const x of [null,{...status,paid_provider_calls_require_verified_budget:false},{...status,included_usage:{...status.included_usage,enforcement_active:false}}, {...status,included_usage:{...status.included_usage,status:"period_unverified"}},{...status,included_usage:{...status.included_usage,period_end:"2026-12-31T00:00:00Z"}},{...status,included_usage:{...status.included_usage,remaining_micros:0}},{...status,included_usage:{...status.included_usage,ai_micros:null}}])assert.equal(coachUsageMeter(x,now),null);
});

test("SyncFit phone Home, visible training tools and compact anchored menu preserve accessible actions",()=>{
 const home=readFileSync(new URL("../src/components/customer-health/HealthMobileHome.jsx",import.meta.url),"utf8");
 const chat=readFileSync(new URL("../src/components/customer-health/CoachChatDrawer.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/components/customer-health/syncfit.css",import.meta.url),"utf8");
 assert.match(home,/className="syncfit-desktop-home" title="Home"/);
 assert.match(home,/aria-label="Open training tools" aria-expanded=\{toolsOpen\}/);
 assert.match(css,/\.syncfit-lobby-page \[data-simple-health-lobby="true"\] \.sw-health-tools-layer\{display:flex!important/);
 assert.match(css,/\.syncfit-lobby-page \[data-simple-health-lobby="true"\] \.syncfit-head-actions \.syncfit-desktop-home\{display:grid!important/);
 assert.match(chat,/menuOpen&&sarahAllowed&&<CoachUsageMeter[^\n]+\n\s*<div className="sf-chat-extra">/);
 for(const label of ["Workout plan","Nutrition","Replay latest","Play briefing","Latest message","Reset conversation"])assert.match(chat,new RegExp('aria-label="'+label+'"'));
 assert.match(chat,/window.confirm\("Reset this conversation\?"\)/);
 assert.match(css,/\.sf-chat-overlay \.sf-chat-menu-group\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
 assert.match(css,/\.sf-chat-overlay \.syncfit-coach-options button\{min-height:44px!important;height:44px!important/);
});
test("Workout calendar keeps real selected day, status and action data; copper treatment is local",()=>{
 const planner=readFileSync(new URL("../src/components/customer-health/HealthPlannerDrawer.jsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../src/components/customer-health/syncfit.css",import.meta.url),"utf8");
 assert.match(planner,/role="dialog" aria-modal="true" aria-label="Workout Calendar"/);
 assert.match(planner,/aria-pressed=\{selected\}/);
 assert.match(planner,/aria-label="Add saved workout"/);
 assert.match(planner,/onClick=\{\(\) => onStartWorkout\?\.\(item\)\}/);
 assert.match(planner,/chooseWorkoutForDay\(event.target.value\)/);
 assert.doesNotMatch(planner,/bg-(?:lime|emerald)-|text-(?:lime|emerald)-/);
 assert.match(css,/body>\.syncfit-calendar>\.syncfit-calendar-shell\{background:#080808!important;background-image:none!important/);
});
