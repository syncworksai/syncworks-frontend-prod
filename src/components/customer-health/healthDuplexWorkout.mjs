import {createLiveVoiceSession} from "../../utils/liveVoiceSession.js";
import {parseGuidedCommand} from "./healthGuidedCycle.mjs";

/**
 * Shared transport boundary for a future consented full-duplex Sarah session.
 * No provider SDK, credentials, microphone, networking or persistence here;
 * production must supply an authorized scoped transport after backend approval.
 * Only final user reports can propose changes, and the existing workout flow
 * validates an explicit review before applying them. Agent speech cannot log,
 * modify, or navigate a workout. Stop is a protective immediate action.
 */
export function createWorkoutDuplexSession({
 connect, readScope, onState=()=>{}, onText=()=>{}, onProposal=()=>{},
 onProtectiveStop=()=>{}, applyConfirmed=()=>false,
 schedule=(fn,ms)=>setInterval(fn,ms), cancel=clearInterval,
}) {
 let lease=null, timer=null, pending=null, serial=0, closed=false;
 const scopeMatches=()=>{
   const now=readScope();
   return Boolean(lease && now?.allowed===true && now?.visible===true
     && now.owner===lease.owner && now.workoutId===lease.workoutId);
 };
 const setMatches=(scope)=>scopeMatches() && scope?.setKey===readScope()?.setKey;
 const clearProposal=()=>{if(pending){pending=null;onProposal(null);}};
 const invalidate=()=>{
   clearProposal();lease=null;
   if(timer!==null){cancel(timer);timer=null;}
 };
 let live;
 const end=()=>{invalidate();return live.end();};
 const guard=()=>{
   if(!scopeMatches()){void end();return false;}
   if(pending&&!setMatches(pending))clearProposal();
   return true;
 };
 live=createLiveVoiceSession({
   connect,
   onState: state=>{
     if(["idle","ending","error"].includes(state.status))invalidate();
     if(!closed)onState(state);
   },
   onTranscript: entry=>{
     if(!guard() || typeof entry?.text!=="string" || entry.text.length>1000) return;
     // The transport is responsible for forwarding only finalized turns and
     // suppressing audio being echoed back through the provider.
     const role=entry.role, text=entry.text.trim();
     if(!text||!["user","agent"].includes(role))return;
     onText({role,text});
     if(role!=="user")return;
     const command=parseGuidedCommand(text);
     if(!command)return;
     if(command.type==="stop"){clearProposal();onProtectiveStop();return;}
     // Even recognized transcript data is advisory. No confirmed count,
     // load, movement, timer or set record changes until user reviews it.
     const current=readScope();
     pending={id:++serial,command,owner:lease.owner,workoutId:lease.workoutId,setKey:current.setKey};
     onProposal({...pending});
   },
 });
 async function start({consent=false,serverAvailable=false}={}){
   const scope=readScope();
   if(closed||lease||serverAvailable!==true||consent!==true||scope?.allowed!==true
       ||scope.visible!==true||!scope.owner||!scope.workoutId)return false;
   lease={owner:scope.owner,workoutId:scope.workoutId};
   timer=schedule(guard,250);
   const connected=await live.start({consent:true});
   if(!connected||!guard()){await end();return false;}
   return true;
 }
 const confirm=id=>{
   if(!guard()||!pending||pending.id!==id||!setMatches(pending))return false;
   const proposal=pending;clearProposal();
   // Consume before applying; no replay even if a callback rejects.
   return applyConfirmed(proposal.command)===true;
 };
 return {start,end,confirm,decline:clearProposal,getState:live.getState,
   mute:async value=>guard()&&await live.setMuted(value),
   sendText:async text=>guard()&&await live.sendText(text),
   dispose:async()=>{closed=true;invalidate();await live.dispose();},
 };
}
