import test from "node:test";
import assert from "node:assert/strict";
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

import {repDraftKey,readReportedReps,setReportedReps,parseReportedRepCount,validReportedSet,addUserRequestedSet} from "../src/components/customer-health/healthUserLedTraining.mjs";
test("reported rep counter requires explicit count and never saves or invents a set",()=>{const s={id:"s",status:"active",set_active:true,active_exercise_id:"e",exercise_index:0,exercises:[{id:"e",set_logs:[]}]};const k=repDraftKey(s);assert.equal(readReportedReps(s),null);assert.equal(parseReportedRepCount("rep twelve"),12);assert.equal(parseReportedRepCount("count 8"),8);assert.equal(parseReportedRepCount("I did 8"),null);assert.equal(parseReportedRepCount("confirm"),null);assert.equal(parseReportedRepCount("rep 200"),null);let d=setReportedReps(s,12,k);assert.equal(readReportedReps(d),12);assert.equal(d.exercises[0].set_logs.length,0);assert.equal(setReportedReps(d,15,"old"),d);assert.equal(setReportedReps({...d,paused:true},9,k).reported_reps_draft.count,12);const pending={...d,set_active:false,active_exercise_id:"",pending_set_logging:true,pending_set_exercise_id:"e",rest_active:true};assert.equal(readReportedReps(pending),12);const next={...d,exercises:[{id:"e",set_logs:[{reps:12}]}]};assert.equal(readReportedReps(next),null);assert.equal(validReportedSet("",100),false);assert.equal(validReportedSet(12,""),false);assert.equal(validReportedSet(12,0),true);assert.equal(validReportedSet(12,55.5),true);});
test("user-led mode can explicitly add a set after completing plan without losing logs",()=>{const s={id:"s",status:"active",user_led_training:true,exercises:[{id:"e",completed:true,planned_sets:2,set_logs:[{reps:10},{reps:12}]}]};const added=addUserRequestedSet(s);assert.equal(added.exercises[0].planned_sets,3);assert.equal(added.exercises[0].completed,false);assert.equal(added.exercises[0].set_logs.length,2);assert.equal(added.exercises[0].original_planned_sets,2);assert.equal(addUserRequestedSet(added),added);const busy={...s,rest_active:true};assert.equal(addUserRequestedSet(busy),busy);});

import {HEALTH_COACHING_CONTEXT_KEY,HEALTH_SAVED_GYMS_KEY,HEALTH_MEASUREMENT_SETTINGS_KEY,readSavedGyms,writeSavedGyms,readHealthCoachingContext,writeHealthCoachingContext,readMeasurementSettings,writeMeasurementSettings,ensureHealthCoachingContext} from "../src/components/customer-health/healthCoachingContext.js";
test("coaching context, gym and measurements never adopt legacy or another account",()=>{
 const prior=globalThis.window;const legacy=JSON.stringify([{id:"legacy",name:"Private"}]);const map=new Map([[HEALTH_SAVED_GYMS_KEY,legacy],[HEALTH_COACHING_CONTEXT_KEY,JSON.stringify({identity:{primary_goal:"Legacy goal"}})],[HEALTH_MEASUREMENT_SETTINGS_KEY,JSON.stringify({weight:{last_logged_at:"legacy"}})]]);globalThis.window={localStorage:{getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)}};
 try {ensureHealthCoachingContext({primary_goal:"Owner A goal"},"A");writeSavedGyms([{id:"A-gym",name:"Owner A gym",equipment:["Dumbbells"]}],"A");writeMeasurementSettings({weight:{last_logged_at:"A-date"}},"A");assert.equal(readSavedGyms("A")[0].id,"A-gym");assert.equal(readHealthCoachingContext("A").identity.primary_goal,"Owner A goal");assert.equal(readMeasurementSettings("A").weight.last_logged_at,"A-date");assert.equal(readSavedGyms("B")[0].id,"home");assert.equal(readHealthCoachingContext("B").identity.primary_goal,"General fitness");assert.equal(readMeasurementSettings("B").weight.last_logged_at,"");assert.equal(readSavedGyms()[0].id,"home");writeSavedGyms([{id:"no-owner"}]);assert.equal(map.get(HEALTH_SAVED_GYMS_KEY),legacy);assert.equal(readSavedGyms("A")[0].id,"A-gym");}finally{if(prior===undefined)delete globalThis.window;else globalThis.window=prior;}
});
