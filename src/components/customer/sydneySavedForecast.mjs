import {freeForecastLabel,sevenDayForecastRows} from "../../api/freeHomeForecast.mjs";

// A normalized, session-scoped Home forecast is a forecast, not measured
// current weather or proof of no alerts. Keep missing high/low/rain unknown.
export function sydneySavedForecast(value,now=Date.now()){
 if(!freeForecastLabel(value,now)||!["SAVED_HOME_COARSE","SAVED_HOME_CITY","SAVED_PROFILE_CITY"].includes(value.locationType))return null;
 const day=sevenDayForecastRows(value,now)[0],period=value.forecast;
 return {available:true,source:"NWS_FORECAST",city:value.locationCity||null,
  alerts:[],daily_summary:{high:day?.high??null,low:day?.low??null,rain:day?.rain??period.precipitation_probability??null},
  current_period:{temperature:period.temp_f??null,temperature_unit:"F",short_forecast:period.description||period.name||"Forecast"}};
}
