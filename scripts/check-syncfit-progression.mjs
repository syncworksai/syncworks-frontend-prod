import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {buildExerciseProgression,formatPreviousSet,findPreviousExercisePerformance} from "../src/components/customer-health/healthProgressionLogic.js";
const exercise={name:"Cable Chest Fly",planned_reps:"8-12",weight_unit:"lb",weight_increment:5};
const log={actual_weight:30,actual_reps:12,effort_label:"Too Easy",form_quality:"Good",pain_score:0,weight_unit:"lb"};
const row=(id,logs,status="completed",finished_at="2026-12-04T12:00:00Z")=>({id,status,finished_at,exercises:[{...exercise,set_logs:logs}]});
const recommendation=(logs,overrides={})=>buildExerciseProgression({exercise:{...exercise,...overrides},history:[row("a",logs)]}).recommendation;
test("flat and wrapped partial history with real sets; ignores empty newer record",()=>{
 const older=row("old",[log],"partial");
 const newer=row("new",[],"completed","2026-12-04T13:00:00Z");
 assert.equal(findPreviousExercisePerformance({history:[newer,{type:"workout_session",session:older}],exerciseName:exercise.name}).session.id,"old");
 assert.equal(findPreviousExercisePerformance({history:[older],exerciseName:exercise.name}).sets.length,1);
});
test("rep range uses upper endpoint and explicit increment",()=>{
 const result=recommendation([log]);
 assert.equal(result.reps,12);assert.equal(result.action,"increase");assert.equal(result.weight,35);
});
test("missing increment, mixed units, pain and hard effort block increases",()=>{
 assert.notEqual(recommendation([log],{weight_increment:null}).action,"increase");
 assert.notEqual(recommendation([log],{weight_unit:"kg"}).action,"increase");
 assert.notEqual(recommendation([{...log,pain_score:1}]).action,"increase");
 assert.notEqual(recommendation([{...log,effort_label:"Too Hard"}]).action,"increase");
 assert.notEqual(recommendation([{...log,effort_label:""}]).action,"increase");
 assert.notEqual(recommendation([{...log,actual_weight:""}]).action,"increase");
});
test("unknown loads and explicit bodyweight stay distinct",()=>{
 assert.match(formatPreviousSet({weight:""}),/Load not logged/);
 assert.match(formatPreviousSet({weight:"BW"}),/Bodyweight/);
});

import {athleteViewportStyle,mergeAthleteDraft} from "../src/components/customer-health/healthAthleteProfileLayout.mjs";
import {readFileSync as readAthleteFile} from "node:fs";
test("athlete profile follows 390/375 mobile visible viewport and keyboard rather than ancestor height",()=>{
 const normal=athleteViewportStyle({width:390,height:844,offsetTop:0,offsetLeft:0});
 assert.deepEqual(normal,{"--athlete-viewport-height":"844px","--athlete-viewport-top":"0px","--athlete-viewport-left":"0px","--athlete-viewport-width":"390px"});
 const keyboard=athleteViewportStyle({width:375,height:342,offsetTop:36,offsetLeft:0});
 assert.equal(keyboard["--athlete-viewport-height"],"342px");
 assert.equal(keyboard["--athlete-viewport-top"],"36px");
 assert.equal(keyboard["--athlete-viewport-width"],"375px");
 assert.deepEqual(athleteViewportStyle(undefined),{});
 assert.deepEqual(athleteViewportStyle({height:0,width:375}),{});
});
test("athlete draft retains deliberately cleared and zero values across cloud refresh but not across reopen",()=>{
 const previous={weight:"",height_in:0,equipment:"Dumbbells",age:"36"};
 const incoming={weight:"184",height_in:"10",equipment:"Barbell",age:"37"};
 const dirty=new Set(["weight","height_in","equipment"]);
 assert.deepEqual(mergeAthleteDraft(previous,incoming,dirty,false),{weight:"",height_in:0,equipment:"Dumbbells",age:"37"});
 assert.deepEqual(mergeAthleteDraft(previous,incoming,dirty,true),incoming);
});
test("athlete profile is a body portal, one focused mobile panel, anchored safe Save and all existing input fields",()=>{
 const component=readAthleteFile(new URL("../src/components/customer-health/HealthProfileIntakeDrawer.jsx",import.meta.url),"utf8");
 const css=readAthleteFile(new URL("../src/components/customer-health/healthAthleteProfileMobile.css",import.meta.url),"utf8");
 assert.match(component,/createPortal\(content, document.body\)/);
 assert.match(component,/role="dialog"/);
 assert.match(component,/aria-pressed=\{panel === value\}/);
 assert.match(component,/data-athlete-visible=\{panel \? panel === activePanel/);
 assert.match(component,/mainRef.current.scrollTop = 0/);
 assert.match(component,/setProfile\?\.\(nextProfile\)/);
 assert.match(component,/setSnapshot\?\.\(\(previous\)/);
 const fields=[...new Set([...component.matchAll(/patch\("([^"]+)"/g)].map(m=>m[1]))].sort();
 assert.deepEqual(fields,["activity_level","age","arm_in","avoid_movements","blood_pressure","body_fat_percent","calorie_goal","carb_goal","chest_in","coach_audio_mode","coach_voice_preference","dietary_preferences","equipment","experience","fat_goal","first_name","food_allergies","goal_detail","height_ft","height_in","hips_in","injuries","limitations","meals_per_day","neck_in","nutrition_goal","preferred_time","primary_goal","protein_goal","resting_heart_rate","session_minutes","sex","sleep_goal_hours","sport","step_goal","surgeries","target_weight","thigh_in","training_days","training_location","waist_in","water_goal_oz","weight"]);
 for(const panel of ["basics","measurements","goal","schedule","equipment","safety","targets","preferences","daily","voice"])assert.match(component,new RegExp('panel="'+panel+'"'));
 assert.match(css,/body > \.syncfit-athlete-profile\.syncfit-profile-sheet/);
 assert.match(css,/height: var\(--athlete-viewport-height, 100dvh\) !important/);
 assert.match(css,/data-athlete-visible="false"/);
 assert.match(css,/repeat\(2, minmax\(0, 1fr\)\)/);
 assert.match(css,/repeat\(3, minmax\(0, 1fr\)\)/);
 assert.match(css,/env\(safe-area-inset-top/);
 assert.match(css,/env\(safe-area-inset-bottom/);
 assert.match(css,/\.syncfit-profile-footer\s*\{[\s\S]*?flex: none !important/);
 assert.match(css,/font-size: 16px !important/);
});

import {verifiedSarahAccess,syncfitCenterConfig,syncfitDockReserve,SYNCFIT_SOPHIE_AVATAR,SYNCFIT_SOPHIE_PORTRAIT,SYNCFIT_SARAH_AVATAR} from "../src/components/customer-health/healthCoachDock.mjs";
test("Sophie appears only with authenticated owner or active SYNCFIT subscription proof",()=>{
 const paid={has_ai_access:true,access_source:"subscription",subscription_active:true};
 const founder={has_ai_access:true,access_source:"owner",owner_access:true};
 assert.equal(verifiedSarahAccess(paid,true),true);
 assert.equal(verifiedSarahAccess(founder,true),true);
 for(const status of [null,{has_ai_access:true},{...paid,subscription_active:false},{...founder,owner_access:false},{has_ai_access:true,access_source:"promo",promo_redeemed:true},{has_ai_access:true,access_source:"complimentary"}, {...paid,has_ai_access:false}])assert.equal(verifiedSarahAccess(status,true),false);
 assert.equal(verifiedSarahAccess(paid,false),false);
 const proof={owner:"A",healthAccess:true,sarahAllowed:true};
 assert.equal(syncfitCenterConfig(proof,"A").portrait,SYNCFIT_SOPHIE_AVATAR);
 assert.equal(syncfitCenterConfig(proof,"A").label,"Sophie");
 for(const invalid of [null,{...proof,owner:"B"},{...proof,sarahAllowed:false},{...proof,healthAccess:false}]){const c=syncfitCenterConfig(invalid,"A");assert.equal(c.label,invalid?.owner==="A"&&invalid?.healthAccess===true?"Coach":"Plan");assert.equal(c.portrait,null);}
 assert.equal(syncfitCenterConfig(proof,"").label,"Plan");
 const pending={owner:"A",healthAccess:true,sarahAllowed:false,coachAccessPending:true};
 assert.equal(syncfitCenterConfig(pending,"A").ariaLabel,"Open SYNCFIT coach (checking access)");
 assert.equal(syncfitCenterConfig(pending,"A").portrait,null);
 assert.equal(syncfitCenterConfig(pending,"B").label,"Plan");
});
test("measured dock reserve covers compact 375 and 390 phone safe area without blank gap",()=>{
 assert.equal(syncfitDockReserve(667,595),78);
 assert.equal(syncfitDockReserve(844,744),106);
 assert.equal(syncfitDockReserve(844,743.5),107);
 assert.equal(syncfitDockReserve(844,0),null);
 assert.equal(syncfitDockReserve(0,0),null);
});
test("SYNCFIT only mobile center resolves owned Sophie or manual planner; premium chat and artwork gated",()=>{
 const nav=readAthleteFile(new URL("../src/components/navigation/RoleAwareMobileNav.jsx",import.meta.url),"utf8");
 const page=readAthleteFile(new URL("../src/pages/CustomerHealth.jsx",import.meta.url),"utf8");
 const css=readAthleteFile(new URL("../src/components/customer-health/syncfit.css",import.meta.url),"utf8");
 const home=readAthleteFile(new URL("../src/components/customer-health/HealthMobileHome.jsx",import.meta.url),"utf8");
 const chat=readAthleteFile(new URL("../src/components/customer-health/CoachChatDrawer.jsx",import.meta.url),"utf8");
 assert.match(nav,/const center = healthRoute \? syncfitCenterConfig\(syncfitCoachProof,user.id\) : personalPilot/);
 assert.match(nav,/if\(healthRoute\)\{[^}]+SYNCFIT_DOCK_OPEN/);
 assert.match(nav,/healthRoute\?\(center.portrait\?<img src=\{center.portrait\}/);
 assert.match(nav,/!healthRoute&&personalPilot&&assistantCounts.workday/);
 assert.match(nav,/syncfitDockReserve\(window.innerHeight,dock.getBoundingClientRect\(\).top\)/);
 assert.match(page,/verifiedSarahAccess\(status,true\)/);
 assert.match(page,/setDrawer\("coach-chat"\)/);
 assert.match(page,/getToken\(\)!==authToken \|\| drawer/);
 assert.match(page,/if\(!hasHealthAccess\)\{const plan=document.querySelector\("\[data-syncfit-enrollment-plan\]"\)/);
 assert.match(page,/themeColor.setAttribute\("content","#080808"\)/);
 assert.match(page,/data-syncfit-mobile-canvas/);
 assert.match(home,/sarahAllowed\?<img src=\{SYNCFIT_SOPHIE_AVATAR\}/);
 assert.match(chat,/return sarahAllowed \? <img src=\{SYNCFIT_SOPHIE_AVATAR\}/);
 assert.match(chat,/!sarahAccessRef.current \|\| getToken\(\)!==authToken\)\{setProviderNote\("Local planning only/);
 assert.match(chat,/draftPlanIntent\("build"\)/);
 assert.match(chat,/coachAccessPending \|\| !planningOwner \|\| getToken\(\)!==authToken\)return;\s*if\(kind==="adjust"/);
 assert.match(chat,/Checking coach access/);
 assert.match(chat,/disabled=\{!input.trim\(\) \|\| sending \|\| coachAccessPending\}/);
 assert.match(chat,/aria-label="Check Sophie live phone call availability"/);
 assert.match(chat,/getHealthLiveVoiceReadiness\(authToken,abort.signal\)/);
 assert.match(chat,/No microphone or paid call started/);
 assert.match(chat,/Open Workout for local guidance/);
 assert.match(home,/onOpen\?\.\("coach-chat"\)/);
 assert.match(chat,/draftPlanIntent\("adjust"\)/);
 assert.match(chat,/prepareGroundedApproval/);
 assert.match(chat,/patchCustomerHealthProfile\(\{approve_workout_plan/);
 assert.match(css,/nav.sw-role-mobile-nav\[data-syncfit-route="true"\]\[data-syncfit-phone="true"\] \{[\s\S]*?bottom: 0 !important/);
 assert.match(css,/env\(safe-area-inset-bottom, 0px\)/);
 assert.match(css,/--syncfit-mobile-dock-reserve/);
 assert.match(css,/html:has\(\[data-syncfit-mobile-canvas="true"\]\)/);
});


test("mobile workout keeps status and pause/save accessible and routes exercise changes directly",()=>{
 const active=readAthleteFile(new URL("../src/components/customer-health/ActiveWorkoutSessionDrawer.jsx",import.meta.url),"utf8");
 const compact=readAthleteFile(new URL("../src/components/customer-health/WorkoutFocusCompactPanel.jsx",import.meta.url),"utf8");
 const css=readAthleteFile(new URL("../src/components/customer-health/healthWorkoutMobileV2.css",import.meta.url),"utf8");
 const starter=readAthleteFile(new URL("../src/components/customer-health/OpenWorkoutStartDrawer.jsx",import.meta.url),"utf8");
 assert.match(active,/syncfit-workout-header-row/);
 assert.doesNotMatch(css,/health-active-workout-header > \*:not/);
 assert.match(css,/syncfit-compact-actions \{[\s\S]*?position: fixed/);
 assert.match(active,/onComeBackLater=\{\(\)=>setQueueOpen\(true\)\}/);
 assert.match(active,/manualMode=\{!adaptiveCoachAllowed\}/);
 assert.match(active,/const coachAudioMode = !adaptiveCoachAllowed \|\| getToken\(\)!==authToken \|\| guidedEnabled \? "off"/);
 assert.match(compact,/const image = sarahAllowed \?/);
 assert.match(compact,/onComeBackLater=\{\(\)=>\{setDrawerMode\(""\);onComeBackLater\?\.\(\);\}\}/);
 assert.match(starter,/z-\[2147482000\]/);
});

import {recordedSetSummary,exactMovementCatalog,movementTutorialSearch} from "../src/components/customer-health/healthWorkoutDisplay.mjs";
test("recorded workout summary preserves actual load, units and sides; unknown remains unknown",()=>{
 assert.equal(recordedSetSummary({actual_weight:20,weight_unit:"kg",weight_basis:"per_hand",actual_reps:8,reps_basis:"each_side",set_type:"warmup"}),"20 kg per hand · 8 reps each side · Warm-up");
 assert.equal(recordedSetSummary({target_reps:12,target_weight:90}),"Load not recorded · Reps not recorded");
 assert.equal(recordedSetSummary({actual_weight:0,weight_basis:"bodyweight",actual_reps:10}),"Bodyweight · 10 reps");
 assert.match(recordedSetSummary({actual_weight:50,actual_reps:5}),/unit unknown/);
});
test("substituted movement setup follows the substitute, not the original equipment",()=>{
 const catalog=[{id:"one",name:"Press",equipment:"barbell"},{id:"two",name:"Cable fly",equipment:"cable"}];
 assert.equal(exactMovementCatalog(catalog,{catalog_id:"one",name:"Press",substitute_name:"Cable fly"}).equipment,"cable");
 assert.equal(exactMovementCatalog(catalog,{catalog_id:"one",name:"Press",substitute_name:"Custom"}),undefined);
 assert.match(movementTutorialSearch("Cable fly"),/^https:\/\/www\.youtube\.com\/results\?search_query=Cable%20fly/);
});

import {confirmedHomeEquipment} from "../src/components/customer-health/healthConfirmedEquipment.mjs";
test("Home equipment checks require every confirmed item and fail closed on unknown or empty selections",()=>{
 const catalog=[{name:"Dumbbell Bench Press",equipment:"Dumbbells and bench"}];
 assert.equal(confirmedHomeEquipment({name:"Dumbbell Bench Press"},["dumbbells"],catalog),false);
 assert.equal(confirmedHomeEquipment({name:"Dumbbell Bench Press"},["dumbbells","bench"],catalog),true);
 assert.equal(confirmedHomeEquipment({equipment:"Bodyweight"},[]),false);
 assert.equal(confirmedHomeEquipment({equipment:"Bodyweight"},["bands"]),false);
 assert.equal(confirmedHomeEquipment({equipment:"Floor"},["bodyweight"]),true);
 assert.equal(confirmedHomeEquipment({equipment:"Resistance band",equipment_key:"bands"},["bands"]),true);
 assert.equal(confirmedHomeEquipment({equipment:"Dumbbells and incline bench"},["dumbbells","bench"]),false);
 assert.equal(confirmedHomeEquipment({equipment:"Treadmill"},["cardio"]),false);
 assert.equal(confirmedHomeEquipment({name:"Unknown movement"},["bodyweight"]),false);
});
test("Coach Pick filters the current Home equipment checklist before showing or starting a recommendation",()=>{
 const source=readAthleteFile(new URL("../src/components/customer-health/PlanTodayWorkoutDrawer.jsx",import.meta.url),"utf8");
 assert.match(source,/locationAllowed\(exercise, location\) && \(location!=="Home" \|\| equipmentAllowed\(exercise,homeEquipment\)\)/);
 assert.match(source,/available_equipment:homeEquipment/);
 assert.match(source,/disabled=\{!\(plan\?\.exercises \|\| \[\]\).length\}/);
});

test("Sophie only replaces SYNCFIT coach display; other employee identities and entitlement keys remain",()=>{
 const files=["src/components/customer-health/CoachChatDrawer.jsx","src/components/customer-health/HealthMobileHome.jsx","src/components/customer-health/WorkoutFocusCompactPanel.jsx","src/components/customer-health/GuidedRepPanel.jsx","src/components/customer-health/healthLocalWorkoutListener.mjs","src/components/customer-health/ActiveWorkoutSessionDrawer.jsx","src/pages/CustomerHealth.jsx"];
 for(const path of files){const page=readAthleteFile(path,"utf8");assert.match(page,/Sophie|SOPHIE/,path);assert.doesNotMatch(page,/\bSarah\b|\bSARAH\b/,path);}
 const roster=readAthleteFile("src/components/sync/pilotAgentRoster.js","utf8");
 assert.match(roster,/name: "Sydney", role: "Chief of Staff"/);
 assert.match(roster,/name: "Sarah", role: "Property Assistant"/);
 assert.match(roster,/name: "Sophia", role: "Strategic Research"/);
 assert.equal(SYNCFIT_SOPHIE_AVATAR,"/brands/syncfit-sophie-avatar.webp");
 assert.equal(SYNCFIT_SARAH_AVATAR,SYNCFIT_SOPHIE_AVATAR);
 assert.equal(SYNCFIT_SOPHIE_PORTRAIT,"/brands/syncfit-sophie-approved.jpg");
 const proof={owner:"A",healthAccess:true,sarahAllowed:true};
 assert.equal(syncfitCenterConfig(proof,"A").ariaLabel,"Open Sophie, SYNCFIT coach");
 assert.equal(syncfitCenterConfig({...proof,owner:"B"},"A").label,"Plan");
});

test("approved Sophie original and avatar are exact known binaries; existing owner proof is still required",()=>{
 const original=readAthleteFile("public"+SYNCFIT_SOPHIE_PORTRAIT);
 const avatar=readAthleteFile("public"+SYNCFIT_SOPHIE_AVATAR);
 assert.equal(original.length,188428);
 assert.equal(createHash("sha256").update(original).digest("hex"),"5c422c2911480447c0bae49f35033ef74a7eb7adc64ede457f5529461eaf00dc");
 assert.equal(avatar.length,18660);
 assert.equal(createHash("sha256").update(avatar).digest("hex"),"df0a375ef94e367a7b6bdbf2e6cc3a477356a2c6db294ef0098989e3bafedd4c");
 assert.equal(original.subarray(0,2).toString("hex"),"ffd8");
 assert.equal(avatar.subarray(0,4).toString(),"RIFF");
 assert.equal(avatar.subarray(8,12).toString(),"WEBP");
 const entitled={owner:"synthetic-1",healthAccess:true,sarahAllowed:true};
 assert.deepEqual(syncfitCenterConfig(entitled,"synthetic-1"),{label:"Sophie",ariaLabel:"Open Sophie, SYNCFIT coach",portrait:SYNCFIT_SOPHIE_AVATAR,sync:true});
 assert.equal(syncfitCenterConfig(entitled,"synthetic-2").portrait,null);
 assert.equal(syncfitCenterConfig({...entitled,sarahAllowed:false},"synthetic-1").portrait,null);
 assert.equal(syncfitCenterConfig({...entitled,healthAccess:false},"synthetic-1").portrait,null);
 const compact=readAthleteFile("src/components/customer-health/WorkoutFocusCompactPanel.jsx","utf8");
 assert.match(compact,/const image = sarahAllowed \? SYNCFIT_SOPHIE_AVATAR : ""/);
});
