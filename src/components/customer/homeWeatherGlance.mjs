import {freeForecastLabel} from "../../api/freeHomeForecast.mjs";
import {weatherGlanceRain,WEATHER_SNAPSHOT_MAX_AGE_MS} from "../../api/currentWeatherSnapshot.mjs";

const shortAge=(freshness)=>freshness==="now"?"Now":freshness.replace(/ ago$/,"");
const degreeText=(temperature)=>temperature==="—"?"Temperature unavailable":temperature.replace("°"," degrees Fahrenheit");
function conditionIcon(condition,period){
 const text=String(condition||"").toLowerCase(),when=String(period||"").toLowerCase();
 if(/thunder|lightning/.test(text))return "storm";
 if(/snow|sleet|flurr/.test(text))return "snow";
 if(/rain|shower|drizzle/.test(text))return "rain";
 if(/fog|mist/.test(text))return "fog";
 if(/cloud|overcast/.test(text))return "cloud";
 if(/clear|sunny/.test(text))return /night|overnight/.test(when)?"moon":"sun";
 return "mixed";
}
export function homeWeatherGlance(weatherState,weather,now=Date.now()){
 if(weatherState==="forecast"){
  const forecast=freeForecastLabel(weather,now);
  if(forecast){
   const temperature=forecast.temperature==="Weather"?"—":forecast.temperature;
   const precip=forecast.rain||"Precip. unavailable";
   const moisture=forecast.moisture,moistureLabel=moisture?[moisture.humidity?`humidity ${moisture.humidity}`:"",moisture.dewPoint?`dew point ${degreeText(moisture.dewPoint)}`:""].filter(Boolean).join(", "):"";
   return {kind:"forecast",temperature,condition:forecast.condition,period:forecast.period.replace(/^This\s+/i,""),precip,moisture,wind:forecast.wind,
    source:weather?.locationCity?forecast.locationLabel:"City unverified",freshness:shortAge(forecast.freshness),icon:conditionIcon(forecast.condition,forecast.period),
    label:`Open weather; NWS forecast for ${forecast.locationLabel}${weather?.locationCity?"":" (city unverified)"}: ${forecast.period}, ${degreeText(temperature)}, ${forecast.condition}, ${precip}${forecast.wind?`; forecast wind ${forecast.wind}`:""}${moistureLabel?`; hourly forecast: ${moistureLabel}`:""}; fetched ${forecast.freshness}`};
  }
  return {kind:"expired",condition:"Forecast expired",period:"Refresh in weather",label:"Open weather; previous forecast expired or unavailable",icon:"mixed"};
 }
 if(weatherState==="ready"){
  if(!Number.isFinite(weather?.receivedAt)||now<weather.receivedAt||now-weather.receivedAt>WEATHER_SNAPSHOT_MAX_AGE_MS)
   return {kind:"expired",condition:"Weather check expired",period:"Open to check",label:"Open weather; recent weather data expired or unavailable",icon:"mixed"};
  const temperature=Number.isFinite(weather?.current?.temp_f)?Math.round(weather.current.temp_f)+"°":"—";
  const condition=weather?.current?.description||"Recent conditions",precip=weatherGlanceRain(weather,now);
  const age=Math.max(0,Math.floor((now-weather.receivedAt)/60000));
  const freshness=age<1?"Now":age+"m";
  return {kind:"recent",temperature,condition,period:"Recent conditions",precip,source:"Last checked",freshness,icon:conditionIcon(condition,""),
   label:`Open weather; recent conditions, ${degreeText(temperature)}, ${condition}${precip?", "+precip:""}; last checked ${age<1?"now":age+" minutes ago"}`};
 }
 const state=({disabled:["Display off","Open weather"],location_required:["Set Home in Profile","Choose location"],us_only:["US forecast only","Open weather"],loading:["Checking forecast…","Loading"],unavailable:["Forecast unavailable","Open to check"]})[weatherState]||["Forecast unavailable","Open to check"];
 return {kind:weatherState||"unavailable",condition:state[0],period:state[1],label:weatherState==="location_required"?"Set a saved Home location in Profile for forecast":`Open weather; ${state[0]}`,icon:"mixed"};
}
