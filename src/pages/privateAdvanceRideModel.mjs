// Immutable, fictional sample clock and records. No live location or provider work.
export const ADVANCE_RIDE_DEMO=Object.freeze({
 business:"Silverline Taxi (FICTIONAL)",rider:"Alex Example (FICTIONAL)",requestId:"DEMO-RIDE-01",phone:"202-555-0142",
 clock:"2026-12-30T15:00:00Z",timezone:"America/Chicago",cutoff:"17:00",
 date:"2026-12-31",time:"09:00",places:["Example House A · Demo District","Example Office B · Demo District","Example Market C · Demo District","Example Station D · Demo District"]
});
export const DEMO_ZONES=["America/Chicago","America/New_York"];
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
export function validateDemoRide({pickup,dropoff,date,time,timezone,cutoff,includePhone,sharePhone},iso=ADVANCE_RIDE_DEMO.clock){
 const local=demoLocalClock(timezone,iso),requested=dateParts(date);
 if(!local||!requested||!isTime(time)||!isTime(cutoff))return {ok:false,error:"Choose a valid sample date, time and cutoff."};
 if(!ADVANCE_RIDE_DEMO.places.includes(pickup)||!ADVANCE_RIDE_DEMO.places.includes(dropoff)||pickup===dropoff)return {ok:false,error:"Choose two different fictional locations."};
 if(includePhone===true&&sharePhone!==true)return {ok:false,error:"Explicit consent is required to include the fictional callback number; otherwise omit it."};
 const preceding=new Date(requested);preceding.setUTCDate(preceding.getUTCDate()-1);
 const deadline=calendarKey(preceding)+"T"+cutoff;
 if(local.date+"T"+local.time>=deadline)return {ok:false,error:"Advance request is too late: submit before the previous local calendar day's cutoff.",deadline};
 return {ok:true,deadline};
}
export function makeDemoRide(details){
 const verdict=validateDemoRide(details);
 if(!verdict.ok)return null;
 return Object.freeze({request_id:ADVANCE_RIDE_DEMO.requestId,business_name:ADVANCE_RIDE_DEMO.business,rider:ADVANCE_RIDE_DEMO.rider,pickup_address:details.pickup,dropoff_address:details.dropoff,requested_date:details.date,requested_time:details.time,timezone:details.timezone,preceding_day_cutoff:details.cutoff,status:"REQUESTED",business_accepted:false,booking_confirmed:false,dispatch_confirmed:false,payment_processed:false,...(details.includePhone===true&&details.sharePhone===true?{contact_phone:ADVANCE_RIDE_DEMO.phone,share_consent:true,contact_phone_verified:false}:{})});
}
export function decideDemoRide(request,decision){
 if(!request||request.request_id!==ADVANCE_RIDE_DEMO.requestId||request.status!=="REQUESTED"||!["ACCEPTED","DECLINED"].includes(decision))return request;
 return Object.freeze({...request,status:decision,business_accepted:decision==="ACCEPTED"});
}
