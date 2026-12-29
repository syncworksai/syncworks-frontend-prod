import api,{getToken} from "./client";
import {normalizeFreeHomeForecast} from "./freeHomeForecast.mjs";

const SUCCESS_TTL=20*60*1000, FAILURE_TTL=5*60*1000;
let entry=null, inFlight=null, version=0,cityRetryScope=null;
const missingVerifiedCity=value=>value?.available&&["SAVED_HOME_CITY","SAVED_PROFILE_CITY"].includes(value.locationType)&&!value.locationCity;
if(typeof window!=="undefined"){window.addEventListener("sw:identity-updated",()=>{version++;entry=null;inFlight=null;cityRetryScope=null;});window.addEventListener("storage",e=>{if(e.key==="sw_token"||e.key===null){version++;entry=null;inFlight=null;cityRetryScope=null;}});}
// Read the existing session-scoped cache without initiating a provider request.
export function peekFreeHomeForecast(){
 const scope=getToken();
 return scope&&entry?.scope===scope&&Date.now()-entry.checkedAt<entry.ttl?entry.value:null;
}
export async function getFreeHomeForecast(){
 const scope=getToken(),generation=version;
 if(!scope){entry=null;inFlight=null;cityRetryScope=null;return null;}
 if(entry?.scope===scope&&Date.now()-entry.checkedAt<entry.ttl){
  // One bounded retry on the next explicit Home refresh/focus if a legacy city response lacks its new label.
  if(missingVerifiedCity(entry.value)&&cityRetryScope!==scope&&Date.now()-entry.checkedAt>=60000){cityRetryScope=scope;entry=null;}else return entry.value;
 }
 if(inFlight?.scope===scope)return inFlight.promise;
 if(entry?.scope!==scope)entry=null;
 const promise=api.get("/identity/home-forecast/",{timeout:12000,expectedAuthToken:scope}).then(response=>normalizeFreeHomeForecast(response?.data)).catch(()=>({available:false,reason:"FORECAST_UNAVAILABLE"})).then(value=>{
  if(scope!==getToken()||generation!==version)return null;
  entry={scope,value,checkedAt:Date.now(),ttl:value?.available?SUCCESS_TTL:FAILURE_TTL};
  return value;
 }).finally(()=>{if(inFlight?.promise===promise)inFlight=null});
 inFlight={scope,promise};
 return promise;
}
