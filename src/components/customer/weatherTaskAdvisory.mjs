// Deterministic, read-only advisory for PERSONAL Home tasks. Never writes,
// calls a scheduler/provider, or claims an appointment was moved.
const HOUR=3600000,DAY=24*HOUR,MINUTE=60000;
const LOCAL_WINDOW=60*MINUTE;
const WET=/\b(rain|showers?|thunderstorms?|snow|sleet|hail|freezing|ice|storm)\b/i;
const UNSAFE=/\b(windy|high winds?|strong winds?|gusty|tornado|heat warning|severe)\b/i;
const OUTDOOR=/\b(mow(?:ing)? (?:the )?(?:lawn|grass)|cut(?:ting)? (?:the )?grass|yard work|rake (?:the )?leaves|garden(?:ing)?|water (?:the )?garden|outdoor clean(?:ing)?|wash (?:the )?car)\b/i;
const validInstant=value=>typeof value==="string"&&/(?:Z|[+-]\d\d:\d\d)$/.test(value)?Date.parse(value):NaN;
const finite=value=>typeof value==="number"&&Number.isFinite(value);
const ownerMatch=(proof,owner,session)=>String(proof?.owner??"")===String(owner)&&proof?.session===session;
const cleanName=value=>typeof value==="string"?value.trim().replace(/\s+/g," ").slice(0,100):"";
const active=row=>String(row?.status||"").toUpperCase()==="ACTIVE";
const taskOpen=row=>active(row)&&String(row?.metadata?.entity_type||"").toUpperCase()==="TASK"&&!["DONE","ARCHIVED","COMPLETED","CANCELLED","CANCELED"].includes(String(row?.metadata?.task_status||"OPEN").toUpperCase());
const cleanChance=value=>finite(value)&&value>=0&&value<=100;
function offsetOfIso(value){
 const part=typeof value==="string"?value.match(/(Z|([+-])(\d\d):(\d\d))$/):null;
 if(!part)return null;
 if(part[1]==="Z")return 0;
 const h=Number(part[3]),m=Number(part[4]);if(h>14||m>59)return null;
 return (part[2]==="-"?-1:1)*(h*60+m);
}
function offsetAt(at,zone){
 try{
  const name=new Intl.DateTimeFormat("en-US",{timeZone:zone,timeZoneName:"longOffset"}).formatToParts(new Date(at)).find(x=>x.type==="timeZoneName")?.value;
  if(name==="GMT")return 0;
  return offsetOfIso(name?.replace(/^GMT/,""));
 }catch{return null}
}
function localDay(at,zone){
 try{const p=new Intl.DateTimeFormat("en-US",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(at));return ["year","month","day"].map(key=>p.find(x=>x.type===key)?.value).join("-");}catch{return ""}
}
function localLabel(at,zone,clock=false){
 try{return new Intl.DateTimeFormat("en-US",{timeZone:zone,weekday:"short",month:"short",day:"numeric",...(clock?{hour:"numeric",minute:"2-digit",timeZoneName:"short"}:{})}).format(new Date(at));}catch{return ""}
}
function plannedTask(row){
 if(!taskOpen(row)||!OUTDOOR.test(cleanName(row.title)))return null;
 const meta=row.metadata||{},explicitLocation=meta.task_location||meta.location_type||meta.location;
 if(explicitLocation&&!(typeof explicitLocation==="string"&&/^(?:saved[_ ]home|home)$/i.test(explicitLocation.trim())))return null;
 // Never infer a calendar date from arbitrary title text. Unscheduled tasks
 // use only an explicit saved deadline, not the placeholder start/end.
 if(meta.task_unscheduled!==true&&meta.task_unscheduled!==false&&meta.fixed!==true)return null;
 const unscheduled=meta.task_unscheduled===true;
 const actualStart=validInstant(row.start_at),actualEnd=validInstant(row.end_at);
 const deadline=validInstant(meta.planning_deadline||meta.task_deadline);
 const target=unscheduled?deadline:actualStart;
 if(!finite(target))return null;
 const duration=Number.isInteger(meta.planning_minutes)&&meta.planning_minutes>=1&&meta.planning_minutes<=1440?meta.planning_minutes:
   !unscheduled&&finite(actualEnd)&&actualEnd>actualStart&&actualEnd-actualStart<=DAY?Math.ceil((actualEnd-actualStart)/MINUTE):null;
 return {id:String(row.id),title:cleanName(row.title),target,deadline,unscheduled,duration,fixed:meta.fixed===true};
}
function normalizedPeriods(forecast,now,zone){
 if(forecast?.available!==true||forecast.source!=="NWS"||forecast.kind!=="FORECAST"||!["SAVED_HOME_COARSE","SAVED_HOME_CITY","SAVED_PROFILE_CITY"].includes(forecast.locationType)||!finite(forecast.fetchedAt)||forecast.fetchedAt>now+5*MINUTE||now-forecast.fetchedAt>2*HOUR||!Array.isArray(forecast.forecastPeriods))return null;
 const periods=forecast.forecastPeriods.slice(0,14).filter(p=>finite(p?.start)&&finite(p?.end)&&p.end>p.start&&p.end>now&&p.start<=now+7*DAY&&p.end-p.start<=DAY&&validInstant(p.startIso)===p.start);
 if(!periods.length)return null;
 // Home forecast's local UTC offset must agree with the user's device
 // timezone at every used period, including DST. No guessed time conversion.
 if(periods.some(p=>offsetOfIso(p.startIso)===null||offsetAt(p.start,zone)!==offsetOfIso(p.startIso)))return null;
 return periods;
}
function risk(period){return (cleanChance(period?.rain)&&period.rain>=50)||WET.test(String(period?.condition||""))||UNSAFE.test(String(period?.condition||""));}
function drier(period){
 if(period.isDaytime!==true||!cleanName(period.condition)||!cleanChance(period.rain)||period.rain>30||WET.test(String(period.condition||""))||UNSAFE.test(String(period.condition||"")))return false;
 const wind=String(period.wind||"");
 return !wind||!Array.from(wind.matchAll(/\d+/g)).some(match=>Number(match[0])>=25);
}
function intervals(snapshot,taskId){
 const rows=[...snapshot.events,...snapshot.tasks.filter(row=>taskOpen(row)&&row?.metadata?.task_unscheduled!==true&&String(row.id)!==taskId)];
 const result=[];
 for(const row of rows){
  if(!active(row))continue;
  const start=validInstant(row.start_at),end=validInstant(row.end_at);
  if(!finite(start)||!finite(end)||end<=start)return null;
  result.push([start,end]);
 }
 return result.sort((a,b)=>a[0]-b[0]);
}
function nextSlot(period,blocks,before,now,duration){
 // Daytime NWS periods are not sunrise/sunset observations. Keep one
 // hour margin on either side, and do not claim actual daylight.
 const earliest=Math.ceil(Math.max(now,period.start+LOCAL_WINDOW)/(15*MINUTE))*(15*MINUTE);
 const limit=Math.min(period.end-LOCAL_WINDOW,before,now+7*DAY);
 let start=earliest;
 for(const [busyStart,busyEnd] of blocks){
  if(busyEnd<=start)continue;
  if(busyStart>=start+duration)break;
  start=Math.ceil(busyEnd/(15*MINUTE))*(15*MINUTE);
  if(start+duration>limit)return null;
 }
 return start+duration<=limit?{start,end:start+duration}:null;
}
export function weatherTaskAdvisory({owner,session,calendarProof,weatherProof,snapshot,timeZone,now=Date.now()}={}){
 // Never use display data for account authority. Caller passes only the
 // scoped, fresh snapshot from peekHomeSnapshot with its completeness flags.
 if(!owner||!session||!ownerMatch(calendarProof,owner,session)||!ownerMatch(weatherProof,owner,session)||calendarProof.calendar!=="ready"||calendarProof.tasks!=="ready"||snapshot?.freshComplete!==true||snapshot.events_complete!==true||snapshot.tasks_complete!==true||snapshot.events_stale!==false||snapshot.tasks_stale!==false||!Array.isArray(snapshot.events)||!Array.isArray(snapshot.tasks)||!finite(now)||typeof timeZone!=="string"||!timeZone)return null;
 const forecast=weatherProof.forecast,periods=normalizedPeriods(forecast,now,timeZone);if(!periods)return null;
 const tasks=snapshot.tasks.map(plannedTask).filter(task=>task&&task.target>now&&task.target<=now+7*DAY).sort((a,b)=>a.target-b.target);
 for(const task of tasks){
  const targetDay=localDay(task.target,timeZone);
  const wet=periods.find(p=>p.isDaytime===true&&localDay(p.start,timeZone)===targetDay&&risk(p)&&(task.unscheduled||p.start<task.target+Math.max(task.duration||60,1)*MINUTE&&p.end>task.target));
  if(!wet)continue;
  const city=cleanName(forecast.locationCity);
  const where=city?" in "+city:" at your saved location";
  const chance=cleanChance(wet.rain)?Math.round(wet.rain)+"% precipitation chance":cleanName(wet.condition)||"wet weather forecast";
  const intro="Sydney weather tip: If \""+task.title+"\" is at your saved location"+(city?" ("+city+")":"")+", "+localLabel(wet.start,timeZone)+" has "+chance+".";
  const limits=" Forecasts can change. No task has moved.";
  if(task.fixed)return {kind:"review",taskId:task.id,text:intro+" This is marked fixed; review the weather before making any change."+limits};
  const existing=intervals(snapshot,task.id);
  if(!existing)return null;
  const minutes=task.duration||60;
  const before=Math.min(task.target,finite(task.deadline)?task.deadline:Infinity);
  const options=periods.filter(p=>drier(p)&&p.rain<(cleanChance(wet.rain)?wet.rain:50)).map(p=>({period:p,slot:nextSlot(p,existing,before,now,minutes*MINUTE)})).filter(x=>x.slot).sort((a,b)=>a.period.rain-b.period.rain||b.slot.start-a.slot.start);
  const option=options[0];
  if(!option)return {kind:"review",taskId:task.id,text:intro+" I couldn't verify a drier daytime window before the planned time or deadline."+limits};
  const {period,slot}=option;
  const qualifier=task.duration?minutes+" minutes":"if it takes about 60 minutes";
  const start=localLabel(slot.start,timeZone,true),end=localLabel(slot.end,timeZone,true);
  return {kind:"suggestion",taskId:task.id,start:slot.start,end:slot.end,text:intro+" A possible drier daytime window"+where+" is "+start+" to "+end+" ("+qualifier+", "+Math.round(period.rain)+"% precipitation chance). No conflict found in the synced task/calendar snapshot; check any other commitments, local daylight and wind. Would you like to review moving it?"+limits};
 }
 return null;
}
