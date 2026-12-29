import React,{useEffect,useRef,useState} from "react";
import {createLocalWorkoutListener} from "./healthLocalWorkoutListener.mjs";
import {repDraftKey} from "./healthUserLedTraining.mjs";
import {createGuidedCycle,tickGuidedCycle,handleGuidedCommand,guidePhase,guideSaveProof,parseGuidedCommand,otherSide,createReadyCountdown,tickReadyCountdown,workoutPace,interruptAndRetimeGuide,restartGuidedCycle,correctGuidedDraftLoad,validGuidedSetup} from "./healthGuidedCycle.mjs";
const baseLoad={weight:"",unit:"lb",basis:""};
const cls="min-h-10 rounded-lg border border-[#805b49] px-2 text-xs font-bold";
export default function GuidedRepPanel(props){
 const {enabled,onEnable,exercise,session,tempoGuide,setup,onTempoChange,authCurrent,readSession,onStartSet,onCancelStart,onStopSet,onSaveSet,onRep,onRestDone,onAnotherSet,onNextExercise,onChooseExercise}=props;
 const [target,setTarget]=useState(10),[guide,setGuide]=useState(null),[load,setLoad]=useState(baseLoad),[side,setSide]=useState(""),[setType,setSetType]=useState(""),[message,setMessage]=useState(""),[armed,setArmed]=useState(false),[readyGate,setReadyGate]=useState(null),[paceMode,setPaceMode]=useState("guided"),[feedback,setFeedback]=useState(""),[listening,setListening]=useState(false),[deviceVoice,setDeviceVoice]=useState(false);
 const state=useRef({guide:null,load:baseLoad,side:"",setType:"",armed:false,ready:null,pendingStart:null,paceMode:"guided",tempoOverride:null,feedback:"",feedbackNotes:[],target:10,switchPending:false}),latest=useRef(props);latest.current=props;
 const recognitionRef=useRef(null),movementRef=useRef(exercise?.id),armTimer=useRef(null),voiceRef=useRef(null),speechRef=useRef(null),lastCue=useRef("");
 const updateGuide=value=>{state.current.guide=value;setGuide(value);};
 const updateReady=value=>{state.current.ready=value;setReadyGate(value);};
 const updateFeedback=value=>{state.current.feedback=value;setFeedback(value);};
 const resetFeedback=()=>{updateFeedback("");state.current.feedbackNotes=[];};
 const updatePace=value=>{state.current.paceMode=value;setPaceMode(value);};
 const updateLoad=value=>{state.current.load=value;setLoad(value);};
 const updateSide=value=>{state.current.side=value;setSide(value);};
 const updateSetType=value=>{state.current.setType=value;setSetType(value);};
 const updateArmed=value=>{state.current.armed=value;setArmed(value);if(!value){state.current.pendingStart=null;if(armTimer.current){clearTimeout(armTimer.current);armTimer.current=null;}}};
 const cancelSpeech=()=>{if(speechRef.current){try{window.speechSynthesis.cancel();}catch{}speechRef.current=null;}};
 function stopListening(){
   const listener=recognitionRef.current;recognitionRef.current=null;
   if(listener)listener.stop();
   setListening(false);
 }
 function speakLocal(words){
   if(!voiceRef.current?.localService||!latest.current.authCurrent()||document.visibilityState==="hidden")return;
   cancelSpeech();try{const utterance=new SpeechSynthesisUtterance(words);utterance.voice=voiceRef.current;utterance.lang=voiceRef.current.lang;speechRef.current=utterance;utterance.onend=()=>{if(speechRef.current===utterance)speechRef.current=null;};window.speechSynthesis.speak(utterance);}catch{speechRef.current=null;}
 }
 function interrupt(reason){
   cancelSpeech();updateReady(null);if(state.current.armed)latest.current.onCancelStart?.();updateArmed(false);
   const g=state.current.guide;if(g?.state==="running")updateGuide({...g,state:"interrupted",lastAt:null});
   if(reason)setMessage(reason);
 }
 function scopeOf(s){return {sessionId:s?.id,exerciseId:s?.exercises?.[Number(s?.current_exercise_index||0)]?.id,setKey:repDraftKey(s)};}
 function sameScope(expected,s){const actual=scopeOf(s);return Boolean(expected?.sessionId&&expected?.exerciseId&&actual.sessionId===expected.sessionId&&actual.exerciseId===expected.exerciseId&&(!expected.setKey||expected.setKey===actual.setKey));}
 function getTempo(p,v){
   const pace=v.tempoOverride||p.tempoGuide||{};
   return {inhale:pace.inhale??3,exhale:pace.exhale??1,hold:pace.hold??0,order:pace.order||"lower_first",paceMode:v.paceMode};
 }
 function startActiveGuide(){
   const p=latest.current,s=p.readSession(),v=state.current;
   if(!p.enabled||!p.authCurrent()||!s?.set_active||s.paused||document.visibilityState==="hidden"||(v.armed&&!sameScope(v.pendingStart,s)))return;
   const key=repDraftKey(s),pace=getTempo(p,v);
   const next=createGuidedCycle({key,target:v.target,...pace,now:performance.now()});
   if(next){updateArmed(false);lastCue.current="";updateGuide(next);setMessage(v.paceMode==="user"?"Your pace. Tell me the actual completed reps when you finish.":"Guided cycles are suggestions, not measured reps. Stop whenever needed.");}
 }
 function prepareStart(intent="start",target=null){
   const p=latest.current,s=p.readSession(),v=state.current,g=v.guide;
   if(!p.enabled||!p.authCurrent()||!s||s.paused||s.pending_set_logging||s.rest_active||!s.exercises?.length||v.armed||v.ready?.state==="counting"||document.visibilityState==="hidden")return;
   const key=repDraftKey(s);
   if(g&&["running","awaiting_actual"].includes(g.state))return;
   if(g&&["interrupted","checkpoint"].includes(g.state)){
     if(!s.set_active||g.key!==key)return;
     if(intent==="start")intent="resume";
     if(intent==="resume"&&(g.state!=="interrupted"||g.target<=g.guidedCycles)){setMessage("Choose another target, or restart the guide explicitly.");return;}
     if(intent==="continue"&&(!Number.isInteger(target)||target<g.target||target<=g.guidedCycles||target>40))return;
   }else{
     if(intent==="continue")return;
     intent="start";
     if(!validGuidedSetup(v.load,v.side,v.setType)){setMessage("Confirm working/warm-up, load, unit, load basis and side before starting.");return;}
     resetFeedback();
   }
   const ready=createReadyCountdown(performance.now(),intent,target);
   if(ready){lastCue.current="";updateReady({...ready,scope:scopeOf(s)});setMessage("Ready countdown. Say pause or not ready to stop.");}
 }
 function completeReadiness(ready){
   const p=latest.current,v=state.current,s=p.readSession(),g=v.guide,key=repDraftKey(s);
   if(!p.enabled||!p.authCurrent()||!s||!sameScope(ready.scope,s)||s.paused||s.pending_set_logging||s.rest_active||document.visibilityState==="hidden"){interrupt("Readiness changed. Say ready again when safe.");return;}
   updateReady(null);lastCue.current="";cancelSpeech();
   if(ready.intent==="resume"||ready.intent==="restart"||ready.intent==="continue"){
     if(!s.set_active||g?.key!==key){interrupt("Set changed. Start explicitly again.");return;}
     const next=ready.intent==="restart"?restartGuidedCycle(g,performance.now(),key):handleGuidedCommand(g,{type:ready.intent,target:ready.target},performance.now(),key);
     if(next!==g){updateGuide(next);setMessage(v.paceMode==="user"?"Go at your own pace.": "Go at the suggested pace. Confirm actual reps at the end.");}
     return;
   }
   if(s.set_active){startActiveGuide();return;}
   // No set begins until the full readiness countdown completed.
   v.pendingStart=ready.scope;updateArmed(true);setMessage("Waiting for the set to start.");
   armTimer.current=setTimeout(()=>{updateArmed(false);setMessage("Set did not start. Check workout readiness and say ready again.");},6000);
   p.onStartSet();
 }
 function command(c){
   const p=latest.current,s=p.readSession(),v=state.current,g=v.guide,key=repDraftKey(s);
   if(!p.enabled||!p.authCurrent()||!s||document.visibilityState==="hidden"||!c)return;
   if(c.type==="pause"){interrupt("Guide paused. Say ready to restart the countdown; no actual reps recorded by the guide.");return;}
   if(c.type==="start"||c.type==="ready"||c.type==="resume"){prepareStart(g?.state==="interrupted"?"resume":"start");return;}
   if(c.type==="restart"){prepareStart(g?.state==="interrupted"||g?.state==="checkpoint"?"restart":"start");return;}
   if(c.type==="target"&&(!g||g.state==="saved")&&!v.ready&&!v.armed){v.target=c.target;setTarget(c.target);return;}
   if(c.type==="pace"){
     const pace=workoutPace(getTempo(p,v),c.mode);if(!pace)return;
     if(v.ready||v.armed||g?.state==="running")interrupt("Pace changed. Say ready when safe.");
     v.tempoOverride=pace;updatePace(pace.paceMode);
     const {paceMode:_,...savedTempo}=pace;p.onTempoChange(savedTempo);
     const current=v.guide;if(current&&["running","interrupted","checkpoint"].includes(current.state)&&current.key===key)updateGuide(interruptAndRetimeGuide(current,pace,key));
     if(current?.state==="awaiting_actual"){setMessage("Next set pace selected. Confirm this set's actual reps, load and side before saving.");return;}
     setMessage(c.mode==="slow"?"Slower pace: two seconds effort, three seconds controlled return. Say ready when ready.":c.mode==="user"?"Your pace; guided auto-cycles stop. Say ready, then confirm actual reps after the set.":"Guided pace selected. Say ready when ready.");
     return;
   }
   if(c.type==="feedback"){
     if(g?.state==="running"&&c.label==="Too Hard"){updateFeedback(c.label);interrupt("Paused. Rest if needed or choose a slower pace or lighter load before another set.");return;}
     if(!g||g.state==="saved"){setMessage(c.label==="Too Hard"?"Try more rest, a lighter weight, or a slower pace. Choose before your next set.":c.label==="Too Easy"?"If form is comfortable, decide whether to keep this weight. No automatic increase.":(c.notes?.length?"Your reported feel is noted. ":"")+"Thanks for the feedback. Choose your next set when ready.");return;}
     if(c.label)updateFeedback(c.label);
     if(Array.isArray(c.notes))v.feedbackNotes=[...new Set([...v.feedbackNotes,...c.notes])];
     setMessage(c.label==="Too Hard"?"Tough set noted. Recover longer if needed; choose slower cadence or lighter weight before the next set.":c.label==="Too Easy"?"Easy set noted. Choose whether to keep or change the next load.":(c.notes?.length?"Your reported feel is noted. ":"")+"Feedback noted. Confirm actual reps, load and side before saving.");
     return;
   }
   if(c.type==="choose_exercise"&&!s.set_active&&!s.pending_set_logging&&!s.rest_active&&!v.armed&&!v.ready){if(p.onChooseExercise?.(c.name)){setMessage("Movement selected. Confirm load, side and set kind.");}else setMessage("No unique exact exercise found. Choose from the library.");return;}
   if(c.type==="stop"){
     cancelSpeech();updateReady(null);if(v.armed)p.onCancelStart?.();updateArmed(false);
     // Stop immediately, never derive actual reps from a spoken or guided count.
     let current=g;
     if(!current&&s.set_active&&key)current=createGuidedCycle({key,target:v.target,...getTempo(p,v),now:performance.now()});
     if(current&&current.key===key&&current.state!=="saved"){updateGuide(handleGuidedCommand(current,c,performance.now(),key));if(s.set_active)p.onStopSet();setMessage(c.reason==="pain"?"Stop this movement. Recover and seek qualified guidance if pain persists. Only confirm actual work already completed.":"Guide stopped. Tell me actual completed reps, then how the set felt. Confirm before saving.");}
     else setMessage("Set start canceled. No reps recorded.");
     return;
   }
   if(c.type==="skip"){
     if(s.set_active){command({type:"stop"});setMessage("Set stopped. Confirm work actually completed or use the manual workout controls; nothing was saved.");return;}
     if(s.pending_set_logging||s.rest_active){setMessage("Finish confirmation and rest before choosing the next exercise.");return;}
     interrupt("Set start canceled. Choose the next exercise explicitly.");p.onNextExercise();return;
   }
   if(c.type==="continue"&&s.set_active&&!s.paused){prepareStart("continue",c.target);return;}
   if((c.type==="actual"||c.type==="actual_set")&&g?.key===key&&["running","checkpoint","interrupted","awaiting_actual"].includes(g.state)){
     if(c.type==="actual_set"){const corrected=correctGuidedDraftLoad(v.load,c);if(!corrected){setMessage("Confirm the load basis explicitly before entering this weight.");return;}updateLoad(corrected);}
     let actualGuide=g;
     if(g.state!=="awaiting_actual"){
       // A final user report ends pacing, but only the separate save
       // command may persist the explicitly reported actual count.
       cancelSpeech();updateReady(null);updateArmed(false);
       actualGuide=handleGuidedCommand(g,{type:"stop"},performance.now(),key);
       if(s.set_active)p.onStopSet();
     }
     updateGuide(handleGuidedCommand(actualGuide,{type:"actual",reps:c.reps},performance.now(),key));
     const currentLoad=v.load;setMessage("Actual "+c.reps+" reps reported. How did that feel: easy, solid, or tough? Review weight, side and set kind, then save explicitly.");
     speakLocal("Reported "+c.reps+" actual reps. "+(currentLoad.basis==="bodyweight"?"Bodyweight.":currentLoad.weight+" "+currentLoad.unit+" "+currentLoad.basis.replaceAll("_"," ")+".")+" "+v.side+" side. Was that easy, solid or tough? Review and save when correct.");return;
   }
   if(c.type==="correct_load"){
     if(g?.state==="saved"){setMessage("This set is already recorded. Review history to edit that set; no duplicate is created here.");return;}
     if(v.ready||v.armed||g&& !["awaiting_actual","interrupted"].includes(g.state)){setMessage("Pause the guide or finish the set before correcting the weight.");return;}
     const corrected=correctGuidedDraftLoad(v.load,c);if(corrected){updateLoad(corrected);setMessage("Draft weight corrected to "+corrected.weight+" "+corrected.unit+". Confirm the actual count before saving.");}else setMessage("Specify the load and basis before correcting.");return;
   }
   if(c.type==="rep"&&s.set_active&&g?.key===key&&g.state==="running"){p.onRep(c.reps);return;}
   if(c.type==="load"&&!v.ready&&!v.armed&&(!g||["saved","awaiting_actual"].includes(g.state))){updateLoad({weight:c.weight,unit:c.unit,basis:c.basis});return;}
   if(c.type==="set_kind"&&!v.ready&&!v.armed&&(!g||["saved","awaiting_actual"].includes(g.state))){updateSetType(c.kind);return;}
   if(c.type==="side"&&!v.ready&&!v.armed&&(!g||["saved","awaiting_actual"].includes(g.state))){updateSide(c.side);return;}
   if(c.type==="save"&&s.pending_set_logging&&!s.paused){
     const proof=guideSaveProof(g,v.load,v.side,key,v.setType,v.feedback,v.feedbackNotes);
     if(!proof){setMessage("Confirm actual count, load, unit, basis, side and working/warm-up first.");return;}
     // Mark consumed synchronously; repeated final transcripts cannot save twice.
     const old=g;updateGuide({...g,state:"saved"});
     let accepted=false;try{accepted=p.onSaveSet(proof,key)===true;}catch{}
     if(!accepted){updateGuide(old);setMessage("Set was not saved. Review the current set and try again.");}else{setMessage(v.side==="both"?"Set recorded locally. Rest, add another set, or select the next movement.":"Set recorded locally. Rest, then say switch sides. Confirm the next load before saying ready.");speakLocal(v.side==="both"?"Set recorded locally. Rest now. Choose the next set when ready.":"Set recorded locally. Rest now. Choose whether to switch sides.");}
     return;
   }
   if(c.type==="switch_side"&&g?.state==="saved"&&!s.set_active&&!s.pending_set_logging&&!v.ready&&!v.armed){
     const next=otherSide(v.side);if(next){if(!s.rest_active&&!p.onAnotherSet()){setMessage("Cannot prepare another set. Review the exercise.");return;}v.switchPending=Boolean(s.rest_active);updateSide(next);updateLoad(baseLoad);updateSetType("");resetFeedback();updateGuide(null);setMessage("Other side selected. Confirm the load again before starting.");}return;
   }
   if(c.type==="rest_done"&&!s.pending_set_logging&&s.rest_active){p.onRestDone(v.switchPending===true);v.switchPending=false;speakLocal("Rest ended.");return;}
   if(c.type==="another_set"&&!s.rest_active&&!s.pending_set_logging&&!s.set_active&&!v.ready&&!v.armed){if(p.onAnotherSet()){updateGuide(null);updateLoad(baseLoad);updateSetType("");resetFeedback();setMessage("Confirm load, set kind and side before the next set.");}else setMessage("No additional set is ready. Review this movement.");return;}
   if(c.type==="next_exercise"&&!s.set_active&&!s.pending_set_logging&&!s.rest_active&&!v.ready&&!v.armed){p.onNextExercise();return;}
 }
 const commandRef=useRef(command);commandRef.current=command;
 useEffect(()=>{if(enabled&&armed&&state.current.armed&&session?.set_active)startActiveGuide();},[enabled,armed,session?.set_active,session?.id]);
 useEffect(()=>{
   if(!enabled)return;
   const timer=setInterval(()=>{
     const p=latest.current,v=state.current,g=v.guide,s=p.readSession();
     if(!p.authCurrent()){if(recognitionRef.current)stopListening();if(g?.state==="running"||v.ready||v.armed)interrupt("Account or access changed. Guide paused.");return;}
     if(v.ready?.state==="counting"){
       if(document.visibilityState==="hidden"||!s||!sameScope(v.ready.scope,s)||s.paused||s.rest_active||s.pending_set_logging){interrupt("Readiness changed. Say ready again.");return;}
       const next=tickReadyCountdown(v.ready,performance.now());
       if(next.state==="interrupted"){interrupt("Countdown was interrupted. Say ready to restart.");return;}
       if(next.state==="ready"){completeReadiness(next);return;}updateReady(next);return;
     }
     if(!g||g.state!=="running")return;
     if(!p.authCurrent()||document.visibilityState==="hidden"||!s?.set_active||s.paused||repDraftKey(s)!==g.key){interrupt("Guide paused. Resume explicitly when ready.");return;}
     const next=tickGuidedCycle(g,performance.now());updateGuide(next);
     if(next.state==="checkpoint")setMessage("Guided target reached. Continue to a new target or stop and confirm actual count.");
     if(next.state==="interrupted")setMessage("Timing was interrupted. No missed cycles were counted. Resume explicitly.");
   },200);
   const hidden=()=>{if(document.visibilityState==="hidden"){interrupt("Guide paused when this screen left the foreground.");stopListening();}};
   document.addEventListener("visibilitychange",hidden);
   return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",hidden);cancelSpeech();stopListening();if(armTimer.current)clearTimeout(armTimer.current);};
 },[enabled]);
 useEffect(()=>{
   if(!enabled){cancelSpeech();stopListening();updateReady(null);updateArmed(false);updateGuide(null);updateLoad(baseLoad);updateSide("");updateSetType("");resetFeedback();updatePace("guided");state.current.tempoOverride=null;state.current.switchPending=false;setDeviceVoice(false);return;}
   const p=latest.current,s=p.readSession(),g=state.current.guide;
   if(movementRef.current!==exercise?.id){movementRef.current=exercise?.id;recognitionRef.current?.rebind();cancelSpeech();updateReady(null);updateGuide(null);updateLoad(baseLoad);updateSide("");updateSetType("");resetFeedback();updatePace("guided");state.current.tempoOverride=null;state.current.switchPending=false;updateArmed(false);return;}
   if(g&&g.key!==repDraftKey(s)&&g.state!=="saved"){interrupt("Set changed. Start a new guide explicitly.");updateGuide(null);}
 },[enabled,session?.id,exercise?.id,session?.pending_set_logging,session?.set_active]);
 function manualTempoChange(patch){
   if(state.current.ready||state.current.armed)return;
   state.current.tempoOverride={...getTempo(latest.current,state.current),...patch};
   latest.current.onTempoChange(patch);
 }
 const phase=guidePhase(guide);
 const verb=/curl/i.test(exercise?.name||"")?"curl":/row|pull/i.test(exercise?.name||"")?"pull":/press/i.test(exercise?.name||"")?"press":"lift";
 const cue=phase?.phase==="inhale_lower"?"Inhale · controlled return":phase?.phase==="hold_squeeze"?"Gentle squeeze · keep breathing":"Exhale · "+verb;
 useEffect(()=>{
   if(!enabled||!deviceVoice||!latest.current.authCurrent()||!voiceRef.current?.localService||document.visibilityState==="hidden")return;
   if(readyGate?.state==="counting"){
     if(state.current.ready?.state!=="counting"||state.current.ready.count!==readyGate.count)return;
     const readyKey="ready:"+readyGate.count;if(lastCue.current!==readyKey){lastCue.current=readyKey;speakLocal(String(readyGate.count));}return;
   }
   if(!guide||state.current.guide?.state!==guide.state||state.current.guide?.key!==guide.key)return;
   const key=guide.key+":"+guide.state+":"+guide.guidedCycles+":"+(phase?.phase||"");
   if(lastCue.current===key)return;lastCue.current=key;cancelSpeech();
   let words=guide.state==="checkpoint"?"Guided target reached. Choose whether to keep going or end this set.":guide.state==="awaiting_actual"?"Guide stopped. Tell me how many you actually completed.":guide.state==="running"&&phase?cue.replace("·",","):"";
   if(!words)return;
   if(guide.state==="running"&&phase?.phase===(guide.order==="effort_first"?"exhale_lift":"inhale_lower"))words="Guide "+(guide.guidedCycles+1)+". "+words;
   try{const utterance=new SpeechSynthesisUtterance(words);utterance.voice=voiceRef.current;utterance.lang=voiceRef.current.lang;speechRef.current=utterance;utterance.onend=()=>{if(speechRef.current===utterance)speechRef.current=null;};window.speechSynthesis.speak(utterance);}catch{speechRef.current=null;}
 },[enabled,deviceVoice,readyGate?.state,readyGate?.count,guide?.state,guide?.guidedCycles,phase?.phase,cue]);
 function toggleLocalVoice(){
   if(deviceVoice){cancelSpeech();setDeviceVoice(false);voiceRef.current=null;return;}
   const voice=window.speechSynthesis?.getVoices?.().find(v=>v.localService===true&&/^en/i.test(v.lang||""));
   if(!voice){setMessage("No verified on-device speech voice available. Visual cues still work.");return;}
   voiceRef.current=voice;lastCue.current="";setDeviceVoice(true);
 }
 function toggleListening(){
   if(listening){stopListening();interrupt("Microphone stopped. Visual controls remain available.");return;}
   if(!enabled||!authCurrent())return;
   const id=readSession()?.id;
   const listener=createLocalWorkoutListener({
     Speech:window.SpeechRecognition||window.webkitSpeechRecognition,
     authorized:()=>latest.current.enabled&&latest.current.authCurrent()&&latest.current.readSession()?.id===id&&document.visibilityState!=="hidden",
     parse:parseGuidedCommand,onCommand:c=>commandRef.current(c),
     onStatus:(active,note)=>{setListening(active);setMessage(note);if(!active){if(recognitionRef.current===listener)recognitionRef.current=null;interrupt(note);}}
   });
   recognitionRef.current=listener;listener.start();
 }
 const verified=guide?.state==="awaiting_actual"&&session?.pending_set_logging&&guideSaveProof(guide,load,side,repDraftKey(session),setType,feedback,state.current.feedbackNotes);
 const editing=!readyGate&&!armed&&(!guide||["saved","awaiting_actual"].includes(guide.state));
 return <section className="mt-2 rounded-xl border border-[#805b49]/50 p-2 text-xs" aria-label="Optional guided workout coach">
   <div className="flex items-center justify-between"><strong>Premium guided cycles</strong><button type="button" className={cls} aria-pressed={enabled} onClick={()=>{if(enabled){cancelSpeech();stopListening();if(state.current.armed)latest.current.onCancelStart?.();onEnable(false);}else onEnable(true);}}>{enabled?"Turn off":"Enable"}</button></div>
   {!enabled?<p className="text-[10px] text-slate-300">Optional local hands-free workout pilot. No automatic rep detection.</p>:<>
    <p className="text-[10px] text-slate-300">Guided counts are a pace target. Say ready for the 3-2-1 countdown. Pause or say not ready to stop immediately; confirm actual reps, load and side after the set. No paid calls or motion sensing in this mode. Stop if movement hurts.</p>
    {setup&&(!guide||guide.state==="saved")&&<div className="mt-1"><p><strong>{setup.equipment||"Confirm equipment"}</strong> · {setup.cue}</p>{(setup.more||setup.tutorial)&&<details><summary className="min-h-11 py-3">More setup</summary><p className="text-slate-300">{setup.more}</p>{setup.tutorial&&<a href={setup.tutorial} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center underline text-[#e2b5a0]">Search movement tutorials on YouTube</a>}<p className="text-[10px] text-slate-400">External search, not a verified specific video. Review while resting.</p></details>}</div>}
    {(!guide||guide.state==="saved")&&<details className="mt-1"><summary>Tempo · {tempoGuide.inhale??3}s return, {tempoGuide.exhale??1}s effort, {tempoGuide.hold??0}s squeeze</summary><div className="flex flex-wrap gap-2">{[["inhale","Return / inhale",1,8],["exhale","Effort / exhale",1,8],["hold","Squeeze",0,8]].map(([field,label,min,max])=><label key={field}>{label} <select className="rounded border border-white/20 bg-black" value={tempoGuide[field]??min} disabled={Boolean(readyGate||armed)} onChange={e=>manualTempoChange({[field]:Number(e.target.value)})}>{Array.from({length:max-min+1},(_,i)=>min+i).map(n=><option key={n} value={n}>{n}s</option>)}</select></label>)}<label>Start <select className="rounded border border-white/20 bg-black" value={tempoGuide.order||"lower_first"} disabled={Boolean(readyGate||armed)} onChange={e=>manualTempoChange({order:e.target.value})}><option value="lower_first">Return</option><option value="effort_first">Effort</option></select></label></div></details>}
    <div className="mt-2 flex flex-wrap gap-1"><button type="button" className={cls} onClick={()=>command({type:"pace",mode:"slow"})}>Slow 2 up / 3 down</button><button type="button" aria-pressed={paceMode==="user"} className={cls} onClick={()=>command({type:"pace",mode:paceMode==="user"?"guided":"user"})}>{paceMode==="user"?"Use guided pace":"My pace"}</button><button type="button" className={cls} onClick={toggleListening}>{listening?"Stop mic":"Start local hands-free"}</button><button type="button" className={cls} onClick={toggleLocalVoice}>{deviceVoice?"Device voice off":"Device voice on"}</button></div>
    {(!guide||guide.state==="saved"||guide.state==="awaiting_actual")&&<div className="mt-2 grid grid-cols-2 gap-1">
     <label>Target <input type="number" min="1" max="40" value={target} disabled={Boolean(readyGate||armed||guide&&guide.state==="awaiting_actual")} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=40){state.current.target=n;setTarget(n);}}} className="w-16 rounded border border-white/20 bg-black p-1"/></label>
     <label>Side <select value={side} disabled={!editing} onChange={e=>updateSide(e.target.value)} className="rounded border border-white/20 bg-black p-1"><option value="">Choose</option><option value="both">Both</option><option value="left">Left</option><option value="right">Right</option></select></label>
     <label>Load <input inputMode="decimal" value={load.weight} disabled={!editing} onChange={e=>updateLoad({...load,weight:e.target.value,basis:e.target.value==="0"?"bodyweight":load.basis==="bodyweight"?"":load.basis})} className="w-16 rounded border border-white/20 bg-black p-1"/></label>
     <label>Unit <select value={load.unit} disabled={!editing} onChange={e=>updateLoad({...load,unit:e.target.value})} className="rounded border border-white/20 bg-black p-1"><option>lb</option><option>kg</option></select></label>
     <label>Set kind <select value={setType} disabled={!editing} onChange={e=>updateSetType(e.target.value)} className="rounded border border-white/20 bg-black p-1"><option value="">Choose</option><option value="working">Working</option><option value="warmup">Warm-up</option></select></label>
     <label>Load basis <select value={load.basis} disabled={!editing} onChange={e=>updateLoad({...load,basis:e.target.value})} className="rounded border border-white/20 bg-black p-1"><option value="">Choose</option><option value="total">Total</option><option value="per_side">Per side</option><option value="per_hand">Per hand</option><option value="bodyweight">Bodyweight (0 load)</option><option value="unspecified">Unknown / unspecified</option></select></label>
    </div>}
    {guide&&guide.state!=="saved"&&<div className="my-2 rounded-xl border border-white/15 bg-black/30 p-2 text-center" role="status"><strong className="text-xl tabular-nums">{guide.guidedCycles}/{guide.target}</strong><div>{guide.paceMode==="user"?"My pace · no automatic cycle count":"Guided cycles (not actual reps)"}</div>{phase&&<div>{cue} · {phase.remaining}s</div>}{guide.state==="checkpoint"&&<div>Target checkpoint · guide paused</div>}{guide.state==="interrupted"&&<div>Interrupted · no missed cycles counted</div>}</div>}
    {readyGate?.state==="counting"&&<div className="mt-2 rounded-lg border border-white/15 p-2 text-center" role="status"><strong className="text-2xl tabular-nums">{readyGate.count}</strong><div>Ready countdown · pacing has not started</div><button type="button" className={cls+" mt-1 border-rose-300/50 text-rose-100"} onClick={()=>command({type:"pause"})}>Not ready · pause</button></div>}
    {(!guide||guide.state==="saved")&&<button type="button" className={cls+" mt-2 w-full"} disabled={Boolean(readyGate)||armed||session?.rest_active||session?.pending_set_logging} onClick={()=>command({type:"ready"})}>{armed?"Waiting for set…":"Ready · start guided set"}</button>}
    {armed&&<button type="button" className={cls+" mt-2 w-full border-rose-300/50 text-rose-100"} onClick={()=>command({type:"stop"})}>Cancel set start</button>}
    {guide&&["running","checkpoint","interrupted"].includes(guide.state)&&<div className="mt-2 flex gap-1"><button type="button" className={cls+" flex-1 border-rose-300/50 text-rose-100"} onClick={()=>command({type:"stop"})}>ALL STOP</button>{guide.state==="running"&&<button type="button" className={cls} onClick={()=>command({type:"pause"})}>Pause</button>}{guide.state==="interrupted"&&!readyGate&&<button type="button" className={cls} onClick={()=>command({type:"restart"})}>Restart guide</button>}{["checkpoint","interrupted"].includes(guide.state)&&<><button type="button" className={cls} disabled={guide.target>=40} onClick={()=>command({type:"continue",target:Math.min(40,guide.target+2)})}>+2 cycles</button>{guide.state==="interrupted"&&<button type="button" className={cls} onClick={()=>command({type:"resume"})}>Ready · resume</button>}</>}</div>}
    {guide?.state==="awaiting_actual"&&<><div className="mt-2 flex flex-wrap gap-1 items-center"><span>How did it feel?</span>{["Too Easy","Just Right","Too Hard"].map(label=><button type="button" key={label} aria-pressed={feedback===label} className={cls} onClick={()=>command({type:"feedback",label})}>{label==="Too Easy"?"Easy":label==="Just Right"?"Solid":"Tough"}</button>)}</div><div className="mt-2 flex items-center gap-2"><label>Actual reps <input inputMode="numeric" type="number" min="1" max="100" value={guide.actual??""} onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=100&&Number.isInteger(n))command({type:"actual",reps:n});}} className="w-16 rounded border border-white/20 bg-black p-1"/></label><button type="button" className={cls+" bg-[#c58f77] text-black"} disabled={!verified} onClick={()=>command({type:"save"})}>Save set</button></div></>}
    {session?.rest_active&&!session?.pending_set_logging&&<button type="button" className={cls+" mt-1"} onClick={()=>command({type:"rest_done"})}>Rest done</button>}
    {guide?.state==="saved"&&side!=="both"&&<button type="button" className={cls+" mt-1"} onClick={()=>command({type:"switch_side"})}>Switch sides</button>}
    {!session?.set_active&&!session?.pending_set_logging&&!session?.rest_active&&<><button type="button" className={cls+" mt-1"} onClick={()=>command({type:"another_set"})}>Another set</button><button type="button" className={cls+" mt-1"} onClick={()=>command({type:"next_exercise"})}>Choose next</button></>}
    {message&&<p className="mt-1 text-amber-100" role="status">{message}</p>}
    <details className="mt-1"><summary>Exact voice commands</summary><p>Say “Sophie” before any command if you like. “Target 12”, “Working set” or “warm-up set”, “load 50 lb total”, “left side”, “ready”, “pause” or “not ready”, “restart guide”, “slow down”, “my pace”, “rep 1”, “continue to 12”, “all stop”, “skip exercise”, “actual 9” or “15 pounds for nine reps”, “actually 25 pounds” (unsaved correction), “easy”, “solid”, “tough”, “save set”, “switch sides”, “rest done”, “another set”, “next exercise”, “choose exercise machine chest press” (exact library name). Mic stays armed for up to 20 minutes if supported; local speech varies by device; immediate visual stop is always available.</p></details>
   </>}
 </section>;
}
