import {parseReportedRepCount,suggestedTempoPhase,validUserLedLoad} from "./healthUserLedTraining.mjs";
const targets=n=>Number.isInteger(n)&&n>=1&&n<=40;
const count=n=>Number.isInteger(n)&&n>=1&&n<=100;
const int=raw=>parseReportedRepCount("count "+raw);
export function parseGuidedCommand(raw) {
 const text=String(raw||"").trim().toLowerCase().replace(/[.!?]+$/,"").replace(/^(?:sophie|sarah)[,:]?\s+/,"");
 if(["all stop","stop guide","finish set","stop","stop set"].includes(text))return{type:"stop"};
 if(["pain","it hurts","that hurts"].includes(text))return{type:"stop",reason:"pain"};
 if(["pause guide","pause","not ready","i'm not ready","im not ready","wait","hold on","one second"].includes(text))return{type:"pause"};
 if(["resume guide","resume"].includes(text))return{type:"resume"};
 if(["ready","i'm ready","im ready","i am ready","okay ready","ok ready"].includes(text))return{type:"ready"};
 if(["restart guide","restart","start over"].includes(text))return{type:"restart"};
 if(text==="start guide")return{type:"start"};
 if(["slow down","slower","slow pace","slower cadence","two seconds up three seconds down","2 seconds up 3 seconds down","two up three down"].includes(text))return{type:"pace",mode:"slow"};
 if(["my pace","at my pace","user pace","follow my pace"].includes(text))return{type:"pace",mode:"user"};
 if(["guided pace","guide my pace"].includes(text))return{type:"pace",mode:"guided"};
 if(["easy","too easy","pretty easy","that was easy","felt easy"].includes(text))return{type:"feedback",label:"Too Easy"};
 if(["solid","just right","good challenge","felt good","that felt good"].includes(text))return{type:"feedback",label:"Just Right"};
 if(["tough","hard","too hard","pretty hard","that was tough","that was hard","fell behind","i fell behind"].includes(text))return{type:"feedback",label:"Too Hard"};
 if(["felt better","that felt better","better feel","better contraction","normal muscle burn","better contraction and normal muscle burn"].includes(text)){
   const notes=text==="normal muscle burn"?["normal_muscle_burn"]:text==="better contraction"?["better_contraction"]:text==="better contraction and normal muscle burn"?["better_contraction","normal_muscle_burn"]:["felt_better"];
   return{type:"feedback",label:"",notes};
 }
 if(text==="save set")return{type:"save"};
 if(["skip","skip set","skip exercise"].includes(text))return{type:"skip"};
 if(["switch sides","switch side","other side"].includes(text))return{type:"switch_side"};
 if(text==="rest done")return{type:"rest_done"};
 if(text==="working set")return{type:"set_kind",kind:"working"};
 if(text==="warmup set"||text==="warm-up set")return{type:"set_kind",kind:"warmup"};
 if(text==="another set")return{type:"another_set"};
 if(text==="next exercise")return{type:"next_exercise"};
 const movement=text.match(/^choose exercise ([a-z0-9][a-z0-9 -]{1,78})$/);if(movement)return{type:"choose_exercise",name:movement[1]};
 const target=text.match(/^target (\d{1,2}|[a-z]+)$/);if(target&&targets(int(target[1])))return{type:"target",target:int(target[1])};
 const more=text.match(/^continue to (\d{1,2}|[a-z]+)$/);
 if(more&&targets(int(more[1])))return{type:"continue",target:int(more[1])};
 const actualSet=text.match(/^(?:i (?:did|got|completed) )?(\d{1,4}(?:\.\d+)?)\s*(lb|lbs|pounds|kg|kilograms)(?:,| for| x)?\s+(\d{1,3}|[a-z]+) reps?$/);
 if(actualSet&&validUserLedLoad(int(actualSet[3]),actualSet[1],/^k/.test(actualSet[2])?"kg":"lb")&&count(int(actualSet[3]))&&Number(actualSet[1])>0)return{type:"actual_set",weight:actualSet[1],unit:/^k/.test(actualSet[2])?"kg":"lb",reps:int(actualSet[3])};
 const actual=text.match(/^(?:actual |i did |i completed |i got )(\d{1,3}|[a-z]+)(?: reps)?$/);
 if(actual&&count(int(actual[1])))return{type:"actual",reps:int(actual[1])};
 const rep=text.match(/^rep (\d{1,3}|[a-z]+)$/);
 if(rep&&count(int(rep[1])))return{type:"rep",reps:int(rep[1])};
 const side=text.match(/^(left|right|both) side(?:s)?$/);if(side)return{type:"side",side:side[1]};
 const load=text.match(/^load (\d{1,4}(?:\.\d+)?) (lb|lbs|pounds|kg|kilograms) (total|per side|per hand|unspecified)$/);
 if(load){const weight=load[1],unit=/^k/.test(load[2])?"kg":"lb",basis=load[3].replace(" ","_");if(validUserLedLoad(1,weight,unit)&&Number(weight)>0)return{type:"load",weight,unit,basis};}
 const correction=text.match(/^(?:actually|correct (?:the )?load to|correct (?:the )?weight to|change (?:the )?weight to) (\d{1,4}(?:\.\d+)?) (lb|lbs|pounds|kg|kilograms)$/);
 if(correction&&Number(correction[1])>0)return{type:"correct_load",weight:correction[1],unit:/^k/.test(correction[2])?"kg":"lb"};
 if(text==="bodyweight")return{type:"load",weight:"0",unit:"",basis:"bodyweight"};
 return null;
}
export function createGuidedCycle({key,target,inhale,exhale,hold=0,order="lower_first",paceMode="guided",now}) {
 if(!key||!targets(Number(target))||!Number.isFinite(now)||!suggestedTempoPhase(0,inhale,exhale,hold,order))return null;
 return {key,target:Number(target),inhale:Number(inhale),exhale:Number(exhale),hold:Number(hold),order,paceMode:paceMode==="user"?"user":"guided",state:"running",elapsedMs:0,lastAt:now,guidedCycles:0,actual:null};
}
export function tickGuidedCycle(guide,now) {
 if(guide?.state!=="running")return guide;
 const delta=now-guide.lastAt;
 if(!Number.isFinite(delta)||delta<0||delta>2500)return {...guide,state:"interrupted",lastAt:null};
 if(guide.paceMode==="user")return {...guide,lastAt:now};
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
 return guide?.state==="running"&&guide.paceMode!=="user"?suggestedTempoPhase(Math.floor(guide.elapsedMs/1000),guide.inhale,guide.exhale,guide.hold,guide.order):null;
}
export function validGuidedSetup(load,side,setType){
 if(!["working","warmup"].includes(setType)||!["both","left","right"].includes(side)||!validUserLedLoad(1,load?.weight,load?.unit))return false;
 return Number(load.weight)===0?load.basis==="bodyweight":["total","per_side","per_hand","unspecified"].includes(load.basis);
}
export function guideSaveProof(guide,load,side,key,setType,feedback="",notes=[]) {
 if(guide?.key!==key||guide.state!=="awaiting_actual"||!count(guide.actual)||!validGuidedSetup(load,side,setType)||!validUserLedLoad(guide.actual,load?.weight,load?.unit))return null;
 return {actual_reps:String(guide.actual),actual_weight:String(load.weight),reps:String(guide.actual),weight:String(load.weight),weight_unit:Number(load.weight)===0?"":load.unit,weight_basis:load.basis,side, pain_score:"",form_quality:"",rpe:"",effort_label:["Too Easy","Just Right","Too Hard"].includes(feedback)?feedback:"",set_type:setType,guided_rep_summary:{guided_cycles:guide.guidedCycles,checkpoint_target:guide.target,confirmed_actual:guide.actual,source:"user_confirmed_actual_not_motion",...(Array.isArray(notes)&&notes.some(note=>["felt_better","better_contraction","normal_muscle_burn"].includes(note))?{user_feedback:[...new Set(notes.filter(note=>["felt_better","better_contraction","normal_muscle_burn"].includes(note)))]}: {})}};
}
export function otherSide(side){return side==="left"?"right":side==="right"?"left":null;}

// A readiness countdown is purely local. If time jumps or authorization is
// lost, the caller interrupts rather than starting a delayed set unexpectedly.
export function createReadyCountdown(now,intent="start",target=null){
 if(!Number.isFinite(now)||!["start","resume","restart","continue"].includes(intent))return null;
 return {state:"counting",count:3,elapsedMs:0,lastAt:now,intent,target};
}
export function tickReadyCountdown(value,now){
 if(value?.state!=="counting")return value;
 const delta=now-value.lastAt;
 if(!Number.isFinite(delta)||delta<0||delta>1500)return {...value,state:"interrupted",lastAt:null};
 const elapsedMs=Math.min(3000,value.elapsedMs+delta);
 return {...value,elapsedMs,lastAt:now,count:Math.max(1,3-Math.floor(elapsedMs/1000)),state:elapsedMs>=3000?"ready":"counting"};
}
export function workoutPace(current,mode){
 if(mode==="slow")return {inhale:3,exhale:2,hold:0,order:"effort_first",paceMode:"guided"};
 if(mode==="user")return {...current,paceMode:"user"};
 if(mode==="guided")return {...current,paceMode:"guided"};
 return null;
}
export function interruptAndRetimeGuide(guide,tempo,key){
 if(!guide||guide.key!==key||!["running","interrupted","checkpoint"].includes(guide.state)||!tempo||!suggestedTempoPhase(0,tempo.inhale,tempo.exhale,tempo.hold,tempo.order))return guide;
 const interval=(tempo.inhale+tempo.exhale+tempo.hold)*1000;
 return {...guide,...tempo,elapsedMs:guide.guidedCycles*interval,state:"interrupted",lastAt:null};
}
export function restartGuidedCycle(guide,now,key){
 if(!guide||guide.key!==key||!["interrupted","checkpoint"].includes(guide.state)||!Number.isFinite(now))return guide;
 return {...guide,elapsedMs:0,guidedCycles:0,actual:null,state:"running",lastAt:now};
}
export function correctGuidedDraftLoad(load,command){
 if(!load||!command||!["total","per_side","per_hand","unspecified"].includes(load.basis)||!validUserLedLoad(1,command.weight,command.unit)||Number(command.weight)<=0)return null;
 return {weight:String(command.weight),unit:command.unit,basis:load.basis};
}
