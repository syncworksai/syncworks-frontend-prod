import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {weatherTaskAdvisory} from "../src/components/customer/weatherTaskAdvisory.mjs";
import {normalizeFreeHomeForecast,sevenDayForecastRows} from "../src/api/freeHomeForecast.mjs";
const at=value=>Date.parse(value),iso=value=>value+"-06:00";
const now=at(iso("2026-12-29T09:00:00"));
const period=(date,rain,condition="Sunny",isDaytime=true,start="06:00:00",end="18:00:00",wind="5 mph")=>({start:at(iso(date+"T"+start)),end:at(iso(date+"T"+end)),startIso:iso(date+"T"+start),rain,condition,isDaytime,wind});
const task={id:12,title:"Cut grass",status:"ACTIVE",start_at:iso("2026-12-29T09:00:00"),end_at:iso("2026-12-29T09:30:00"),metadata:{entity_type:"TASK",task_status:"OPEN",task_unscheduled:true,task_deadline:iso("2027-01-01T16:00:00"),planning_minutes:90,fixed:false}};
function event(id,day,start,end){return {id,status:"ACTIVE",start_at:iso(day+"T"+start),end_at:iso(day+"T"+end),metadata:{}}}
function fixture(){
 return {owner:"101",session:"opaque-synthetic-session",now,timeZone:"America/Chicago",calendarProof:{owner:"101",session:"opaque-synthetic-session",calendar:"ready",tasks:"ready"},
 weatherProof:{owner:"101",session:"opaque-synthetic-session",forecast:{available:true,source:"NWS",kind:"FORECAST",locationType:"SAVED_HOME_CITY",locationCity:"Montgomery",fetchedAt:now,forecastPeriods:[
 period("2026-12-29",40,"Mostly Cloudy"),period("2026-12-30",20),period("2026-12-31",10),period("2027-01-01",80,"Rain")]}},
 snapshot:{freshComplete:true,events_complete:true,tasks_complete:true,events_stale:false,tasks_stale:false,tasks:[structuredClone(task)],events:[event(1,"2026-12-31","07:00:00","12:00:00"),event(2,"2026-12-31","13:00:00","14:00:00")]}};
}
test("rainy Friday mowing plan proposes a drier Thursday daytime slot respecting duration and calendar collisions; no mutations",()=>{
 const input=fixture(),before=structuredClone(input),answer=weatherTaskAdvisory(input);
 assert.equal(answer.kind,"suggestion");assert.equal(answer.start,at(iso("2026-12-31T14:00:00")));assert.equal(answer.end,at(iso("2026-12-31T15:30:00")));
 assert.match(answer.text,/80% precipitation chance/);assert.match(answer.text,/10% precipitation chance/);assert.match(answer.text,/90 minutes/);assert.match(answer.text,/Would you like to review moving it/);assert.match(answer.text,/No task has moved/);assert.match(answer.text,/Forecasts can change/);
 assert.deepEqual(input,before);
});
test("night periods, unsafe gusts, insufficient duration and occupied daylight cannot produce a false available slot",()=>{
 const f=fixture();f.weatherProof.forecast.forecastPeriods=[
 period("2026-12-30",0,"Clear",false,"00:00:00","06:00:00"),
 period("2026-12-31",0,"Sunny",true,"06:00:00","18:00:00","25 mph"),
 period("2027-01-01",80,"Rain"),
 ];assert.equal(weatherTaskAdvisory(f).kind,"review");
 f.weatherProof.forecast.forecastPeriods=[period("2026-12-31",10,"Sunny",true,"06:00:00","09:00:00"),period("2027-01-01",80,"Rain")];
 assert.equal(weatherTaskAdvisory(f).kind,"review");
 f.weatherProof.forecast.forecastPeriods=[period("2026-12-31",10),period("2027-01-01",80,"Rain")];f.snapshot.events=[event(3,"2026-12-31","00:00:00","23:59:00")];
 assert.equal(weatherTaskAdvisory(f).kind,"review");
});
test("unknown duration is clearly conditional; no task move, late deadline, fixed or different location assumption",()=>{
 const f=fixture();delete f.snapshot.tasks[0].metadata.planning_minutes;
 assert.match(weatherTaskAdvisory(f).text,/if it takes about 60 minutes/);
 f.snapshot.tasks[0].metadata.fixed=true;assert.equal(weatherTaskAdvisory(f).kind,"review");
 f.snapshot.tasks[0].metadata.fixed=false;f.snapshot.tasks[0].metadata.task_location="customer lawn";assert.equal(weatherTaskAdvisory(f),null);
 delete f.snapshot.tasks[0].metadata.task_location;delete f.snapshot.tasks[0].metadata.task_deadline;
 assert.equal(weatherTaskAdvisory(f),null); // Never use unscheduled placeholder start.
});
test("stale, incomplete, unverified, mismatched account/session/zone or missing precipitation suppress suggestion",()=>{
 const changes=[
 f=>f.snapshot.freshComplete=false,f=>f.snapshot.events_complete=false,f=>f.snapshot.tasks_stale=true,f=>f.calendarProof.calendar="stale",
 f=>f.weatherProof.owner="other",f=>f.calendarProof.session="otherSession",f=>f.session="changed",
 f=>f.timeZone="America/New_York",f=>f.weatherProof.forecast.fetchedAt=now-3*3600000,f=>f.weatherProof.forecast.locationType="GPS_UNVERIFIED",
 f=>f.weatherProof.forecast.forecastPeriods=[],f=>f.snapshot.tasks=[],
 f=>f.weatherProof.forecast.forecastPeriods[3]={...period("2027-01-01",null),condition:"Unknown"},
 ];
 for(const change of changes){const f=fixture();change(f);assert.equal(weatherTaskAdvisory(f),null);}
 const f=fixture();f.snapshot.events=[{id:123,status:"ACTIVE",start_at:"not a timestamp"}];assert.equal(weatherTaskAdvisory(f),null);
});
test("dry scheduled task and untimed title are not invented; scheduled task overlap can be evaluated",()=>{
 const f=fixture();f.weatherProof.forecast.forecastPeriods[3]=period("2027-01-01",10);assert.equal(weatherTaskAdvisory(f),null);
 const g=fixture();g.snapshot.tasks[0].metadata.task_unscheduled=false;g.snapshot.tasks[0].start_at=iso("2027-01-01T10:00:00");g.snapshot.tasks[0].end_at=iso("2027-01-01T11:30:00");
 assert.equal(weatherTaskAdvisory(g).kind,"suggestion");
});
test("Daily Brief integrates only already scoped data and helper cannot write or call provider/scheduler",()=>{
 const page=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8");
 const helper=readFileSync("src/components/customer/weatherTaskAdvisory.mjs","utf8");
 assert.match(page,/weatherState==="forecast"\?weatherTaskAdvisory\(\{owner:snapshotOwner,session:snapshotSession,calendarProof:snapshotStatus,weatherProof,snapshot:peekHomeSnapshot\(snapshotOwner\)/);
 assert.match(page,/weatherTip\?\.text\|\|""/);
 assert.doesNotMatch(helper,/\b(fetch\s*\(|axios\.|api\.(?:get|post|patch|put|delete)|localStorage|sessionStorage|XMLHttpRequest|navigator\.geolocation|dispatchEvent)\b/);
});

test("integrated saved-city forecast normalization drives the same review-only Sydney advisory",()=>{
 const f=fixture(),periods=f.weatherProof.forecast.forecastPeriods.map(p=>({
  start:p.startIso,end:new Date(p.end).toISOString(),description:p.condition,temp_f:55,
  is_daytime:p.isDaytime,precipitation_probability:p.rain,wind_mph:p.wind
 }));
 const raw={available:true,source:"NWS",kind:"FORECAST",location_type:"SAVED_HOME_CITY",location_city:"Montgomery",fetched_at:new Date(now).toISOString(),forecast:periods[0],forecast_periods:periods};
 f.weatherProof.forecast=normalizeFreeHomeForecast(raw,now);
 assert.equal(sevenDayForecastRows(f.weatherProof.forecast,now).length,7);
 const before=structuredClone(f),answer=weatherTaskAdvisory(f);
 assert.equal(answer?.kind,"suggestion");assert.match(answer.text,/No task has moved/);
 assert.deepEqual(f,before);
 const page=readFileSync("src/pages/CustomerDashboardResponsive.jsx","utf8"),home=readFileSync("src/components/customer/MobileCustomerCommandCenter.jsx","utf8");
 assert.match(page,/canReviewWeatherTask=\{Boolean\(weatherTip\)\}/);
 assert.match(home,/canReviewWeatherTask&&<button type="button" onClick=\{\(\)=>open\("\/customer\/tasks"\)\}>Review weather-related task<\/button>/);
 assert.match(home,/sw:home-brief-open/);
});