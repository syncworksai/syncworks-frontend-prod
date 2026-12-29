const CLEAN_REASONS=new Set(["DISPLAY_DISABLED","SAVED_HOME_REQUIRED","SAVED_COORDINATES_REQUIRED","US_ONLY","FORECAST_UNAVAILABLE"]);
const text=(value,max=160)=>typeof value==="string"?value.trim().slice(0,max):"";
const cityLabel=(value)=>typeof value==='string'&&/^[A-Za-z][A-Za-z .'-]{0,79}$/.test(value.trim())?value.trim():"";
const number=(value,min,max)=>typeof value==="number"&&Number.isFinite(value)&&value>=min&&value<=max?value:null;
const validWind=value=>{if(typeof value!=="string")return "";const match=value.match(/^(\d{1,3})(?:–(\d{1,3}))? mph$/);if(!match)return "";const low=Number(match[1]),high=Number(match[2]||match[1]);return low<=high&&high<=150?value:"";};
const HOUR=60*60*1000;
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
 return {available:true,source:"NWS",kind:"FORECAST",locationType:data.location_type,locationCity:cityLabel(data.location_city),fetchedAt,hourlyMoisture:normalizeHourlyMoisture(data.hourly_moisture,now),forecast:{name:text(f.name,80)||"Forecast",start,end,temp_f:temp,description,precipitation_probability:number(f.precipitation_probability,0,100),wind_mph:validWind(f.wind_mph)}};
}
export function freeForecastLabel(value,now=Date.now()){
 if(!value?.available||value.source!=="NWS"||!Number.isFinite(value.fetchedAt)||now-value.fetchedAt>2*60*60*1000||value.forecast?.end<=now)return null;
 const period=value.forecast,age=Math.max(0,Math.floor((now-value.fetchedAt)/60000));
 return {temperature:Number.isFinite(period.temp_f)?Math.round(period.temp_f)+"°":"Weather",condition:period.description||period.name||"Forecast",period:period.name||"Forecast",rain:Number.isFinite(period.precipitation_probability)?`${Math.round(period.precipitation_probability)}% precip`:"",freshness:age<1?"now":age+"m ago",source:"NWS forecast",wind:validWind(period.wind_mph),moisture:hourlyMoistureLabel(value.hourlyMoisture,now),locationLabel:cityLabel(value.locationCity)||(value.locationType==="SAVED_PROFILE_CITY"?"Profile city":value.locationType==="SAVED_HOME_CITY"?"Home city":"Home")};
}
