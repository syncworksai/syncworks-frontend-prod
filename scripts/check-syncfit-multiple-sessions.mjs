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
