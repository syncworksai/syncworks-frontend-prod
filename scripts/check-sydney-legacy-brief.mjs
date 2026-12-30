import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import {normalizeFreeHomeForecast} from "../src/api/freeHomeForecast.mjs";
import {sydneySavedForecast} from "../src/components/customer/sydneySavedForecast.mjs";
const source=fs.readFileSync("src/components/customer/OfficeAgentDockV27.jsx","utf8");
test("opening legacy Brief does not auto-start paid audio, GPS or record changes",()=>{
 assert.doesNotMatch(source,/getBrowserCurrentLocation|getLiveWeather|geolocation|mode:"auto"|briefAttempt|autoPlanDate/);
 assert.match(source,/const \[autoSpeak,setAutoSpeak\]=useState\(false\)/);
 assert.doesNotMatch(source,/useEffect\(\(\)=>\{[^}]*runDailyReview\(/);
 assert.doesNotMatch(source,/useEffect\(\(\)=>\{[^}]*speakText\(/);
 assert.match(source,/onClick=\{listenBrief\}/);
 assert.match(source,/Speak replies automatically \(uses voice credits\)/);
 assert.match(source,/onClick=\{buildSchedule\}/);
 assert.match(source,/mode:"preview"/);
 assert.match(source,/mode:"apply",approved_keys:scheduleKeys/);
 assert.match(source,/onClick=\{applySchedule\}/);
 assert.match(source,/onClick=\{\(\)=>runDailyReview\(\)\}>Start daily review \(may add tasks\)/);
 assert.match(source,/sydneySavedForecast\(await getFreeHomeForecast\(\)\)/);
});
test("only fresh saved-location forecasts are mapped and missing high/low are not invented",()=>{
 const now=Date.parse("2026-12-30T14:00:00Z");
 const raw={available:true,source:"NWS",kind:"FORECAST",location_type:"SAVED_HOME_CITY",location_city:"Montgomery",fetched_at:"2026-12-30T13:45:00Z",forecast:{name:"Today",start:"2026-12-30T06:00:00-06:00",end:"2026-12-30T18:00:00-06:00",temp_f:60,description:"Clear",precipitation_probability:0},forecast_periods:[]};
 const normalized=normalizeFreeHomeForecast(raw,now);
 assert.deepEqual(sydneySavedForecast(normalized,now),{available:true,source:"NWS_FORECAST",city:"Montgomery",alerts:[],daily_summary:{high:null,low:null,rain:0},current_period:{temperature:60,temperature_unit:"F",short_forecast:"Clear"}});
 assert.equal(sydneySavedForecast(normalized,now+3*60*60*1000),null);
 assert.equal(sydneySavedForecast({...normalized,locationType:"CURRENT_LOCATION"},now),null);
 assert.equal(sydneySavedForecast(null,now),null);
});
