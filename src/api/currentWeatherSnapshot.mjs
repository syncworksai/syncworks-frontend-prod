
/** Memory-only display projection; never persist location, token or weather data. */
export const WEATHER_SNAPSHOT_MAX_AGE_MS=15*60*1000;
function clean(value){return typeof value==="string"?value.trim().slice(0,160):"";}
export function weatherDisplaySnapshot(value,now=Date.now()){
 const current=value?.current||{};
 const raw=current.temp_f;
 const parsed=(typeof raw==="number"||(typeof raw==="string"&&raw.trim()!==""))?Number(raw):NaN;
 const temp=Number.isFinite(parsed)?parsed:null;
 const description=clean(current.description)||clean(current.condition);
 if(temp===null&&!description)return null;
 const alerts=(Array.isArray(value?.alerts)?value.alerts:[]).slice(0,5).map(item=>({event:clean(item?.event),headline:clean(item?.headline)})).filter(item=>item.event||item.headline);
 return {current:{temp_f:temp,description},alerts,receivedAt:now};
}
export function readWeatherDisplaySnapshot(entry,scope,now=Date.now()){
 if(!scope||entry?.scope!==scope||!entry?.weather||now-entry.weather.receivedAt>WEATHER_SNAPSHOT_MAX_AGE_MS||now<entry.weather.receivedAt)return null;
 return {...entry.weather,current:{...entry.weather.current},alerts:entry.weather.alerts.map(item=>({...item}))};
}
export function homeWeatherDisplayAllowed({user,profiles,customerSettings}={}){
 const roots=[profiles?.finance_profile,customerSettings?.finance_profile,user?.customer_settings?.finance_profile,user?.profiles?.finance_profile];
 const live=roots.flatMap(root=>[root?.sync_assistant?.live,root?.jarvis?.live]);
 const locations=[user?.personal_identity,user?.identity,customerSettings?.identity,profiles?.identity];
 return !live.some(pref=>pref?.weather_enabled===false)&&!locations.some(pref=>pref?.use_current_for_weather===false);
}
