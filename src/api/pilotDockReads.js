import api,{getToken,getActiveBusinessId} from "./client";
const endpoints={team:"/sync-ai/assist/pilot/team/",assignments:"/sync-ai/assist/pilot/assignments/"};
const entries=new Map();
let scope=null;
export function invalidatePilotDock(){entries.clear();scope=null;}
function currentScope(){return {token:getToken(),business:getActiveBusinessId()};}
function same(a,b){return a&&b&&a.token===b.token&&a.business===b.business;}
if(typeof window!=="undefined")for(const event of ["sw:activeBusinessChanged","sw:assist-team-updated","syncworks:tasks-changed","storage"])window.addEventListener(event,invalidatePilotDock);
export async function readPilotDock(kind){
 if(!Object.hasOwn(endpoints,kind))throw Error("Unsupported dock read");
 const next=currentScope();
 if(!next.token)throw Error("Sign in to load employee status");
 if(!same(scope,next)){entries.clear();scope=next;}
 let entry=entries.get(kind);
 if(!entry||(!entry.pending&&Date.now()-entry.at>15000)){
   entry={pending:true,at:0};
   const active=entry;
   active.promise=api.get(endpoints[kind],{timeout:15000}).then(({data})=>{
     if(!same(next,currentScope())||entries.get(kind)!==active)throw Error("Employee context changed");
     if(!Array.isArray(data?.[kind==="team"?"employees":"assignments"]))throw Error("Invalid employee response");
     active.at=Date.now();active.pending=false;return data;
   }).catch(error=>{if(entries.get(kind)===active)entries.delete(kind);throw error;});
   entries.set(kind,active);
 }
 const data=await entry.promise;
 if(!same(next,currentScope())||entries.get(kind)!==entry)throw Error("Employee context changed");
 return {data:structuredClone(data)};
}
