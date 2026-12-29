const CLEAN_REASONS=new Set(["DISPLAY_DISABLED","SAVED_HOME_REQUIRED","SAVED_COORDINATES_REQUIRED","US_ONLY","FORECAST_UNAVAILABLE"]);
const text=(value,max=160)=>typeof value==="string"?value.trim().slice(0,max):"";
const cityLabel=(value)=>typeof value==='string'&&/^[A-Za-z][A-Za-z .'-]{0,79}$/.test(value.trim())?value.trim():"";
const number=(value,min,max)=>typeof value==="number"&&Number.isFinite(value)&&value>=min&&value<=max?value:null;
const validWind=value=>{if(typeof value!=="string")return "";const match=value.match(/^(\d{1,3})(?:–(\d{1,3}))? mph$/);if(!match)return "";const low=Number(match[1]),high=Number(match[2]||match[1]);return low<=high&&high<=150?value:"";};
const HOUR=60*60*1000;

const DAY=24*HOUR;
const localDate=value=>{
 if(typeof value!=="string")return "";
 const match=value.match(/^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/);
 if(!match)return "";
 const date=new Date(match[1]+"T00:00:00Z");
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==match[1])return "";
 return match[1];
};
function locationDayAt(stamp,raw){
 const suffix=typeof raw==="string"?raw.match(/(Z|([+-])(\d{2}):(\d{2}))$/):null;
 if(!suffix)return "";
 const hours=Number(suffix[3]||0),minutes=Number(suffix[4]||0);
 if(hours>14||minutes>59||(hours===14&&minutes!==0))return "";
 const offset=(suffix[2]==="-"?-1:1)*(hours*60+minutes)*60000;
 return new Date(stamp+offset).toISOString().slice(0,10);
}
function normalizeWeekPeriods(values,now){
 if(!Array.isArray(values))return [];
 return values.slice(0,14).flatMap(value=>{
  const start=Date.parse(value?.start),end=Date.parse(value?.end),day=localDate(value?.start);
  const temperature=number(value?.temp_f,-150,160),condition=text(value?.description);
  const isDaytime=typeof value?.is_daytime==="boolean"?value.is_daytime:null;
  if(!day||!Number.isFinite(start)||!Number.isFinite(end)||end<=now||end<=start||end-start>36*HOUR||start>now+8*DAY||(temperature===null&&!condition))return [];
  if(!locationDayAt(now,value.start))return [];
  return [{day,start,end,startIso:value.start,temperature,condition,isDaytime,rain:number(value?.precipitation_probability,0,100),wind:validWind(value?.wind_mph)}];
 }).sort((a,b)=>a.start-b.start);
}
// Seven date slots for the SAVED location, not the viewer's browser time zone.
// This only groups the provider's explicit day/night periods. No missing
// high/low, precipitation, wind or forecast condition is inferred.
export function sevenDayForecastRows(value,now=Date.now()){
 if(!value?.available||value.source!=="NWS"||!Number.isFinite(value.fetchedAt)||value.fetchedAt>now+300000||now-value.fetchedAt>2*HOUR)return [];
 const valid=Array.isArray(value.forecastPeriods)?value.forecastPeriods.filter(p=>p.end>now):[];
 if(!valid.length)return [];
 const anchor=valid.find(p=>p.start<=now)||valid[0],first=locationDayAt(now,anchor.startIso);
 if(!first)return [];
 const base=Date.parse(first+"T00:00:00Z");
 return Array.from({length:7},(_,index)=>{
  const date=new Date(base+index*DAY),key=date.toISOString().slice(0,10);
  const periods=valid.filter(row=>row.day===key),day=periods.find(p=>p.isDaytime===true),night=periods.find(p=>p.isDaytime===false);
  const representative=day||night||periods[0]||null;
  const rain=[day,night].filter(Boolean).map(p=>p.rain).filter(Number.isFinite);
  const condition=representative?.condition||"";
  return {key,label:index===0?"Today":date.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",timeZone:"UTC"}),available:periods.length>0,
    high:Number.isFinite(day?.temperature)?day.temperature:null,low:Number.isFinite(night?.temperature)?night.temperature:null,
    condition,period:representative===day&&day?"Day":representative===night&&night?"Night":"Forecast",
    rain:rain.length?Math.max(...rain):Number.isFinite(representative?.rain)?representative.rain:null,wind:representative?.wind||""};
 });
}

function normalizeHourlyMoisture(value,now){
 const start=Date.parse(value?.start),end=Date.parse(value?.end),fetchedAt=Date.parse(value?.fetched_at);
 const humidity=number(value?.humidity_percent,0,100),dewPoint=number(value?.dew_point_f,-150,160);
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>now||end<=now||end-start>HOUR||!Number.isFinite(fetchedAt)||fetchedAt>now+300000||now-fetchedAt>2*HOUR||(humidity===null&&dewPoint===null))return null;
 return {start,end,fetchedAt,humidity,dewPoint};
}
function hourlyMoistureLabel(value,now){
 if(!value||value.start>now||value.end<=now||!Number.isFinite(value.fetchedAt)||now-value.fetchedAt>2*HOUR)return null;
 return {humidity:Number.isFinite(value.humidity)?Math.round(value.humidity)+"%":"",dewPoint:Number.isFinite(value.dewPoint)?Math.round(value.dewPoint)+"°":""};
}
export function normalizeFreeHomeForecast(data,now=Date.now()){
 if(data?.available!==true)return {available:false,reason:CLEAN_REASONS.has(data?.reason)?data.reason:"FORECAST_UNAVAILABLE"};
 if(data.source!=="NWS"||data.kind!=="FORECAST"||!["SAVED_HOME_COARSE","SAVED_HOME_CITY","SAVED_PROFILE_CITY"].includes(data.location_type))return {available:false,reason:"FORECAST_UNAVAILABLE"};
 const f=data.forecast||{},fetchedAt=Date.parse(data.fetched_at),start=Date.parse(f.start),end=Date.parse(f.end);
 const temp=number(f.temp_f,-150,160),description=text(f.description);
 if(!Number.isFinite(fetchedAt)||fetchedAt>now+300000||now-fetchedAt>2*60*60*1000||!Number.isFinite(start)||!Number.isFinite(end)||end<=now||end<=start||(temp===null&&!description))return {available:false,reason:"FORECAST_UNAVAILABLE"};
 return {available:true,source:"NWS",kind:"FORECAST",locationType:data.location_type,locationCity:cityLabel(data.location_city),fetchedAt,hourlyMoisture:normalizeHourlyMoisture(data.hourly_moisture,now),forecastPeriods:normalizeWeekPeriods(data.forecast_periods,now),forecast:{name:text(f.name,80)||"Forecast",start,end,temp_f:temp,description,precipitation_probability:number(f.precipitation_probability,0,100),wind_mph:validWind(f.wind_mph)}};
}
export function freeForecastLabel(value,now=Date.now()){
 if(!value?.available||value.source!=="NWS"||!Number.isFinite(value.fetchedAt)||now-value.fetchedAt>2*60*60*1000||value.forecast?.end<=now)return null;
 const period=value.forecast,age=Math.max(0,Math.floor((now-value.fetchedAt)/60000));
 return {temperature:Number.isFinite(period.temp_f)?Math.round(period.temp_f)+"°":"Weather",condition:period.description||period.name||"Forecast",period:period.name||"Forecast",rain:Number.isFinite(period.precipitation_probability)?`${Math.round(period.precipitation_probability)}% precip`:"",freshness:age<1?"now":age+"m ago",source:"NWS forecast",wind:validWind(period.wind_mph),moisture:hourlyMoistureLabel(value.hourlyMoisture,now),locationLabel:cityLabel(value.locationCity)||(value.locationType==="SAVED_PROFILE_CITY"?"Profile city":value.locationType==="SAVED_HOME_CITY"?"Home city":"Home")};
}
