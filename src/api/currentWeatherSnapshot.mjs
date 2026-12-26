
/** Memory-only display projection; never persist location, token or weather data. */
export const WEATHER_SNAPSHOT_MAX_AGE_MS=15*60*1000;
function clean(value){return typeof value==="string"?value.trim().slice(0,160):"";}
function positiveTimestamp(value){const n=typeof value==="number"?value:NaN;return Number.isFinite(n)&&n>0?n*1000:null;}
export function weatherDisplaySnapshot(value,now=Date.now()){
 const current=value?.current||{};
 const raw=current.temp_f;
 const parsed=(typeof raw==="number"||(typeof raw==="string"&&raw.trim()!==""))?Number(raw):NaN;
 const temp=Number.isFinite(parsed)?parsed:null;
 const description=clean(current.description)||clean(current.condition);
 if(temp===null&&!description)return null;
 const alerts=(Array.isArray(value?.alerts)?value.alerts:[]).slice(0,5).map(item=>({event:clean(item?.event),headline:clean(item?.headline)})).filter(item=>item.event||item.headline);
 const rainAt=value?.minute_forecast?.available===true?positiveTimestamp(value?.minute_forecast?.next_precipitation?.timestamp):null;
 const nextHour=(Array.isArray(value?.hourly)?value.hourly:[]).find(row=>{const at=positiveTimestamp(row?.timestamp);return at!==null&&at>=now&&at<=now+60*60*1000&&Number.isFinite(row?.precip_probability)&&row.precip_probability>0&&row.precip_probability<=100;});
 const rain={startsAt:rainAt!==null&&rainAt>=now&&rainAt<=now+60*60*1000?rainAt:null,chance:nextHour?Math.round(nextHour.precip_probability):null,chanceAt:nextHour?positiveTimestamp(nextHour.timestamp):null};
 return {current:{temp_f:temp,description},alerts,rain,receivedAt:now};
}
export function readWeatherDisplaySnapshot(entry,scope,now=Date.now()){
 if(!scope||entry?.scope!==scope||!entry?.weather||now-entry.weather.receivedAt>WEATHER_SNAPSHOT_MAX_AGE_MS||now<entry.weather.receivedAt)return null;
 return {...entry.weather,current:{...entry.weather.current},alerts:entry.weather.alerts.map(item=>({...item})),rain:{...entry.weather.rain}};
}
export function homeWeatherDisplayAllowed({user,profiles,customerSettings}={}){
 const roots=[profiles?.finance_profile,customerSettings?.finance_profile,user?.customer_settings?.finance_profile,user?.profiles?.finance_profile];
 const live=roots.flatMap(root=>[root?.sync_assistant?.live,root?.jarvis?.live]);
 const locations=[user?.personal_identity,user?.identity,customerSettings?.identity,profiles?.identity];
 return !live.some(pref=>pref?.weather_enabled===false)&&!locations.some(pref=>pref?.use_current_for_weather===false);
}

// Positive forecast signals only. Missing or expired provider values never become a zero forecast.
export function weatherGlanceRain(weather,now=Date.now()){
 if(!weather||!Number.isFinite(weather.receivedAt)||now<weather.receivedAt||now-weather.receivedAt>WEATHER_SNAPSHOT_MAX_AGE_MS)return "";
 const at=weather.rain?.startsAt;
 if(Number.isFinite(at)&&at>=now&&at<=now+60*60*1000)return at-now<60000?"Rain expected soon":`Rain in ~${Math.ceil((at-now)/60000)} min`;
 const chance=weather.rain?.chance, chanceAt=weather.rain?.chanceAt;
 if(Number.isFinite(chance)&&chance>0&&chance<=100&&Number.isFinite(chanceAt)&&chanceAt>=now&&chanceAt<=now+60*60*1000)return `Rain ${chance}% next hour`;
 return "";
}
