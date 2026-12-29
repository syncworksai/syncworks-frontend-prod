import React,{useEffect,useRef,useState} from "react";
import {createLocalWorkoutListener} from "./healthLocalWorkoutListener.mjs";
import {repDraftKey} from "./healthUserLedTraining.mjs";
import {createGuidedCycle,tickGuidedCycle,handleGuidedCommand,guidePhase,guideSaveProof,parseGuidedCommand,otherSide} from "./healthGuidedCycle.mjs";
const baseLoad={weight:"",unit:"lb",basis:""};
const cls="min-h-10 rounded-lg border border-[#805b49] px-2 text-xs font-bold";
export default function GuidedRepPanel(props){
 const {enabled,onEnable,exercise,session,tempoGuide,setup,onTempoChange,authCurrent,readSession,onStartSet,onCancelStart,onStopSet,onSaveSet,onRep,onRestDone,onAnotherSet,onNextExercise,onChooseExercise}=props;
 const [target,setTarget]=useState(10),[guide,setGuide]=useState(null),[load,setLoad]=useState(baseLoad),[side,setSide]=useState(""),[setType,setSetType]=useState(""),[message,setMessage]=useState(""),[armed,setArmed]=useState(false),[listening,setListening]=useState(false),[deviceVoice,setDeviceVoice]=useState(false);
 const state=useRef({guide:null,load:baseLoad,side:"",setType:"",armed:false,target:10,switchPending:false}),latest=useRef(props);latest.current=props;
 const recognitionRef=useRef(null),movementRef=useRef(exercise?.id),armTimer=useRef(null),voiceRef=useRef(null),speechRef=useRef(null),lastCue=useRef("");
 const updateGuide=value=>{state.current.guide=value;setGuide(value);};
 const updateLoad=value=>{state.current.load=value;setLoad(value);};
 const updateSide=value=>{state.current.side=value;setSide(value);};
 const updateSetType=value=>{state.current.setType=value;setSetType(value);};
 const updateArmed=value=>{state.current.armed=value;setArmed(value);if(!value&&armTimer.current){clearTimeout(armTimer.current);armTimer.current=null;}};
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
   cancelSpeech();if(state.current.armed)latest.current.onCancelStart?.();updateArmed(false);
   const g=state.current.guide;if(g?.state==="running")updateGuide({...g,state:"interrupted",lastAt:null});
   if(reason)setMessage(reason);
 }
 function prepareStart(){
   const p=latest.current,s=p.readSession(),v=state.current,g=v.guide;
   if(!p.enabled||!p.authCurrent()||!s||s.paused||s.pending_set_logging||s.rest_active||!s.exercises?.length||g&&["running","checkpoint","awaiting_actual","interrupted"].includes(g.state))return;
   if(!["left","right","both"].includes(v.side)||!guideSaveProof({key:"ready",state:"awaiting_actual",actual:1,guidedCycles:0,target:v.target},v.load,v.side,"ready",v.setType)){setMessage("Confirm working/warm-up, load, unit, load basis and side before starting.");return;}
   if(!s.set_active){
     if(v.armed)return;
     updateArmed(true);setMessage("Waiting for the set to start.");
     armTimer.current=setTimeout(()=>{updateArmed(false);setMessage("Set did not start. Check workout readiness and try again.");},6000);
     p.onStartSet();
     return;
   }
   const key=repDraftKey(s),pace=p.tempoGuide;
   const next=createGuidedCycle({key,target:v.target,inhale:pace.inhale??3,exhale:pace.exhale??1,hold:pace.hold??0,order:pace.order||"lower_first",now:performance.now()});
   if(next){updateArmed(false);lastCue.current="";updateGuide(next);setMessage("Guided cycles are suggestions, not measured reps. Stop whenever needed.");}
 }
 function command(c){
   const p=latest.current,s=p.readSession(),v=state.current,g=v.guide,key=repDraftKey(s);
   if(!p.enabled||!p.authCurrent()||!s||document.visibilityState==="hidden"||!c)return;
   if(c.type==="start"){prepareStart();return;}
   if(c.type==="pause"&&g?.key===key){interrupt("Guide paused. Say resume guide when ready.");return;}
   if(c.type==="resume"&&g?.key===key&&s.set_active&&!s.paused){updateGuide(handleGuidedCommand(g,c,performance.now(),key));return;}
   if(c.type==="target"&&(!g||g.state==="saved")){v.target=c.target;setTarget(c.target);return;}
   if(c.type==="choose_exercise"&&!s.set_active&&!s.pending_set_logging&&!s.rest_active&&!v.armed){if(p.onChooseExercise?.(c.name)){setMessage("Movement selected. Confirm load, side and set kind.");}else setMessage("No unique exact exercise found. Choose from the library.");return;}
   if(c.type==="stop"){
     cancelSpeech();if(v.armed)p.onCancelStart?.();updateArmed(false);
     // Stop the pacing immediately; never derive actual reps from a guided count.
     if(g&&g.key===key){updateGuide(handleGuidedCommand(g,c,performance.now(),key));if(s.set_active)p.onStopSet();setMessage("Guide stopped. Confirm your actual completed reps before saving.");}
     return;
   }
   if(c.type==="continue"&&s.set_active&&!s.paused){const next=handleGuidedCommand(g,c,performance.now(),key);if(next!==g){updateGuide(next);setMessage("Continue at your own pace.");}return;}
   if(c.type==="actual"&&g?.key===key&&g.state==="awaiting_actual"){updateGuide(handleGuidedCommand(g,c,performance.now(),key));setMessage("Actual count received. Review load and side, then save set.");speakLocal("Reported "+c.reps+" actual reps. "+(v.load.basis==="bodyweight"?"Bodyweight.":v.load.weight+" "+v.load.unit+" "+v.load.basis.replaceAll("_"," ")+".")+" "+v.side+" side. "+v.setType+". Confirm with save set when correct.");return;}
   if(c.type==="rep"&&s.set_active&&g?.key===key&&g.state==="running"){p.onRep(c.reps);return;}
   if(c.type==="load"&&(!g||["saved","awaiting_actual"].includes(g.state))){updateLoad({weight:c.weight,unit:c.unit,basis:c.basis});return;}
   if(c.type==="set_kind"&&(!g||["saved","awaiting_actual"].includes(g.state))){updateSetType(c.kind);return;}
   if(c.type==="side"&&(!g||["saved","awaiting_actual"].includes(g.state))){updateSide(c.side);return;}
   if(c.type==="save"&&s.pending_set_logging&&!s.paused){
     const proof=guideSaveProof(g,v.load,v.side,key,v.setType);
     if(!proof){setMessage("Confirm actual count, load, unit, basis, side and working/warm-up first.");return;}
     // Mark consumed synchronously; repeated final transcripts cannot save twice.
     const old=g;updateGuide({...g,state:"saved"});
     let accepted=false;try{accepted=p.onSaveSet(proof,key)===true;}catch{}
     if(!accepted){updateGuide(old);setMessage("Set was not saved. Review the current set and try again.");}else{setMessage("Set recorded locally. Check cloud sync status above. Rest, switch sides, or select the next movement.");speakLocal("Set recorded locally. Rest now. Check sync status before finishing.");}
     return;
   }
   if(c.type==="switch_side"&&g?.state==="saved"&&!s.set_active&&!s.pending_set_logging){
     const next=otherSide(v.side);if(next){if(!s.rest_active&&!p.onAnotherSet()){setMessage("Cannot prepare another set. Review the exercise.");return;}v.switchPending=Boolean(s.rest_active);updateSide(next);updateLoad(baseLoad);updateSetType("");updateGuide(null);setMessage("Other side selected. Confirm the load again before starting.");}return;
   }
   if(c.type==="rest_done"&&!s.pending_set_logging&&s.rest_active){p.onRestDone(v.switchPending===true);v.switchPending=false;speakLocal("Rest ended.");return;}
   if(c.type==="another_set"&&!s.rest_active&&!s.pending_set_logging&&!s.set_active){if(p.onAnotherSet()){updateGuide(null);updateLoad(baseLoad);updateSetType("");setMessage("Confirm load, set kind and side before the next set.");}else setMessage("No additional set is ready. Review this movement.");return;}
   if(c.type==="next_exercise"&&!s.set_active&&!s.pending_set_logging&&!s.rest_active){p.onNextExercise();return;}
 }
 const commandRef=useRef(command);commandRef.current=command;
 useEffect(()=>{if(enabled&&armed&&session?.set_active)prepareStart();},[enabled,armed,session?.set_active,session?.id]);
 useEffect(()=>{
   if(!enabled)return;
   const timer=setInterval(()=>{
     const p=latest.current,g=state.current.guide,s=p.readSession();
     if(!p.authCurrent()){if(recognitionRef.current)stopListening();if(g?.state==="running")interrupt("Account or access changed. Guide paused.");return;}
     if(!g||g.state!=="running")return;
     if(!p.authCurrent()||document.visibilityState==="hidden"||!s?.set_active||s.paused||repDraftKey(s)!==g.key){interrupt("Guide paused. Resume explicitly when ready.");return;}
     const next=tickGuidedCycle(g,performance.now());updateGuide(next);
     if(next.state==="checkpoint")setMessage("Guided target reached. Continue to a new target or stop and confirm actual count.");
     if(next.state==="interrupted")setMessage("Timing was interrupted. No missed cycles were counted. Resume explicitly.");
   },300);
   const hidden=()=>{if(document.visibilityState==="hidden"){interrupt("Guide paused when this screen left the foreground.");stopListening();}};
   document.addEventListener("visibilitychange",hidden);
   return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",hidden);cancelSpeech();stopListening();if(armTimer.current)clearTimeout(armTimer.current);};
 },[enabled]);
 useEffect(()=>{
   if(!enabled){cancelSpeech();stopListening();updateArmed(false);updateGuide(null);updateLoad(baseLoad);updateSide("");updateSetType("");state.current.switchPending=false;setDeviceVoice(false);return;}
   const p=latest.current,s=p.readSession(),g=state.current.guide;
   if(movementRef.current!==exercise?.id){movementRef.current=exercise?.id;recognitionRef.current?.rebind();cancelSpeech();updateGuide(null);updateLoad(baseLoad);updateSide("");updateSetType("");state.current.switchPending=false;updateArmed(false);return;}
   if(g&&g.key!==repDraftKey(s)&&g.state!=="saved"){interrupt("Set changed. Start a new guide explicitly.");updateGuide(null);}
 },[enabled,session?.id,exercise?.id,session?.pending_set_logging,session?.set_active]);
 const phase=guidePhase(guide);
 const cue=phase?.phase==="inhale_lower"?"Inhale · controlled return":phase?.phase==="hold_squeeze"?"Gentle squeeze · keep breathing":"Exhale · effort";
 useEffect(()=>{
   if(!enabled||!deviceVoice||!guide||!latest.current.authCurrent()||!voiceRef.current?.localService||document.visibilityState==="hidden")return;
   const key=guide.key+":"+guide.state+":"+guide.guidedCycles+":"+(phase?.phase||"");
   if(lastCue.current===key)return;lastCue.current=key;cancelSpeech();
   let words=guide.state==="checkpoint"?"Guided target reached. Choose whether to keep going or end this set.":guide.state==="awaiting_actual"?"Guide stopped. Tell me how many you actually completed.":guide.state==="running"&&phase?cue.replace("·",","):"";
   if(!words)return;
   if(guide.state==="running"&&guide.guidedCycles>0&&phase?.phase===(guide.order==="effort_first"?"exhale_lift":"inhale_lower"))words="Guided "+guide.guidedCycles+". "+words;
   try{const utterance=new SpeechSynthesisUtterance(words);utterance.voice=voiceRef.current;utterance.lang=voiceRef.current.lang;speechRef.current=utterance;utterance.onend=()=>{if(speechRef.current===utterance)speechRef.current=null;};window.speechSynthesis.speak(utterance);}catch{speechRef.current=null;}
 },[enabled,deviceVoice,guide?.state,guide?.guidedCycles,phase?.phase,cue]);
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
 const verified=guide?.state==="awaiting_actual"&&session?.pending_set_logging&&guideSaveProof(guide,load,side,repDraftKey(session),setType);
 const editing=!guide||["saved","awaiting_actual"].includes(guide.state);
 return <section className="mt-2 rounded-xl border border-[#805b49]/50 p-2 text-xs" aria-label="Optional guided workout coach">
   <div className="flex items-center justify-between"><strong>Premium guided cycles</strong><button type="button" className={cls} aria-pressed={enabled} onClick={()=>{if(enabled){cancelSpeech();stopListening();if(state.current.armed)latest.current.onCancelStart?.();onEnable(false);}else onEnable(true);}}>{enabled?"Turn off":"Enable"}</button></div>
   {!enabled?<p className="text-[10px] text-slate-300">Optional local hands-free workout pilot. No automatic rep detection.</p>:<>
    <p className="text-[10px] text-slate-300">Guided counts are a pace target. You confirm actual reps, load and side. No paid calls or motion sensing in this mode. Do not force the suggested rhythm; stop if movement hurts.</p>
    {setup&&(!guide||guide.state==="saved")&&<div className="mt-1"><p><strong>{setup.equipment||"Confirm equipment"}</strong> · {setup.cue}</p>{(setup.more||setup.tutorial)&&<details><summary className="min-h-11 py-3">More setup</summary><p className="text-slate-300">{setup.more}</p>{setup.tutorial&&<a href={setup.tutorial} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center underline text-[#e2b5a0]">Search movement tutorials on YouTube</a>}<p className="text-[10px] text-slate-400">External search, not a verified specific video. Review while resting.</p></details>}</div>}
    {(!guide||guide.state==="saved")&&<details className="mt-1"><summary>Tempo · {tempoGuide.inhale??3}s return, {tempoGuide.exhale??1}s effort, {tempoGuide.hold??0}s squeeze</summary><div className="flex flex-wrap gap-2">{[["inhale","Return / inhale",1,8],["exhale","Effort / exhale",1,8],["hold","Squeeze",0,8]].map(([field,label,min,max])=><label key={field}>{label} <select className="rounded border border-white/20 bg-black" value={tempoGuide[field]??min} onChange={e=>onTempoChange({[field]:Number(e.target.value)})}>{Array.from({length:max-min+1},(_,i)=>min+i).map(n=><option key={n} value={n}>{n}s</option>)}</select></label>)}<label>Start <select className="rounded border border-white/20 bg-black" value={tempoGuide.order||"lower_first"} onChange={e=>onTempoChange({order:e.target.value})}><option value="lower_first">Return</option><option value="effort_first">Effort</option></select></label></div></details>}
    <div className="mt-2 flex flex-wrap gap-1"><button type="button" className={cls} onClick={toggleListening}>{listening?"Stop mic":"Start local hands-free"}</button><button type="button" className={cls} onClick={toggleLocalVoice}>{deviceVoice?"Device voice off":"Device voice on"}</button></div>
    {(!guide||guide.state==="saved"||guide.state==="awaiting_actual")&&<div className="mt-2 grid grid-cols-2 gap-1">
     <label>Target <input type="number" min="1" max="40" value={target} disabled={!!guide&&guide.state==="awaiting_actual"} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=40){state.current.target=n;setTarget(n);}}} className="w-16 rounded border border-white/20 bg-black p-1"/></label>
     <label>Side <select value={side} disabled={!editing} onChange={e=>updateSide(e.target.value)} className="rounded border border-white/20 bg-black p-1"><option value="">Choose</option><option value="both">Both</option><option value="left">Left</option><option value="right">Right</option></select></label>
     <label>Load <input inputMode="decimal" value={load.weight} onChange={e=>updateLoad({...load,weight:e.target.value,basis:e.target.value==="0"?"bodyweight":load.basis==="bodyweight"?"":load.basis})} className="w-16 rounded border border-white/20 bg-black p-1"/></label>
     <label>Unit <select value={load.unit} onChange={e=>updateLoad({...load,unit:e.target.value})} className="rounded border border-white/20 bg-black p-1"><option>lb</option><option>kg</option></select></label>
     <label>Set kind <select value={setType} onChange={e=>updateSetType(e.target.value)} className="rounded border border-white/20 bg-black p-1"><option value="">Choose</option><option value="working">Working</option><option value="warmup">Warm-up</option></select></label>
     <label>Load basis <select value={load.basis} onChange={e=>updateLoad({...load,basis:e.target.value})} className="rounded border border-white/20 bg-black p-1"><option value="">Choose</option><option value="total">Total</option><option value="per_side">Per side</option><option value="per_hand">Per hand</option><option value="bodyweight">Bodyweight (0 load)</option><option value="unspecified">Unknown / unspecified</option></select></label>
    </div>}
    {guide&&guide.state!=="saved"&&<div className="my-2 rounded-xl border border-white/15 bg-black/30 p-2 text-center" role="status"><strong className="text-xl tabular-nums">{guide.guidedCycles}/{guide.target}</strong><div>Guided cycles (not actual reps)</div>{phase&&<div>{cue} · {phase.remaining}s</div>}{guide.state==="checkpoint"&&<div>Target checkpoint · guide paused</div>}{guide.state==="interrupted"&&<div>Interrupted · no missed cycles counted</div>}</div>}
    {(!guide||guide.state==="saved")&&<button type="button" className={cls+" mt-2 w-full"} disabled={armed||session?.rest_active||session?.pending_set_logging} onClick={()=>command({type:"start"})}>{armed?"Waiting for set…":"Start guided set"}</button>}
    {armed&&<button type="button" className={cls+" mt-2 w-full border-rose-300/50 text-rose-100"} onClick={()=>command({type:"stop"})}>Cancel set start</button>}
    {guide&&["running","checkpoint","interrupted"].includes(guide.state)&&<div className="mt-2 flex gap-1"><button type="button" className={cls+" flex-1 border-rose-300/50 text-rose-100"} onClick={()=>command({type:"stop"})}>ALL STOP</button>{guide.state==="running"&&<button type="button" className={cls} onClick={()=>command({type:"pause"})}>Pause</button>}{["checkpoint","interrupted"].includes(guide.state)&&<><button type="button" className={cls} disabled={guide.target>=40} onClick={()=>command({type:"continue",target:Math.min(40,guide.target+2)})}>+2 cycles</button>{guide.state==="interrupted"&&<button type="button" className={cls} onClick={()=>command({type:"continue",target:guide.target})}>Resume</button>}</>}</div>}
    {guide?.state==="awaiting_actual"&&<div className="mt-2 flex items-center gap-2"><label>Actual reps <input inputMode="numeric" type="number" min="1" max="100" value={guide.actual??""} onChange={e=>{const n=Number(e.target.value);if(n>=1&&n<=100&&Number.isInteger(n))command({type:"actual",reps:n});}} className="w-16 rounded border border-white/20 bg-black p-1"/></label><button type="button" className={cls+" bg-[#c58f77] text-black"} disabled={!verified} onClick={()=>command({type:"save"})}>Save set</button></div>}
    {session?.rest_active&&!session?.pending_set_logging&&<button type="button" className={cls+" mt-1"} onClick={()=>command({type:"rest_done"})}>Rest done</button>}
    {guide?.state==="saved"&&side!=="both"&&<button type="button" className={cls+" mt-1"} onClick={()=>command({type:"switch_side"})}>Switch sides</button>}
    {!session?.set_active&&!session?.pending_set_logging&&!session?.rest_active&&<><button type="button" className={cls+" mt-1"} onClick={()=>command({type:"another_set"})}>Another set</button><button type="button" className={cls+" mt-1"} onClick={()=>command({type:"next_exercise"})}>Choose next</button></>}
    {message&&<p className="mt-1 text-amber-100" role="status">{message}</p>}
    <details className="mt-1"><summary>Exact voice commands</summary><p>Say “Sophie” before any command if you like. “Target 12”, “Working set” or “warm-up set”, “load 50 lb total”, “left side”, “start guide”, “pause guide”, “resume guide”, “rep 1”, “continue to 12”, “all stop”, “actual 12”, “save set”, “switch sides”, “rest done”, “another set”, “next exercise”, “choose exercise machine chest press” (exact library name). Mic stays armed for up to 20 minutes if supported; local speech varies by device; immediate visual stop is always available.</p></details>
   </>}
 </section>;
}
