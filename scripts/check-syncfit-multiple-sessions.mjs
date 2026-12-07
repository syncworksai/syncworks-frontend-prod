import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRecentMuscleConflict, chooseRecoverySafeWorkout, latestCompletedWorkout } from "../src/components/customer-health/healthWorkoutRecoveryGuard.js";
import { currentDayWorkout } from "../src/components/customer-health/healthWorkoutDateLifecycle.js";

const today = "2026-12-04";
const morning = { id: "morning", status: "completed", finished_at: today+"T09:00:00Z", workout_name: "Chest" };
const evening = { id: "evening", status: "completed", finished_at: today+"T16:00:00Z", workout_name: "Core" };
const history = [{type:"workout_session", session: morning}, evening];
test("both completed sessions contribute to recovery overlap", () => {
  const result = evaluateRecentMuscleConflict({proposedWorkout:{workout_name:"Chest"},history,today});
  assert.equal(result.conflict,true);
  assert.ok(result.overlap.includes("chest"));
  assert.ok(result.recentFocus.includes("core"));
  assert.equal(latestCompletedWorkout(history,today).id,"evening");
});
test("alternate avoids muscle groups from both sessions", () => {
  const result = chooseRecoverySafeWorkout({proposedWorkout:{workout_name:"Chest"},candidates:[{workout_name:"Core"},{workout_name:"Calves"}],history,today});
  assert.equal(result.workout.workout_name,"Calves");
});
test("outdated sessions do not create a recent overlap", () => {
  assert.equal(evaluateRecentMuscleConflict({proposedWorkout:{workout_name:"Chest"},history:[{...morning,finished_at:"2026-12-01T09:00:00Z"}],today}).conflict,false);
});
test("today's pending second plan remains selectable after first completes", () => {
  assert.equal(currentDayWorkout([{id:"a",ymd:today,status:"Completed",workout_name:"Chest"},{id:"b",ymd:today,status:"Planned",workout_name:"Core"}],today).id,"b");
});

import { workoutDurationMinutes } from "../src/components/customer-health/healthWorkoutDuration.js";
test("requested duration overrides template duration",()=>assert.equal(workoutDurationMinutes({requested_duration_minutes:30,duration_minutes:45}),30));
test("duration falls back only to a valid stored value",()=>assert.equal(workoutDurationMinutes({requested_duration_minutes:0,duration_minutes:"45 min"}),45));
test("unknown and invalid durations stay unknown",()=>{assert.equal(workoutDurationMinutes({}),null);assert.equal(workoutDurationMinutes({duration_minutes:"30-45"}),null);assert.equal(workoutDurationMinutes(null),null);});

test("partial session counts actual chest sets, not planned back or warmups",()=>{
 const session={...morning,status:"partial",workout_name:"Full body",exercises:[
 {name:"Chest press",set_logs:[{actual_reps:10}]},
 {name:"Seated row",set_logs:[]},
 {name:"Biceps curl",set_logs:[{actual_reps:10,set_type:"warmup"}]}
 ]};
 const result=evaluateRecentMuscleConflict({proposedWorkout:{workout_name:"Chest"},history:[session],today});
 assert.equal(result.conflict,true);
 assert.deepEqual(result.recentFocus,["chest"]);
 assert.equal(evaluateRecentMuscleConflict({proposedWorkout:{workout_name:"Back"},history:[session],today}).conflict,false);
});
test("cancelled sessions and unclassified alternates are not treated as recovery evidence",()=>{
 assert.equal(evaluateRecentMuscleConflict({proposedWorkout:{workout_name:"Chest"},history:[{...morning,status:"cancelled"}],today}).conflict,false);
 const result=chooseRecoverySafeWorkout({proposedWorkout:{workout_name:"Chest"},history:[morning],candidates:[{workout_name:"Mystery session"}],today});
 assert.equal(result.needsRebuild,true);
});

test("recovery matching does not confuse cable with abs or narrow with row",()=>{
 const result=evaluateRecentMuscleConflict({proposedWorkout:{workout_name:"Core"},history:[{...morning,exercises:[{name:"Cable chest fly",set_logs:[{actual_reps:10}]}]}],today});
 assert.equal(result.conflict,false);assert.deepEqual(result.recentFocus,["chest"]);
});

import { countWorkoutsThisWeek, summarizeWeekPlan } from "../src/components/customer-health/healthDailyLifecycle.js";
test("partial and cancelled history does not inflate weekly completion",()=>{
 const date=new Date(2026,11,4,12);
 const rows=[{ymd:today,status:"completed"},{ymd:today,session:{status:"partial",ymd:today}},{ymd:today,status:"cancelled"},{ymd:today,type:"cardio"},{ymd:today,session:{status:"completed",partial:true,ymd:today}},{ymd:today,status:"completed",plan_fully_completed:false}];
 assert.equal(countWorkoutsThisWeek(rows,date),2);
 assert.equal(summarizeWeekPlan([{ymd:today,workout_name:"Chest",status:"Planned"}],rows).completed_sessions,2);
 assert.equal(rows.length,6);
});

import { annotateWorkoutDateLifecycle } from "../src/components/customer-health/healthWorkoutDateLifecycle.js";
test("saved partial session stays partial even with finish timestamp",()=>{
 const date=new Date(2026,11,5,12);
 const result=annotateWorkoutDateLifecycle({status:"partial",finished_at:today+"T18:00:00Z",ymd:today},{ymd:today},date);
 assert.equal(result.lifecycle_status,"Partial"); assert.equal(result.completed_late,false);
 const expired=annotateWorkoutDateLifecycle({...result,lifecycle_status:"Expired Partial"},{ymd:today},date);
 assert.equal(expired.lifecycle_status,"Expired Partial");
 assert.equal(annotateWorkoutDateLifecycle({status:"completed",ymd:today},{ymd:today},date).lifecycle_status,"Completed Late");
});
test("saved partial planner item does not displace a later planned session",()=>{
 assert.equal(currentDayWorkout([{id:"partial",ymd:today,status:"Partial",workout_name:"Chest"},{id:"next",ymd:today,status:"Planned",workout_name:"Core"}],today).id,"next");
});

import { runLocalCoachTurn, addCoachProposalToPlanner, isWorkoutPlanningRequest } from "../src/components/customer-health/healthCoachChat.js";
test("next-week workout request creates proposal without scheduling until approval",()=>{
 const snapshot={coach_profile:{goal:"strength",location:"gym",days_per_week:3,time_available_minutes:45,intensity:"balanced"},preferred_workout_time:"11:00",week_plan:[]};
 assert.equal(isWorkoutPlanningRequest("Build my workout plan for next week"),true);
 const result=runLocalCoachTurn({snapshot,userText:"Build my workout plan for next week"});
 assert.equal(result.proposal.status,"proposed");
 assert.equal(result.proposal.workouts.length,3);
 assert.equal(result.snapshot.week_plan.length,0);
 const monday=new Date(result.proposal.start_ymd+"T12:00:00");
 assert.equal(monday.getDay(),1);
 const approved=addCoachProposalToPlanner(result.snapshot,result.proposal);
 assert.equal(approved.added,true);
 assert.equal(approved.snapshot.week_plan[0].ymd,result.proposal.start_ymd);
 assert.equal(approved.snapshot.coach_plan_proposal.status,"approved_pending_verification");
});
test("missing profile data keeps next-week intent through clarification",()=>{
 const snapshot={coach_profile:{goal:"strength",location:"gym",days_per_week:3,time_available_minutes:45},week_plan:[]};
 const first=runLocalCoachTurn({snapshot,userText:"Build my workout plan for next week"});
 assert.equal(first.snapshot.coach_planning_pending,true);
 assert.equal(first.proposal,null);
 const second=runLocalCoachTurn({snapshot:{...first.snapshot,coach_profile:{...first.snapshot.coach_profile,intensity:"balanced"}},userText:"Okay"});
 assert.equal(second.proposal.status,"proposed");
 assert.equal(new Date(second.proposal.start_ymd+"T12:00:00").getDay(),1);
 assert.equal(second.snapshot.week_plan.length,0);
});
