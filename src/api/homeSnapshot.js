import api,{getToken} from "./client";
import {mergeHomeSnapshotSlices,readHomeSnapshotSlices} from "./homeSnapshotCache.mjs";
let cached=null,gen=0;
export function homeDayWindow(now=new Date()){
 const start=new Date(now);start.setHours(0,0,0,0);
 const end=new Date(start);end.setDate(end.getDate()+1);
 return {start:start.toISOString(),end:end.toISOString()};
}
export function homeSnapshotValid(value,owner){
 return String(value?.user_id)===String(owner)&&Array.isArray(value.events)&&Array.isArray(value.tasks)&&typeof value.events_complete==="boolean"&&typeof value.tasks_complete==="boolean";
}
function invalidate(){gen++;cached=null}
function markStale(){gen++;if(cached){for(const key of ["events","tasks"])if(cached.slices[key])cached.slices[key]={...cached.slices[key],stale:true};}}
if(typeof window!=="undefined"){for(const event of ["sw:calendar-updated","syncworks:tasks-changed"])window.addEventListener(event,markStale);window.addEventListener("storage",invalidate);}
export function peekHomeSnapshot(owner,now=new Date()){
 const token=getToken(),day=homeDayWindow(now).start;
 return cached&&token&&cached.token===token&&cached.owner===String(owner)&&cached.day===day?readHomeSnapshotSlices(cached.slices,now.getTime()):null;
}
export async function fetchHomeSnapshot(owner,options={}){
 const token=getToken(),now=new Date(),window=homeDayWindow(now),generation=gen;
 if(!token||!owner)throw Error("Account not verified");
 const response=await api.get("/personal-calendar/events/home-snapshot/",{...options,params:window,expectedAuthToken:token});
 if(token!==getToken()||generation!==gen||!homeSnapshotValid(response.data,owner))throw Error("Home snapshot account or response changed");
 const checkedAt=Date.now();
 const prior=cached?.owner===String(owner)&&cached?.token===token&&cached?.day===window.start?cached.slices:null;
 cached={owner:String(owner),token,day:window.start,slices:mergeHomeSnapshotSlices(prior,response.data,checkedAt)};
 return readHomeSnapshotSlices(cached.slices,checkedAt);
}
