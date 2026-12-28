import api,{getToken} from "./client";
import {normalizeFreeHomeForecast} from "./freeHomeForecast.mjs";

const SUCCESS_TTL=20*60*1000, FAILURE_TTL=5*60*1000;
let entry=null, inFlight=null, version=0;
if(typeof window!=="undefined"){window.addEventListener("sw:identity-updated",()=>{version++;entry=null;inFlight=null;});window.addEventListener("storage",e=>{if(e.key==="sw_token"||e.key===null){version++;entry=null;inFlight=null;}});}
export async function getFreeHomeForecast(){
 const scope=getToken(),generation=version;
 if(!scope){entry=null;inFlight=null;return null;}
 if(entry?.scope===scope&&Date.now()-entry.checkedAt<entry.ttl)return entry.value;
 if(inFlight?.scope===scope)return inFlight.promise;
 if(entry?.scope!==scope)entry=null;
 const promise=api.get("/identity/home-forecast/",{timeout:12000}).then(response=>normalizeFreeHomeForecast(response?.data)).catch(()=>({available:false,reason:"FORECAST_UNAVAILABLE"})).then(value=>{
  if(scope!==getToken()||generation!==version)return null;
  entry={scope,value,checkedAt:Date.now(),ttl:value?.available?SUCCESS_TTL:FAILURE_TTL};
  return value;
 }).finally(()=>{if(inFlight?.promise===promise)inFlight=null});
 inFlight={scope,promise};
 return promise;
}
