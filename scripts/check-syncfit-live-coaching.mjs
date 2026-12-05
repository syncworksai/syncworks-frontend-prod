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
