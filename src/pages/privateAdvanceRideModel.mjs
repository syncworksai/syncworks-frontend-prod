// Immutable, fictional sample clock and records. No live location or provider work.
export const ADVANCE_RIDE_DEMO=Object.freeze({
 business:"Silverline Taxi (FICTIONAL)",rider:"Alex Example (FICTIONAL)",requestId:"DEMO-RIDE-01",phone:"202-555-0142",
 clock:"2026-12-30T15:00:00Z",timezone:"America/Chicago",cutoff:"17:00",cancelCutoff:"08:00",
 date:"2026-12-31",time:"09:00",places:["Example House A · Demo District","Example Office B · Demo District","Example Market C · Demo District","Example Station D · Demo District"]
});
export const DEMO_SHARE_CODE="SW-DEMO-SILVERLINE-EXAMPLE";
export const DEMO_SHARE_DESTINATION="/customer/rolodex?code="+DEMO_SHARE_CODE;
export function demoShareProvider(code){return code===DEMO_SHARE_CODE?{id:"saved-taxi",name:ADVANCE_RIDE_DEMO.business}:null;}
export const DEMO_ZIPS=Object.freeze(["00001","00002","00003"]);
const FIXTURES=Object.freeze([
 {id:"saved-taxi",name:ADVANCE_RIDE_DEMO.business,saved:true,active:true,coverageVerified:true,service:"advance-ride",zips:["00001"]},
 {id:"network-taxi",name:"Harbor Taxi (FICTIONAL)",saved:false,active:true,coverageVerified:true,service:"advance-ride",zips:["00001","00002"]},
 {id:"wrong-service",name:"Example Plumbing (FICTIONAL)",saved:true,active:true,coverageVerified:true,service:"plumbing",zips:["00001","00002"]},
 {id:"unverified",name:"Unverified Taxi (FICTIONAL)",saved:false,active:true,coverageVerified:false,service:"advance-ride",zips:["00001","00002","00003"]},
 {id:"inactive",name:"Inactive Taxi (FICTIONAL)",saved:false,active:false,coverageVerified:true,service:"advance-ride",zips:["00003"]}
]);
export function demoRideMatches(zip,savedIds=["saved-taxi"]){
 if(!DEMO_ZIPS.includes(zip))return {saved:[],network:[]};
 const matches=FIXTURES.filter(p=>p.active===true&&p.coverageVerified===true&&p.service==="advance-ride"&&p.zips.includes(zip));
 return {saved:matches.filter(p=>savedIds.includes(p.id)),network:matches.filter(p=>!savedIds.includes(p.id))};
}
export function demoRideProvider(zip,id){const m=demoRideMatches(zip);return [...m.saved,...m.network].find(p=>p.id===id)||null;}
export const DEMO_ZONES=["America/Chicago","America/New_York"];
export const DEMO_PRIORITY_OPTIONS=Object.freeze([["STANDARD","Standard"],["TIME_SENSITIVE","Time-sensitive (requested only)"]]);
export function defaultDemoRidePolicy(providerId){return {timezone:providerId==="network-taxi"?"America/New_York":ADVANCE_RIDE_DEMO.timezone,cutoff:ADVANCE_RIDE_DEMO.cutoff,cancelCutoff:ADVANCE_RIDE_DEMO.cancelCutoff};}
// Optional fictional luggage band; no free text, medical information or capacity claim.
export const DEMO_LUGGAGE_OPTIONS=Object.freeze([["","Not sure / skip"],["0","No bags"],["1","1 bag"],["2","2 bags"],["3","3 bags"],["4","4 bags"],["5","5 bags"],["6","6 bags"],["7+","7 or more bags"]]);
export function demoLuggageLabel(value){return DEMO_LUGGAGE_OPTIONS.find(([key])=>key===value)?.[1]||"Not specified";}
const isTime=v=>typeof v==="string"&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
function dateParts(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const [y,m,d]=value.split("-").map(Number),date=new Date(Date.UTC(y,m-1,d));
 return date.getUTCFullYear()===y&&date.getUTCMonth()===m-1&&date.getUTCDate()===d?date:null;
}
function calendarKey(date){return date.toISOString().slice(0,10);}
export function demoLocalClock(timezone,iso=ADVANCE_RIDE_DEMO.clock){
 if(!DEMO_ZONES.includes(timezone))return null;
 const instant=new Date(iso);if(!Number.isFinite(instant.getTime()))return null;
 try{const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(instant).map(p=>[p.type,p.value]));return {date:parts.year+"-"+parts.month+"-"+parts.day,time:parts.hour+":"+parts.minute};}catch{return null;}
}
export function validateDemoRide({pickup,dropoff,date,time,timezone,cutoff,includePhone,sharePhone,zip,providerId,luggage="",cancelCutoff=ADVANCE_RIDE_DEMO.cancelCutoff,priority="STANDARD"},iso=ADVANCE_RIDE_DEMO.clock){
 if(!demoRideProvider(zip,providerId))return {ok:false,error:"Choose an eligible fictional ride provider for the sample ZIP."};
 const local=demoLocalClock(timezone,iso),requested=dateParts(date);
 if(!local||!requested||!isTime(time)||!isTime(cutoff)||!isTime(cancelCutoff))return {ok:false,error:"Choose a valid sample date, time and cutoff."};
 if(!ADVANCE_RIDE_DEMO.places.includes(pickup)||!ADVANCE_RIDE_DEMO.places.includes(dropoff)||pickup===dropoff)return {ok:false,error:"Choose two different fictional locations."};
 if(!DEMO_PRIORITY_OPTIONS.some(([key])=>key===priority))return {ok:false,error:"Choose a valid sample requested priority."};
 if(!DEMO_LUGGAGE_OPTIONS.some(([key])=>key===luggage))return {ok:false,error:"Choose an optional sample bag count or skip."};
 if(includePhone===true&&sharePhone!==true)return {ok:false,error:"Explicit consent is required to include the fictional callback number; otherwise omit it."};
 const preceding=new Date(requested);preceding.setUTCDate(preceding.getUTCDate()-1);
 const deadline=calendarKey(preceding)+"T"+cutoff;
 if(local.date+"T"+local.time>=deadline)return {ok:false,error:"Advance request is too late: submit before the previous local calendar day's cutoff.",deadline};
 return {ok:true,deadline};
}
export function makeDemoRide(details){
 const verdict=validateDemoRide(details);
 if(!verdict.ok)return null;
 return Object.freeze({request_id:ADVANCE_RIDE_DEMO.requestId,business_name:demoRideProvider(details.zip,details.providerId).name,provider_id:details.providerId,coverage_zip:details.zip,coverage_availability_verified:false,rider:ADVANCE_RIDE_DEMO.rider,pickup_address:details.pickup,dropoff_address:details.dropoff,requested_date:details.date,requested_time:details.time,timezone:details.timezone,preceding_day_cutoff:details.cutoff,cancellation_cutoff:details.cancelCutoff??ADVANCE_RIDE_DEMO.cancelCutoff,requested_priority:details.priority??"STANDARD",status:"REQUESTED",business_accepted:false,booking_confirmed:false,dispatch_confirmed:false,payment_processed:false,...(details.luggage?{luggage:details.luggage}:{}),...(details.includePhone===true&&details.sharePhone===true?{contact_phone:ADVANCE_RIDE_DEMO.phone,share_consent:true,contact_phone_verified:false}:{})});
}
// Owner-local fictional cancellation boundary, never later than requested pickup.
export function demoRideCancellationBoundary(request){
 if(!request||!dateParts(request.requested_date)||!isTime(request.requested_time)||!isTime(request.cancellation_cutoff)||!DEMO_ZONES.includes(request.timezone))return null;
 const time=request.cancellation_cutoff<request.requested_time?request.cancellation_cutoff:request.requested_time;
 return {date:request.requested_date,time,timezone:request.timezone};
}
// Explicit synthetic clock examples, independent of device/current date.
export function demoRideReviewClock(request,phase="BEFORE_CUTOFF"){
 const boundary=demoRideCancellationBoundary(request);if(!boundary||!["BEFORE_CUTOFF","AT_OR_AFTER_CUTOFF"].includes(phase))return null;
 if(phase==="AT_OR_AFTER_CUTOFF")return {...boundary,phase};
 const date=dateParts(boundary.date),[h,m]=boundary.time.split(":").map(Number);
 date.setUTCHours(h,m-1,0,0);
 return {date:calendarKey(date),time:date.toISOString().slice(11,16),timezone:boundary.timezone,phase};
}
export function demoRideChangeValid(request,date,time){return Boolean(request&&dateParts(date)&&isTime(time)&&date>=request.requested_date&&(date!==request.requested_date||time!==request.requested_time));}
export function decideDemoRide(request,decision){
 if(!request||![ADVANCE_RIDE_DEMO.requestId,"DEMO-HVAC-01"].includes(request.request_id)||request.status!=="REQUESTED"||!["ACCEPTED","DECLINED"].includes(decision))return request;
 return Object.freeze({...request,status:decision,business_accepted:decision==="ACCEPTED"});
}

// Generic home pins are explicit, local-only, and limited to saved sample businesses.
export const DEMO_HOME_BUSINESSES=Object.freeze([
 {id:"saved-taxi",name:"Silverline Taxi",service:"advance-ride"},
 {id:"saved-hvac",name:"Example HVAC",service:"hvac"}
]);
export const DEMO_PIN_LIMIT=2;
export function demoHomePins(pins,savedIds,{action,id,direction}){
 const current=[...new Set(pins)].filter(x=>savedIds.includes(x)&&DEMO_HOME_BUSINESSES.some(b=>b.id===x)).slice(0,DEMO_PIN_LIMIT);
 if(action==="add"&&savedIds.includes(id)&&DEMO_HOME_BUSINESSES.some(b=>b.id===id)&&!current.includes(id)&&current.length<DEMO_PIN_LIMIT)return [...current,id];
 if(action==="remove")return current.filter(x=>x!==id);
 if(action==="move"&&[-1,1].includes(direction)){const a=current.indexOf(id),b=a+direction;if(a>=0&&b>=0&&b<current.length){[current[a],current[b]]=[current[b],current[a]];}}
 return current;
}
export function demoHomeBusiness(id,savedIds){return savedIds.includes(id)?DEMO_HOME_BUSINESSES.find(b=>b.id===id)||null:null;}
export function makeDemoHvac(details){
 if(details.zip!=="00001"||!ADVANCE_RIDE_DEMO.places.includes(details.pickup)||!["No cooling","No heating","Unusual noise"].includes(details.problem)||!["Routine appointment","Soon, not an emergency"].includes(details.urgency)||!dateParts(details.date)||!isTime(details.time))return null;
 return Object.freeze({request_id:"DEMO-HVAC-01",business_name:"Example HVAC (FICTIONAL)",service:"hvac",pickup_address:details.pickup,coverage_zip:details.zip,problem:details.problem,urgency:details.urgency,requested_date:details.date,requested_time:details.time,status:"REQUESTED",business_accepted:false,booking_confirmed:false,dispatch_confirmed:false,payment_processed:false});
}

// Founder-private fixtures only. A future real endpoint must emit the same
// authorization/current-action semantics from owner-scoped server receipts.
const ATTENTION_PRESENTATION=Object.freeze({
 TICKET_DECLINED:{kind:"request",state:"DECLINED",title:"A provider declined a sample request",action:"Review request options"},
 TICKET_CHANGE_REQUIRED:{kind:"request",state:"CHANGE_REVIEW_REQUIRED",title:"A sample request needs your decision",action:"Review requested change"},
 TICKET_ACCEPT_REQUIRED:{kind:"request",state:"ACCEPTANCE_REQUIRED",title:"A sample offer is awaiting your decision",action:"Review offer"},
 INVOICE_UNPAID:{kind:"invoice",state:"UNPAID",title:"A sample invoice is ready for review",action:"Review invoice"},
 INVOICE_OVERDUE:{kind:"invoice",state:"OVERDUE",title:"A sample invoice is overdue",action:"Review invoice"},
 SUBSCRIPTION_PAYMENT_REQUIRED:{kind:"subscription",state:"PAYMENT_REQUIRED",title:"A sample subscription needs billing review",action:"Review billing"},
 CARD_EXPIRY_ACTION_REQUIRED:{kind:"billing",state:"EXPIRY_ACTION_REQUIRED",title:"A sample payment method needs updating",action:"Review billing"}
});
export const DEMO_ATTENTION_OWNER="demo-owner";
const seenAt=ADVANCE_RIDE_DEMO.clock;
const receipt=(id,type,state,extra={})=>({id,type,state,owner:DEMO_ATTENTION_OWNER,verified:true,actionable:true,active:true,observed_at:seenAt,...extra});
export const DEMO_ATTENTION_ROWS=Object.freeze([
 receipt("demo-ticket-declined","TICKET_DECLINED","DECLINED"),
 receipt("demo-invoice-overdue","INVOICE_OVERDUE","OVERDUE"),
 receipt("demo-billing-expiry","CARD_EXPIRY_ACTION_REQUIRED","EXPIRY_ACTION_REQUIRED"),
 receipt("demo-ordinary-progress","TICKET_DECLINED","IN_PROGRESS"),
 receipt("demo-paid","INVOICE_OVERDUE","PAID"),
 receipt("demo-draft","INVOICE_UNPAID","DRAFT"),
 receipt("demo-other-user","TICKET_DECLINED","DECLINED",{owner:"different-demo-owner"}),
 receipt("demo-unknown-billing","CARD_EXPIRY_ACTION_REQUIRED","EXPIRY_ACTION_REQUIRED",{verified:false}),
 receipt("demo-stale","INVOICE_OVERDUE","OVERDUE",{observed_at:"2026-12-29T10:00:00Z"})
]);
export function demoActionableAttention(rows,owner,clock=ADVANCE_RIDE_DEMO.clock){
 if(owner!==DEMO_ATTENTION_OWNER||!Array.isArray(rows))return [];
 const now=Date.parse(clock);if(!Number.isFinite(now))return [];
 const seen=new Set(),out=[];
 for(const row of rows){
  const meta=ATTENTION_PRESENTATION[row?.type],seenAt=Date.parse(row?.observed_at),age=now-seenAt;
  if(!meta||row.owner!==owner||row.verified!==true||row.actionable!==true||row.active!==true||row.state!==meta.state||!Number.isFinite(age)||age<0||age>300000||typeof row.id!=="string"||!row.id.startsWith("demo-")||seen.has(row.id))continue;
  seen.add(row.id);out.push({id:row.id,kind:meta.kind,title:meta.title,action:meta.action});
 }
 return out;
}
