import test from "node:test";
import assert from "node:assert/strict";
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
