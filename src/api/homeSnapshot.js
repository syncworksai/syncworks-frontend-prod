import api,{getToken} from "./client";
let cached=null,gen=0;
const maxAge=5*60*1000;
export function homeDayWindow(now=new Date()){
 const start=new Date(now);start.setHours(0,0,0,0);
 const end=new Date(start);end.setDate(end.getDate()+1);
 return {start:start.toISOString(),end:end.toISOString()};
}
export function homeSnapshotValid(value,owner){
 return String(value?.user_id)===String(owner)&&Array.isArray(value.events)&&Array.isArray(value.tasks)&&typeof value.events_complete==="boolean"&&typeof value.tasks_complete==="boolean";
}
function invalidate(){gen++;cached=null}
if(typeof window!=="undefined"){for(const event of ["sw:calendar-updated","syncworks:tasks-changed","storage"])window.addEventListener(event,invalidate);}
export function peekHomeSnapshot(owner,now=new Date()){
 const token=getToken(),day=homeDayWindow(now).start;
 return cached&&token&&cached.token===token&&cached.owner===String(owner)&&cached.day===day&&now.getTime()-cached.checkedAt<maxAge?cached.value:null;
}
export async function fetchHomeSnapshot(owner,options={}){
 const token=getToken(),now=new Date(),window=homeDayWindow(now),generation=gen;
 if(!token||!owner)throw Error("Account not verified");
 const response=await api.get("/personal-calendar/events/home-snapshot/",{...options,params:window});
 if(token!==getToken()||generation!==gen||!homeSnapshotValid(response.data,owner))throw Error("Home snapshot account or response changed");
 cached={owner:String(owner),token,day:window.start,checkedAt:Date.now(),value:response.data};
 return response.data;
}
