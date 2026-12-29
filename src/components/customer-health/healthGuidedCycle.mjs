import {parseReportedRepCount,suggestedTempoPhase,validUserLedLoad} from "./healthUserLedTraining.mjs";
const targets=n=>Number.isInteger(n)&&n>=1&&n<=40;
const count=n=>Number.isInteger(n)&&n>=1&&n<=100;
const int=raw=>parseReportedRepCount("count "+raw);
export function parseGuidedCommand(raw) {
 const text=String(raw||"").trim().toLowerCase().replace(/[.!?]+$/,"").replace(/^(?:sophie|sarah)[,:]?\s+/,"");
 if(text==="all stop"||text==="stop guide"||text==="finish set")return{type:"stop"};
 if(text==="pause guide")return{type:"pause"};
 if(text==="resume guide")return{type:"resume"};
 if(text==="start guide")return{type:"start"};
 if(text==="save set")return{type:"save"};
 if(text==="switch sides")return{type:"switch_side"};
 if(text==="rest done")return{type:"rest_done"};
 if(text==="working set")return{type:"set_kind",kind:"working"};
 if(text==="warmup set"||text==="warm-up set")return{type:"set_kind",kind:"warmup"};
 if(text==="another set")return{type:"another_set"};
 if(text==="next exercise")return{type:"next_exercise"};
 const movement=text.match(/^choose exercise ([a-z0-9][a-z0-9 -]{1,78})$/);if(movement)return{type:"choose_exercise",name:movement[1]};
 const target=text.match(/^target (\d{1,2}|[a-z]+)$/);if(target&&targets(int(target[1])))return{type:"target",target:int(target[1])};
 const more=text.match(/^continue to (\d{1,2}|[a-z]+)$/);
 if(more&&targets(int(more[1])))return{type:"continue",target:int(more[1])};
 const actual=text.match(/^actual (\d{1,3}|[a-z]+)(?: reps)?$/);
 if(actual&&count(int(actual[1])))return{type:"actual",reps:int(actual[1])};
 const rep=text.match(/^rep (\d{1,3}|[a-z]+)$/);
 if(rep&&count(int(rep[1])))return{type:"rep",reps:int(rep[1])};
 const side=text.match(/^(left|right|both) side(?:s)?$/);if(side)return{type:"side",side:side[1]};
 const load=text.match(/^load (\d{1,4}(?:\.\d+)?) (lb|lbs|pounds|kg|kilograms) (total|per side|per hand|unspecified)$/);
 if(load){const weight=load[1],unit=/^k/.test(load[2])?"kg":"lb",basis=load[3].replace(" ","_");if(validUserLedLoad(1,weight,unit)&&Number(weight)>0)return{type:"load",weight,unit,basis};}
 if(text==="bodyweight")return{type:"load",weight:"0",unit:"",basis:"bodyweight"};
 return null;
}
export function createGuidedCycle({key,target,inhale,exhale,hold=0,order="lower_first",now}) {
 if(!key||!targets(Number(target))||!Number.isFinite(now)||!suggestedTempoPhase(0,inhale,exhale,hold,order))return null;
 return {key,target:Number(target),inhale:Number(inhale),exhale:Number(exhale),hold:Number(hold),order,state:"running",elapsedMs:0,lastAt:now,guidedCycles:0,actual:null};
}
export function tickGuidedCycle(guide,now) {
 if(guide?.state!=="running")return guide;
 const delta=now-guide.lastAt;
 if(!Number.isFinite(delta)||delta<0||delta>2500)return {...guide,state:"interrupted",lastAt:null};
 const interval=(guide.inhale+guide.exhale+guide.hold)*1000;
 const elapsedMs=Math.min(guide.target*interval,guide.elapsedMs+delta),guidedCycles=Math.floor(elapsedMs/interval);
 return {...guide,elapsedMs,lastAt:now,guidedCycles,state:guidedCycles>=guide.target?"checkpoint":"running"};
}
export function handleGuidedCommand(guide,command,now,key) {
 if(!guide||!command||guide.key!==key)return guide;
 if(command.type==="pause"&&guide.state==="running")return {...guide,state:"interrupted",lastAt:null};
 if(command.type==="resume"&&guide.state==="interrupted"&&Number.isFinite(now)&&guide.target>guide.guidedCycles)return {...guide,state:"running",lastAt:now};
 if(command.type==="stop"&&["running","checkpoint","interrupted"].includes(guide.state))return {...guide,state:"awaiting_actual",lastAt:null};
 if(command.type==="continue"&&["checkpoint","interrupted"].includes(guide.state)&&targets(command.target)&&command.target>=guide.target&&command.target>guide.guidedCycles&&Number.isFinite(now))return {...guide,target:command.target,state:"running",lastAt:now};
 if(command.type==="actual"&&guide.state==="awaiting_actual"&&count(command.reps))return {...guide,actual:command.reps};
 return guide;
}
export function guidePhase(guide) {
 return guide?.state==="running"?suggestedTempoPhase(Math.floor(guide.elapsedMs/1000),guide.inhale,guide.exhale,guide.hold,guide.order):null;
}
export function guideSaveProof(guide,load,side,key,setType) {
 if(guide?.key!==key||guide.state!=="awaiting_actual"||!count(guide.actual)||!["working","warmup"].includes(setType)||!["both","left","right"].includes(side)||!validUserLedLoad(guide.actual,load?.weight,load?.unit))return null;
 if(Number(load.weight)===0?load.basis!=="bodyweight":!["total","per_side","per_hand","unspecified"].includes(load.basis))return null;
 return {actual_reps:String(guide.actual),actual_weight:String(load.weight),reps:String(guide.actual),weight:String(load.weight),weight_unit:Number(load.weight)===0?"":load.unit,weight_basis:load.basis,side, pain_score:"",form_quality:"",rpe:"",set_type:setType,guided_rep_summary:{guided_cycles:guide.guidedCycles,checkpoint_target:guide.target,confirmed_actual:guide.actual,source:"user_confirmed_actual_not_motion"}};
}
export function otherSide(side){return side==="left"?"right":side==="right"?"left":null;}
